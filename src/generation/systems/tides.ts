/**
 * Tidal locking to the star (S13-23, S14-6), shared by stage 5 (a locked planet has no moons,
 * S14-14) and the conversion (its day is its year).
 *
 * A planet is locked when its locking time (Gladman et al. 1996: ω a⁶ I Q / (3 G M★² k₂ R⁵), from
 * a 12-hour day) is shorter than the star's age.
 *
 * Tides raised in a planet also round its orbit (decision 643): `circularisationTime` is the
 * e-folding time of its eccentricity (Goldreich & Soter 1966; Jackson, Greenberg & Barnes 2008,
 * ApJ 678, 1396, eq. 1 without the star's tide).
 */

import { AU_KM, G, SECONDS_PER_DAY, SECONDS_PER_HOUR, TWO_PI } from '../../foundation/math/units';
import {
  conditionsOf,
  coreRadius,
  EARTH_RADIUS_KM,
  GM_EARTH,
  GM_SUN,
  radiusOf,
  totalMass,
} from './physical';
import type { StarFacts } from '../../model/system/record';
import type { WorkingBody } from './types';

/** The day a planet's spin is assumed to start with, for the locking time, s. */
const INITIAL_DAY = 12 * SECONDS_PER_HOUR;
/**
 * Moment of inertia factor, tidal Q and Love number k₂: solid worlds (sub-Neptunes too) and those
 * with envelopes.
 */
const TIDES = {
  solid: { inertia: 0.33, q: 100, k2: 0.3 },
  gaseous: { inertia: 0.25, q: 1e5, k2: 0.4 },
} as const;
/**
 * Above this share of gas a planet's tides are a gaseous world's. Sprint 13's line between solid
 * and gaseous radii, kept when that moved to 10% (S15-17), so ice giants still lock as before.
 */
export const GASEOUS_TIDES_FROM = 0.02;

/**
 * The planet's modified tidal quality factor Q'ₚ = 3Q/2k₂ for rounding orbits (decision 643):
 * about 10² for solid worlds, and between 10⁵ and 10⁶ for giants (Jackson, Greenberg & Barnes
 * 2008 fit hot Jupiters with 10^6.5; 10^5.5 is the middle of the usual range).
 */
export const CIRCULARISATION_Q = { solid: 100, gaseous: 10 ** 5.5 } as const;

/** Whether a planet's tides are a gaseous world's: a sub-Neptune's are spent in its core. */
function hasGaseousTides(planet: WorkingBody): boolean {
  return (
    planet.kind !== 'sub-neptune' && planet.mass.gas / totalMass(planet.mass) >= GASEOUS_TIDES_FROM
  );
}

/** Years for a planet to lock to its star (S13-23). Masses in M⊕ and M☉, a in AU, R in R⊕. */
export function lockingTime(
  planet: WorkingBody,
  a: number,
  radiusEarths: number,
  starMass: number,
): number {
  const mass = totalMass(planet.mass);
  const tides = hasGaseousTides(planet) ? TIDES.gaseous : TIDES.solid;
  const m = (mass * GM_EARTH) / G; // kg
  const mStar = (starMass * GM_SUN) / G;
  const aKm = a * AU_KM;
  const r = radiusEarths * EARTH_RADIUS_KM;
  const omega = TWO_PI / INITIAL_DAY;
  const seconds =
    (omega * aKm ** 6 * tides.inertia * m * tides.q) / (3 * G * mStar ** 2 * tides.k2 * r ** 3);
  return seconds / (SECONDS_PER_DAY * 365.25);
}

/**
 * Years for a planet's eccentricity to fall by a factor e under the tides raised in it (decision
 * 643): τₑ = (4/63) Q'ₚ (mₚ/M★) (a³/G M★)^½ (a/Rₚ)⁵ (Jackson, Greenberg & Barnes 2008, eq. 1, the
 * planet's term; Goldreich & Soter 1966). Masses in M⊕ and M☉, a in AU, R in R⊕.
 */
export function circularisationTime(
  planet: WorkingBody,
  a: number,
  radiusEarths: number,
  starMass: number,
): number {
  const q = hasGaseousTides(planet) ? CIRCULARISATION_Q.gaseous : CIRCULARISATION_Q.solid;
  const massRatio = (totalMass(planet.mass) * GM_EARTH) / (starMass * GM_SUN);
  const aKm = a * AU_KM;
  const r = radiusEarths * EARTH_RADIUS_KM;
  const seconds =
    (4 / 63) * q * massRatio * Math.sqrt(aKm ** 3 / (starMass * GM_SUN)) * (aKm / r) ** 5;
  return seconds / (SECONDS_PER_DAY * 365.25);
}

/**
 * The radius a planet's tides are raised in, R⊕: a sub-Neptune's are raised and spent in its solid
 * core (S15-17); others at their radius today.
 */
export function tidalRadius(planet: WorkingBody, star: StarFacts): number {
  return planet.kind === 'sub-neptune'
    ? coreRadius(planet.mass)
    : radiusOf(planet.mass, conditionsOf(planet, star));
}

/**
 * Whether a planet is tidally locked to its star (S13-23). A sub-Neptune locks as its bare core
 * would (S15-17).
 */
export function isLocked(planet: WorkingBody, star: StarFacts): boolean {
  return lockingTime(planet, planet.a, tidalRadius(planet, star), star.mass) < star.age;
}
