/**
 * Tidal locking to the star (S13-23, S14-6), shared by stage 5 (a locked planet has no moons,
 * S14-14) and the conversion (its day is its year).
 *
 * A planet is locked when its locking time (Gladman et al. 1996: ω a⁶ I Q / (3 G M★² k₂ R⁵), from
 * a 12-hour day) is shorter than the star's age.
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
import type { StarFacts, WorkingBody } from './types';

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

/** Years for a planet to lock to its star (S13-23). Masses in M⊕ and M☉, a in AU, R in R⊕. */
export function lockingTime(
  planet: WorkingBody,
  a: number,
  radiusEarths: number,
  starMass: number,
): number {
  const mass = totalMass(planet.mass);
  const gaseous = planet.kind !== 'sub-neptune' && planet.mass.gas / mass >= GASEOUS_TIDES_FROM;
  const tides = gaseous ? TIDES.gaseous : TIDES.solid;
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
 * Whether a planet is tidally locked to its star (S13-23). A sub-Neptune's tides are raised and
 * spent in its solid core, so it locks as its bare core would (S15-17).
 */
export function isLocked(planet: WorkingBody, star: StarFacts): boolean {
  const radius =
    planet.kind === 'sub-neptune'
      ? coreRadius(planet.mass)
      : radiusOf(planet.mass, conditionsOf(planet, star));
  return lockingTime(planet, planet.a, radius, star.mass) < star.age;
}
