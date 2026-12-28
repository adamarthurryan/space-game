import { describe, expect, it } from 'vitest';
import { BACKGROUND } from '../../scenarios/data/background';
import { BELTS } from '../../scenarios/data/belts';
import type { BeltClass } from '../../../model/system/body';
import { emptyWorkingSystem } from '../generate';
import { bodyRate, rainAt, STEADY_RATE } from '../impactRate';
import { lateTrack, RGB_END } from '../lateStar';
import { KG_PER_EARTH_MASS, smallMassOf } from '../physical';
import { stageRng } from '../seed';
import { beltInnerLimit } from '../smallBodies';
import { EARTH_MASSES_PER_SUN } from '../spacing';
import type { BackgroundFacts, PlanetKind, WorkingBody, WorkingSystem } from '../types';
import {
  backgroundStep,
  drifterCount,
  flingingMass,
  rainToday,
  SOLAR_DRIFTERS,
  trojanCount,
  TROJAN_MAX_E,
} from './background';
import { DISK, SUN } from './testBodies';

const planet = (id: string, kind: PlanetKind, a: number, e: number, mass: number): WorkingBody => ({
  id,
  kind,
  mass: { iron: 0, rock: mass, water: 0, ices: 0, gas: 0 },
  a,
  e,
  i: 0,
  formedAt: a,
  formedTime: 1e6,
});

/** The Solar System's planets, belts and rate, as the generator would hold them. */
const solar = (patch: Partial<WorkingSystem> = {}): WorkingSystem => ({
  ...emptyWorkingSystem('sun'),
  star: { ...SUN, age: 4.57e9 },
  disk: DISK,
  bodies: [
    planet('mercury', 'rocky', 0.387, 0.206, 0.055),
    planet('venus', 'rocky', 0.723, 0.007, 0.815),
    planet('earth', 'rocky', 1, 0.017, 1),
    planet('mars', 'rocky', 1.524, 0.093, 0.107),
    planet('jupiter', 'gas-giant', 5.203, 0.048, 317.8),
    planet('saturn', 'gas-giant', 9.537, 0.054, 95.16),
    planet('uranus', 'ice-giant', 19.19, 0.047, 14.54),
    planet('neptune', 'ice-giant', 30.07, 0.009, 17.15),
  ],
  belts: BELTS.map(({ kind, inner, outer, e, i, mass, counts, largestRadius, composition }) => ({
    group: kind === 'asteroid' ? 'inner-belt' : 'outer-belt',
    inner,
    outer,
    population: {
      kind,
      eccentricity: e,
      inclination: i,
      mass: mass * KG_PER_EARTH_MASS,
      counts,
      largestRadius,
      composition,
    },
  })),
  impactRate: { leftovers: 1, asteroids: 1, comets: 1 },
  ...patch,
});
const run = (ws: WorkingSystem) => backgroundStep(ws, stageRng('sun', 'evolution')).background;
const group = (
  groups: readonly BackgroundFacts[],
  kind: BackgroundFacts['kind'],
  planetId?: string,
) => groups.find((g) => g.kind === kind && g.planetId === planetId);
const change = (ws: WorkingSystem, id: string, patch: Partial<WorkingBody>): WorkingSystem => ({
  ...ws,
  bodies: ws.bodies.map((b) => (b.id === id ? { ...b, ...patch } : b)),
});

describe('the real Solar System from the rules (step 16e of sprint 16c)', () => {
  const made = run(solar());
  const within3 = (rule: number, observed: number, what: string) => {
    expect(rule / observed, what).toBeGreaterThan(1 / 3);
    expect(rule / observed, what).toBeLessThan(3);
  };

  it('has the observed groups, and no others: Saturn and Uranus hold no Trojans', () => {
    expect(made.map((g) => [g.kind, g.planetId])).toEqual(
      BACKGROUND.map((g) => [g.kind, g.planetId]),
    );
  });

  it('is within a factor of 3 of each observed figure', () => {
    for (const real of BACKGROUND) {
      const g = group(made, real.kind, real.planetId)!;
      within3(g.counts.over1km, real.counts.over1km, `${real.id} over 1 km`);
      // One body, Ganymed or Hektor, isn't a number to compare with.
      for (const size of ['over10km', 'over100km'] as const) {
        if (real.counts[size] > 1) within3(g.counts[size], real.counts[size], `${real.id} ${size}`);
      }
      if (real.kind !== 'drifters') {
        within3(g.mass / KG_PER_EARTH_MASS, real.mass, `${real.id} mass`);
        within3(g.largestRadius, real.largestRadius, `${real.id} largest`);
      }
      if (real.amongPlanets) within3(g.amongPlanets!, real.amongPlanets, 'Centaurs');
    }
    const { metal } = group(made, 'drifters')!.composition;
    within3(metal, BACKGROUND[0]!.composition.metal, 'metal near Earth');
    // About 1 in 500 Trojans: none known, of some hundred with spectra.
    expect(group(made, 'trojans', 'jupiter')!.composition).toMatchObject({ metal: 0.002, icy: 0 });
    expect(group(made, 'trojans', 'neptune')!.composition.icy).toBeCloseTo(0.96, 9);
  });

  it('changes nothing else, and is the same each time', () => {
    const before = solar();
    const after = backgroundStep(before, stageRng('sun', 'evolution'));
    expect({ ...after, background: [] }).toEqual(before);
    expect(after.background).toEqual(made);
    expect(
      backgroundStep(solar({ impactRate: undefined! }), stageRng('sun', 'evolution')).background,
    ).toEqual([]);
  });
});

describe('drifters', () => {
  it('come from the rain that makes the inner planets’ craters, all of it', () => {
    const rate = {
      leftovers: 1.4,
      asteroids: 3,
      comets: 0.5,
      spike: { time: 9e8, craters: 0.02 },
    };
    const target = { a: 1, escapeSpeed: 11.2, gravity: 1 };
    for (const age of [2e8, 1e9, 1.4e9, 6e9]) {
      const parts = rainToday(rate, age);
      const whole = rainAt(bodyRate(rate, target, 1, true), age) / STEADY_RATE;
      expect(parts.leftovers + parts.asteroids + parts.comets).toBeCloseTo(whole, 9);
    }
  });

  it('go with the rain, and fall where the inner region is small', () => {
    expect(drifterCount(1, 3.3, 1)).toBeCloseTo(SOLAR_DRIFTERS, 9);
    expect(SOLAR_DRIFTERS).toBeGreaterThan(150);
    expect(SOLAR_DRIFTERS).toBeLessThan(210);
    expect(drifterCount(4, 3.3, 1)).toBeCloseTo(4 * SOLAR_DRIFTERS, 6);
    expect(drifterCount(1, 0.33, 1)).toBeCloseTo(SOLAR_DRIFTERS / 10 ** 3.5, 6);
  });

  it('are few and icy without a belt, many and stony round a young star', () => {
    const rate = { leftovers: 1, asteroids: 0, comets: 1 };
    const beltless = group(run(solar({ belts: [], impactRate: rate })), 'drifters')!;
    expect(beltless.counts.over1km).toBeLessThan(40);
    expect(beltless.counts.over1km).toBeGreaterThan(5);
    expect(beltless.composition.icy).toBeGreaterThan(0.9);
    const young = solar({ star: { ...SUN, age: 5e8 } });
    const many = group(run(young), 'drifters')!;
    expect(many.counts.over1km).toBeGreaterThan(1e4);
    expect(many.composition.stony).toBeGreaterThan(0.9);
    // However many, none is larger than Ceres.
    const heavy = { leftovers: 30, asteroids: 1, comets: 1 };
    const newborn = group(
      run({ ...solar({ impactRate: heavy }), star: { ...SUN, age: 1e8 } }),
      'drifters',
    )!;
    expect(newborn.largestRadius).toBeCloseTo(470, 6);
    expect(newborn.counts.over100km).toBeGreaterThan(10);
  });

  it('hold at least the named strays, of their kinds', () => {
    const stray = (id: string, brokenCore: boolean) => ({
      id,
      group: 'stray' as const,
      mass: smallMassOf({ iron: 0.3, rock: 0.7, water: 0, ices: 0, gas: 0 }, 20),
      a: 1.5,
      e: 0.5,
      i: 0,
      formedAt: 1.5,
      formedTime: 1e6,
      ...(brokenCore ? { brokenCore } : {}),
    });
    const ws = solar({
      belts: [],
      impactRate: { leftovers: 1, asteroids: 0, comets: 0 },
      smallBodies: [stray('gen-a1', false), stray('gen-a2', true)],
    });
    const [g, ...others] = run(ws);
    expect(others).toEqual([]);
    expect(g).toMatchObject({
      kind: 'drifters',
      counts: { over1km: 2, over10km: 2, over100km: 0 },
      composition: { stony: 0.5, carbonaceous: 0, metal: 0.5, icy: 0 },
    });
    expect(g!.largestRadius).toBeCloseTo(20, 6);
  });
});

describe('Trojans', () => {
  const has = (ws: WorkingSystem, id: string) => group(run(ws), 'trojans', id) !== undefined;

  it('go with the debris, the giant’s mass and its period', () => {
    const jupiter = trojanCount(1, 9.55e-4, 5.2, 1);
    expect(jupiter).toBeCloseTo(25, 6);
    expect(trojanCount(2, 9.55e-4, 5.2, 1)).toBeCloseTo(50, 6);
    expect(trojanCount(1, 4 * 9.55e-4, 5.2, 1)).toBeCloseTo(50, 6);
    expect(trojanCount(1, 9.55e-4, 4 * 5.2, 1)).toBeCloseTo(200, 6);
    expect(run(solar({ impactRate: { leftovers: 1, asteroids: 1, comets: 0 } }))).toHaveLength(1);
  });

  it('only of a giant light, round and far enough from its star, with a side free of others', () => {
    const ws = solar();
    expect(has(ws, 'jupiter')).toBe(true);
    expect(has(change(ws, 'jupiter', { e: TROJAN_MAX_E }), 'jupiter')).toBe(false);
    const heavy = { iron: 0, rock: 0.041 * EARTH_MASSES_PER_SUN, water: 0, ices: 0, gas: 0 };
    expect(has(change(ws, 'jupiter', { mass: heavy }), 'jupiter')).toBe(false);
    // A giant that moved in beside its star, where a swarm wears away.
    const hot = {
      ...ws,
      bodies: [planet('hot', 'gas-giant', 0.05, 0, 300), ...ws.bodies.slice(5)],
    };
    expect(0.05).toBeLessThan(beltInnerLimit(ws.star!));
    expect(has(hot, 'hot')).toBe(false);
    // Saturn keeps its own once Uranus is gone, or Jupiter far enough.
    expect(has(ws, 'saturn')).toBe(false);
    expect(has({ ...ws, bodies: ws.bodies.filter((b) => b.id !== 'uranus') }, 'saturn')).toBe(true);
    expect(has(change(ws, 'jupiter', { a: 4.5 }), 'saturn')).toBe(true);
  });

  it('lose their ices to a red giant', () => {
    const star = { ...SUN, late: lateTrack(SUN, RGB_END) };
    const at = (s: WorkingSystem['star']) =>
      group(run(solar({ star: s!, bodies: solar().bodies.slice(-1) })), 'trojans', 'neptune')!;
    const icy = (s: WorkingSystem['star']) => at(s).composition.icy;
    expect(icy(SUN)).toBeGreaterThan(0.9);
    expect(icy(star)).toBe(0);
  });
});

describe('scattered bodies', () => {
  it('need a planet that flings bodies away: the Sun’s giants, not its rocky planets', () => {
    for (const b of solar().bodies) {
      const mass = b.mass.rock;
      expect(mass >= flingingMass(b.a, 1, 4.57e9), b.id).toBe(b.a > 5);
    }
    const rocky = solar({ bodies: solar().bodies.slice(0, 4) });
    expect(group(run(rocky), 'scattered')).toBeUndefined();
  });

  it('stay within a companion’s stable zone, from the innermost giant out', () => {
    const wide = group(run(solar()), 'scattered')!;
    expect(wide.inner).toBeCloseTo(5.203, 9);
    expect(wide.outer).toBeCloseTo(200, 0);
    const companion = { stableLimit: 60, a: 300, e: 0.2, mass: 0.5 } as NonNullable<
      typeof SUN.companion
    >;
    const cut = group(run(solar({ star: { ...SUN, companion } })), 'scattered')!;
    expect(cut.outer).toBeLessThanOrEqual(60);
  });

  it('every mix adds up to 1', () => {
    for (const g of run(solar())) {
      const sum = (Object.keys(g.composition) as BeltClass[]).reduce(
        (t, cls) => t + g.composition[cls],
        0,
      );
      expect(sum).toBeCloseTo(1, 12);
    }
  });
});
