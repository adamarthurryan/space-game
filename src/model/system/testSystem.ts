/**
 * A synthetic star–planet–moon system with Earth-like values, for the `system/` and `sim/` tests (which may
 * not import `scenarios/`). The moon's orbit is circular and in the planet's xy plane, starting on +x,
 * so tests can aim at it in closed form. Test-only.
 */

import { buildBodySystem, type BodyInput, type BodySystem } from './body';

export const MU_STAR = 1.327_124_400_18e11;
export const MU_PLANET = 398_600.4418;
export const MU_MOON = 4902.8;
export const PLANET_A = 1.496e8;
export const MOON_A = 384_400;
export const PLANET_RADIUS = 6371;
export const PLANET_ATMOSPHERE = 100;
export const MOON_RADIUS = 1737.4;

/** The moon's angle from +x at t: θ0 + n·t. */
export const moonMeanMotion = Math.sqrt(MU_PLANET / MOON_A ** 3);

export function syntheticSystem(moonPhase = 0): BodySystem {
  return buildBodySystem(2_451_545, [
    {
      id: 'star',
      name: 'Star',
      class: 'star',
      parentId: null,
      mu: MU_STAR,
      radius: 695_700,
      atmosphereHeight: 0,
    },
    {
      id: 'planet',
      name: 'Planet',
      class: 'planet',
      parentId: 'star',
      mu: MU_PLANET,
      radius: PLANET_RADIUS,
      atmosphereHeight: PLANET_ATMOSPHERE,
      orbit: {
        a: PLANET_A,
        e: 0.0167,
        i: 0,
        lan: 0,
        argp: 1.8,
        meanAnomaly: 0.3,
        meanMotion: Math.sqrt(MU_STAR / PLANET_A ** 3),
      },
    },
    {
      id: 'moon',
      name: 'Moon',
      class: 'moon',
      parentId: 'planet',
      mu: MU_MOON,
      radius: MOON_RADIUS,
      atmosphereHeight: 0,
      orbit: {
        a: MOON_A,
        e: 0,
        i: 0,
        lan: 0,
        argp: 0,
        meanAnomaly: moonPhase,
        meanMotion: moonMeanMotion,
      },
    },
  ]);
}

/** The outer planet of `circularSystem`: Mars-like, at 1.524 AU. */
export const OUTER_A = 1.524 * 1.496e8;
export const MU_OUTER = 42_828.37;
export const OUTER_RADIUS = 3389.5;

/**
 * The planning tests' system (sprint 7): the planet and an outer planet on circular orbits in
 * the ecliptic, and a circular equatorial moon, so tools can be checked against analytic values.
 * The planets start on +x; the outer planet is `outerPhase` ahead. Test-only.
 */
export function circularSystem(moonPhase = 0, outerPhase = 0): BodySystem {
  const base = syntheticSystem(moonPhase);
  const inputs: BodyInput[] = Object.values(base.bodies).map((b) => {
    const { id, name, class: cls, parentId, mu, radius, atmosphereHeight, orbit } = b;
    const out: BodyInput = { id, name, class: cls, parentId, mu, radius, atmosphereHeight };
    if (orbit) out.orbit = id === 'planet' ? { ...orbit, e: 0, argp: 0, meanAnomaly: 0 } : orbit;
    return out;
  });
  inputs.push({
    id: 'outer',
    name: 'Outer',
    class: 'planet',
    parentId: 'star',
    mu: MU_OUTER,
    radius: OUTER_RADIUS,
    atmosphereHeight: 0,
    orbit: {
      a: OUTER_A,
      e: 0,
      i: 0,
      lan: 0,
      argp: 0,
      meanAnomaly: outerPhase,
      meanMotion: Math.sqrt(MU_STAR / OUTER_A ** 3),
    },
  });
  return buildBodySystem(2_451_545, inputs);
}
