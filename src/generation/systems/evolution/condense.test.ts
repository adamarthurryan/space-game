/** Gases that condense, and a step that ends agreeing with itself (step 16b of planning/sprint-16c.md). */

import { describe, expect, it } from 'vitest';
import {
  CO2_CRITICAL,
  CO2_TRIPLE,
  co2VapourPressure,
  condensed,
  vapourPressureOf,
} from './condense';
import { stepContexts } from './evolve';
import {
  boilingPoint,
  groundTemperature,
  ROCK_BOILS,
  saturationPressure,
  STEAM_CEILING,
  surfaceTemperatureOf,
} from './processes';
import { presentDay } from './presentDay';
import type { BodyStateValues } from '../../../model/system/record';
import { startingValues } from './state';
import { DISK, EARTH, evolveMade, fixedOf, MARS, rockyWater, SUN } from './testBodies';

const today = stepContexts(SUN, { disk: DISK }).at(-1)!;

describe('vapour pressures', () => {
  it('carbon dioxide’s goes through the measured points, without a jump at the triple point', () => {
    expect(co2VapourPressure(194.686)).toBeCloseTo(1.0133, 2);
    expect(co2VapourPressure(273.15)).toBeCloseTo(34.85, 1);
    expect(co2VapourPressure(298.15)).toBeCloseTo(64.34, 1);
    const { kelvin, bar } = CO2_TRIPLE;
    expect(co2VapourPressure(kelvin - 1e-6) / bar).toBeCloseTo(1, 3);
    expect(co2VapourPressure(kelvin) / bar).toBeCloseTo(1, 3);
    expect(co2VapourPressure(CO2_CRITICAL.kelvin)).toBe(Infinity);
    expect(co2VapourPressure(0)).toBe(0);
  });

  it('nitrogen’s gives Triton’s thin air', () => {
    expect(vapourPressureOf('nitrogen', 38)).toBeGreaterThan(1e-5);
    expect(vapourPressureOf('nitrogen', 38)).toBeLessThan(2e-5);
  });
});

describe('air held to what the ground’s temperature allows', () => {
  const at = (a: number, set: Partial<BodyStateValues>) => {
    const f = fixedOf({ mass: 1, radius: 1, a, water: rockyWater(1, 1) });
    const s: BodyStateValues = { ...startingValues(f, SUN), water: 1, waterState: 'ice', ...set };
    return { s, f, ...condensed(s, f, today) };
  };

  it('what is over falls to the ground, and temperature and air agree', () => {
    const { s, f, t, set } = at(1.9, { air: { 'carbon-dioxide': 80, nitrogen: 1 } });
    const p = set!.air!['carbon-dioxide']!;
    expect(p / co2VapourPressure(t)).toBeCloseTo(1, 2);
    expect(p + set!.co2Ground!).toBeCloseTo(80, 6);
    expect(groundTemperature({ ...s, ...set }, f, today)).toBeCloseTo(t, 0);
    // Nitrogen, far above its own frost, stays.
    expect(set!.air!.nitrogen).toBe(1);
  });

  it('it goes back up where the ground is warmer', () => {
    const cold = at(1.9, { air: { 'carbon-dioxide': 80 } });
    const warm = at(1, { ...cold.set, waterState: 'liquid' });
    expect(warm.t).toBeGreaterThan(cold.t);
    expect(warm.set!.air!['carbon-dioxide']!).toBeGreaterThan(cold.set!.air!['carbon-dioxide']!);
    expect(warm.set!.air!['carbon-dioxide']! + warm.set!.co2Ground!).toBeCloseTo(80, 6);
  });

  it('changes nothing where nothing is over: Mars’s air, Venus’s', () => {
    expect(evolveMade(MARS).values.co2Ground).toBe(0);
    const f = fixedOf({ mass: 0.815, radius: 0.949, a: 0.723 });
    const venus = { ...startingValues(f, SUN), air: { 'carbon-dioxide': 89, nitrogen: 3.2 } };
    expect(condensed(venus, f, today).set).toBeUndefined();
  });
});

describe('the hottest ground under steam', () => {
  const f = fixedOf({ mass: 1, radius: 1, a: 1, water: rockyWater(1, 1) });
  const under = (flux: number, air: BodyStateValues['air']) =>
    surfaceTemperatureOf(
      { ...startingValues(f, SUN), water: 0, waterState: 'none', air },
      f,
      flux,
      SUN.age,
    );

  it('follows the light a steam atmosphere can send out, up to boiling rock', () => {
    const steam = { water: 260 };
    expect(under(1.3, steam)).toBeLessThanOrEqual(STEAM_CEILING.kelvin * 1.1);
    expect(under(6, steam)).toBeGreaterThan(under(1.3, steam));
    expect(under(40, steam)).toBeLessThanOrEqual(ROCK_BOILS);
  });

  it('leaves alone what the star heats by itself', () => {
    // An ultra-hot planet's equilibrium temperature is over the limit: it isn't cooled to it.
    expect(under(1e5, { water: 100 })).toBeGreaterThan(ROCK_BOILS);
  });
});

describe('a step that ends agreeing with itself', () => {
  const dry = evolveMade(EARTH);

  it('seas that boil are dated when the star brought it, not at the step’s end', () => {
    const k = dry.entries.findIndex(
      (e) => e.event === 'runaway-greenhouse' || e.event === 'water-boiled',
    );
    const boiled = dry.entries[k]!;
    expect(dry.contexts.some((c) => c.time === boiled.time)).toBe(false);
    const times = dry.entries.map((e) => e.time);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('every water state holds at the temperature shown with it, at any age of the star', () => {
    for (let age = 5e8; age <= 1e10; age += 5e8) {
      for (const a of [0.8, 0.95, 1, 1.2, 1.5]) {
        const { values: s } = evolveMade({ ...EARTH, a }, { star: { ...SUN, age } });
        const t = s.surfaceTemperature;
        const what = `${a} AU at ${age}`;
        if (s.waterState === 'vapour' && t < 647) {
          expect(s.air.water ?? 0, what).toBeLessThan(1.05 * saturationPressure(t));
        }
        if (s.waterState === 'liquid') {
          const p = Object.values(s.air).reduce((x, y) => x + y, 0) + saturationPressure(t);
          expect(t, what).toBeGreaterThan(273);
          expect(t, what).toBeLessThan(boilingPoint(p) + 1);
        }
      }
    }
  });
});

describe('small seas', () => {
  it('are liquid water too little to cover the ground, with their steam in the air', () => {
    const f = fixedOf({ mass: 1, radius: 1, a: 1, water: rockyWater(1, 1) });
    const world = (water: number, waterState: BodyStateValues['waterState'], t = 300) =>
      presentDay(
        {
          ...startingValues(f, SUN),
          air: { nitrogen: 1 },
          airless: false,
          water,
          waterState,
          surfaceTemperature: t,
        },
        f,
        SUN.age,
      );
    const small = world(0.01, 'liquid');
    expect(small).toMatchObject({ surface: 'arid', ocean: 'small-seas' });
    expect(small.atmosphere.gases.water).toBeCloseTo(saturationPressure(300), 6);
    expect(world(1, 'liquid').ocean).toBe('surface');
    expect(world(0.01, 'ice', 250).ocean).toBe('none');
    expect(world(0, 'none').ocean).toBe('none');
  });
});
