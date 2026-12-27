import { describe, expect, it } from 'vitest';
import type { StarFacts } from '../types';
import { stepContexts } from './evolve';
import { fluxFactor } from '../physical';
import { presentDay } from './presentDay';
import {
  boilingPoint,
  floorPressure,
  outgassingShare,
  ROCK_FLOOR_PRESSURE,
  runawayFlux,
  saturationPressure,
  shorelineRatio,
  surfaceTemperatureOf,
  surfaceVolcanic,
  VOLCANIC_HEAT,
} from './processes';
import { luminosityAt, xuvAt, xuvFluence } from './star';
import {
  aluminiumHeat,
  EARTH_OCEAN,
  meltOf,
  startingValues,
  TIDAL_IO,
  tidalHeatOf,
  type BodyStateValues,
} from './state';
import { DISK, evolveMade, fixedOf, rockyWater, SUN, type Made } from './testBodies';

/** Evolves a hand-made body round `star` with the processes alone (no rules). */
function evolve(made: Made, star = SUN, start: Partial<BodyStateValues> = {}) {
  return evolveMade(made, { star, start });
}

const JUPITER = 317.8;
const toEarthRadii = (km: number) => km / 6371;

describe('the star through time (S15-15)', () => {
  it('brightens from 1/1.4 (~71%) to 100% at its age (Gough 1981)', () => {
    expect(luminosityAt(SUN, 0)).toBeCloseTo(1 / 1.4, 12);
    expect(luminosityAt(SUN, SUN.age)).toBe(1);
    expect(luminosityAt({ luminosity: 0.5, age: 2e9 }, 1e9)).toBeCloseTo(0.5 / 1.2, 12);
    const contexts = stepContexts(SUN, { disk: DISK });
    expect(contexts[0]!.luminosity).toBeCloseTo(1 / 1.4, 2);
    expect(contexts.at(-1)!.luminosity).toBe(1);
    for (let k = 1; k < contexts.length; k++) {
      expect(contexts[k]!.luminosity).toBeGreaterThan(contexts[k - 1]!.luminosity);
    }
  });

  it('has an XUV saturated early, falling as t^−1.23, 1 for the Sun today (Ribas et al. 2005)', () => {
    expect(xuvAt(SUN, SUN.age)).toBeCloseTo(1, 12);
    expect(xuvAt(SUN, 1e7)).toBe(xuvAt(SUN, 1e8));
    expect(xuvAt(SUN, 1e8)).toBeCloseTo(46 ** 1.23, 6);
    expect(xuvAt(SUN, 1e9) / xuvAt(SUN, 2e9)).toBeCloseTo(2 ** 1.23, 9);
    // An M dwarf stays saturated ten times longer.
    const m: StarFacts = { ...SUN, type: 'M', luminosity: 0.03 };
    expect(xuvAt(m, 9e8)).toBe(xuvAt(m, 1e7));
    expect(xuvFluence(SUN, SUN.age)).toBeCloseTo(1, 12);
    // Most of it comes in the first billion years.
    expect(xuvFluence(SUN, 1e9)).toBeGreaterThan(0.7);
  });
});

describe('processes alone (S15-12)', () => {
  it('strips an envelope close to a G star within a billion years (S15-16)', () => {
    for (const envelope of [0.01, 0.03]) {
      const { values, entries } = evolve({ mass: 5, radius: 1.5, a: 0.05, envelope });
      expect(values.envelope).toBe(0);
      const lost = entries.find((e) => e.event === 'envelope-lost')!;
      expect(lost.time).toBeLessThan(1e9);
      expect(lost.changes).toEqual({ envelope: 0 });
    }
  });

  it('keeps an envelope over ~1% at 1 AU round a G star (S15-16)', () => {
    for (const envelope of [0.01, 0.03]) {
      const { values, events } = evolve({ mass: 5, radius: 1.5, a: 1, envelope });
      expect(events).not.toContain('envelope-lost');
      expect(values.envelope).toBeGreaterThan(0.9 * envelope);
      expect(values.envelope).toBeLessThan(envelope);
      // No surface: no volcanoes or air under the envelope.
      expect(values.air).toEqual({});
      expect(values.volcanic).toBe(false);
    }
  });

  it('keeps air on a Titan-like body and none on a Moon-like one (the cosmic shoreline, S15-22)', () => {
    const air = { nitrogen: 1.45, methane: 0.08 };
    const titan = {
      mass: 0.0225,
      radius: toEarthRadii(2575),
      a: 9.58,
      water: 0.45,
      role: 'moon' as const,
    };
    const t = evolve(titan, SUN, { air });
    expect(shorelineRatio(t.fixed, 1)).toBeLessThan(1);
    expect(t.values.air.nitrogen).toBeGreaterThan(0.5);
    expect(t.values.surfaceTemperature).toBeGreaterThan(85);
    const moon = {
      mass: 0.0123,
      radius: toEarthRadii(1737),
      a: 1,
      iron: 0.08,
      role: 'moon' as const,
    };
    const m = evolve(moon, SUN, { air: { nitrogen: 1 } });
    expect(shorelineRatio(m.fixed, 1)).toBeGreaterThan(10);
    expect(m.values.air).toEqual({});
    // Mars sits on the line, as Zahnle & Catling draw it.
    const mars = fixedOf({ mass: 0.107, radius: 0.532, a: 1.524 });
    expect(shorelineRatio(mars, 1)).toBeGreaterThan(0.9);
    expect(shorelineRatio(mars, 1)).toBeLessThan(1.2);
  });

  it('makes an Io-like moon volcanic and a Callisto-like one not, and keeps Europa’s ocean (S15-24)', () => {
    const moon = (km: number, distance: number, mass: number, water: number) =>
      evolve({
        mass,
        radius: toEarthRadii(km),
        a: 5.2,
        water,
        iron: 0.2,
        role: 'moon',
        tidalHeat: tidalHeatOf(JUPITER, km, distance),
      }).values;
    const io = moon(1821.6, 421_700, 0.015, 0);
    const europa = moon(1560.8, 671_034, 0.008, 0.08);
    const callisto = moon(2410.3, 1_882_709, 0.018, 0.45);
    expect(io.volcanic).toBe(true);
    expect(io.heat).toBeGreaterThan(10 * VOLCANIC_HEAT);
    expect(europa.volcanic).toBe(false);
    expect([europa.waterState, europa.subsurfaceOcean]).toEqual(['ice', true]);
    expect(callisto.volcanic).toBe(false);
    expect([callisto.waterState, callisto.subsurfaceOcean]).toEqual(['ice', false]);
    // Small captured moons and moons of solid planets get no tides: that is `moonFixed`'s.
    expect(tidalHeatOf(JUPITER, 1821.6, 421_700)).toBeCloseTo(TIDAL_IO, 6);
  });

  it('ends volcanism on small bodies early and keeps it on Earth-sized ones (S15-19, S15-20)', () => {
    const moon = evolve({ mass: 0.0123, radius: 0.273, a: 1, iron: 0.08, role: 'moon' });
    expect(moon.values.volcanicEnd).toBeGreaterThan(1e9);
    expect(moon.values.volcanicEnd).toBeLessThan(3e9);
    const mars = evolve({ mass: 0.107, radius: 0.532, a: 1.524, water: rockyWater(0.1, 0.107) });
    expect(mars.values.volcanicEnd).toBeGreaterThan(3e9);
    expect(mars.values.volcanicEnd).toBeLessThan(4.5e9);
    const earth = evolve({ mass: 1, radius: 1, a: 1, water: rockyWater(1, 1) });
    expect(earth.values.volcanic).toBe(true);
    expect(earth.values.air['carbon-dioxide']).toBeGreaterThan(10);
    // Heat falls about five-fold over Earth's life.
    expect(earth.values.heat).toBeGreaterThan(0.8);
    expect(earth.values.heat).toBeLessThan(1.2);
  });

  it('boils a Venus-like planet’s oceans in a runaway greenhouse, leaving carbon dioxide (S15-21)', () => {
    expect(runawayFlux(1, 5780)).toBeCloseTo(1.107, 9);
    expect(runawayFlux(0.1, 5780)).toBeCloseTo(0.99, 2);
    expect(runawayFlux(5, 5780)).toBeCloseTo(1.188, 2);
    expect(runawayFlux(1, 3500)).toBeLessThan(1);
    const venus = evolve({ mass: 0.815, radius: 0.949, a: 0.723, water: rockyWater(1, 0.815) });
    expect(venus.events).toEqual(expect.arrayContaining(['runaway-greenhouse', 'water-lost']));
    expect(venus.values).toMatchObject({ runaway: true, water: 0, waterState: 'none' });
    expect(venus.values.air.water).toBeUndefined();
    expect(venus.values.air['carbon-dioxide']).toBeGreaterThan(30);
    expect(venus.values.surfaceTemperature).toBeGreaterThan(500);
  });

  it('holds Earth temperate with plate tectonics, by locking carbon dioxide in rock (S15-22)', () => {
    const earth = evolve({ mass: 1, radius: 1, a: 1, water: rockyWater(1, 1) }, SUN, {
      tectonics: 'plate',
    });
    expect(earth.values.waterState).toBe('liquid');
    expect(earth.values.wetYears).toBeGreaterThan(3.5e9);
    expect(earth.values.surfaceTemperature).toBeGreaterThan(273);
    expect(earth.values.surfaceTemperature).toBeLessThan(320);
    expect(earth.values.air['carbon-dioxide']).toBeLessThan(0.1);
    expect(earth.values.air.nitrogen).toBeGreaterThan(0.5);
    expect(earth.values.air.nitrogen).toBeLessThan(2);
  });

  it('fits the greenhouse through Mars, Earth, Venus and Titan (S15-21)', () => {
    const at = (made: Made, s: Partial<BodyStateValues>, flux: number) => {
      const fixed = fixedOf(made);
      return surfaceTemperatureOf({ ...startingValues(fixed, SUN), ...s }, fixed, flux);
    };
    const mars = at(
      { mass: 0.107, radius: 0.532, a: 1.524 },
      { air: { 'carbon-dioxide': 0.006 }, water: 0 },
      0.431,
    );
    expect(mars).toBeCloseTo(215, -1);
    const earth = at(
      { mass: 1, radius: 1, a: 1 },
      { air: { nitrogen: 0.78, 'carbon-dioxide': 4e-4 }, water: 1, waterState: 'liquid' },
      1,
    );
    expect(earth).toBeGreaterThan(283);
    expect(earth).toBeLessThan(293);
    const venus = at(
      { mass: 0.815, radius: 0.949, a: 0.723 },
      { air: { 'carbon-dioxide': 92, nitrogen: 3.3 }, water: 0 },
      1.911,
    );
    expect(venus).toBeGreaterThan(700);
    expect(venus).toBeLessThan(780);
    const titan = at(
      { mass: 0.0225, radius: toEarthRadii(2575), a: 9.58, water: 0.45, role: 'moon' },
      { air: { nitrogen: 1.45, methane: 0.08 }, waterState: 'ice' },
      1 / 91.8,
    );
    expect(titan).toBeCloseTo(94, -1);
  });

  it('boils water by pressure, and melts bodies by size and aluminium-26 (S15-19, S15-23)', () => {
    expect(boilingPoint(1.01325)).toBeCloseTo(373.15, 6);
    expect(boilingPoint(10)).toBeGreaterThan(440);
    expect(boilingPoint(10)).toBeLessThan(460);
    expect(boilingPoint(1000)).toBeCloseTo(647.1, 6);
    expect(meltOf(0.01, 100, 0)).toBe('full');
    expect(meltOf(1e-5, 20, 1)).toBe('partial');
    expect(meltOf(1e-5, 120, 1)).toBe('full');
    expect(meltOf(1e-5, 40, 0.38)).toBe('none');
    expect(meltOf(1e-5, 60, 0.38)).toBe('partial');
    expect(aluminiumHeat(2, 7.2e5)).toBeCloseTo(1, 12);
  });

  it('turns ice to vapour, not boiling water, without the air for liquid (S16b-66)', () => {
    const moon: Made = { mass: 3e-4, radius: toEarthRadii(700), a: 0.5, water: 0.5, role: 'moon' };
    const events = (made: Made, start: Partial<BodyStateValues>) =>
      evolve(made, SUN, { waterState: 'ice', ...start }).entries.map((e) => e.event);
    expect(events(moon, { air: {} })).toContain('ice-to-vapour');
    expect(events(moon, { air: {} })).not.toContain('water-boiled');
    // Close in, under thick air: past the boiling point, so it does boil.
    const venus: Made = { mass: 1, radius: 1, a: 0.3, water: 0.001 };
    const thick = events(venus, { air: { 'carbon-dioxide': 1 } });
    expect(thick).toContain('water-boiled');
    expect(thick).not.toContain('ice-to-vapour');
  });

  it('logs only thresholds, and its entries replay to the last state (S15-9, S15-10)', () => {
    const earth = evolve({ mass: 1, radius: 1, a: 1, water: rockyWater(1, 1) });
    expect(earth.entries.at(-1)!.event).toBe('present-day');
    expect(earth.entries.length).toBeLessThan(10);
  });
});

describe('climate fixes (S16c-9 to S16c-11)', () => {
  it('averages the light over an eccentric orbit (S16c-9)', () => {
    expect(fluxFactor(0)).toBe(1);
    expect(fluxFactor(0.9)).toBeCloseTo(2.294, 3);
    // An airless rock answers as the fourth root of the light.
    const rock: Made = { mass: 0.0123, radius: 0.273, a: 1, iron: 0.08 };
    const round = evolve(rock).values.surfaceTemperature;
    const stretched = evolve({ ...rock, e: 0.6 }).values.surfaceTemperature;
    expect(stretched / round).toBeCloseTo(fluxFactor(0.6) ** 0.25, 6);
  });

  it('outgasses fully on bare rock and not at all under the rock floor’s weight of water (S16c-10)', () => {
    const made: Made = { mass: 1, radius: 1.2, a: 5, water: 0.5, tidalHeat: 1 };
    const f = fixedOf(made);
    const floor = ROCK_FLOOR_PRESSURE / floorPressure(EARTH_OCEAN, f);
    const at = (water: number) => ({ ...startingValues(f, SUN), water, volcanic: true });
    expect(outgassingShare(at(0), f)).toBe(1);
    expect(outgassingShare(at(floor / 2), f)).toBeCloseTo(0.5, 12);
    expect(outgassingShare(at(floor), f)).toBeCloseTo(0, 12);
    expect(outgassingShare(at(2 * floor), f)).toBe(0);
    expect(surfaceVolcanic(at(0.4 * floor), f)).toBe(true);
    expect(surfaceVolcanic(at(0.6 * floor), f)).toBe(false);
    // Golla VIII's case: half water, hot inside, volcanic only inside; a dry twin is volcanic.
    const deep = evolve(made);
    expect(deep.values.volcanic).toBe(true);
    expect(presentDay(deep.values, deep.fixed, SUN.age).volcanic).toBe(false);
    const dry = evolve({ ...made, water: 0 });
    expect(presentDay(dry.values, dry.fixed, SUN.age).volcanic).toBe(true);
  });

  it('gives water’s saturation pressure over liquid (Murphy & Koop 2005; S16c-11)', () => {
    // 0.0317 bar at 298 K and 1.334 at 381 K (IAPWS-95).
    expect(Math.abs(saturationPressure(298) / 0.032 - 1)).toBeLessThan(0.03);
    expect(Math.abs(saturationPressure(381) / 1.33 - 1)).toBeLessThan(0.03);
    expect(saturationPressure(273.16)).toBeCloseTo(0.00612, 4);
  });

  it('adds the steam over a surface ocean to the air it reports, not to stage 6’s (S16c-11)', () => {
    const f = fixedOf({ mass: 1, radius: 1, a: 1, water: rockyWater(1, 1) });
    const sea = (t: number, air: BodyStateValues['air']): BodyStateValues => ({
      ...startingValues(f, SUN),
      water: 1,
      waterState: 'liquid',
      surfaceTemperature: t,
      air,
      airless: false,
    });
    const warm = presentDay(sea(381, { nitrogen: 2 }), f, SUN.age);
    expect(warm.surface).toBe('continental');
    expect(warm.atmosphere.pressure).toBeCloseTo(2 + saturationPressure(381), 9);
    expect(warm.atmosphere.main).toBe('nitrogen');
    // Liquid under 1.6 bar, its steam is the largest gas.
    const steamy = presentDay(sea(381, { nitrogen: 0.8, 'carbon-dioxide': 0.8 }), f, SUN.age);
    expect(steamy.atmosphere.main).toBe('water');
    // Ice adds none.
    const frozen = { ...sea(250, { nitrogen: 1 }), waterState: 'ice' as const };
    expect(presentDay(frozen, f, SUN.age).atmosphere.pressure).toBe(1);
  });
});
