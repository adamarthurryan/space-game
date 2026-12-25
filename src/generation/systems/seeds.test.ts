import { beforeAll, describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { AU_KM } from '../../foundation/math/units';
import { validateBodySystem } from '../../model/system/body';
import { STAR_TYPE_MIX } from './cloud';
import { convertSystem } from './convert';
import { MAX_PLANETS, totalOf } from './cores';
import { MAX_IMPACTS, MAX_WATER_SHARE } from './bombardment';
import { emptyWorkingSystem, STAGES, summaryOf } from './generate';
import { MIN_PLANETS } from './migration';
import { stageRng } from './seed';
import { spacingViolations } from './spacing';
import type { GeneratedSystem, MigrationKind, StarType, WorkingSystem } from './types';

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
