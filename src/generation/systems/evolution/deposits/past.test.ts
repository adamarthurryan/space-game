import { describe, expect, it } from 'vitest';
import type { HistoryEntry, BodyStateValues } from '../../../../model/system/record';
import { PROCESSES } from '../processes';
import { OCEAN_WORLD_DEPTH } from '../presentDay';
import { depthOf } from '../processes';
import { startingValues, surfaceWater } from '../state';
import { evolveMade, fixedOf, SUN } from '../testBodies';
import { emptyPast, heatAt, HOT_LAVA_HEAT, pastOf, smallPastOf } from './past';

const AGE = SUN.age;
const EARTH = fixedOf({ mass: 1, radius: 1, a: 1 });
const MOON = fixedOf({ mass: 0.0123, radius: 0.273, a: 1, iron: 0.05 });
/** A small, iron-rich body: little rock, so little heat. */
const COLD = fixedOf({ mass: 0.011, radius: 0.3, a: 1, iron: 0.9 });

const entry = (
  time: number,
  event: string,
  changes?: Partial<BodyStateValues>,
  data?: Record<string, number | string>,
): HistoryEntry => ({
  stage: 'evolution',
  time,
  event,
  ...(data ? { data } : {}),
  ...(changes ? { changes } : {}),
});

const valuesOf = (start: Partial<BodyStateValues>, f = EARTH): BodyStateValues => ({
  ...startingValues(f, SUN),
  ...start,
});

describe('heatAt', () => {
  it('follows stage 6’s heat process to the last value', () => {
    for (const made of [
      { mass: 1, radius: 1, a: 1 },
      { mass: 0.1, radius: 0.53, a: 1.5 },
      { mass: 0.02, radius: 0.4, a: 5, water: 0.4, role: 'moon' as const, tidalHeat: 0.2 },
      // Tides that vary: a chain that broke 200 Myr ago (S16c-6).
      {
        mass: 0.02,
        radius: 0.4,
        a: 5,
        water: 0.4,
        role: 'moon' as const,
        tidalHeat: 0.2,
        chain: { brokenAt: AGE - 2e8, freeHeat: 1e-4 },
      },
    ]) {
      const { values, fixed } = evolveMade(made, { processes: PROCESSES });
      expect(heatAt(fixed, AGE)).toBeCloseTo(values.heat, 12);
    }
  });
});

describe('pastOf (S16-15)', () => {
  it('reads plates ever begun, though stopped since', () => {
    const log = [
      entry(1e9, 'plates-began', { tectonics: 'plate' }),
      entry(3e9, 'plates-stopped', { tectonics: 'stagnant' }),
    ];
    const past = pastOf(valuesOf({ tectonics: 'stagnant' }), log, EARTH, AGE);
    expect(past.everPlates).toBe(true);
    expect(past.basis.everPlates).toEqual([{ event: 'plates-began', time: 1e9 }]);
    expect(pastOf(valuesOf({}), [], EARTH, AGE).everPlates).toBe(false);
  });

  it('reads the most life reached, though it ended since (S16-2)', () => {
    const log = [
      entry(1.5e9, 'simple-life', { life: 'simple' }),
      entry(3.5e9, 'oxygen-life', { life: 'oxygen-making' }),
      entry(4e9, 'life-ended', { life: 'none', lifeEnded: 4e9 }),
    ];
    const past = pastOf(valuesOf({ life: 'none', lifeEnded: 4e9 }), log, EARTH, AGE);
    expect(past.life).toBe('oxygen-making');
    expect(past.basis.life?.map((b) => b.event)).toEqual(['simple-life', 'oxygen-life']);
    const complex = [...log.slice(0, 2), entry(4.5e9, 'complex-life', { life: 'complex' })];
    expect(pastOf(valuesOf({ life: 'complex' }), complex, EARTH, AGE).life).toBe('complex');
    // The most it reached, ended since.
    const sentient = [...complex, entry(4.55e9, 'sentient-life', { life: 'sentient' })];
    expect(pastOf(valuesOf({ life: 'none' }), sentient, EARTH, AGE).life).toBe('sentient');
    const simple = pastOf(valuesOf({ life: 'none' }), log.slice(0, 1), EARTH, AGE);
    expect(simple.life).toBe('simple');
    expect(pastOf(valuesOf({}), [], EARTH, AGE).life).toBe('none');
  });

  it('reads shallow seas with life: water under the ocean-world depth while life lived', () => {
    const log = [entry(1.5e9, 'simple-life', { life: 'simple' })];
    const oceans = (km: number) => (km * 1) / depthOf(1, EARTH);
    const living = (water: number) =>
      pastOf(valuesOf({ life: 'simple', waterState: 'liquid', water }), log, EARTH, AGE);
    const shallow = living(oceans(OCEAN_WORLD_DEPTH * 0.99));
    expect(shallow.shallowSeas).toBe(true);
    expect(shallow.basis.shallowSeas).toEqual([{ event: 'simple-life', time: 1.5e9 }]);
    expect(living(oceans(OCEAN_WORLD_DEPTH)).shallowSeas).toBe(false);
    // No life, no shallow seas.
    const dead = valuesOf({ waterState: 'liquid', water: 1 });
    expect(pastOf(dead, [], EARTH, AGE).shallowSeas).toBe(false);
    // Boiled away since: the starting water is what it had at most.
    const boiled = pastOf(
      valuesOf({ life: 'none', waterState: 'none', water: 0 }),
      log,
      EARTH,
      AGE,
    );
    expect(boiled.shallowSeas).toBe(depthOf(surfaceWater(EARTH), EARTH) < OCEAN_WORLD_DEPTH);
  });

  it('counts the years of oxidising water, while it stays liquid', () => {
    const log = [
      entry(2e9, 'oxidising-water', { oxidising: true }),
      entry(3e9, 'water-froze', { waterState: 'ice' }),
      entry(4e9, 'water-thawed', { waterState: 'liquid' }),
    ];
    const past = pastOf(valuesOf({ oxidising: true, waterState: 'liquid' }), log, EARTH, AGE);
    expect(past.oxidisingYears).toBeCloseTo(1e9 + (AGE - 4e9), 0);
    expect(past.basis.oxidisingYears?.map((b) => b.event)).toEqual([
      'oxidising-water',
      'water-froze',
    ]);
    // By life, then the seas boil: the years end there.
    const boiled = pastOf(
      valuesOf({ oxidising: true, waterState: 'vapour', runaway: true, wetYears: 3e9 }),
      [
        entry(2.5e9, 'oxidising-by-life', { oxidising: true }),
        entry(3e9, 'runaway-greenhouse', { runaway: true, waterState: 'vapour' }),
      ],
      EARTH,
      AGE,
    );
    expect(boiled.oxidisingYears).toBeCloseTo(5e8, 0);
    expect(boiled.dried).toBe('boiled');
    expect(pastOf(valuesOf({}), [], EARTH, AGE).oxidisingYears).toBe(0);
  });

  it('tells a slowly frozen magma ocean from a quick one, and hot lavas', () => {
    const volcanoes = [
      entry(1e7, 'volcanism-began', { volcanic: true, volcanicStart: 1e7 }),
      entry(1e9, 'volcanism-ended', { volcanic: false, volcanicEnd: 1e9 }),
    ];
    const earth = pastOf(valuesOf({ melt: 'full' }), volcanoes, EARTH, AGE);
    expect(earth.magmaOceanSlow).toBe(true);
    expect(earth.basis.magmaOceanSlow?.map((b) => b.event)).toEqual([
      'volcanism-began',
      'volcanism-ended',
    ]);
    expect(earth.volcanicYears).toBeCloseTo(1e9 - 1e7, 0);
    expect(earth.hotLavas).toBe(true);
    expect(heatAt(EARTH, 1e7)).toBeGreaterThan(HOT_LAVA_HEAT);

    const moon = pastOf(valuesOf({ melt: 'full' }, MOON), volcanoes, MOON, AGE);
    expect(moon.magmaOceanSlow).toBe(true);
    expect(moon.hotLavas).toBe(false);

    const cold = pastOf(valuesOf({ melt: 'full' }, COLD), [], COLD, AGE);
    expect(cold.magmaOceanSlow).toBe(false);
    expect(cold.volcanicYears).toBe(0);
    // A partial melt is no magma ocean, however hot.
    expect(pastOf(valuesOf({ melt: 'partial' }), volcanoes, EARTH, AGE).magmaOceanSlow).toBe(false);
  });

  it('counts volcanoes still active today up to the star’s age', () => {
    const log = [entry(2e7, 'volcanism-began', { volcanic: true, volcanicStart: 2e7 })];
    expect(pastOf(valuesOf({ volcanic: true }), log, EARTH, AGE).volcanicYears).toBe(AGE - 2e7);
  });

  it('lists impacts, with their craters and hot water', () => {
    const log = [
      entry(1e8, 'large-impact', { impactsApplied: 1 }, { craterKm: 150, hotWater: 1 }),
      entry(5e8, 'large-impact', { impactsApplied: 2 }, { craterKm: 60 }),
    ];
    const past = pastOf(valuesOf({ impactsApplied: 2, clearedAt: 3e8 }), log, EARTH, AGE);
    expect(past.impacts).toEqual([
      { craterKm: 150, time: 1e8, hotWater: true, kept: false },
      { craterKm: 60, time: 5e8, hotWater: false, kept: true },
    ]);
    expect(past.basis.impacts).toHaveLength(2);
  });

  it('reads lava plains, the melt from an impact, and life under ice', () => {
    const log = [
      entry(
        2e8,
        'large-impact',
        { impactsApplied: 1, melt: 'full', meltTime: 2e8 },
        { craterKm: 900 },
      ),
      entry(6e8, 'lava-plains', {}),
      entry(2e9, 'life-under-ice', { lifeUnderIce: 'simple' }),
      entry(3e9, 'life-under-ice-ended', { lifeUnderIce: 'none' }),
    ];
    const past = pastOf(valuesOf({ melt: 'full', meltTime: 2e8 }), log, EARTH, AGE);
    expect(past.lavaPlains).toBe(true);
    expect(past.basis.melt).toEqual([{ event: 'large-impact', time: 2e8 }]);
    expect(past.lifeUnderIce).toBe(true);
  });

  it('says how the water dried: froze, lost to space or boiled', () => {
    const froze = pastOf(
      valuesOf({ wetYears: 1e9, waterState: 'ice' }),
      [entry(1.2e9, 'water-froze', { waterState: 'ice' })],
      EARTH,
      AGE,
    );
    expect(froze.dried).toBe('froze');
    expect(froze.basis.dried).toEqual([{ event: 'water-froze', time: 1.2e9 }]);
    const lost = pastOf(
      valuesOf({ wetYears: 1e9, waterState: 'none', water: 0 }),
      [
        entry(1.2e9, 'water-boiled', { waterState: 'vapour' }),
        entry(1.3e9, 'water-lost', { water: 0, waterState: 'none' }),
      ],
      EARTH,
      AGE,
    );
    expect(lost.dried).toBe('lost');
    const wet = pastOf(valuesOf({ wetYears: 4e9, waterState: 'liquid' }), [], EARTH, AGE);
    expect(wet.dried).toBe('no');
    expect(wet.wetYears).toBe(4e9);
    expect(pastOf(valuesOf({ wetYears: 0, waterState: 'none' }), [], EARTH, AGE).dried).toBe('no');
  });

  it('reads an ocean under ice today, and whether it touches the rock', () => {
    const icy = fixedOf({ mass: 0.008, radius: 0.245, a: 5, water: 0.08, role: 'moon' });
    const log = [entry(5e8, 'ocean-under-ice', { subsurfaceOcean: true, oceanSince: 5e8 })];
    const past = pastOf(valuesOf({ subsurfaceOcean: true }, icy), log, icy, AGE);
    expect(past.oceanUnderIce).toBe(true);
    expect(past.oceanOnRock).toBe(true);
    expect(past.basis.oceanUnderIce).toEqual([{ event: 'ocean-under-ice', time: 5e8 }]);
    expect(pastOf(valuesOf({ subsurfaceOcean: false }, icy), log, icy, AGE).oceanUnderIce).toBe(
      false,
    );
  });

  it('ignores entries from other stages', () => {
    const other: HistoryEntry = { stage: 'bombardment', time: 1e8, event: 'plates-began' };
    expect(pastOf(valuesOf({}), [other], EARTH, AGE).everPlates).toBe(false);
  });
});

describe('smallPastOf', () => {
  it('reads a small body’s melt and broken core, with their entries', () => {
    const past = smallPastOf('full', true, [
      entry(1e6, 'melted-through', { melt: 'full' }),
      entry(2e8, 'broken-core', undefined, { mass: 1e-6 }),
    ]);
    expect(past.melt).toBe('full');
    expect(past.brokenCore).toBe(true);
    expect(past.basis.melt).toEqual([{ event: 'melted-through', time: 1e6 }]);
    expect(past.basis.brokenCore).toEqual([{ event: 'broken-core', time: 2e8 }]);
    expect(smallPastOf('none', false, [])).toEqual(emptyPast());
  });
});
