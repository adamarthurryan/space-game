import { describe, expect, it } from 'vitest';
import type { StarFacts, BodyStateValues } from '../../../model/system/record';
import { stepContexts } from './evolve';
import { fluxFactor } from '../physical';
import { notableGases, presentDay } from './presentDay';
import { TIDAL_TRAIT, worldAlone } from './traits';
import { RULES } from './rules';
import {
  ALBEDO_BY_SURFACE,
  albedoOf,
  EARTH_HEAT_FLOW,
  insulatedOcean,
  interiorHeat,
  oceanMeltingPoint,
  RADIOGENIC_SHARE,
  radiogenicHeat,
  thickestShell,
  LAYERING_HEAT,
  LAYERING_YEARS,
  OCEAN_HEAT,
  PROCESSES,
  boilingPoint,
  COVER_FULL_DEPTH,
  depthOf,
  floorPressure,
  outgassingShare,
  ROCK_FLOOR_PRESSURE,
  groundTemperature,
  outerEdgeFlux,
  runawayFlux,
  saturationPressure,
  steamLeft,
  steamRadius,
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
  FREE_E,
  IO_E,
  E_DAMP_TIME,
  startingLayering,
  tidalHeatAt,
} from './state';
import {
  DISK,
  evolveMade,
  fixedOf,
  MARS,
  OUTER_ICES,
  rockyWater,
  SUN,
  type Made,
} from './testBodies';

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
    const moon = (km: number, distance: number, mass: number, water: number, e: number) =>
      evolve({
        mass,
        radius: toEarthRadii(km),
        a: 5.2,
        water,
        iron: 0.2,
        role: 'moon',
        tidalHeat: tidalHeatOf(JUPITER, km, distance, e),
      }).values;
    const io = moon(1821.6, 421_700, 0.015, 0, IO_E);
    const europa = moon(1560.8, 671_034, 0.008, 0.08, 0.009);
    const callisto = moon(2410.3, 1_882_709, 0.018, 0.45, FREE_E);
    expect(io.volcanic).toBe(true);
    expect(io.heat).toBeGreaterThan(3 * VOLCANIC_HEAT);
    expect(europa.volcanic).toBe(false);
    expect([europa.waterState, europa.subsurfaceOcean]).toEqual(['ice', true]);
    expect(callisto.volcanic).toBe(false);
    expect([callisto.waterState, callisto.subsurfaceOcean]).toEqual(['ice', false]);
    // Small captured moons and moons of solid planets get no tides: that is `moonFixed`'s.
    expect(tidalHeatOf(JUPITER, 1821.6, 421_700, IO_E)).toBeCloseTo(TIDAL_IO, 6);
    // Heat goes as e² (S16c-12).
    expect(tidalHeatOf(JUPITER, 1821.6, 421_700, 2 * IO_E)).toBeCloseTo(4 * TIDAL_IO, 6);
  });

  it('ends volcanism on small bodies early and keeps it on Earth-sized ones (S15-19, S15-20)', () => {
    const moon = evolve({ mass: 0.0123, radius: 0.273, a: 1, iron: 0.08, role: 'moon' });
    expect(moon.values.volcanicEnd).toBeGreaterThan(1e9);
    expect(moon.values.volcanicEnd).toBeLessThan(3e9);
    const mars = evolve({ mass: 0.107, radius: 0.532, a: 1.524, water: rockyWater(0.1, 0.107) });
    expect(mars.values.volcanicEnd).toBeGreaterThan(2.5e9);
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

  it('dries a Venus within its first Gyr, and keeps an Earth’s seas (S16c-42)', () => {
    const venus = evolve({ mass: 0.815, radius: 0.949, a: 0.723, water: rockyWater(1, 0.815) });
    const dry = venus.entries.find((e) => e.event === 'water-lost')!;
    expect(dry.time).toBeLessThan(1e9);
    const earth = evolve({ mass: 1, radius: 1, a: 1, water: rockyWater(1, 1) }, SUN, {
      tectonics: 'plate',
    });
    expect(earth.values.water).toBeCloseTo(earth.start.water, 6);
  });

  it('loses steam at the energy limit, held back by diffusion (S16c-42)', () => {
    const f = fixedOf({ mass: 1, radius: 1, a: 1 });
    const context = (age: number, dt: number, a = 1) => {
      const c = stepContexts(SUN, { disk: DISK }).at(-1)!;
      return { c: { ...c, time: age, dt }, f: { ...f, a } };
    };
    const s = { ...startingValues(f, SUN), air: {} };

    // Today's Sun at 1 AU, pure steam: η π R³ F / (G M) of hydrogen, by hand. F_XUV 4.6 mW/m²
    // (Ribas et al. 2005) gives 0.1 × π × (6.371e6)³ × 4.6e-3 / (6.674e-11 × 5.972e24) = 938 kg/s,
    // nine times that in water: 2.65e20 kg a Gyr, 0.19 of an Earth ocean (1.4e21 kg). Taken in where the
    // steam is thin (step 16d), its cube times that.
    const now = context(4.6e9, 1e6);
    const perGyr = (10 - steamLeft(10, s, now.f, now.c)) * 1000;
    const solid = perGyr / steamRadius(10, now.f, now.c) ** 3;
    expect(solid).toBeGreaterThan(0.17);
    expect(solid).toBeLessThan(0.21);

    // Under strong XUV diffusion holds hydrogen to some 20 oceans a Gyr, and what is over it takes whole
    // water, oxygen and all, a ninth of what hydrogen alone would (Luger & Barnes 2015, eq. A9): so
    // the loss still grows with the XUV, but less than evenly.
    const young = context(5e7, 1e6, 0.3);
    const closer = context(5e7, 1e6, 0.1);
    const lost = 100 - steamLeft(100, s, young.f, young.c);
    const more = 100 - steamLeft(100, s, closer.f, closer.c);
    expect(lost * 1000).toBeGreaterThan(20);
    expect(lost * 1000).toBeLessThan(100);
    expect(more / lost).toBeGreaterThan(3);
    const wider = steamRadius(100, closer.f, closer.c) / steamRadius(100, young.f, young.c);
    expect(more / lost).toBeLessThan(9 * wider ** 3);
    // Other air slows it, more as the steam thins.
    const under = { ...s, air: { 'carbon-dioxide': 90 } };
    expect(1 - steamLeft(1, under, young.f, young.c)).toBeLessThan(
      1 - steamLeft(1, s, young.f, young.c),
    );

    // One long step is many short ones, across the change from one limit to the other.
    const long = context(3e7, 2e7, 0.7);
    const once = steamLeft(0.5, under, long.f, long.c);
    let many = 0.5;
    for (let k = 1; k <= 20; k++) {
      const part = context(1e7 + k * 1e6, 1e6, 0.7);
      many = steamLeft(many, under, part.f, part.c);
    }
    expect(once).toBeGreaterThan(0);
    expect(once).toBeLessThan(0.5);
    expect(many).toBeCloseTo(once, 3);
    // And a long enough one leaves none.
    const all = context(1e9, 9e8, 0.7);
    expect(steamLeft(0.5, under, all.f, all.c)).toBe(0);
  });

  it('reaches far out from a light, hot planet, whose steam then goes (step 16d of sprint 16c)', () => {
    const c = stepContexts(SUN, { disk: DISK }).at(-1)!;
    const at = (mass: number, radius: number, a: number, oceans: number) =>
      steamRadius(oceans, fixedOf({ mass, radius, a }), c);
    // Turbet et al. 2020, Fig. 2: some hundreds of km of steam round an Earth, thousands round a Mars.
    expect(at(1, 1, 0.72, 1)).toBeGreaterThan(1.08);
    expect(at(1, 1, 0.72, 1)).toBeLessThan(1.2);
    expect(at(0.35, 0.8, 0.1, 100)).toBeGreaterThan(1.8);
    // More steam, more light and less mass each reach farther; nothing reaches past the Hill sphere.
    expect(at(1, 1, 0.72, 3)).toBeGreaterThan(at(1, 1, 0.72, 0.3));
    expect(at(1, 1, 0.1, 1)).toBeGreaterThan(at(1, 1, 0.72, 1));
    expect(at(0.5, 0.8, 0.3, 1)).toBeGreaterThan(at(1, 1, 0.3, 1));
    expect(at(0.01, 0.25, 0.02, 1)).toBeLessThan(20);
    expect(at(1, 1, 0.72, 1e-3)).toBeGreaterThanOrEqual(1);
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

  it('freezes seas past the outer edge, whatever the carbon dioxide (step 15 of sprint 16c)', () => {
    // Kopparapu et al. 2014's early Mars limit: 0.32 for the Sun, less light round a red dwarf.
    expect(outerEdgeFlux(5780)).toBeCloseTo(0.32, 9);
    expect(outerEdgeFlux(3500)).toBeLessThan(0.26);
    const today = stepContexts(SUN, { disk: DISK }).at(-1)!;
    const thick = { air: { 'carbon-dioxide': 20 } };
    const at = (a: number, air = thick) => {
      const f = fixedOf({ mass: 1, radius: 1, a });
      return groundTemperature({ ...startingValues(f, SUN), ...air }, f, today);
    };
    const edge = 1 / Math.sqrt(outerEdgeFlux(SUN.temperature));
    expect(at(edge * 0.99)).toBeGreaterThan(290);
    expect(at(edge * 1.01)).toBeLessThan(273.15);
    expect(at(edge * 2)).toBeCloseTo(273.15 / Math.SQRT2, 1);
    // Thin air is under the limit anyway.
    const f = fixedOf({ mass: 1, radius: 1, a: 3 });
    const s = { ...startingValues(f, SUN), air: { nitrogen: 1 } };
    expect(groundTemperature(s, f, today)).toBe(surfaceTemperatureOf(s, f, 1 / 9, today.time));
    // Mars's rivers start when the young Sun has brightened enough, not before.
    const mars = evolve({ mass: 0.107, radius: 0.532, a: 1.524, water: rockyWater(0.005, 0.107) });
    const thaw = mars.entries.find((e) => e.event === 'water-thawed')!;
    expect(thaw.time).toBeGreaterThan(4e8);
    expect(thaw.time).toBeLessThan(8e8);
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
    // The steam is among the listed gases (step 8b), which add up to the whole.
    expect(warm.atmosphere.gases).toEqual({ nitrogen: 2, water: saturationPressure(381) });
    // Liquid under 1.6 bar, its steam is the largest gas.
    const steamy = presentDay(sea(381, { nitrogen: 0.8, 'carbon-dioxide': 0.8 }), f, SUN.age);
    expect(steamy.atmosphere.main).toBe('water');
    // Ice adds none.
    const frozen = { ...sea(250, { nitrogen: 1 }), waterState: 'ice' as const };
    expect(presentDay(frozen, f, SUN.age).atmosphere.pressure).toBe(1);
  });

  it('tells the water on the ground, by depth and cover, and none on an icy body (S16d-11)', () => {
    const f = fixedOf({ mass: 1, radius: 1, a: 1, water: rockyWater(1, 1) });
    const at = (water: number, state: 'liquid' | 'ice', g = f) =>
      presentDay(
        {
          ...startingValues(g, SUN),
          water,
          waterState: state,
          surfaceTemperature: state === 'ice' ? 250 : 290,
          air: { nitrogen: 1 },
          airless: false,
        },
        g,
        SUN.age,
      );
    // Earth's own: 2.7 km, over 71 or 72% of it.
    const earth = at(1, 'liquid').water!;
    expect(earth.depth).toBeCloseTo(2.745, 3);
    expect(earth.cover).toBeCloseTo(0.72, 2);
    expect(at(3, 'liquid').water!.cover).toBe(1);
    const small = at(0.01, 'liquid');
    expect(small.ocean).toBe('small-seas');
    expect(small.water!.cover).toBeCloseTo(0.0072, 4);
    // A frozen sea on rock has its own, and so has ice too thin to cover the ground.
    expect(at(1, 'ice').water).toEqual(earth);
    expect(at(0.01, 'ice').ice.global).toBe(false);
    expect(at(0.01, 'ice').water).toEqual(small.water);
    const moon = fixedOf({ mass: 0.02, radius: 0.4, a: 5, water: 0.4, role: 'moon' });
    expect(at(100, 'ice', moon).ice.global).toBe(true);
    expect(at(100, 'ice', moon).water).toBeUndefined();
  });

  it('tells dried seas while the ground they lay on is still there (S16d-13)', () => {
    const { values, fixed, seas, entries } = evolve(MARS);
    const world = (more: Partial<BodyStateValues> = {}) =>
      presentDay({ ...values, ...more }, fixed, SUN.age, seas);
    // Its seas froze: the last of the log's lines that took them, and the depth it began with.
    const wet = startingValues(fixed, SUN);
    const turns = entries.filter((e) => e.changes?.waterState !== undefined);
    const went = turns.filter((e) => e.changes!.waterState !== 'liquid').at(-1)!;
    expect(seas).toEqual({ depth: depthOf(wet.water, fixed), goneAt: went.time });
    expect(world().dried!.age).toBeCloseTo(SUN.age - went.time, 0);
    expect(world().dried!.cover).toBeCloseTo(seas!.depth / COVER_FULL_DEPTH, 12);
    // Not while there are seas, nor under global ice, nor with none ever.
    expect(world({ waterState: 'liquid' }).dried).toBeUndefined();
    expect(world({ waterState: 'ice', water: 1 }).dried).toBeUndefined();
    expect(presentDay(values, fixed, SUN.age).dried).toBeUndefined();
    // An Earth still wet has none gone, and ground made anew since keeps nothing.
    const earth = evolve({ ...MARS, a: 1, mass: 1, radius: 1 });
    if (earth.values.waterState === 'liquid') expect(earth.seas!.goneAt).toBeUndefined();
    const molten = evolveMade(MARS, {
      start: {},
      rules: [
        {
          id: 'renew',
          when: (s, _f, c) => c.time === SUN.age && s.clearedAt < c.time,
          odds: 1,
          time: (_s, _f, c) => c.time,
          effect: (_s, _f, c) => ({ clearedAt: c.time }),
          log: 'renewed',
        },
      ],
    });
    expect(molten.values.clearedAt).toBe(SUN.age);
    expect(molten.seas).toBeUndefined();
  });

  it('lists the notable gases only, the main one always (step 8b)', () => {
    expect(
      notableGases({ nitrogen: 1, methane: 0.05, 'carbon-dioxide': 0.005 }, 'nitrogen'),
    ).toEqual({ nitrogen: 1, methane: 0.05 });
    // Under a µbar is no gas, whatever its share; nothing at all with no air.
    expect(notableGases({ nitrogen: 5e-6, 'carbon-dioxide': 5e-7 }, 'nitrogen')).toEqual({
      nitrogen: 5e-6,
    });
    expect(notableGases({ nitrogen: 1e-7 }, 'none')).toEqual({});
    const f = fixedOf({ mass: 1, radius: 1, a: 1, water: rockyWater(1, 1) });
    const airless = { ...startingValues(f, SUN), air: { nitrogen: 1e-7 }, airless: true };
    expect(presentDay(airless, f, SUN.age).atmosphere.gases).toEqual({});
  });
});

describe('tides of a resonant chain (S16c-6, S16c-12)', () => {
  it('falls by e every `E_DAMP_TIME` after the chain breaks, to the free e’s heat', () => {
    const f = fixedOf({ mass: 0.008, radius: 0.245, a: 5.2, role: 'moon', tidalHeat: 0.2 });
    const broken = { ...f, chain: { brokenAt: 2e9, freeHeat: 0 } };
    expect(tidalHeatAt(broken, 1e9)).toBe(0.2);
    expect(tidalHeatAt(broken, 2e9)).toBe(0.2);
    expect(tidalHeatAt(broken, 2e9 + E_DAMP_TIME)).toBeCloseTo(0.2 / Math.E, 12);
    expect(tidalHeatAt(broken, 2e9 + 2 * E_DAMP_TIME)).toBeCloseTo(0.2 / Math.E ** 2, 12);
    const floor = { ...f, chain: { brokenAt: 2e9, freeHeat: 0.01 } };
    expect(tidalHeatAt(floor, 4e9)).toBeCloseTo(0.01, 6);
    // A chain that holds, and a moon in none, keep theirs.
    expect(tidalHeatAt({ ...f, chain: { freeHeat: 0 } }, 4e9)).toBe(0.2);
    expect(tidalHeatAt(f, 4e9)).toBe(0.2);
  });

  it('logs the break at its date, and the heat process follows the dying tides', () => {
    const made: Made = {
      mass: 0.008,
      radius: 0.245,
      a: 5.2,
      water: 0.08,
      iron: 0.2,
      role: 'moon',
      formedTime: 4e6,
      tidalHeat: 0.2,
      chain: { brokenAt: 3e9, freeHeat: 0 },
    };
    const out = evolveMade(made, { rules: RULES, processes: PROCESSES });
    const entry = out.entries.find((e) => e.event === 'resonance-broken')!;
    expect(entry.time).toBe(3e9);
    expect(entry.changes).toEqual({});
    expect(entry.data!['tidalHeat']).toBeCloseTo(0.2, 12);
    expect(out.values.heat).toBeCloseTo(interiorHeat(out.fixed, SUN.age), 12);
    // Once the tides had died away its rock's heat alone keeps its ocean under its shell (step 8),
    // and it was tidally heated once.
    expect(out.values.subsurfaceOcean).toBe(true);
    expect(insulatedOcean(out.values, out.fixed, SUN.age)).toBe(true);
    expect(out.events).not.toContain('ocean-under-ice-froze');
    const world = worldAlone(out.values, out.fixed, SUN.age);
    expect(world.traits).toEqual(['heated-once', 'layered']);
  });
});

describe('layering (S16c-13)', () => {
  /** A Callisto-sized icy moon with `tidalHeat`. */
  const icy = (tidalHeat: number, more: Partial<Made> = {}): Made => ({
    mass: 0.018,
    radius: 0.378,
    a: 5.2,
    water: 0.45,
    iron: 0.2,
    role: 'moon',
    formedTime: 4e6,
    tidalHeat,
    ...more,
  });

  it('starts by the melt, one layer further with the spread draw; only icy bodies have one', () => {
    expect(startingLayering('none', false)).toBe('mixed');
    expect(startingLayering('none', true)).toBe('partial');
    expect(startingLayering('partial', false)).toBe('partial');
    expect(startingLayering('partial', true)).toBe('layered');
    expect(startingLayering('full', false)).toBe('layered');
    expect(startingLayering('full', true)).toBe('layered');
    expect(startingValues(fixedOf(icy(0)), SUN).layering).toBe('mixed');
    expect(startingValues(fixedOf(icy(0)), SUN, true).layering).toBe('partial');
    expect(startingValues(fixedOf({ mass: 1, radius: 1, a: 1 }), SUN).layering).toBeUndefined();
  });

  it('becomes layered after `LAYERING_YEARS` of tides above `LAYERING_HEAT`, never back, and logs it', () => {
    const heated = evolve(icy(LAYERING_HEAT * 1.5));
    expect(heated.start.layering).toBe('mixed');
    expect(heated.values.layering).toBe('layered');
    const entry = heated.entries.find((e) => e.event === 'separated')!;
    expect(entry.changes).toEqual({ layering: 'layered' });
    // Just when it had had `LAYERING_YEARS` of them, inside a step.
    expect(entry.time).toBe(4e6 + LAYERING_YEARS);
    // Heat that dies away before `LAYERING_YEARS` leaves it mixed; one that dies after, layered.
    const early = { brokenAt: 4e6 + 0.2 * LAYERING_YEARS, freeHeat: 0 };
    expect(evolve(icy(LAYERING_HEAT * 1.5, { chain: early })).values.layering).toBe('mixed');
    const late = { brokenAt: 4e6 + 3 * LAYERING_YEARS, freeHeat: 0 };
    const kept = evolve(icy(LAYERING_HEAT * 1.5, { chain: late }));
    expect(kept.values.layering).toBe('layered');
    expect(kept.events.filter((e) => e === 'separated')).toHaveLength(1);
    // Too little tidal heat (its rock's, early, is more than `LAYERING_HEAT`): it stays as it began.
    expect(evolve(icy(LAYERING_HEAT / 2)).values.layering).toBe('mixed');
    expect(evolve(icy(LAYERING_HEAT / 2), SUN, { layering: 'partial' }).values.layering).toBe(
      'partial',
    );
  });

  it('keeps no ocean under the ice of a mixed body, however warm inside', () => {
    const warm = icy(LAYERING_HEAT / 2);
    const mixed = evolve(warm);
    expect(mixed.values.heat).toBeGreaterThan(OCEAN_HEAT);
    expect(mixed.values.subsurfaceOcean).toBe(false);
    const partial = evolve(warm, SUN, { layering: 'partial' });
    expect(partial.values.subsurfaceOcean).toBe(true);
  });

  it('darkens mixed ice, and gives the layering’s trait', () => {
    const f = fixedOf(icy(0));
    const ice = (layering: BodyStateValues['layering']): BodyStateValues => ({
      ...startingValues(f, SUN),
      water: 100,
      waterState: 'ice',
      ...(layering ? { layering } : {}),
    });
    expect(albedoOf(ice('mixed'), f, 0)).toBe(ALBEDO_BY_SURFACE.mixedIce);
    expect(albedoOf(ice('partial'), f, 0)).toBe(ALBEDO_BY_SURFACE.layeredIce);
    expect(albedoOf(ice('layered'), f, 0)).toBe(ALBEDO_BY_SURFACE.layeredIce);
    const unlayered: BodyStateValues = { ...ice('mixed') };
    delete unlayered.layering;
    expect(albedoOf(unlayered, f, 0)).toBe(ALBEDO_BY_SURFACE.ice);
    expect(worldAlone(ice('mixed'), f, SUN.age).traits).toEqual(['unlayered']);
    expect(worldAlone(ice('partial'), f, SUN.age).traits).toEqual(['partly-layered']);
    // A moon in a chain that holds, heated past `TIDAL_TRAIT`.
    const io = fixedOf(icy(2 * TIDAL_TRAIT, { chain: { freeHeat: 0 } }));
    expect(worldAlone(ice('layered'), io, SUN.age).traits).toEqual([
      'resonant',
      'tidally-heated',
      'layered',
    ]);
  });
});

describe('the ocean kept by the rock’s heat, and the shell flexed by tides (sprint 16c, step 8)', () => {
  /** An icy moon round a Jupiter at 5.2 AU (by default), `water` the share of its mass. */
  const moon = (mass: number, radiusKm: number, water: number, more: Partial<Made> = {}): Made => ({
    mass,
    radius: toEarthRadii(radiusKm),
    a: 5.2,
    water,
    iron: 0.2,
    role: 'moon',
    formedTime: 4e6,
    ...more,
  });
  const GANYMEDE = moon(0.0248, 2634.1, 0.46);
  const CALLISTO = moon(0.018, 2410.3, 0.45);
  /** Titan with 1% ammonia in its ice (`OUTER_ICES`), round a Saturn at 9.5 AU. */
  const TITAN_ICES = moon(0.0225, 2574.7, 0.42, { a: 9.5, ices: 0.08, iceMix: OUTER_ICES });
  /** Rhea and Titania: mid-sized, about half ice. */
  const RHEA = moon(0.000387, 763.8, 0.55, { a: 9.5 });
  const TITANIA = moon(0.00057, 788.9, 0.5, { a: 19.2, ices: 0.05, iceMix: OUTER_ICES });

  it('radiogenic heat: half of Earth’s per area of rock today, four times that 4.5 Gyr ago', () => {
    const earth = fixedOf({ mass: 1, radius: 1, a: 1 });
    // Earth's rock share is 0.7 here, not `EARTH_ROCK`'s 0.675.
    expect(radiogenicHeat(earth, 4.5e9)).toBeCloseTo((RADIOGENIC_SHARE * 0.7) / 0.675, 6);
    expect(radiogenicHeat(earth, 0) / radiogenicHeat(earth, 4.5e9)).toBeCloseTo(4, 1);
    // Ganymede's, about 4 mW/m² (Bland et al. 2009 take 3 to 4).
    const q = radiogenicHeat(fixedOf(GANYMEDE), 4.6e9) * EARTH_HEAT_FLOW;
    expect(q).toBeGreaterThan(0.003);
    expect(q).toBeLessThan(0.0045);
  });

  it('melts at 273 K without ammonia, at the eutectic with a 1% share', () => {
    expect(oceanMeltingPoint(fixedOf(GANYMEDE))).toBeCloseTo(273.15, 6);
    expect(oceanMeltingPoint(fixedOf(TITAN_ICES))).toBeLessThan(200);
    expect(oceanMeltingPoint(fixedOf(TITAN_ICES))).toBeGreaterThanOrEqual(176);
  });

  it('a Ganymede’s ice I shell reaches about 160 km before ice III', () => {
    const shell = thickestShell(fixedOf(GANYMEDE));
    expect(shell).toBeGreaterThan(150e3);
    expect(shell).toBeLessThan(170e3);
  });

  it('keeps oceans under the ice of a separated Ganymede, Callisto and Titan, not of a Rhea or Titania', () => {
    const layered = { layering: 'layered' as const };
    for (const made of [GANYMEDE, CALLISTO, TITAN_ICES]) {
      const out = evolve(made, SUN, layered);
      // Not by tides or the rock's falling `heat`: by what the isotopes still make.
      expect(out.values.heat).toBeLessThan(OCEAN_HEAT);
      expect(insulatedOcean(out.values, out.fixed, SUN.age)).toBe(true);
      expect(out.values.subsurfaceOcean).toBe(true);
    }
    // Unseparated (Callisto as it is thought to be), none.
    expect(evolve(CALLISTO).values.subsurfaceOcean).toBe(false);
    for (const made of [RHEA, TITANIA]) {
      const out = evolve(made, SUN, layered);
      expect(insulatedOcean(out.values, out.fixed, SUN.age)).toBe(false);
      expect(out.values.subsurfaceOcean).toBe(false);
    }
  });

  it('renews an icy shell flexed over an ocean by tides of `OCEAN_HEAT` (Enceladus), not without them', () => {
    // An Enceladus: 252 km, tides ≈ 0.025 forced by its chain, layered.
    const enceladus = moon(1.8e-5, 252.1, 0.4, {
      a: 9.5,
      tidalHeat: 0.025,
      chain: { freeHeat: 0 },
    });
    const flexed = evolve(enceladus, SUN, { layering: 'layered' });
    expect(flexed.values.subsurfaceOcean).toBe(true);
    expect(flexed.values.renewedAt).toBe(SUN.age);
    expect(worldAlone(flexed.values, flexed.fixed, SUN.age).surface).toBe('icy');
    // Its chain broke 2 Gyr ago: the tides faded, the ocean froze and the surface aged from then.
    const broken = { ...enceladus, chain: { brokenAt: 2.6e9, freeHeat: 0 } };
    const old = evolve(broken, SUN, { layering: 'layered' });
    expect(old.values.subsurfaceOcean).toBe(false);
    const faded = 2.6e9 + E_DAMP_TIME * Math.log(0.025 / OCEAN_HEAT);
    expect(old.values.renewedAt).toBeCloseTo(faded, -6);
    expect(worldAlone(old.values, old.fixed, SUN.age).surface).toBe('cratered-ice');
  });
});
