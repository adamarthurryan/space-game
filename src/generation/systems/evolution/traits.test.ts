import { describe, expect, it } from 'vitest';
import { createRng, type Rng } from '../../../foundation/math/rng';
import { DEG } from '../../../foundation/math/units';
import { WORLD_TRAITS, type BodyId, type OngoingProcess } from '../../../model/system/body';
import { emptyWorkingSystem } from '../generate';
import type { WorkingMoon } from '../types';
import { stepContexts } from './evolve';
import { presentDay } from './presentDay';
import {
  ALBEDO_BY_SURFACE,
  albedoOf,
  DARK_LEADING_ALBEDO,
  iceAlbedo,
  ICE_RENEW_HEAT,
  interiorHeat,
  OCEAN_WORLD_DEPTH,
  OLD_ICE_AGE,
  resurfacing,
  WEATHERING_AIR,
} from './processes';
import { IMPACT_RULES } from './rules/impacts';
import type { BodyStateValues } from '../../../model/system/record';
import { coatingOf, MAGNETOSPHERE_RADII, startingValues, type BodyFixed } from './state';
import { DISK, EARTH, evolveMade, fixedOf, SUN, TITAN, type Made } from './testBodies';
import {
  dutyCycleDraws,
  SEASONS_E,
  traitsOf,
  traitStep,
  worldAlone,
  type SteppedFacts,
} from './traits';

const contexts = stepContexts(SUN, { disk: DISK });
const last = contexts.at(-1)!;

/** A moon of `planetId` at `a` AU, round (so locked if captured too). */
const moon = (
  id: string,
  origin: WorkingMoon['origin'],
  a: number,
  e = origin === 'capture' ? 0.3 : 0,
): WorkingMoon => ({
  id: id as BodyId,
  planetId: 'gen-p1' as BodyId,
  origin,
  mass: { iron: 0, rock: 1e-3, water: 1e-3, ices: 0, gas: 0 },
  a,
  e,
  i: 0,
  plane: 'equator',
  formedAt: 5,
  formedTime: 3e6,
});

/** An icy moon of Europa's size and make-up, as a hand-made body. */
const ICY: Made = { mass: 0.008, radius: 0.245, a: 5.2, water: 0.08, iron: 0.2, role: 'moon' };

/** Frozen, layered and airless at the star's age, renewed at `renewedAt`. */
function frozen(f: BodyFixed, renewedAt: number, more: Partial<BodyStateValues> = {}) {
  return {
    ...startingValues(f, SUN),
    waterState: 'ice' as const,
    surfaceTemperature: 100,
    layering: 'layered' as const,
    renewedAt,
    ...more,
  };
}

describe('coatings (S16c-17)', () => {
  const giant = { kind: 'gas-giant' as const };
  it('a locked moon inside a captured moon’s orbit is dark-leading, unless another locked moon is between', () => {
    const inner = moon('gen-p1-m1', 'disk', 0.002);
    const middle = moon('gen-p1-m2', 'disk', 0.005);
    const captured = moon('gen-p1-m3', 'capture', 0.05);
    const ws = { moons: [inner, middle, captured] };
    expect(coatingOf(ws, middle, giant, 60)).toEqual({ leading: true });
    expect(coatingOf(ws, inner, giant, 60)).toBeUndefined();
    expect(coatingOf({ moons: [inner, captured] }, inner, giant, 60)).toEqual({ leading: true });
    // The captured moon itself, not locked, has none.
    expect(coatingOf(ws, captured, giant, 10)).toBeUndefined();
  });

  it('dark-trailing only inside `MAGNETOSPHERE_RADII` of a gas giant', () => {
    const m = moon('gen-p1-m1', 'disk', 0.002);
    const ws = { moons: [m] };
    expect(coatingOf(ws, m, giant, MAGNETOSPHERE_RADII - 1)).toEqual({ trailing: true });
    expect(coatingOf(ws, m, giant, MAGNETOSPHERE_RADII + 1)).toBeUndefined();
    expect(coatingOf(ws, m, { kind: 'ice-giant' }, 10)).toBeUndefined();
  });

  it('dust on the leading side darkens the albedo; the traits show where no haze hides them', () => {
    const plain = fixedOf(ICY);
    const coated: BodyFixed = { ...plain, coating: { leading: true, trailing: true } };
    const s = frozen(plain, 0);
    expect(albedoOf(s, coated, 0)).toBeCloseTo(albedoOf(s, plain, 0) - DARK_LEADING_ALBEDO, 12);
    expect(worldAlone(s, coated, SUN.age).traits).toEqual([
      'layered',
      'dark-leading',
      'dark-trailing',
    ]);
    const hazy = { ...s, airless: false, air: { nitrogen: 1, methane: 0.05 } };
    expect(albedoOf(hazy, coated, 1.05)).toBe(albedoOf(hazy, plain, 1.05));
    expect(worldAlone(hazy, coated, SUN.age).traits).toEqual(['layered', 'hazy']);
  });

  it('the moon outside a volcanic one is sulfur-stained; others aren’t', () => {
    const ids = ['gen-p1-m1', 'gen-p1-m2', 'gen-p1-m3'] as BodyId[];
    const moons = ids.map((id, k) => moon(id, 'disk', 0.002 * (k + 1)));
    const f = fixedOf(ICY);
    const s = frozen(f, 0);
    const world = presentDay(s, f, SUN.age);
    const ws = {
      ...emptyWorkingSystem('coatings'),
      star: SUN,
      moons,
      states: Object.fromEntries(ids.map((id) => [id, s])),
      worlds: {
        [ids[0]!]: { ...world, volcanic: true },
        [ids[1]!]: world,
        [ids[2]!]: world,
      },
    };
    const bodies = new Map<BodyId, SteppedFacts>(ids.map((id) => [id, { fixed: f }]));
    const out = traitStep(ws, bodies);
    expect(out.worlds[ids[0]!]!.traits).toEqual(['layered']);
    expect(out.worlds[ids[1]!]!.traits).toEqual(['layered', 'sulfur-stained']);
    expect(out.worlds[ids[2]!]!.traits).toEqual(['layered']);
    // Nothing but the worlds' traits and processes changes.
    expect({ ...out, worlds: ws.worlds }).toEqual(ws);
  });
});

describe('layering traits (S16c-47)', () => {
  const f = fixedOf(ICY);
  const s = frozen(f, 0);

  it('none on a body stripped to rock, though it keeps `ice-stripped`', () => {
    const bare = { ...f.ingredients, water: 0, ices: 0 };
    const rock: BodyFixed = { ...f, ingredients: bare, icy: false, joined: f };
    const stripped = {
      ...s,
      water: 0,
      waterState: 'none' as const,
      lost: { water: f.ingredients.water },
    };
    expect(traitsOf(stripped, rock, presentDay(stripped, rock, SUN.age), SUN.age)).toEqual([
      'ice-stripped',
    ]);
    // Still icy, it keeps both.
    const half = { ...s, lost: { water: f.ingredients.water * 0.6 } };
    expect(traitsOf(half, f, presentDay(half, f, SUN.age), SUN.age)).toEqual([
      'layered',
      'ice-stripped',
    ]);
  });

  it('none under an envelope', () => {
    const under = { ...s, envelope: 0.01 };
    const traits = traitsOf(under, f, presentDay(under, f, SUN.age), SUN.age);
    expect(traits.filter((t) => t.includes('layered'))).toEqual([]);
  });
});

describe('surface age (S16c-18)', () => {
  const f = fixedOf({ ...ICY, water: 0 });
  const icy = fixedOf(ICY);
  const start = { ...startingValues(f, SUN), heat: 0, renewedAt: 0 };
  const renewed = (s: BodyStateValues, fixed = f) => resurfacing(s, fixed, last)?.set?.renewedAt;

  it('each renewal resets it to the step’s time', () => {
    expect(renewed(start)).toBeUndefined();
    expect(renewed({ ...start, volcanic: true })).toBe(last.time);
    expect(renewed({ ...start, tectonics: 'plate' })).toBe(last.time);
    expect(renewed({ ...start, surfaceTemperature: 2000 })).toBe(last.time);
    const sea = { ...start, water: 1, waterState: 'liquid' as const, airless: false };
    expect(renewed({ ...sea, air: { nitrogen: WEATHERING_AIR } })).toBe(last.time);
    // A shallow sea needs air to weather the land; an ocean world's surface is its sea (S16c-47).
    const thin = { ...sea, air: { nitrogen: WEATHERING_AIR / 2 } };
    const oceans = (km: number) => (km / 2.745) * f.radius ** 2;
    expect(renewed({ ...thin, water: oceans(OCEAN_WORLD_DEPTH * 0.99) })).toBeUndefined();
    const deep = { ...thin, water: oceans(OCEAN_WORLD_DEPTH * 1.01) };
    expect(renewed(deep)).toBe(last.time);
    const world = presentDay({ ...deep, renewedAt: last.time }, f, SUN.age);
    expect(world).toMatchObject({ surface: 'ocean', surfaceAge: 0 });
    const ice = frozen(icy, 0);
    expect(renewed({ ...ice, heat: ICE_RENEW_HEAT }, icy)).toBe(last.time);
    expect(renewed({ ...ice, heat: ICE_RENEW_HEAT / 2 }, icy)).toBeUndefined();
  });

  it('a renewal by heat that ends inside a step is dated where the heat passed under its level', () => {
    const fixed = fixedOf({ ...ICY, tidalHeat: 0 });
    // The step in which its rock's heat passes under `ICE_RENEW_HEAT`.
    const k = contexts.findIndex(
      (c) =>
        interiorHeat(fixed, c.time - c.dt) >= ICE_RENEW_HEAT &&
        interiorHeat(fixed, c.time) < ICE_RENEW_HEAT,
    );
    const c = contexts[k]!;
    const s = frozen(fixed, c.time - c.dt, { heat: interiorHeat(fixed, c.time) });
    const at = resurfacing(s, fixed, c)!.set!.renewedAt!;
    expect(at).toBeGreaterThan(c.time - c.dt);
    expect(at).toBeLessThan(c.time);
    expect(interiorHeat(fixed, at)).toBeCloseTo(ICE_RENEW_HEAT, 6);
  });

  it('an impact that melts the body through renews it at its date', () => {
    const rule = IMPACT_RULES[0]!;
    const impacts = [
      { time: 2e9, craterKm: 2500 },
      { time: 3e9, craterKm: 10 },
    ];
    // Four radii wide, on a moon deep in its giant's pull: more than stage 5 makes.
    const fixed = fixedOf({ ...ICY, radius: 0.1, orbitSpeed: 25, impacts });
    const s = frozen(fixed, 0);
    expect(rule.effect(s, fixed, last, createRng('x'))).toMatchObject({ renewedAt: 2e9 });
    // A small crater renews nothing; nor does one older than the last renewal.
    expect(
      rule.effect({ ...s, impactsApplied: 1 }, fixed, last, createRng('x')),
    ).not.toHaveProperty('renewedAt');
    expect(rule.effect({ ...s, renewedAt: 2.5e9 }, fixed, last, createRng('x'))).not.toHaveProperty(
      'renewedAt',
    );
  });

  it('an untouched body’s surface is as old as the body', () => {
    // A small, cold, airless rock: no volcanoes, plates, ice or weather.
    const made: Made = { mass: 1e-5, radius: 0.02, a: 5, role: 'moon', formedTime: 3e6 };
    const r = evolveMade(made);
    expect(r.values.renewedAt).toBe(3e6);
    expect(presentDay(r.values, r.fixed, SUN.age).surfaceAge).toBe(SUN.age - 3e6);
  });

  it('frozen ice is `icy` when younger than `OLD_ICE_AGE`, `cratered-ice` from it on', () => {
    const young = presentDay(frozen(icy, SUN.age - OLD_ICE_AGE + 1), icy, SUN.age);
    expect(young.surface).toBe('icy');
    expect(young.surfaceAge).toBe(OLD_ICE_AGE - 1);
    const old = presentDay(frozen(icy, SUN.age - OLD_ICE_AGE), icy, SUN.age);
    expect(old.surface).toBe('cratered-ice');
    expect(old.ice.global).toBe(true);
  });

  it('layered ice renewed lately is fresh and bright; mixed ice stays dirty; old ice is plain', () => {
    const t = SUN.age;
    expect(iceAlbedo(frozen(icy, t - 1e8), t)).toBe(ALBEDO_BY_SURFACE.freshIce);
    expect(iceAlbedo(frozen(icy, t - 2e9), t)).toBe(ALBEDO_BY_SURFACE.layeredIce);
    expect(iceAlbedo(frozen(icy, t, { layering: 'mixed' }), t)).toBe(ALBEDO_BY_SURFACE.mixedIce);
    expect(iceAlbedo(frozen(icy, t))).toBe(ALBEDO_BY_SURFACE.layeredIce);
  });
});

describe('traits and processes going on today (S16c-19 to S16c-21)', () => {
  it('gives the traits in `WORLD_TRAITS` order', () => {
    const f: BodyFixed = {
      ...fixedOf({ ...ICY, tidalHeat: 0.5, chain: { freeHeat: 0 }, e: SEASONS_E }),
      coating: { leading: true, trailing: true },
    };
    const s = frozen(f, 0, { lost: { water: f.ingredients.water } });
    const world = presentDay(s, f, SUN.age);
    const traits = worldAlone(s, f, SUN.age).traits;
    expect(traits).toEqual([
      'resonant',
      'tidally-heated',
      'layered',
      'dark-leading',
      'dark-trailing',
      'extreme-seasons',
      'ice-stripped',
    ]);
    const around = traitStep(
      {
        ...emptyWorkingSystem('order'),
        star: SUN,
        states: { 'gen-p1': s },
        worlds: { 'gen-p1': world },
        thawed: ['gen-p1' as BodyId],
      },
      new Map([['gen-p1' as BodyId, { fixed: f }]]),
    ).worlds['gen-p1']!.traits;
    expect(around).toEqual(WORLD_TRAITS.filter((t) => [...traits, 'thawed'].includes(t)));
  });

  it('extreme seasons from e ≥ `SEASONS_E` or a tilt from 40° to 140°, under thin air only', () => {
    const seasons = (more: Partial<Made>, tilt = 0, air: BodyStateValues['air'] = {}) => {
      const f = { ...fixedOf({ mass: 0.1, radius: 0.5, a: 1, ...more }), tilt };
      const s = { ...startingValues(f, SUN), air, airless: Object.keys(air).length === 0 };
      return worldAlone(s, f, SUN.age).traits.includes('extreme-seasons');
    };
    expect(seasons({ e: SEASONS_E })).toBe(true);
    expect(seasons({ e: SEASONS_E - 0.01 })).toBe(false);
    expect(seasons({}, 90 * DEG)).toBe(true);
    expect(seasons({}, 39 * DEG)).toBe(false);
    expect(seasons({}, 141 * DEG)).toBe(false);
    expect(seasons({ e: 0.5 }, 0, { nitrogen: 0.1 })).toBe(true);
    expect(seasons({ e: 0.5 }, 0, { nitrogen: 1 })).toBe(false);
  });

  it('each duty-cycle draw takes its own stream, and only a body that can draw makes it', () => {
    const asked: OngoingProcess[] = [];
    const streamOf = (p: OngoingProcess): Rng => {
      asked.push(p);
      return createRng(`duty-${p}`);
    };
    const titan = fixedOf(TITAN);
    const air = { nitrogen: 1.4 };
    const s = { ...frozen(titan, 0), air, airless: false };
    dutyCycleDraws(s, titan, streamOf, 4.6e9);
    expect(asked).toEqual(['methane-outgassing']);
    asked.length = 0;
    dutyCycleDraws({ ...s, air: {} }, titan, streamOf, 4.6e9);
    expect(asked).toEqual([]);
  });
});

describe("the branching events' traits (sprint 16c's step 12)", () => {
  const now = 4.6e9;
  const facts = fixedOf(EARTH);
  const traits = (s: Partial<BodyStateValues>, over: Partial<typeof facts> = {}) => {
    const fixed = { ...facts, ...over };
    const values: BodyStateValues = { ...startingValues(facts, SUN), ...s };
    return worldAlone(values, fixed, now).traits;
  };

  it('once wet: 100 million years of seas, and none now, not even under a snowball', () => {
    const dry = { waterState: 'none', water: 0, wetYears: 2e8 } as const;
    expect(traits(dry)).toContain('once-wet');
    expect(traits({ ...dry, wetYears: 5e7 })).not.toContain('once-wet');
    expect(traits({ ...dry, waterState: 'liquid', water: 1 })).not.toContain('once-wet');
    const frozen = { waterState: 'ice', water: 1, wetYears: 2e9, snowballs: 1 } as const;
    expect(traits({ ...frozen, snowballUntil: now + 1 })).not.toContain('once-wet');
    expect(traits(frozen)).toEqual(expect.arrayContaining(['snowball-past', 'once-wet']));
  });

  it('a knocked-over planet shows it past 30°, and a two-faced one until its ground is made anew', () => {
    const knocked = { time: 5e7, share: 0.2, outcome: 'knocked-over' } as const;
    expect(traits({}, { giantImpact: knocked, tilt: 1 })).toContain('knocked-over');
    expect(traits({}, { giantImpact: knocked, tilt: 0.3 })).not.toContain('knocked-over');
    const split = { ...knocked, outcome: 'two-faced' } as const;
    expect(traits({ clearedAt: 5e7 }, { giantImpact: split })).toContain('two-faced');
    expect(traits({ clearedAt: 1e9 }, { giantImpact: split })).not.toContain('two-faced');
  });

  it('a field, or one that died, never both', () => {
    expect(traits({ field: true })).toContain('magnetic-field');
    expect(traits({ field: true })).not.toContain('dead-field');
    expect(traits({ field: false, fieldEnded: 1e9 })).toContain('dead-field');
    expect(traits({ field: true, fieldEnded: 1e9 })).not.toContain('dead-field');
  });
});
