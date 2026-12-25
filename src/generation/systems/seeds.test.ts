import { beforeAll, describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { AU_KM, G } from '../../foundation/math/units';
import { laplaceSoiRadius } from '../../foundation/orbital/soi';
import { MAJOR_MASS_THRESHOLD_KG, validateBodySystem } from '../../model/system/body';
import { STAR_TYPE_MIX } from './cloud';
import { convertSystem } from './convert';
import { MAX_PLANETS, totalOf } from './cores';
import { MAX_IMPACTS, MAX_WATER_SHARE } from './bombardment';
import { emptyWorkingSystem, STAGES, summaryOf } from './generate';
import { MIN_PLANETS } from './migration';
import {
  BACKWARD_HILL,
  CAPTURED_E,
  CAPTURED_MAX_SOI,
  DISK_MOON_REACH,
  DISK_MOON_START,
  EMPTY_BAND,
  FORWARD_HILL,
  giantHasRoom,
  IMPACT_MOON_RADII,
  LARGE_CAPTURE_RADII,
  MAX_CAPTURED,
  MAX_DISK_MOONS,
  reachOf,
  ROUND_E,
} from './moons';
import { GM_EARTH, smallRadiusKm } from './physical';
import { stageRng } from './seed';
import { EARTH_MASSES_PER_SUN, spacingViolations } from './spacing';
import { isLocked } from './tides';
import type { GeneratedSystem, MigrationKind, MoonOrigin, StarType, WorkingSystem } from './types';

/**
 * A thousand seeds, run once through every stage and the conversion, for every check that needs
 * many systems: validity, spacing, counts, finiteness, and the mixes (sprint 13's "Tests").
 * Making them must take a few seconds at most: the `beforeAll` times out after 5.
 */
const N = 1000;
/** `settled` is the working system before stage 5. */
let runs: { settled: WorkingSystem; ws: WorkingSystem; g: GeneratedSystem }[] = [];
beforeAll(() => {
  runs = Array.from({ length: N }, (_, k) => {
    // `runStages`, keeping the system before the last stage.
    const seed = `seed-${k}`;
    let ws = emptyWorkingSystem(seed);
    let settled = ws;
    for (const [name, stage] of STAGES) {
      if (name === 'bombardment') settled = ws;
      ws = stage(ws, stageRng(seed, name));
    }
    const converted = convertSystem(ws, J2000_JD);
    const g: GeneratedSystem = {
      system: converted.system,
      summary: summaryOf(ws, converted),
      history: ws.history,
    };
    return { settled, ws, g };
  });
}, 5000);

const events = (ws: WorkingSystem, id: string) => ws.history[id]!.map((h) => h.event);

/** Every number anywhere in a value, with its path. */
function numbers(x: unknown, path = ''): [string, number][] {
  if (typeof x === 'number') return [[path, x]];
  if (x && typeof x === 'object') {
    return Object.entries(x).flatMap(([k, v]) => numbers(v, `${path}.${k}`));
  }
  return [];
}

describe('a thousand seeds', () => {
  it('each passes validation and the spacing rule, has 2 to 14 planets, and holds no NaN', () => {
    for (const { ws, g } of runs) {
      expect(validateBodySystem(g.system), ws.seed).toEqual([]);
      const planets = Object.values(g.system.bodies).filter((b) => b.class === 'planet');
      expect(planets.length).toBeGreaterThanOrEqual(MIN_PLANETS);
      expect(planets.length).toBeLessThanOrEqual(MAX_PLANETS);
      expect(g.summary.planets.length).toBe(planets.length);
      const spaced = g.summary.planets.map((p) => ({ a: p.a, mass: totalOf(p.mass) }));
      expect(spacingViolations(spaced, g.summary.star.mass), ws.seed).toEqual([]);
      // The system as the map sees it: semi-major axes in km match the stages'.
      for (const p of g.summary.planets) {
        expect(g.system.bodies[p.id]!.orbit!.a / AU_KM).toBeCloseTo(p.a, 9);
      }
      for (const [path, x] of [...numbers(g), ...numbers(ws.removed)]) {
        expect(Number.isFinite(x), `${ws.seed} ${path}`).toBe(true);
      }
      for (const b of ws.bodies) expect(b.e).toBeLessThan(0.3);
      // Removed bodies keep their history, ending with how they left.
      for (const b of ws.removed) {
        expect(['ejected', 'collided']).toContain(events(ws, b.id).at(-1));
      }
      expect(g.summary.counts.removed).toBe(ws.removed.length);
    }
  });

  it('stage 5 never changes a planet’s mass or orbit, to the last bit (S14-2)', () => {
    for (const { settled, ws } of runs) {
      const orbits = (w: WorkingSystem) =>
        w.bodies.map(({ mass, ...b }) => ({ ...b, mass: totalOf(mass) }));
      expect(orbits(ws), ws.seed).toEqual(orbits(settled));
      expect(ws.removed).toEqual(settled.removed);
    }
  });

  it('waters every rocky planet inside the water line, and strikes the solid ones (S14-7, S14-8)', () => {
    let hits = 0;
    let solid = 0;
    for (const { settled, ws } of runs) {
      for (const [k, b] of ws.bodies.entries()) {
        const gained = b.mass.water - settled.bodies[k]!.mass.water;
        const dry = b.kind === 'rocky' && b.a < ws.disk!.iceLines.water;
        expect(gained > 0, `${ws.seed} ${b.id}`).toBe(dry);
        expect(gained / totalOf(b.mass)).toBeLessThanOrEqual(MAX_WATER_SHARE * (1 + 1e-9));
        const impacts = ws.impacts[b.id] ?? [];
        expect(impacts.length).toBeLessThanOrEqual(MAX_IMPACTS);
        if (b.kind === 'gas-giant' || b.kind === 'ice-giant') expect(impacts).toEqual([]);
        else {
          solid++;
          hits += impacts.length;
        }
        for (const i of impacts) expect(i.time).toBeLessThanOrEqual(ws.star!.age);
        expect(events(ws, b.id).includes('water-delivered')).toBe(dry);
      }
    }
    expect(hits / solid).toBeCloseTo(MAX_IMPACTS / 2, 0);
  });

  it('every moon keeps its origin’s limits, and the band the stand-in uses is empty (S14-9 to S14-14)', () => {
    // A little slack for rounding.
    const within = (x: number, lo: number, hi: number, what: string) => {
      expect(x, what).toBeGreaterThanOrEqual(lo * (1 - 1e-9));
      expect(x, what).toBeLessThanOrEqual(hi * (1 + 1e-9));
    };
    for (const { ws, g } of runs) {
      const ids = ws.moons.map((m) => m.id);
      expect(new Set(ids).size, ws.seed).toBe(ids.length);
      for (const [path, x] of numbers(ws.moons)) {
        expect(Number.isFinite(x), `${ws.seed} moons${path}`).toBe(true);
      }
      for (const b of ws.bodies) {
        const moons = ws.moons.filter((m) => m.planetId === b.id);
        if (moons.length === 0) continue;
        expect(isLocked(b, ws.star!), `${ws.seed} ${b.id}`).toBe(false);
        const mass = totalOf(b.mass);
        const { radius, soi, hill } = reachOf(b, ws.star!.mass);
        const { radius: floorKm, atmosphereHeight, soiRadius } = g.system.bodies[b.id]!;
        // The map's sphere of influence is the one the limits use.
        expect(soiRadius! / AU_KM / soi).toBeCloseTo(1, 9);
        const giant = b.kind === 'gas-giant' || b.kind === 'ice-giant';
        const count = (origin: MoonOrigin) => moons.filter((m) => m.origin === origin).length;
        expect(count('disk')).toBeLessThanOrEqual(giant ? MAX_DISK_MOONS : 0);
        expect(count('capture')).toBeLessThanOrEqual(giant ? MAX_CAPTURED + 1 : 2);
        expect(count('impact')).toBeLessThanOrEqual(giant ? 0 : 1);
        const disk = moons.filter((m) => m.origin === 'disk');
        const spaced = disk.map((m) => ({ a: m.a, mass: totalOf(m.mass) }));
        expect(spacingViolations(spaced, mass / EARTH_MASSES_PER_SUN), ws.seed).toEqual([]);

        for (const m of moons) {
          const what = `${ws.seed} ${m.id}`;
          const near = m.a * (1 - m.e);
          const far = m.a * (1 + m.e);
          // What validation will ask of the converted moon.
          expect(near * AU_KM, what).toBeGreaterThan(floorKm + atmosphereHeight);
          expect(far, what).toBeLessThan(soi);
          const moonMass = totalOf(m.mass);
          if ((moonMass * GM_EARTH) / G >= MAJOR_MASS_THRESHOLD_KG) {
            const own = laplaceSoiRadius(m.a, moonMass, mass) * AU_KM;
            expect(own, what).toBeGreaterThan(smallRadiusKm(m.mass));
          }
          if (giant) {
            const clear = far <= EMPTY_BAND[0] * soi * (1 + 1e-9);
            expect(clear || near >= EMPTY_BAND[1] * soi * (1 - 1e-9), what).toBe(true);
          }
          if (m.origin === 'disk')
            within(m.a, DISK_MOON_START[0] * radius, DISK_MOON_REACH * radius, what);
          else if (m.origin === 'impact') {
            within(m.a, IMPACT_MOON_RADII[0] * radius, IMPACT_MOON_RADII[1] * radius, what);
            within(far, 0, FORWARD_HILL * hill, what);
          } else if (m.e <= ROUND_E) {
            expect(giant && disk.length === 0, what).toBe(true);
            within(m.a, LARGE_CAPTURE_RADII[0] * radius, LARGE_CAPTURE_RADII[1] * radius, what);
          } else {
            within(m.e, ...CAPTURED_E, what);
            within(near, EMPTY_BAND[1] * soi, CAPTURED_MAX_SOI * soi, what);
            within(far, 0, CAPTURED_MAX_SOI * soi, what);
            within(far, 0, (m.i > Math.PI / 2 ? BACKWARD_HILL : FORWARD_HILL) * hill, what);
          }
        }
      }
    }
  });

  it('every giant with room has a moon, and moons of every origin appear in about the planned mix', () => {
    const having: Record<MoonOrigin, number> = { disk: 0, capture: 0, impact: 0 };
    let large = 0;
    for (const { ws } of runs) {
      const origins = new Set(ws.moons.map((m) => m.origin));
      for (const origin of origins) having[origin]++;
      large += ws.moons.filter((m) => m.origin === 'capture' && m.e <= ROUND_E).length;
      for (const b of ws.bodies) {
        if (b.kind !== 'gas-giant' && b.kind !== 'ice-giant') continue;
        if (!giantHasRoom(reachOf(b, ws.star!.mass)) || isLocked(b, ws.star!)) continue;
        expect(
          ws.moons.some((m) => m.planetId === b.id),
          `${ws.seed} ${b.id}`,
        ).toBe(true);
      }
    }
    expect(having.impact / N).toBeGreaterThanOrEqual(0.2);
    expect(having.impact / N).toBeLessThanOrEqual(0.45);
    expect(having.disk / N).toBeGreaterThan(0.4);
    expect(having.capture / N).toBeGreaterThan(0.4);
    expect(large).toBeGreaterThan(0);
  });

  it('star types are within 5 points of their targets', () => {
    const counts: Record<StarType, number> = { M: 0, K: 0, G: 0, F: 0 };
    for (const { g } of runs) counts[g.summary.star.type]++;
    for (const [type, share] of STAR_TYPE_MIX) {
      expect(Math.abs(counts[type] / N - share), type).toBeLessThan(0.05);
    }
  });

  it('40 to 60% have a gas giant: more round heavier stars, fewer round M dwarfs', () => {
    const share = (pick: (type: StarType) => boolean) => {
      const some = runs.filter(({ g }) => pick(g.summary.star.type));
      return some.filter(({ g }) => g.summary.counts.gasGiants > 0).length / some.length;
    };
    const all = share(() => true);
    expect(all).toBeGreaterThanOrEqual(0.4);
    expect(all).toBeLessThanOrEqual(0.6);
    const m = share((t) => t === 'M');
    const k = share((t) => t === 'K');
    const gf = share((t) => t === 'G' || t === 'F');
    expect(m).toBeLessThan(0.3);
    expect(m).toBeLessThan(k);
    expect(k).toBeLessThan(gf);
  });

  it('every migration event is present, in about the planned mix, chains commoner round M dwarfs', () => {
    const share = (kind: MigrationKind, pick: (type: StarType) => boolean = () => true) => {
      const some = runs.filter(({ g }) => pick(g.summary.star.type));
      return some.filter(({ g }) => g.summary.migration === kind).length / some.length;
    };
    expect(share('none')).toBeGreaterThan(0.5);
    expect(share('none')).toBeLessThan(0.7);
    expect(share('compact-chain')).toBeGreaterThan(0.15);
    expect(share('compact-chain')).toBeLessThan(0.25);
    for (const kind of ['hot-giant', 'grand-tack'] as const) {
      expect(share(kind)).toBeGreaterThan(0.06);
      expect(share(kind)).toBeLessThan(0.14);
    }
    expect(share('compact-chain', (t) => t === 'M')).toBeGreaterThan(
      share('compact-chain', (t) => t !== 'M'),
    );
    for (const { g } of runs) {
      const giantEvent =
        g.summary.migration === 'hot-giant' || g.summary.migration === 'grand-tack';
      expect(g.summary.migrationGiant !== undefined).toBe(giantEvent);
    }
  });
});
