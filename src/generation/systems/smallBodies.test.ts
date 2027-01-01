import { describe, expect, it } from 'vitest';
import { createRng } from '../../foundation/math/rng';
import { AU_KM } from '../../foundation/math/units';
import { laplaceSoiRadius } from '../../foundation/orbital/soi';
import { starFor } from './cloud';
import { iceLinesFor } from './disk';
import { emptyWorkingSystem } from './generate';
import { smallRadiusKm, totalMass } from './physical';
import {
  beltInnerLimit,
  addSmallBodies,
  ASTEROID_RADIUS,
  BELT_CLEARANCE,
  BELT_MAX_E,
  BELT_MAX_TILT,
  BELTLESS_MAX,
  COMET_ANY_DIRECTION,
  COMET_MAX_E,
  COMET_MAX_TILT,
  COMET_PERIAPSIS,
  COMET_RADIUS,
  drawRadius,
  DWARF_PLANET_RADIUS,
  GIANT_BELT_CHANCE,
  IMPLANTED_CHANCE,
  INNER_ORIGIN_BY,
  INNER_ORIGIN_FROM,
  INNER_ORIGIN_SHARE,
  innerBeltZone,
  massAt,
  MIN_SOI_RADII,
  OUTER_BELT_CHANCE,
  outerBeltZone,
  SMALL_BODY_MAX,
  SMALL_BODY_MIN,
  smallBodyClass,
  STRAY_MAX_E,
  WIDEST_GAP_CHANCE,
} from './smallBodies';
import { EARTH_MASSES_PER_SUN } from './spacing';
import type { SmallBodyGroup, StarFacts } from '../../model/system/record';
import type { WorkingBody, WorkingSystem } from './types';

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
const saturn = planet('gen-p4', 'gas-giant', 9.6, { iron: 2, rock: 4, water: 9, gas: 80 });
const neptune = planet('gen-p5', 'ice-giant', 20, { iron: 2, rock: 4, water: 8, ices: 1, gas: 2 });

const settled = (bodies: WorkingBody[], over: Partial<WorkingSystem> = {}): WorkingSystem => ({
  ...emptyWorkingSystem('s'),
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
  ...over,
});

const solar = settled([earth, mars, jupiter, saturn, neptune]);
const line = iceLinesFor(1).water;
/** No room for either belt: the planets are close together, the last at the disk's edge. */
const crowded = settled([earth, mars, { ...neptune, a: 2.2 }], {
  disk: { ...solar.disk!, outerEdge: 2.3 },
});

const SEEDS = Array.from({ length: 400 }, (_, k) => k);
const many = (ws: WorkingSystem) => SEEDS.map((k) => addSmallBodies(ws, createRng(k)));
const runs = many(solar);
const beltOf = (ws: WorkingSystem, group: 'inner-belt' | 'outer-belt') =>
  ws.belts.find((b) => b.group === group);
const inGroup = (systems: WorkingSystem[], group: SmallBodyGroup) =>
  systems.flatMap((ws) => ws.smallBodies.filter((b) => b.group === group));
const share = <T>(xs: readonly T[], test: (x: T) => boolean) => xs.filter(test).length / xs.length;
/** Whether a belt body came from the dry inner disk (step 7 of sprint 16). */
const fromInside = (ws: WorkingSystem, b: { id: string }) =>
  ws.history[b.id]!.some((h) => h.event === 'scattered-out');
const native = (ws: WorkingSystem, group: SmallBodyGroup) =>
  ws.smallBodies.filter((b) => b.group === group && !fromInside(ws, b));
const near = (b: { a: number; e: number }) => b.a * (1 - b.e);
const far = (b: { a: number; e: number }) => b.a * (1 + b.e);
/** A planet's Hill radius at `r` AU, round the Sun. */
const hillAt = (b: WorkingBody, r: number) =>
  r * Math.cbrt(totalMass(b.mass) / (3 * EARTH_MASSES_PER_SUN));

describe('the inner belt (S14-15)', () => {
  it('lies between Mars and Jupiter, 5 Hill radii clear of each, in 80% of cases', () => {
    const belts = runs.flatMap((ws) => beltOf(ws, 'inner-belt') ?? []);
    expect(belts.length / runs.length).toBeCloseTo(GIANT_BELT_CHANCE, 1);
    const { inner, outer } = belts[0]!;
    expect(outer).toBeCloseTo(near(jupiter) - BELT_CLEARANCE * hillAt(jupiter, near(jupiter)), 9);
    expect(outer).toBeCloseTo(3.36, 2);
    expect(inner).toBeCloseTo(far(mars) + BELT_CLEARANCE * hillAt(mars, far(mars)), 9);
    expect(inner).toBeCloseTo(1.59, 2);
  });

  it('keeps only the outer part of a very wide gap', () => {
    const { zone } = innerBeltZone([earth, jupiter], solar.star!, solar.disk!)!;
    expect(zone.outer / zone.inner).toBeCloseTo(2.5, 9);
  });

  it('is in the widest gap without a giant beyond the water line, in 40% of cases', () => {
    const icy = planet('gen-p6', 'icy', 6, { iron: 0.3, rock: 0.7, water: 1 });
    const outerIcy = { ...icy, id: 'gen-p7', a: 9 };
    // The hot giant doesn't count: it is inside the line.
    const ws = settled([{ ...jupiter, a: 0.1 }, { ...earth, a: 2 }, icy, outerIcy]);
    const found = innerBeltZone(ws.bodies, ws.star!, ws.disk!)!;
    expect(found.chance).toBe(WIDEST_GAP_CHANCE);
    // 0.1 to 2 AU is wider than 2 to 6.
    expect(found.zone.inside.a).toBe(0.1);
    const having = share(many(ws), (w) => beltOf(w, 'inner-belt') !== undefined);
    expect(having).toBeCloseTo(WIDEST_GAP_CHANCE, 1);
  });

  it('falls back on the widest gap when the one inside the giant is too narrow', () => {
    const inner = { ...earth, id: 'gen-p7', a: 0.4 };
    const close = { ...earth, a: 3 };
    const found = innerBeltZone([inner, close, jupiter], solar.star!, solar.disk!)!;
    expect(found.chance).toBe(WIDEST_GAP_CHANCE);
    expect(found.zone.inside).toBe(inner);
  });

  it('needs a planet inside, and room', () => {
    expect(innerBeltZone([jupiter, saturn], solar.star!, solar.disk!)).toBeNull();
    const close = { ...earth, a: 3 };
    expect(innerBeltZone([close, jupiter], solar.star!, solar.disk!)).toBeNull();
    expect(innerBeltZone([earth], solar.star!, solar.disk!)).toBeNull();
  });
});

describe('how close in a belt can last (step 16b of sprint 16c)', () => {
  it('is about half an AU for the Sun, closer round a small or young star', () => {
    const { star } = solar as { star: StarFacts };
    const sun = beltInnerLimit(star);
    expect(sun).toBeGreaterThan(0.4);
    expect(sun).toBeLessThan(0.55);
    expect(beltInnerLimit({ ...star, age: star.age / 10 })).toBeCloseTo(sun * 0.1 ** (3 / 13), 9);
    expect(beltInnerLimit({ ...star, mass: 0.2 })).toBeLessThan(sun);
  });

  it('trims a belt that starts closer, and leaves none where too little is left', () => {
    const limit = beltInnerLimit(solar.star!);
    const at = (a: number) => ({ ...earth, id: `gen-${a}`, a });
    const wide = innerBeltZone([at(0.05), at(3)], solar.star!, solar.disk!)!;
    expect(wide.zone.inner).toBeGreaterThanOrEqual(limit);
    expect(innerBeltZone([at(0.05), at(0.6)], solar.star!, solar.disk!)).toBeNull();
    expect(outerBeltZone([at(0.1)], solar.star!, solar.disk!)!.inner).toBeCloseTo(limit, 9);
  });
});

describe('the outer belt (S14-16)', () => {
  it('starts 5 Hill radii beyond the last planet, in 70% of cases', () => {
    const belts = runs.flatMap((ws) => beltOf(ws, 'outer-belt') ?? []);
    expect(belts.length / runs.length).toBeCloseTo(OUTER_BELT_CHANCE, 1);
    const { inner, outer } = belts[0]!;
    expect(inner).toBeCloseTo(far(neptune) + BELT_CLEARANCE * hillAt(neptune, far(neptune)), 9);
    expect(outer).toBeCloseTo(2 * inner, 9);
  });

  it('stops at the disk’s edge, and needs a factor of 1.2 before it', () => {
    const zone = (outerEdge: number) =>
      outerBeltZone(solar.bodies, solar.star!, { ...solar.disk!, outerEdge });
    expect(zone(30)!.outer).toBe(30);
    expect(zone(26)).toBeNull();
  });
});

describe('numbers (S14-17)', () => {
  it('has 10 to 60 in all: 10 to 25% comets, and a tenth of the inner belt’s share strays', () => {
    for (const ws of runs) {
      const count = (group: SmallBodyGroup) => inGroup([ws], group).length;
      const total = ws.smallBodies.length;
      expect(total).toBeGreaterThanOrEqual(SMALL_BODY_MIN);
      expect(total).toBeLessThanOrEqual(ws.belts.length > 0 ? SMALL_BODY_MAX : BELTLESS_MAX);
      for (const group of ['inner-belt', 'outer-belt'] as const) {
        expect(count(group) > 0).toBe(beltOf(ws, group) !== undefined);
      }
      if (ws.belts.length === 0) continue;
      expect(Math.abs(count('comet') / total - 0.175)).toBeLessThan(0.075 + 0.5 / total);
      expect(count('stray')).toBe(Math.round(0.1 * (count('inner-belt') + count('stray'))));
    }
  });

  it('with no room for a belt, has at most 15, all comets and strays', () => {
    for (const ws of many(crowded)) {
      expect(ws.belts).toEqual([]);
      expect(ws.smallBodies.length).toBeGreaterThanOrEqual(SMALL_BODY_MIN);
      expect(ws.smallBodies.length).toBeLessThanOrEqual(BELTLESS_MAX);
      expect(new Set(ws.smallBodies.map((b) => b.group))).toEqual(new Set(['stray', 'comet']));
    }
  });
});

describe('sizes (S14-18)', () => {
  it('the number larger than r falls as r^−0.7, within the limits', () => {
    const rng = createRng('sizes');
    const radii = Array.from({ length: 20_000 }, () => drawRadius(rng, ...ASTEROID_RADIUS));
    expect(Math.min(...radii)).toBeGreaterThanOrEqual(5);
    expect(Math.max(...radii)).toBeLessThanOrEqual(700);
    const above = (r: number) => share(radii, (x) => x > r);
    // The law is cut off at 700 km.
    const law = (r: number) => (r / 5) ** -0.7 - 140 ** -0.7;
    expect(above(50) / above(10)).toBeCloseTo(law(50) / law(10), 1);
    expect(above(10)).toBeCloseTo(law(10) / law(5), 1);
  });

  it('comets are 1 to 20 km, and only other bodies can be dwarf planets, from 400 km', () => {
    for (const b of inGroup(runs, 'comet')) {
      expect(smallRadiusKm(b.mass)).toBeGreaterThan(COMET_RADIUS[0] * (1 - 1e-9));
      expect(smallRadiusKm(b.mass)).toBeLessThan(COMET_RADIUS[1] * (1 + 1e-9));
    }
    expect(smallBodyClass('inner-belt', DWARF_PLANET_RADIUS - 1)).toBe('asteroid');
    expect(smallBodyClass('outer-belt', DWARF_PLANET_RADIUS)).toBe('dwarf-planet');
    expect(smallBodyClass('stray', DWARF_PLANET_RADIUS)).toBe('dwarf-planet');
    expect(smallBodyClass('comet', DWARF_PLANET_RADIUS)).toBe('comet');
  });

  it('a large body too close to the star for a sphere of influence is made too light for one', () => {
    const makeUp = { iron: 0.3, rock: 0.7, water: 0, ices: 0, gas: 0 };
    const inBelt = massAt(makeUp, 200, 2, 1);
    expect(smallRadiusKm(inBelt)).toBeCloseTo(200, 6);
    const soiKm = laplaceSoiRadius(2, totalMass(inBelt), EARTH_MASSES_PER_SUN) * AU_KM;
    expect(soiKm).toBeGreaterThan(MIN_SOI_RADII * 200);
    const byTheStar = totalMass(massAt(makeUp, 200, 0.005, 1));
    expect((byTheStar * 5.972e24) / 1e19).toBeCloseTo(0.99, 2);
    // A small one is left alone.
    expect(massAt(makeUp, 20, 0.005, 1)).toEqual(massAt(makeUp, 20, 2, 1));
  });
});

describe('orbits (S14-19)', () => {
  it('belt bodies lie within the edges, with e around 0.1 and i around 6°, clear of the planets', () => {
    for (const ws of runs) {
      for (const b of ws.smallBodies) {
        if (b.group !== 'inner-belt' && b.group !== 'outer-belt') continue;
        const { inner, outer } = beltOf(ws, b.group)!;
        expect(b.a).toBeGreaterThanOrEqual(inner);
        expect(b.a).toBeLessThanOrEqual(outer);
        expect(b.e).toBeGreaterThanOrEqual(0);
        expect(b.e).toBeLessThanOrEqual(BELT_MAX_E);
        expect(b.i).toBeLessThanOrEqual(BELT_MAX_TILT);
        expect(near(b)).toBeGreaterThan(far(b.group === 'inner-belt' ? mars : neptune));
        if (b.group === 'inner-belt') expect(far(b)).toBeLessThan(near(jupiter));
      }
    }
    const belt = inGroup(runs, 'outer-belt');
    const mean = (f: (b: (typeof belt)[number]) => number) =>
      belt.reduce((sum, b) => sum + f(b), 0) / belt.length;
    expect(mean((b) => b.e)).toBeCloseTo(0.1, 1);
    expect((mean((b) => b.i) * 180) / Math.PI).toBeGreaterThan(5);
    expect((mean((b) => b.i) * 180) / Math.PI).toBeLessThan(8);
  });

  it('strays cross the planet inside the belt', () => {
    const strays = inGroup(
      runs.filter((ws) => beltOf(ws, 'inner-belt')),
      'stray',
    );
    expect(strays.length).toBeGreaterThan(100);
    for (const b of strays) {
      expect(near(b)).toBeLessThanOrEqual(near(mars) * (1 + 1e-9));
      expect(far(b)).toBeGreaterThan(far(mars));
      expect(b.e).toBeLessThanOrEqual(STRAY_MAX_E * (1 + 1e-9));
    }
    expect(share(strays, (b) => near(b) < near(earth))).toBeGreaterThan(0.3);
  });

  it('comets come in to 0.3 to 2 water lines and go out past the last planet if e allows', () => {
    const comets = inGroup(runs, 'comet');
    for (const b of comets) {
      expect(near(b) / line).toBeGreaterThanOrEqual(COMET_PERIAPSIS[0] * (1 - 1e-9));
      expect(near(b) / line).toBeLessThanOrEqual(COMET_PERIAPSIS[1] * (1 + 1e-9));
      expect(b.e).toBeLessThanOrEqual(COMET_MAX_E);
      if (b.e < COMET_MAX_E) expect(far(b)).toBeGreaterThan(far(neptune));
    }
    // One in five from any direction: only those are tilted past the others' limit.
    const steep = share(comets, (b) => b.i > COMET_MAX_TILT);
    const isotropicSteep = (1 + Math.cos(COMET_MAX_TILT)) / 2;
    expect(steep).toBeCloseTo(COMET_ANY_DIRECTION * isotropicSteep, 1);
    expect(comets.some((b) => b.i > Math.PI / 2)).toBe(true);
  });

  it('comets stay within e = 0.97 when the last planet is too far out for them', () => {
    const distant = settled([earth, { ...neptune, a: 400 }]);
    const comets = inGroup(many(distant).slice(0, 50), 'comet');
    expect(comets.length).toBeGreaterThan(100);
    for (const b of comets) expect(b.e).toBeCloseTo(COMET_MAX_E, 9);
  });
});

describe('make-up (S14-20)', () => {
  const icy = (b: { mass: WorkingBody['mass'] }) => b.mass.water > 0;

  it('follows the ice lines where the body formed: dry inside the water line, icy beyond', () => {
    for (const ws of runs) {
      for (const b of ws.smallBodies) {
        expect(icy(b), b.id).toBe(b.formedAt >= line);
        expect(b.mass.gas).toBe(0);
        if (fromInside(ws, b)) continue;
        if (b.group === 'inner-belt' || b.group === 'outer-belt') expect(b.formedAt).toBe(b.a);
      }
    }
    expect(inGroup(runs, 'comet').every(icy)).toBe(true);
    expect(runs.flatMap((ws) => native(ws, 'outer-belt')).every(icy)).toBe(true);
  });

  it('brings a tenth of belt bodies from the dry inner disk, formed early (step 7 of sprint 16)', () => {
    let belt = 0;
    let inside = 0;
    for (const ws of runs) {
      for (const b of ws.smallBodies) {
        const scattered = fromInside(ws, b);
        if (b.group === 'inner-belt' || b.group === 'outer-belt') belt++;
        else expect(scattered, b.id).toBe(false);
        if (!scattered) continue;
        inside++;
        expect(icy(b), b.id).toBe(false);
        expect(b.formedAt).toBeGreaterThanOrEqual(INNER_ORIGIN_FROM[0] * line);
        expect(b.formedAt).toBeLessThanOrEqual(INNER_ORIGIN_FROM[1] * line);
        expect(b.formedTime).toBeLessThanOrEqual(INNER_ORIGIN_BY);
        expect(ws.history[b.id]!.map((h) => h.event)).toEqual(['formed', 'scattered-out']);
      }
    }
    expect(inside / belt).toBeCloseTo(INNER_ORIGIN_SHARE, 1);
  });

  it('after a grand tack, half of the inner belt formed beyond the water line, wherever it is now', () => {
    const tacked = many({ ...solar, migration: 'grand-tack', migrationGiant: jupiter.id });
    const belt = tacked.flatMap((ws) => native(ws, 'inner-belt'));
    expect(share(belt, icy)).toBeCloseTo(IMPLANTED_CHANCE, 1);
    const close = belt.filter((b) => b.a < line);
    expect(share(close, icy)).toBeCloseTo(IMPLANTED_CHANCE, 1);
    for (const ws of tacked.slice(0, 50)) {
      for (const b of native(ws, 'inner-belt')) {
        const events = ws.history[b.id]!.map((h) => h.event);
        expect(events).toEqual(icy(b) ? ['formed', 'implanted'] : ['formed']);
      }
    }
  });
});

describe('the step', () => {
  it('changes nothing else, leaves its input alone, and repeats', () => {
    const copy = structuredClone(solar);
    const out = addSmallBodies(solar, createRng(1));
    expect(solar).toEqual(copy);
    expect(addSmallBodies(solar, createRng(1))).toEqual(out);
    expect(out.bodies).toBe(solar.bodies);
    for (const b of solar.bodies) expect(out.history[b.id]).toEqual(solar.history[b.id]);
  });

  it('numbers bodies in order of creation, each with a history, oldest first (S14-4)', () => {
    for (const ws of runs.slice(0, 50)) {
      const ids = ws.smallBodies.map((b) => b.id);
      const comets = inGroup([ws], 'comet').length;
      expect(ids).toEqual([
        ...Array.from({ length: ids.length - comets }, (_, k) => `gen-a${k + 1}`),
        ...Array.from({ length: comets }, (_, k) => `gen-c${k + 1}`),
      ]);
      for (const b of ws.smallBodies) {
        const history = ws.history[b.id]!;
        const times = history.map((h) => h.time);
        expect(times).toEqual([...times].sort((p, q) => p - q));
        expect(times.at(-1)!).toBeLessThanOrEqual(ws.star!.age);
        expect(history[0]).toMatchObject({ event: 'formed', time: b.formedTime });
        const scattered = b.group === 'stray' || b.group === 'comet';
        const last = scattered ? 'scattered' : fromInside(ws, b) ? 'scattered-out' : 'formed';
        expect(history.at(-1)!.event).toBe(last);
      }
    }
  });

  it('a body’s draws are its own: a change to one planet moves only what depends on it', () => {
    // With Neptune farther out the outer belt and comets change, but the inner belt is the same.
    for (const k of SEEDS.slice(0, 50)) {
      const full = addSmallBodies(solar, createRng(k));
      const moved = addSmallBodies(
        settled([earth, mars, jupiter, saturn, { ...neptune, a: 22 }]),
        createRng(k),
      );
      const inner = (ws: WorkingSystem) =>
        ws.smallBodies.filter((b) => b.group === 'inner-belt' || b.group === 'stray');
      expect(inner(moved)).toEqual(inner(full));
      expect(moved.smallBodies.map((b) => b.id)).toEqual(full.smallBodies.map((b) => b.id));
    }
  });

  it('needs the star and disk, and makes nothing without planets', () => {
    expect(() => addSmallBodies(emptyWorkingSystem('s'), createRng(1))).toThrow(/stages 1, 2/);
    expect(addSmallBodies(settled([]), createRng(1)).smallBodies).toEqual([]);
  });
});
