import { describe, expect, it } from 'vitest';
import { createRng } from '../../../foundation/math/rng';
import { MAX_CRATER_RADII } from '../../../model/system/body';
import {
  BASIN_KM,
  bodyRate,
  cratersBetween,
  CRUST_DELAY,
  drawBasins,
  hitSpeed,
  widestCrater,
  type Target,
} from '../impactRate';
import { EARTH_RADIUS_KM } from '../physical';
import type { StarFacts, SystemRate } from '../../../model/system/record';
import {
  airShield,
  bombardment,
  CRATER_CAP,
  crateringLevel,
  crateringOf,
  impactHeat,
  isHeavilyBombarded,
  MELT_ICE,
} from './craters';
import { presentDay } from './presentDay';
import { RULES } from './rules/index';
import { EARTH, evolveMade, fixedOf, MARS, MOON, SUN, type Made } from './testBodies';
import { VOLCANIC_HEAT } from './processes';
import { bulkOf, E_DAMP_TIME, startingValues } from './state';
import { ongoingOf } from './traits';

const SUN_RATE: SystemRate = { leftovers: 1, asteroids: 1, comets: 1 };
const SEEDS = Array.from({ length: 40 }, (_, k) => k);

/** `made` with the bombardment stage 5 would give it at the Sun's rate, its crust set at `from`. */
function struck(made: Made, from: number, seed: number, star: StarFacts = SUN): Made {
  const f = fixedOf(made);
  const target: Target = { ...f, orbitSpeed: made.orbitSpeed };
  const rate = bodyRate(SUN_RATE, target, star.mass, made.a < 3);
  const radius = f.radius * EARTH_RADIUS_KM;
  const widest = widestCrater(target, radius, star.mass);
  const d = drawBasins(createRng(seed), rate, radius, widest, from, star.age);
  return {
    ...made,
    impacts: d.largest,
    bombarded: {
      rate,
      from,
      basins: d.count,
      speed: hitSpeed(target, star.mass),
      starMass: star.mass,
      widest,
    },
  };
}
const today = (made: Made, seed: number, star: StarFacts = SUN) => {
  const { values, fixed, contexts } = evolveMade(made, { rules: RULES, seed: `${seed}`, star });
  return { values, fixed, contexts, world: presentDay(values, fixed, star.age) };
};
const median = (xs: number[]) => [...xs].sort((p, q) => p - q)[Math.floor(xs.length / 2)]!;

/** The Moon settled about 50 Myr after the collapse; Mercury with the other planets. */
const REAL_MOON: Made = { ...MOON, formedTime: 5e7, orbitSpeed: 1.02 };
const MERCURY: Made = { mass: 0.0553, radius: 0.383, a: 0.387, iron: 0.7 };

describe('analogues (S16c-37 to S16c-39)', () => {
  const moons = SEEDS.map((k) => today(struck(REAL_MOON, 5e7 + CRUST_DELAY, k), k).world);

  it('a Moon has 40 to 50 basins, some flooded, and highlands saturated with craters', () => {
    const found = moons.map((w) => w.cratering!);
    expect(found.every((c) => c.level === 'saturated')).toBe(true);
    expect(median(found.map((c) => c.basins))).toBeGreaterThanOrEqual(40);
    expect(median(found.map((c) => c.basins))).toBeLessThanOrEqual(50);
    // Lava ran on it long after they formed, and still didn't bury them.
    for (const w of moons) expect(w.surfaceAge).toBeLessThan(4e9);
    const flooded = median(found.map((c) => c.flooded / c.basins));
    expect(flooded).toBeGreaterThan(0.03);
    expect(flooded).toBeLessThan(0.3);
  });

  it('a Mercury has its own: more in all, and more of them flooded', () => {
    const found = SEEDS.map((k) => today(struck(MERCURY, 5e6 + CRUST_DELAY, k), k).world);
    const basins = median(found.map((w) => w.cratering!.basins));
    // 46 found with certainty (Fassett et al. 2012), on a surface remade later than the model's.
    expect(basins).toBeGreaterThan(46);
    expect(basins).toBeLessThan(160);
    const share = (ws: typeof found) =>
      median(ws.map((w) => w.cratering!.flooded / w.cratering!.basins));
    expect(share(found)).toBeGreaterThan(share(moons));
  });

  it('an Earth with plates, its surface renewed today, has none', () => {
    const plates = SEEDS.map((k) => today(struck(EARTH, 3e8, k), k)).filter(
      (r) => r.values.tectonics === 'plate',
    );
    expect(plates.length).toBeGreaterThan(5);
    for (const { world } of plates) {
      expect(world.surfaceAge).toBe(0);
      expect(world.cratering).toEqual({
        level: 'light',
        density: 0,
        basins: 0,
        flooded: 0,
        dated: [],
        lavaCover: 0,
      });
    }
  });

  it('a Mars worn by water keeps its basins and few small craters, and a deep sea hides them', () => {
    for (const k of SEEDS.slice(0, 10)) {
      const { values, fixed, world } = today(struck(MARS, 5e6 + CRUST_DELAY, k), k);
      expect(values.wetYears).toBeGreaterThan(1e8);
      expect(world.cratering!.level).toBe('light');
      expect(world.cratering!.basins).toBeGreaterThan(20);
      // Hellas is 2 300 km wide; its date is from before the water went.
      expect(world.cratering!.largestBasin!).toBeGreaterThan(1000);
      expect(values.clearedAt).toBe(fixed.formedTime);
      const drowned = { ...values, waterState: 'liquid' as const, water: 5 };
      expect(crateringOf(drowned, fixed, SUN.age)!.basins).toBe(0);
    }
  });

  it('a Callisto keeps the few basins that fell since its ice came to rest, a Europa none', () => {
    const icy = (mass: number, radius: number, water: number, tidalHeat: number): Made => ({
      mass,
      radius,
      a: 5.2,
      water,
      iron: 0.2,
      role: 'moon',
      formedTime: 4e6,
      orbitSpeed: 8.2,
      tidalHeat,
    });
    const callisto = today(struck(icy(0.018, 0.378, 0.45, 0), 4e6, 1), 1).world.cratering!;
    expect(callisto.basins).toBeGreaterThanOrEqual(1);
    expect(callisto.basins).toBeLessThan(10);
    const europa = today(struck(icy(0.008, 0.245, 0.08, 0.19), 4e6, 1), 1).world.cratering!;
    expect(europa.basins).toBe(0);
  });

  it('heavy bombardment is going on in a system of 0.3 Gyr, and not in one of 4.6', () => {
    const young: StarFacts = { ...SUN, age: 3e8 };
    for (const [star, on] of [
      [young, true],
      [SUN, false],
    ] as const) {
      const { values, fixed } = today(struck(REAL_MOON, 5e7 + CRUST_DELAY, 1, star), 1, star);
      expect(isHeavilyBombarded(fixed, star.age)).toBe(on);
      expect(ongoingOf(values, fixed, undefined, star.age).includes('heavy-bombardment')).toBe(on);
    }
  });
});

describe('basins on a body that lost its ice (S16d-7)', () => {
  /** Half ice, and all of it gone: a body about half as wide. */
  const icy: Made = { mass: 0.001, radius: 0.13, a: 3, water: 0.5, role: 'moon' };
  const made = SEEDS.map((k) => struck(icy, 5e6, k));
  const values = (m: Made) => {
    const f = fixedOf(m);
    // Bare since it formed, and as cratered as its rate says.
    const all = cratersBetween(m.bombarded!.rate, 5e6, SUN.age);
    const s = { ...startingValues(f, SUN), clearedAt: 0, shownCraters: all, bareCraters: all };
    return { f, s, bare: { ...s, water: 0, lost: { water: f.ingredients.water } } };
  };

  it('are as drawn while it is whole, and no wider than the cap once it has shrunk', () => {
    let over = 0;
    for (const m of made) {
      const { f, s, bare } = values(m);
      const whole = crateringOf(s, f, SUN.age)!;
      const drawn = m.impacts!.map((i) => i.craterKm).sort((p, q) => q - p);
      expect(whole.dated.map((b) => b.diameter)).toEqual(drawn);
      const small = bulkOf(f, bare);
      expect(small.radius).toBeLessThan(0.8 * f.radius);
      const shrunk = crateringOf(bare, small, SUN.age)!;
      const cap = MAX_CRATER_RADII * small.radius * EARTH_RADIUS_KM;
      if (drawn[0]! > cap) over++;
      expect(shrunk.largestBasin!).toBeLessThanOrEqual(cap);
      expect(shrunk.dated).toHaveLength(drawn.length);
      // The law's own order and least size, not all pressed to the cap.
      const sizes = shrunk.dated.map((b) => b.diameter);
      expect(new Set(sizes).size).toBe(sizes.length);
      expect(sizes).toEqual([...sizes].sort((p, q) => q - p));
      expect(sizes.at(-1)!).toBeGreaterThanOrEqual(BASIN_KM);
    }
    // The cap binds on some: what was drawn is over it.
    expect(over).toBeGreaterThan(0);
  });

  it('the oldest are the flooded ones, as many as lava’s share, which is its cover (S16d-15)', () => {
    const { f, s } = values(made[0]!);
    const at = (share: number) =>
      crateringOf({ ...s, bareCraters: (1 - share) * s.shownCraters }, f, SUN.age)!;
    const flooded = (share: number) =>
      [...at(share).dated].sort((p, q) => q.age - p.age).map((b) => b.flooded);
    expect(at(0.4).lavaCover).toBeCloseTo(0.4, 12);
    expect(flooded(0)).toEqual([false, false, false]);
    expect(flooded(0.4)).toEqual([true, false, false]);
    expect(flooded(0.6)).toEqual([true, true, false]);
    expect(flooded(1)).toEqual([true, true, true]);
  });
});

describe('gathering and losing craters', () => {
  /** A small cold rock with nothing to renew it. */
  const ROCK: Made = { mass: 1e-4, radius: 0.05, a: 2, role: 'moon', formedTime: 4e9 };

  it('an untouched surface has those the rate gives since its crust set, whatever the steps', () => {
    const { values, fixed } = today(struck(ROCK, 4.1e9, 1), 1);
    const b = fixed.bombarded!;
    expect(values.craters / cratersBetween(b.rate, 4.1e9, SUN.age)).toBeCloseTo(1, 9);
  });

  it('a renewed surface starts at 0, from the date inside the step', () => {
    const icy: Made = {
      mass: 0.018,
      radius: 0.378,
      a: 5.2,
      water: 0.45,
      iron: 0.2,
      role: 'moon',
      formedTime: 4e6,
      orbitSpeed: 8.2,
    };
    const { values, fixed, contexts } = today(struck(icy, 4e6, 1), 1);
    // Its ice stopped flowing between two steps, and it has the craters since that very date.
    expect(contexts.some((c) => c.time === values.renewedAt)).toBe(false);
    expect(values.clearedAt).toBe(values.renewedAt);
    const since = cratersBetween(fixed.bombarded!.rate, values.renewedAt, SUN.age);
    expect(values.craters / Math.min(CRATER_CAP, since)).toBeCloseTo(1, 9);
    expect(values.craters).toBeLessThan(CRATER_CAP);
  });

  it('while something renews it all, a surface has none', () => {
    const f = fixedOf(struck(MARS, 1e7, 1));
    const s = { ...startingValues(f, SUN), craters: 0.1, tectonics: 'plate' as const };
    const c = { ...today(MARS, 1).contexts.at(-1)! };
    expect(bombardment(s, f, c)!.set).toMatchObject({ craters: 0, clearedAt: c.time });
  });

  it('an Io has none while its tides last, and those since they faded after', () => {
    const io: Made = { mass: 0.015, radius: 0.286, a: 5.2, role: 'moon', orbitSpeed: 17.3 };
    const chained = (brokenAt?: number): Made => ({
      ...struck({ ...io, tidalHeat: 1 }, 1e8, 1),
      chain: { freeHeat: 0, ...(brokenAt !== undefined ? { brokenAt } : {}) },
    });
    const now = today(chained(), 1);
    expect(now.values.craters).toBe(0);
    expect(now.world.cratering!.basins).toBe(0);
    // Broken 2.05 Gyr in: 1 fell under 0.3 of Earth's heat at a date between two steps.
    const { values, contexts } = today(chained(2.05e9), 1);
    expect(values.clearedAt).toBeGreaterThan(2.05e9);
    expect(values.clearedAt).toBeCloseTo(2.05e9 + E_DAMP_TIME * Math.log(1 / VOLCANIC_HEAT), -3);
    expect(contexts.some((c) => c.time === values.clearedAt)).toBe(false);
    expect(values.craters).toBeGreaterThan(0);
  });

  it('lava buries them bit by bit, floods basins before it hides them, and none without a rate', () => {
    const f = fixedOf(struck({ ...EARTH, a: 0.72 }, 1.8e8, 1));
    const c = today(EARTH, 1).contexts.at(-1)!;
    const s = {
      ...startingValues(f, SUN),
      volcanic: true,
      melt: 'full' as const,
      heat: 0.8,
      water: 0,
      surfaceTemperature: 700,
      craters: 0.1,
      shownCraters: 0.1,
      bareCraters: 0.1,
    };
    const set = bombardment(s, f, c)!.set!;
    expect(set.craters!).toBeLessThan(0.1);
    expect(set.bareCraters!).toBeLessThan(set.shownCraters!);
    expect(bombardment(s, fixedOf(EARTH), c)).toBeUndefined();
  });

  it('thick air stops the small ones, and thin air none', () => {
    expect(airShield(0, 1)).toBe(1);
    expect(airShield(0.006, 0.38)).toBe(1);
    expect(airShield(1, 1)).toBe(1);
    // Venus: 92 bar.
    expect(airShield(92, 0.9)).toBeLessThan(0.05);
    expect(airShield(92, 0.9)).toBeGreaterThan(0.005);
    const f = fixedOf(struck(ROCK, 4e9, 1));
    const c = today(ROCK, 1).contexts.at(-1)!;
    const bare = startingValues(f, SUN);
    const airy = { ...bare, air: { 'carbon-dioxide': 90 } };
    expect(bombardment(airy, f, c)!.set!.craters!).toBeLessThan(
      bombardment(bare, f, c)!.set!.craters!,
    );
  });

  it('levels follow the Moon’s eras', () => {
    expect([1e-3, 0.01, 0.05, 0.12, CRATER_CAP].map(crateringLevel)).toEqual([
      'light',
      'moderate',
      'heavy',
      'saturated',
      'saturated',
    ]);
  });

  it('a body with no surface has none', () => {
    const giant = fixedOf(struck({ ...EARTH, envelope: 0.05 }, 1e8, 1));
    const s = startingValues(giant, SUN);
    expect(crateringOf({ ...s, envelope: 0.05 }, giant, SUN.age)).toBeUndefined();
  });

  it('a Rheasilvia or an Odysseus doesn’t melt its world (S16c-38)', () => {
    const tethys = fixedOf({ mass: 1.03e-4, radius: 0.083, a: 9.5, water: 0.9, orbitSpeed: 11.3 });
    expect(impactHeat(tethys, 445, 1)).toBeLessThan(MELT_ICE / 3);
  });
});
