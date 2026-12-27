import { describe, expect, it } from 'vitest';
import { createRng } from '../../foundation/math/rng';
import { AU_KM } from '../../foundation/math/units';
import {
  EMBRYO_CHANCE,
  EMBRYO_SHARE,
  EMBRYO_STRIKES_MASS,
  EMBRYO_TIME,
  strikePlanets,
} from './bombardment';
import { starFor } from './cloud';
import { iceLinesFor } from './disk';
import { emptyWorkingSystem } from './generate';
import {
  addMoons,
  BACKWARD_HILL,
  BACKWARD_TILT,
  CAPTURED_E,
  CAPTURED_MAX_SOI,
  CAPTURED_MIN_RADII,
  CAPTURED_RADIUS,
  DISK_MASS_RANGE,
  DISK_MOON_REACH,
  DISK_MOON_START,
  DISK_MOON_TILT,
  INNER_REGION,
  FORWARD_HILL,
  FORWARD_TILT,
  IMPACT_IRON,
  IMPACT_MOON_MASS,
  IMPACT_MOON_RADII,
  IMPACT_MOON_TILT,
  LARGE_CAPTURE_CHANCE,
  LARGE_CAPTURE_MASS,
  LARGE_CAPTURE_RADII,
  MAX_CAPTURED,
  MAX_DISK_MOONS,
  reachOf,
  ROUND_E,
  SOLID_CAPTURE_CHANCE,
} from './moons';
import { smallRadiusKm, totalMass } from './physical';
import { spacingViolations, EARTH_MASSES_PER_SUN } from './spacing';
import type { WorkingBody, WorkingMoon, WorkingSystem } from './types';

const planet = (
  id: string,
  kind: WorkingBody['kind'],
  a: number,
  mass: Partial<WorkingBody['mass']>,
  over: Partial<WorkingBody> = {},
): WorkingBody => ({
  id,
  kind,
  mass: { iron: 0, rock: 0, water: 0, ices: 0, gas: 0, ...mass },
  a,
  e: 0.02,
  i: 0.01,
  formedAt: a,
  formedTime: 1e5,
  ...over,
});

const earth = planet('gen-p1', 'rocky', 1, { iron: 0.32, rock: 0.68 });
const mars = planet('gen-p2', 'rocky', 1.52, { iron: 0.025, rock: 0.082 });
const jupiter = planet('gen-p3', 'gas-giant', 5.2, { iron: 2, rock: 4, water: 9, gas: 303 });
const neptune = planet('gen-p4', 'ice-giant', 30, { iron: 2, rock: 4, water: 8, ices: 1, gas: 2 });

const settled = (bodies: WorkingBody[]): WorkingSystem => ({
  ...emptyWorkingSystem('m'),
  star: starFor('G', 1, 4.6e9, 1, 1),
  disk: {
    mass: 0.015,
    lifetime: 5e6,
    innerEdge: 0.05,
    outerEdge: 50,
    iceLines: iceLinesFor(1),
  },
  bodies,
  history: Object.fromEntries(
    bodies.map((b) => [b.id, [{ stage: 'cores' as const, time: b.formedTime, event: 'formed' }]]),
  ),
});

const SEEDS = Array.from({ length: 1000 }, (_, k) => k);
/** The embryos' blows, then the moons, as stage 5 does. */
const moonsFor = (ws: WorkingSystem, k: number) =>
  addMoons(strikePlanets(ws, createRng(k)), createRng(k));
/** The planet's moons, from many seeds. */
const many = (p: WorkingBody) =>
  SEEDS.map((k) => moonsFor(settled([p]), k).moons.filter((m) => m.planetId === p.id));

const isLarge = (m: WorkingMoon) => m.origin === 'capture' && m.e <= ROUND_E;
const isSmall = (m: WorkingMoon) => m.origin === 'capture' && !isLarge(m);
const peri = (m: WorkingMoon) => m.a * (1 - m.e);
const apo = (m: WorkingMoon) => m.a * (1 + m.e);
const iceShare = (m: WorkingMoon) => (m.mass.water + m.mass.ices) / totalMass(m.mass);

/** Checks S14-11's limits on small captured moons, and that both ways round appear about equally. */
function checkSmallCaptured(p: WorkingBody, moons: WorkingMoon[]) {
  const { radius, soi, hill } = reachOf(p, 1);
  for (const m of moons) {
    expect(m.plane).toBe('map');
    const r = smallRadiusKm(m.mass);
    expect(r).toBeGreaterThan(CAPTURED_RADIUS[0] * 0.999);
    expect(r).toBeLessThan(CAPTURED_RADIUS[1] * 1.001);
    expect(m.e).toBeGreaterThanOrEqual(CAPTURED_E[0]);
    expect(m.e).toBeLessThanOrEqual(CAPTURED_E[1]);
    const backward = m.i > Math.PI / 2;
    const [low, high] = backward ? BACKWARD_TILT : FORWARD_TILT;
    expect(m.i).toBeGreaterThanOrEqual(low);
    expect(m.i).toBeLessThanOrEqual(high);
    expect(peri(m)).toBeGreaterThan(INNER_REGION * soi * (1 - 1e-9));
    expect(peri(m)).toBeGreaterThan(CAPTURED_MIN_RADII * radius * (1 - 1e-9));
    expect(apo(m)).toBeLessThan(CAPTURED_MAX_SOI * soi * (1 + 1e-9));
    expect(apo(m)).toBeLessThan((backward ? BACKWARD_HILL : FORWARD_HILL) * hill * (1 + 1e-9));
  }
  const backward = moons.filter((m) => m.i > Math.PI / 2).length / moons.length;
  expect(backward).toBeGreaterThan(0.4);
  expect(backward).toBeLessThan(0.6);
}

describe('a planet’s reach', () => {
  it('matches the real planets, the Hill radius at closest approach', () => {
    const e = reachOf(earth, 1);
    expect(e.radius * AU_KM).toBeCloseTo(6371, -2);
    expect((e.soi * AU_KM) / 924_600).toBeCloseTo(1, 2);
    expect((e.hill * AU_KM) / (1_496_600 * 0.98)).toBeCloseTo(1, 2);
    expect((reachOf(jupiter, 1).soi * AU_KM) / 48.2e6).toBeCloseTo(1, 2);
  });
});

describe.each([
  ['Jupiter', jupiter],
  ['Neptune', neptune],
] as const)('round %s', (_name, giant) => {
  const sets = many(giant);
  const { radius, soi } = reachOf(giant, 1);
  const mass = totalMass(giant.mass);

  it('there is always a moon: its own, or one large captured one (S14-9, S14-12)', () => {
    for (const moons of sets) {
      const inner = moons.filter((m) => !isSmall(m));
      expect(inner.length).toBeGreaterThan(0);
      expect(moons.some((m) => m.origin === 'impact')).toBe(false);
      if (inner.some(isLarge)) expect(inner.length).toBe(1);
    }
    const large = sets.filter((s) => s.some(isLarge)).length / sets.length;
    const planned = LARGE_CAPTURE_CHANCE[giant.kind as 'gas-giant' | 'ice-giant'];
    expect(Math.abs(large - planned)).toBeLessThan(0.03);
  });

  it('disk moons are spaced, nearly round, equatorial and light (S14-9)', () => {
    const counts: number[] = [];
    for (const all of sets) {
      const moons = all.filter((m) => m.origin === 'disk');
      if (moons.length === 0) continue;
      counts.push(moons.length);
      expect(moons[0]!.a / radius).toBeGreaterThanOrEqual(DISK_MOON_START[0]);
      expect(moons[0]!.a / radius).toBeLessThanOrEqual(DISK_MOON_START[1]);
      const total = moons.reduce((sum, m) => sum + totalMass(m.mass), 0) / mass;
      expect(total).toBeGreaterThan(DISK_MASS_RANGE[0] * 0.999);
      expect(total).toBeLessThan(DISK_MASS_RANGE[1] * 1.001);
      const spaced = moons.map((m) => ({ a: m.a, mass: totalMass(m.mass) }));
      expect(spacingViolations(spaced, mass / EARTH_MASSES_PER_SUN)).toEqual([]);
      for (const [k, m] of moons.entries()) {
        if (k > 0) expect(m.a).toBeGreaterThan(moons[k - 1]!.a);
        expect(m.plane).toBe('equator');
        expect(m.e).toBeLessThanOrEqual(ROUND_E);
        expect(m.i).toBeLessThanOrEqual(DISK_MOON_TILT);
        expect(apo(m)).toBeLessThan(DISK_MOON_REACH * radius * (1 + 1e-9));
        expect(apo(m)).toBeLessThan(INNER_REGION * soi * (1 + 1e-9));
      }
    }
    expect(Math.max(...counts)).toBeLessThanOrEqual(MAX_DISK_MOONS);
    expect(counts.filter((n) => n >= 3).length / counts.length).toBeGreaterThan(0.9);
  });

  it('disk moons are icier further out, and rocky if the giant formed inside the water line', () => {
    const near: number[] = [];
    const far: number[] = [];
    for (const m of sets.flat().filter((s) => s.origin === 'disk')) {
      if (m.a < 6 * radius) near.push(iceShare(m));
      if (m.a > 15 * radius) far.push(iceShare(m));
    }
    // By the temperature of the giant's own disk (S16c-43): Io's place is dry round a Jupiter; a
    // Neptune's disk, far lighter, is cold enough for ice nearly down to the planet.
    if (_name === 'Jupiter') expect(Math.max(...near)).toBeLessThan(1e-3);
    else expect(Math.max(...near)).toBeGreaterThan(0.4);
    expect(Math.min(...far)).toBeGreaterThan(0.4);
    const dry = many({ ...giant, formedAt: 1 }).flat();
    for (const m of dry.filter((s) => s.origin === 'disk')) expect(iceShare(m)).toBe(0);
    // Read against the ice lines at a place as cold: never inside the water line, colder outward.
    for (const s of sets) {
      const from = s.filter((m) => m.origin === 'disk').map((m) => m.iceFrom!);
      for (const [k, x] of from.entries()) {
        expect(x).toBeGreaterThanOrEqual(iceLinesFor(1).water);
        if (k > 0) expect(x).toBeGreaterThanOrEqual(from[k - 1]!);
      }
    }
  });

  it('a large captured moon is round, backward and close in (S14-12)', () => {
    const large = sets.flat().filter(isLarge);
    for (const m of large) {
      expect(m.a / radius).toBeGreaterThanOrEqual(LARGE_CAPTURE_RADII[0]);
      expect(m.a / radius).toBeLessThanOrEqual(LARGE_CAPTURE_RADII[1]);
      expect(apo(m)).toBeLessThan(INNER_REGION * soi);
      expect(m.i).toBeGreaterThanOrEqual(BACKWARD_TILT[0]);
      expect(m.i).toBeLessThanOrEqual(BACKWARD_TILT[1]);
      expect(m.plane).toBe('map');
      expect(totalMass(m.mass)).toBeGreaterThan(LARGE_CAPTURE_MASS[0] * 0.999);
      expect(totalMass(m.mass)).toBeLessThan(LARGE_CAPTURE_MASS[1] * 1.001);
    }
  });

  it('0 to 4 small captured moons keep to their limits (S14-11)', () => {
    const counts = new Set(sets.map((s) => s.filter(isSmall).length));
    expect([...counts].sort()).toEqual(Array.from({ length: MAX_CAPTURED + 1 }, (_, k) => k));
    checkSmallCaptured(giant, sets.flat().filter(isSmall));
  });
});

describe.each([
  ['Earth', earth],
  ['Mars', mars],
] as const)('round %s', (_name, solid) => {
  const sets = many(solid);
  const { radius, hill } = reachOf(solid, 1);
  const mass = totalMass(solid.mass);

  it('a giant impact makes one heavy moon with little iron, one time in four (S14-10, S16c-44)', () => {
    const impacts = sets.filter((s) => s.some((m) => m.origin === 'impact'));
    // But the few whose debris a stripping blow carried off (S16c-29).
    expect(Math.abs(impacts.length / sets.length - EMBRYO_CHANCE)).toBeLessThan(0.03);
    for (const moons of impacts) {
      expect(moons.length).toBe(1);
      const m = moons[0]!;
      const share = totalMass(m.mass) / mass;
      expect(share).toBeGreaterThan(IMPACT_MOON_MASS[0] * 0.999);
      expect(share).toBeLessThan(IMPACT_MOON_MASS[1] * 1.001);
      expect(m.a / radius).toBeGreaterThan(IMPACT_MOON_RADII[0] * 0.999);
      expect(m.a / radius).toBeLessThan(IMPACT_MOON_RADII[1] * 1.001);
      expect(apo(m)).toBeLessThan(FORWARD_HILL * hill * (1 + 1e-9));
      expect(m.plane).toBe('map');
      expect(m.i).toBeLessThanOrEqual(IMPACT_MOON_TILT);
      const iron = m.mass.iron / totalMass(m.mass);
      expect(iron).toBeCloseTo((IMPACT_IRON * solid.mass.iron) / mass, 9);
    }
  });

  it('others captured one or two small moons (S14-11)', () => {
    const captured = sets.filter((s) => s.some((m) => m.origin === 'capture'));
    const alone = sets.filter((s) => !s.some((m) => m.origin === 'impact')).length;
    expect(Math.abs(captured.length / alone - SOLID_CAPTURE_CHANCE)).toBeLessThan(0.04);
    expect(new Set(captured.map((s) => s.length))).toEqual(new Set([1, 2]));
    expect(captured.flat().every(isSmall)).toBe(true);
    // A stripped planet (S16c-29) is lighter, so its limits are its own.
    const whole = SEEDS.filter((k) => {
      const { giantImpacts } = strikePlanets(settled([solid]), createRng(k));
      return giantImpacts[solid.id]?.stripped === undefined;
    });
    expect(whole.length).toBeGreaterThan(900);
    const kept = whole.flatMap((k) => sets[k]!).filter((m) => m.origin === 'capture');
    checkSmallCaptured(solid, kept);
    // From nearby, so inside the water line, and dry.
    expect(captured.flat().every((m) => iceShare(m) === 0)).toBe(true);
  });
});

describe('impact moons (S16c-44)', () => {
  const scaled = (k: number): WorkingBody => ({
    ...mars,
    mass: {
      iron: mars.mass.iron * k,
      rock: mars.mass.rock * k,
      water: mars.mass.water * k,
      ices: mars.mass.ices * k,
      gas: 0,
    },
  });
  const impacts = (p: WorkingBody) => many(p).filter((s) => s.some((m) => m.origin === 'impact'));

  it('none round a planet lighter than `EMBRYO_STRIKES_MASS`', () => {
    const k = EMBRYO_STRIKES_MASS / totalMass(mars.mass);
    expect(impacts(scaled(k * 0.99))).toEqual([]);
    expect(impacts(scaled(k * 1.01)).length).toBeGreaterThan(0);
  });

  it('form in the first ~100 Myr, with their planet’s ices', () => {
    for (const m of impacts({ ...earth, formedAt: 7 }).flat()) {
      expect(m.formedTime).toBeLessThan(1.3e8);
      expect(m.formedTime).toBeGreaterThan(EMBRYO_TIME[0]);
      expect(m.iceFrom).toBe(7);
      expect(m.formedAt).toBe(earth.a);
    }
  });
});

describe('giant impacts (S16c-38)', () => {
  it('strike one solid planet in four, whether or not it can keep a moon, and never a giant', () => {
    const locked = { ...earth, id: 'gen-p5', a: 0.1 };
    const light = { ...planet('gen-p6', 'rocky', 1.2, { rock: EMBRYO_STRIKES_MASS * 0.99 }) };
    const hit = new Map<string, number>();
    for (const k of SEEDS) {
      const ws = settled([earth, jupiter, locked, light]);
      const out = strikePlanets(ws, createRng(k));
      expect(out.bodies).toBe(ws.bodies);
      for (const [id, { time, share, ...left }] of Object.entries(out.giantImpacts)) {
        hit.set(id, (hit.get(id) ?? 0) + 1);
        expect(time).toBeGreaterThanOrEqual(5e6 + EMBRYO_TIME[0]);
        expect(time).toBeLessThanOrEqual(5e6 + EMBRYO_TIME[1]);
        expect(share).toBeGreaterThanOrEqual(EMBRYO_SHARE[0]);
        expect(share).toBeLessThanOrEqual(EMBRYO_SHARE[1]);
        expect(out.history[id]!.at(-1)).toEqual({
          stage: 'bombardment',
          time,
          event: 'giant-impact',
          data: { share, ...left },
        });
      }
    }
    expect([...hit.keys()].sort()).toEqual(['gen-p1', 'gen-p5']);
    for (const n of hit.values())
      expect(Math.abs(n / SEEDS.length - EMBRYO_CHANCE)).toBeLessThan(0.04);
  });
});

describe('planets without moons (S14-14)', () => {
  it('a hot giant and a planet locked to its star have none', () => {
    const hot = { ...jupiter, a: 0.05 };
    // Too little room, though not locked.
    const warm = { ...jupiter, a: 0.3 };
    const locked = { ...earth, a: 0.1 };
    for (const p of [hot, warm, locked]) expect(many(p).flat()).toEqual([]);
  });
});

describe('the step', () => {
  const all = [earth, mars, jupiter, neptune];

  it('changes no planet and not its input, and numbers the moons in order (S14-2, S14-4)', () => {
    const ws = settled(all);
    const copy = structuredClone(ws);
    for (const k of SEEDS.slice(0, 50)) {
      const out = moonsFor(ws, k);
      expect(out.bodies).toEqual(ws.bodies);
      for (const p of all) {
        const ids = out.moons.filter((m) => m.planetId === p.id).map((m) => m.id);
        expect(ids).toEqual(ids.map((_, n) => `${p.id}-m${n + 1}`));
      }
    }
    expect(ws).toEqual(copy);
  });

  it('each planet and moon has its own stream', () => {
    for (const k of SEEDS.slice(0, 100)) {
      const together = moonsFor(settled(all), k).moons;
      const apart = all.flatMap((p) => moonsFor(settled([p]), k).moons);
      expect(together).toEqual(apart);
    }
    // A heavier giant's moons differ in number and place, but a moon with the same ID keeps its
    // own draws.
    const tilts = (p: WorkingBody) =>
      new Map(many(p).flatMap((s, k) => s.filter(isSmall).map((m) => [`${k} ${m.id}`, m.i])));
    const light = tilts(jupiter);
    const heavy = tilts({ ...jupiter, mass: { ...jupiter.mass, gas: 600 } });
    const shared = [...light.keys()].filter((id) => heavy.has(id));
    expect(shared.length).toBeGreaterThan(100);
    for (const id of shared) expect(heavy.get(id)).toBe(light.get(id));
  });

  it('logs how each moon came, and a giant impact on its planet too', () => {
    const seen = new Set<string>();
    for (const k of SEEDS.slice(0, 100)) {
      const out = moonsFor(settled(all), k);
      for (const m of out.moons) {
        const entries = out.history[m.id]!;
        expect(entries.length).toBe(1);
        const { event, time, data, stage } = entries[0]!;
        seen.add(event);
        expect(stage).toBe('bombardment');
        expect(event).toBe(
          { disk: 'formed', capture: 'captured', impact: 'giant-impact' }[m.origin],
        );
        expect(time).toBeGreaterThanOrEqual(m.formedTime);
        expect(time).toBeLessThan(out.star!.age);
        expect(data).toEqual({ planet: m.planetId, a: m.a, mass: totalMass(m.mass) });
        const onPlanet = out.history[m.planetId]!.filter((h) => h.data?.['moon'] === m.id);
        if (m.origin === 'impact') {
          expect(onPlanet[0]!.data!['share']).toBe(out.giantImpacts[m.planetId]!.share);
        }
        expect(onPlanet.map((h) => [h.event, h.time])).toEqual(
          m.origin === 'impact' ? [['giant-impact', time]] : [],
        );
      }
    }
    expect([...seen].sort()).toEqual(['captured', 'formed', 'giant-impact']);
  });

  it('a wilder orbit of the planet leaves less room', () => {
    const wild = { ...mars, e: 0.3 };
    expect(reachOf(wild, 1).hill / reachOf({ ...mars, e: 0 }, 1).hill).toBeCloseTo(0.7, 9);
    checkSmallCaptured(
      wild,
      many(wild)
        .flat()
        .filter((m) => m.origin === 'capture'),
    );
  });

  it('needs the star and disk', () => {
    expect(() => addMoons(emptyWorkingSystem('m'), createRng(1))).toThrow(/stages 1, 2/);
  });
});
