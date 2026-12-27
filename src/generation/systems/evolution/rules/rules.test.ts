import { describe, expect, it } from 'vitest';
import { createRng, next } from '../../../../foundation/math/rng';
import { emptyWorkingSystem, hiddenOf } from '../../generate';
import { EPISODE_RULES } from '../episodes';
import { evolveBody, ruleOdds, stepContexts } from '../evolve';
import type { Rule } from '../rule';
import { startingValues, type BodyFixed, type BodyStateValues, type StepContext } from '../state';
import { DISK, evolveMade, fixedOf, rockyWater, SUN, type Made } from '../testBodies';
import { RULES } from '.';
import { HOT_WATER_CRATER_KM, IMPACT_RULES, startsHotWater } from './impacts';
import { INTERIOR_RULES, LAVA_PLAINS_AFTER, PLATES_HEAT } from './interior';
import { OXIDISING_CHANCE, OXIDISING_WET_YEARS, WATER_RULES } from './water';
import { DEG } from '../../../../foundation/math/units';
import { TIDE_RULES } from './tides';
import { GROUND_ICE_CHANCE, ICE_RULES, POLAR_ICE_CHANCE, POLAR_ICE_TEMPERATURE } from './ice';

const rule = (id: string): Rule => RULES.find((r) => r.id === id)!;

const EARTH: Made = { mass: 1, radius: 1, a: 1, water: rockyWater(1, 1) };
const EUROPA: Made = { mass: 0.008, radius: 0.245, a: 5.2, water: 0.08, role: 'moon' };
const contexts = stepContexts(SUN, { disk: DISK });
/** A step at `time` years, `dt` long. */
const at = (time: number, dt = 1e8): StepContext => ({ ...contexts[0]!, time, dt });

/** A body's values at the start, with `s` over them. */
function stateOf(made: Made, s: Partial<BodyStateValues> = {}): [BodyStateValues, BodyFixed] {
  const f = fixedOf(made);
  return [{ ...startingValues(f, SUN), ...s }, f];
}

/** Whether a rule applies to a body and its condition holds. */
function holds(r: Rule, made: Made, s: Partial<BodyStateValues>, c = at(2e9)): boolean {
  const [values, f] = stateOf(made, s);
  return (!r.applies || r.applies(f)) && r.when(values, f, c);
}

/** A hot, wet Earth-like planet's values. */
const wet: Partial<BodyStateValues> = { waterState: 'liquid', heat: 3, wetYears: 5e8 };

describe('the rule tables (S15-11)', () => {
  it('have unique ids, each with a line, in the order impacts, tides, interior, water, ice', () => {
    expect(RULES).toEqual([
      ...IMPACT_RULES,
      ...TIDE_RULES,
      ...INTERIOR_RULES,
      ...WATER_RULES,
      ...ICE_RULES,
    ]);
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
    for (const r of RULES) expect(r.log.length).toBeGreaterThan(10);
  });
});

describe('plate tectonics (S15-25)', () => {
  const began = rule('plates-began');
  const stopped = rule('plates-stopped');

  it('may start on a wet, hot rocky planet of 0.5 to 5 Earth masses, and not otherwise', () => {
    expect(holds(began, EARTH, wet)).toBe(true);
    expect(holds(began, EARTH, { ...wet, waterState: 'ice' })).toBe(false);
    expect(holds(began, EARTH, { ...wet, heat: PLATES_HEAT * 0.9 })).toBe(false);
    expect(holds(began, EARTH, { ...wet, tectonics: 'plate' })).toBe(false);
    expect(holds(began, { ...EARTH, mass: 0.3, radius: 0.7 }, wet)).toBe(false);
    expect(holds(began, { ...EARTH, mass: 6, radius: 1.6 }, wet)).toBe(false);
    expect(holds(began, { ...EARTH, water: 0.1 }, wet)).toBe(false);
    expect(holds(began, { ...EARTH, role: 'moon' }, wet)).toBe(false);
    expect(holds(began, { ...EARTH, envelope: 0.01 }, { ...wet, envelope: 0.01 })).toBe(false);
  });

  it('is likelier on a hotter planet, ~30% a billion years at Earth’s heat today', () => {
    const [s, f] = stateOf(EARTH, wet);
    const c = at(2e9, 1e9);
    expect(ruleOdds(began, { ...s, heat: 1 }, f, c)).toBeCloseTo(0.3, 9);
    expect(ruleOdds(began, { ...s, heat: 2 }, f, c)).toBeGreaterThan(0.5);
    expect(ruleOdds(began, { ...s, heat: 2 }, f, at(2e9, 1e8))).toBeLessThan(0.1);
  });

  it('stops when the water or the heat goes', () => {
    const plates = { ...wet, tectonics: 'plate' as const };
    expect(holds(stopped, EARTH, plates)).toBe(false);
    expect(holds(stopped, EARTH, { ...plates, waterState: 'vapour' })).toBe(true);
    expect(holds(stopped, EARTH, { ...plates, waterState: 'none' })).toBe(true);
    expect(holds(stopped, EARTH, { ...plates, heat: 0.4 })).toBe(true);
    const [s, f] = stateOf(EARTH, plates);
    expect(stopped.effect(s, f, at(1e9), createRng('x'))).toEqual({ tectonics: 'stagnant' });
  });

  it('usually starts on an Earth-like planet in time to keep it temperate, never on a Venus', () => {
    let temperate = 0;
    for (let k = 0; k < 100; k++) {
      const { values } = evolveMade(EARTH, { rules: INTERIOR_RULES, seed: `e${k}` });
      if (values.tectonics === 'plate' && values.waterState === 'liquid') temperate++;
    }
    expect(temperate).toBeGreaterThan(70);
    const venus = { mass: 0.815, radius: 0.949, a: 0.723, water: rockyWater(1, 0.815) };
    for (let k = 0; k < 20; k++) {
      const { events } = evolveMade(venus, { rules: INTERIOR_RULES, seed: `v${k}` });
      expect(events).not.toContain('plates-began');
    }
  });
});

describe('lava plains (S15-29)', () => {
  const plains = rule('lava-plains');

  it('come once the volcanoes after a full magma ocean have lasted a while, never on icy bodies', () => {
    const c = at(1e9);
    const active = {
      melt: 'full' as const,
      volcanic: true,
      volcanicStart: 1e9 - LAVA_PLAINS_AFTER,
    };
    expect(holds(plains, EARTH, active, c)).toBe(true);
    expect(holds(plains, EARTH, { ...active, volcanicStart: 9e8 }, c)).toBe(false);
    expect(holds(plains, EARTH, { ...active, melt: 'partial' }, c)).toBe(false);
    expect(holds(plains, EARTH, { ...active, volcanic: false }, c)).toBe(false);
    expect(holds(plains, EUROPA, active, c)).toBe(false);
    expect(plains.once).toBe(true);
  });

  it('come on every Moon-like body, once each', () => {
    const moon: Made = { mass: 0.0123, radius: 0.273, a: 1, iron: 0.08, role: 'moon' };
    for (let k = 0; k < 20; k++) {
      const { events } = evolveMade(moon, { rules: [plains], seed: `m${k}` });
      expect(events.filter((e) => e === 'lava-plains')).toHaveLength(1);
    }
  });
});

describe('oxidising water (S15-26)', () => {
  it('rolls once, when the surface has been wet a billion years', () => {
    const r = rule('oxidising-water');
    const c = at(2e9, 1e8);
    const s = { waterState: 'liquid' as const, wetYears: OXIDISING_WET_YEARS + 5e7 };
    expect(holds(r, EARTH, s, c)).toBe(true);
    // Before, and after the step it was reached in.
    expect(holds(r, EARTH, { ...s, wetYears: OXIDISING_WET_YEARS - 1 }, c)).toBe(false);
    expect(holds(r, EARTH, { ...s, wetYears: OXIDISING_WET_YEARS + 2e8 }, c)).toBe(false);
    expect(holds(r, EARTH, { ...s, waterState: 'ice' }, c)).toBe(false);
    expect(r.odds).toBe(OXIDISING_CHANCE);
  });
});

describe('life (S15-27, S16c-34)', () => {
  it('keeps life under ice in the summary’s hidden, not elsewhere', () => {
    const [s] = stateOf(EUROPA);
    const ws = {
      ...emptyWorkingSystem('x'),
      states: {
        'gen-p1': s,
        'gen-p1-m1': { ...s, lifeUnderIce: 'simple' as const },
        'gen-p2': { ...s, lifeEnded: 3e9 },
      },
    };
    // And when surface life ended, for the rows' `livedOnce` (S16-1).
    expect(hiddenOf(ws)).toEqual({
      'gen-p1-m1': { lifeUnderIce: 'simple' },
      'gen-p2': { lifeUnderIce: 'none', lifeEnded: 3e9 },
    });
  });
});

describe('large impacts (S15-28)', () => {
  it('are applied at their dates, each logged with its crater, hot water at large craters', () => {
    // Two in one step, and one later.
    const impacts = [
      { time: 5e8, craterKm: 150 },
      { time: 5.01e8, craterKm: 60 },
      { time: 3e9, craterKm: 400 },
    ];
    const { values, entries } = evolveMade({ ...EARTH, impacts }, { rules: IMPACT_RULES });
    const hits = entries.filter((e) => e.event === 'large-impact');
    expect(hits.map((e) => e.time)).toEqual(impacts.map((i) => i.time));
    // Without plate tectonics (no rules but these) its seas boil away before the last one.
    expect(values.water).toBe(0);
    expect(hits.map((e) => e.data)).toEqual([
      { craterKm: 150, hotWater: 1 },
      { craterKm: 60 },
      { craterKm: 400 },
    ]);
    expect(hits.map((e) => e.changes)).toEqual([1, 2, 3].map((n) => ({ impactsApplied: n })));
    expect(values.impactsApplied).toBe(3);
    expect(HOT_WATER_CRATER_KM).toBe(100);
  });

  it('start no hot water on a dry body, and none before their date', () => {
    const impacts = [{ time: 5e8, craterKm: 300 }];
    const dry = { mass: 0.055, radius: 0.383, a: 0.387, iron: 0.7, impacts };
    const { entries } = evolveMade(dry, { rules: IMPACT_RULES });
    expect(entries.find((e) => e.event === 'large-impact')!.data).toEqual({ craterKm: 300 });
    expect(holds(rule('large-impact'), dry, {}, at(4e8))).toBe(false);
    expect(holds(rule('large-impact'), dry, {}, at(6e8))).toBe(true);
    expect(holds(rule('large-impact'), dry, { impactsApplied: 1 }, at(6e8))).toBe(false);
  });

  it('start no hot water once the water is gone, though the mantle still holds some', () => {
    const [values, f] = stateOf(EARTH);
    expect(f.ingredients.water).toBeGreaterThan(0);
    expect(startsHotWater(values, f, 300)).toBe(true);
    const lost = { ...values, water: 0, waterState: 'none' as const, driedAt: 2.8e8 };
    expect(startsHotWater(lost, f, 300)).toBe(false);
    // An ocean under ice counts, as does ice at the surface.
    const [europa, fe] = stateOf(EUROPA, { waterState: 'ice' });
    expect(startsHotWater(europa, fe, 150)).toBe(true);
    expect(startsHotWater({ ...europa, water: 0, subsurfaceOcean: true }, fe, 150)).toBe(true);
    // A body that lost its water before its impacts logs none at them.
    const impacts = [{ time: 2e9, craterKm: 300 }];
    const { entries } = evolveMade(
      { ...EARTH, impacts },
      { rules: IMPACT_RULES, start: { water: 0, waterState: 'none' } },
    );
    expect(entries.find((e) => e.event === 'large-impact')!.data).toEqual({ craterKm: 300 });
  });

  it('decide hot water by the body at the impact’s date, and are logged in time order', () => {
    // Without plate tectonics an Earth's seas boil: find the step they do.
    const dry = evolveMade(EARTH, { rules: IMPACT_RULES });
    const boiled = dry.entries.find(
      (e) => e.event === 'runaway-greenhouse' || e.event === 'water-boiled',
    )!;
    const k = dry.contexts.findIndex((c) => c.time === boiled.time);
    const before = dry.contexts[k - 1]!.time;
    // Dated inside that step, before the seas boiled: hot water, and logged before the boiling.
    const early = [{ time: before + 1e6, craterKm: 300 }];
    const a = evolveMade({ ...EARTH, impacts: early }, { rules: IMPACT_RULES });
    const hit = a.entries.findIndex((e) => e.event === 'large-impact');
    expect(a.entries[hit]!.data).toEqual({ craterKm: 300, hotWater: 1 });
    expect(hit).toBeLessThan(a.entries.findIndex((e) => e.event === boiled.event));
    const times = a.entries.map((e) => e.time);
    expect(times).toEqual([...times].sort((p, q) => p - q));
    // Dated in the next step, after it: steam is no sea, so none.
    const late = [{ time: boiled.time + 1e6, craterKm: 300 }];
    const b = evolveMade({ ...EARTH, impacts: late }, { rules: IMPACT_RULES });
    expect(b.entries.find((e) => e.event === 'large-impact')!.data).toEqual({ craterKm: 300 });
  });

  it('melt a body through that they bring the heat to, but not one a crater only scars (S16c-38)', () => {
    // Far wider than stage 5 makes (`MAX_CRATER_RADII`), whose craters bring a tenth of it at most.
    const impacts = [{ time: 5e8, craterKm: 4000 }];
    const small: Made = {
      mass: 1e-4,
      radius: 300 / 6371,
      a: 5,
      role: 'moon',
      orbitSpeed: 40,
      impacts,
    };
    const s = evolveMade(small, { rules: IMPACT_RULES });
    expect(s.start.melt).toBe('none');
    expect(s.values).toMatchObject({ melt: 'full', meltTime: 5e8 });
    // An icy one melts only partly: its ice.
    const icy = evolveMade({ ...small, water: 0.3 }, { rules: IMPACT_RULES });
    expect(icy.values).toMatchObject({ melt: 'partial', meltTime: 5e8 });
    // Half its radius wide: enough until sprint 16c's step 11.
    const scarred = { ...small, impacts: [{ time: 5e8, craterKm: 200 }] };
    expect(evolveMade(scarred, { rules: IMPACT_RULES }).values.melt).toBe('none');
    const big = evolveMade({ ...small, radius: 2500 / 6371 }, { rules: IMPACT_RULES });
    expect(big.values.melt).toBe(big.start.melt);
  });
});

describe('ice at the present day (S15-31)', () => {
  const MOON: Made = { mass: 0.0123, radius: 0.273, a: 1, role: 'moon' };
  const MARS: Made = { mass: 0.107, radius: 0.532, a: 1.52, water: rockyWater(0.2, 0.107) };
  const today = at(SUN.age);
  const cold = { surfaceTemperature: 220, air: {}, airless: true };

  it('rolls polar ice once, at the star’s age, on an airless rocky body with a small tilt', () => {
    const polar = rule('polar-ice');
    expect(holds(polar, MOON, cold, today)).toBe(true);
    expect(holds(polar, MOON, cold, at(2e9))).toBe(false);
    expect(holds(polar, MOON, { ...cold, airless: false }, today)).toBe(false);
    expect(
      holds(polar, MOON, { ...cold, surfaceTemperature: POLAR_ICE_TEMPERATURE + 1 }, today),
    ).toBe(false);
    expect(holds(polar, EUROPA, cold, today)).toBe(false);
    const [, f] = stateOf(MOON);
    expect(polar.applies!({ ...f, tilt: 30 * DEG })).toBe(false);
  });

  it('rolls ice under the soil once, at the star’s age, on a once-wet now-cold rocky body', () => {
    const ground = rule('ground-ice');
    const dry = { surfaceTemperature: 210, waterState: 'ice' as const, wetYears: 3e8 };
    expect(holds(ground, MARS, dry, today)).toBe(true);
    expect(holds(ground, MARS, dry, at(2e9))).toBe(false);
    expect(holds(ground, MARS, { ...dry, wetYears: 0 }, today)).toBe(false);
    expect(holds(ground, MARS, { ...dry, surfaceTemperature: 290 }, today)).toBe(false);
    expect(holds(ground, MARS, { ...dry, runaway: true }, today)).toBe(false);
  });

  it('fire at about their odds, and are logged with what they set', () => {
    let polar = 0;
    let ground = 0;
    const n = 400;
    for (let k = 0; k < n; k++) {
      const moon = evolveMade(MOON, { rules: ICE_RULES, seed: `ice${k}` });
      const mars = evolveMade(MARS, {
        rules: ICE_RULES,
        seed: `ice${k}`,
        start: { wetYears: 3e8 },
      });
      if (moon.values.polarIce) {
        polar++;
        expect(moon.entries.find((e) => e.event === 'polar-ice')!.changes).toEqual({
          polarIce: true,
        });
      }
      if (mars.values.groundIce) ground++;
      expect(moon.events.filter((e) => e === 'polar-ice').length).toBeLessThanOrEqual(1);
    }
    expect(polar / n).toBeGreaterThan(POLAR_ICE_CHANCE - 0.08);
    expect(polar / n).toBeLessThan(POLAR_ICE_CHANCE + 0.08);
    expect(ground / n).toBeGreaterThan(GROUND_ICE_CHANCE - 0.08);
    expect(ground / n).toBeLessThan(GROUND_ICE_CHANCE + 0.08);
  });
});

describe('streams (S15-13)', () => {
  it('each rule draws from its own: adding or removing one leaves the others’ draws alone', () => {
    // A rule that draws a lot and changes nothing, tried first.
    const noisy: Rule = {
      id: 'noisy',
      when: () => true,
      odds: 0.5,
      effect: (_s, _f, _c, rng) => {
        for (let k = 0; k < 10; k++) next(rng);
        return {};
      },
      log: 'Noise',
    };
    const fixed = fixedOf(EARTH);
    const body = { id: 'test', fixed, values: startingValues(fixed, SUN) };
    const withoutOxidising = RULES.filter((r) => r.id !== 'oxidising-water');
    for (let k = 0; k < 40; k++) {
      const run = (rules: readonly Rule[]) =>
        evolveBody(body, contexts, createRng(`s${k}`), rules, undefined, undefined, EPISODE_RULES)
          .entries.filter((e) => e.event !== 'noisy' && e.event !== 'oxidising-water')
          .map((e) => [e.event, e.time]);
      const base = run(RULES);
      expect(run([noisy, ...RULES])).toEqual(base);
      expect(run(withoutOxidising)).toEqual(base);
    }
  });
});
