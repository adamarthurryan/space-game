/**
 * The analogues (planning/sprint-15.md, "Tests"; step 7): hand-made starting states for bodies of
 * the solar system round a 4.6 billion year old Sun, each evolved through stage 6's processes and
 * rules over many streams. "Usually like them" means at least `PASS_SHARE` of the runs meet the
 * plan's description of the body today.
 */

import { describe, expect, it } from 'vitest';
import { RULES } from './evolution/rules';
import { FREE_E, IO_E, tidalHeatOf, type BodyStateValues } from './evolution/state';
import { OCEAN_HEAT } from './evolution/processes';
import { EARTH, evolveMade, MARS, MOON, rockyWater, SUN, type Made } from './evolution/testBodies';
import { presentDay } from './evolution/presentDay';
import type { HistoryEntry } from './types';
import type { WorldFacts } from '../../model/system/body';

const RUNS = 200;
const PASS_SHARE = 0.7;
const JUPITER = 317.8;
const km = (radiusKm: number) => radiusKm / 6371;

interface Run {
  start: BodyStateValues;
  values: BodyStateValues;
  world: WorldFacts;
  events: string[];
  entries: HistoryEntry[];
}

/** The share of `RUNS` streams in which `test` holds for `made` evolved with every rule. */
function passShare(name: string, made: Made, test: (r: Run) => boolean): number {
  let passed = 0;
  for (let k = 0; k < RUNS; k++) {
    const out = evolveMade(made, { rules: RULES, seed: `analogue-${name}-${k}` });
    const world = presentDay(out.values, out.fixed, SUN.age);
    if (test({ ...out, world })) passed++;
  }
  return passed / RUNS;
}

const GYR = 1e9;
const volcanismOverBefore = (r: Run, time: number) =>
  !r.values.volcanic && r.values.volcanicEnd !== undefined && r.values.volcanicEnd < time;

const MERCURY: Made = {
  mass: 0.0553,
  radius: 0.383,
  a: 0.387,
  iron: 0.7,
  water: rockyWater(0.001, 0.0553),
};
const VENUS: Made = { mass: 0.815, radius: 0.949, a: 0.723, water: rockyWater(1, 0.815) };
/**
 * A Galilean moon of a Jupiter, the hand-made Jovian system of S16c-12: formed a few million years in,
 * as a giant's disk moons now do, its tides from its own eccentricity: Io's, Europa's and Ganymede's
 * forced by their chain, Callisto's free (`FREE_E`).
 */
const galilean = (
  radiusKm: number,
  distanceKm: number,
  mass: number,
  water: number,
  e: number,
): Made => ({
  mass,
  radius: km(radiusKm),
  a: 5.2,
  water,
  iron: 0.2,
  role: 'moon',
  formedTime: 4e6,
  tidalHeat: tidalHeatOf(JUPITER, radiusKm, distanceKm, e),
  ...(e > FREE_E
    ? { chain: { freeHeat: tidalHeatOf(JUPITER, radiusKm, distanceKm, FREE_E) } }
    : {}),
});
const IO = galilean(1821.6, 421_700, 0.015, 0, IO_E);
const EUROPA = galilean(1560.8, 671_034, 0.008, 0.08, 0.009);
const GANYMEDE = galilean(2634.1, 1_070_412, 0.0248, 0.46, 0.0013);
const CALLISTO = galilean(2410.3, 1_882_709, 0.018, 0.45, FREE_E);

describe(`the analogues (at least ${PASS_SHARE * 100}% of ${RUNS} runs each)`, () => {
  it('Mercury: airless, dry, cratered or volcanic, its volcanoes silent before 3 Gyr', () => {
    const share = passShare(
      'mercury',
      MERCURY,
      (r) =>
        r.world.atmosphere.main === 'none' &&
        r.values.water === 0 &&
        r.world.ocean === 'none' &&
        (r.world.surface === 'cratered' || r.world.surface === 'volcanic') &&
        volcanismOverBefore(r, 3 * GYR),
    );
    expect(share).toBeGreaterThanOrEqual(PASS_SHARE);
  });

  it('Venus: a runaway greenhouse, over 30 bar of carbon dioxide, no water, over 500 K', () => {
    const share = passShare(
      'venus',
      VENUS,
      (r) =>
        r.values.runaway &&
        (r.values.air['carbon-dioxide'] ?? 0) > 30 &&
        r.world.atmosphere.main === 'carbon-dioxide' &&
        r.values.water === 0 &&
        r.world.temperature > 500,
    );
    expect(share).toBeGreaterThanOrEqual(PASS_SHARE);
  });

  it('Earth: liquid water for over 3.5 Gyr, nitrogen near 1 bar, temperate, plate tectonics', () => {
    const share = passShare(
      'earth',
      EARTH,
      (r) =>
        r.values.waterState === 'liquid' &&
        r.world.ocean === 'surface' &&
        r.values.wetYears > 3.5 * GYR &&
        r.world.atmosphere.main === 'nitrogen' &&
        r.world.atmosphere.pressure! > 0.5 &&
        r.world.atmosphere.pressure! < 2 &&
        r.world.temperature > 273 &&
        r.world.temperature < 310 &&
        r.values.tectonics === 'plate',
    );
    expect(share).toBeGreaterThanOrEqual(PASS_SHARE);
  });

  it('Mars: air under 0.1 bar, once wet and now dry or frozen, ice under the soil, volcanoes silent', () => {
    const share = passShare(
      'mars',
      MARS,
      (r) =>
        r.world.atmosphere.pressure! < 0.1 &&
        r.values.wetYears > 0 &&
        (r.values.waterState === 'ice' || r.values.waterState === 'none') &&
        r.world.ocean === 'none' &&
        r.world.ice.subsurface &&
        volcanismOverBefore(r, 4.6 * GYR),
    );
    expect(share).toBeGreaterThanOrEqual(PASS_SHARE);
  });

  it('the Moon: a magma ocean, lava plains, airless, its volcanoes silent before 3 Gyr', () => {
    const share = passShare(
      'moon',
      MOON,
      (r) =>
        r.start.melt === 'full' &&
        r.events.includes('lava-plains') &&
        r.world.atmosphere.main === 'none' &&
        volcanismOverBefore(r, 3 * GYR),
    );
    expect(share).toBeGreaterThanOrEqual(PASS_SHARE);
  });

  it('Io: volcanic today', () => {
    expect(passShare('io', IO, (r) => r.world.volcanic && r.world.surface === 'volcanic')).toBe(1);
  });

  it('Europa: an ocean under its ice today, not volcanic', () => {
    const share = passShare(
      'europa',
      EUROPA,
      (r) => r.world.ocean === 'under-ice' && r.world.surface === 'icy' && !r.world.volcanic,
    );
    expect(share).toBe(1);
  });

  // Made here without its layering draw, so unseparated: no ocean. Separated, as the real one is,
  // its rock's heat keeps one (`insulatedOcean`, sprint 16c's step 8; `processes.test.ts`).
  it('Ganymede: under `OCEAN_HEAT` today, unseparated, so no ocean under its ice, not volcanic, and old ice (S16c-12, S16c-18)', () => {
    const share = passShare(
      'ganymede',
      GANYMEDE,
      (r) =>
        r.values.heat < OCEAN_HEAT &&
        !r.world.volcanic &&
        r.world.ocean === 'none' &&
        r.world.surface === 'cratered-ice',
    );
    expect(share).toBe(1);
  });

  it('Callisto: neither volcanic nor an ocean under ice, never melted through, no lava plains, old ice', () => {
    const share = passShare(
      'callisto',
      CALLISTO,
      (r) =>
        !r.world.volcanic &&
        r.world.ocean === 'none' &&
        r.world.surface === 'cratered-ice' &&
        r.start.melt !== 'full' &&
        !r.events.includes('lava-plains'),
    );
    expect(share).toBe(1);
  });
});
