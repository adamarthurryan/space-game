/**
 * The main belt and the Kuiper belt as whole populations (S16b-22 in planning/sprint-16b.md), in the
 * sources' units: AU, degrees, km, kg. Counts are of bodies above a RADIUS of 1, 10 and 100 km;
 * the sources count by diameter, so these are their counts above 2, 20 and 200 km.
 *
 * **The main belt**
 * - Edges: 2.1 to 3.3 AU, about the 2.08 to 3.27 AU of Pitjeva & Pitjev's model.
 * - Mass: 4.008 × 10⁻⁴ Earth masses (Pitjeva & Pitjev 2018, Astronomy Letters 44, 554,
 *   arXiv:1811.05191).
 * - Over 100 and 10 km: 22 and 1 884, counted in JPL's Small-Body Database
 *   (https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html; asteroids with a from 2.1 to 3.3 AU and a
 *   measured diameter over 200 and 20 km). Its known asteroids are practically complete there.
 * - Over 1 km: about 600 000, an estimate. NASA gives 1.1 to 1.9 million over 1 km in diameter
 *   (https://science.nasa.gov/solar-system/asteroids/facts/); 1.5 million falls to 2 km by the
 *   slope there, −1.29 (Yoshida & Nakamura 2007, as quoted by Morbidelli et al. 2021,
 *   arXiv:2012.03823).
 * - Largest: Ceres, by SBDB's diameter, 939.4 km.
 * - Eccentricity and inclination: root mean squares over the same 1 884 (0.154, 12.3°).
 * - Kinds, of known asteroids: more than 75% C, about 17% S, and M many of the rest
 *   (https://nssdc.gsfc.nasa.gov/planetary/text/asteroids.txt).
 *
 * **The Kuiper belt**
 * - Edges: 30 to 50 AU by convention, from Neptune to the drop in numbers; most of it is between
 *   39.4 and 47.8 AU (Pitjeva & Pitjev 2018).
 * - Mass: 1.97 × 10⁻² Earth masses, the 31 largest trans-Neptunian objects included (the same
 *   paper). Estimates from counts scatter from 0.01 to 0.2.
 * - Counts, all estimates good to a factor of a few: from 10⁵ over 100 km in diameter (75 000 in
 *   the classical belt and the Plutinos, Morbidelli et al. 2021, table 1; 130 000 in the main
 *   classical belt, Petit et al. 2011, AJ 142, 131, arXiv:1108.4836, table 5). A tenth as many are
 *   over 200 km; below 100 km the cumulative slope is −2.1, down to 3 700 times as many over 2 km
 *   (both Morbidelli et al. 2021).
 * - Largest: Pluto, 1 188.3 km (`physical.ts`).
 * - Eccentricity and inclination: root mean squares over the 1 685 objects of absolute magnitude
 *   under 7 with a from 30 to 50 AU in the Small-Body Database (0.152, 15.4°). Surveys look near the
 *   ecliptic, so the true inclination is somewhat higher.
 * - Kinds: taken as all icy.
 *
 * All retrieved 2026-12-26.
 */

import type { BeltClass, BeltKind } from '../../../model/system/body';

export interface BeltRow {
  id: string;
  name: string;
  kind: BeltKind;
  /** AU. */
  inner: number;
  outer: number;
  e: number;
  /** Degrees, to the ecliptic. */
  i: number;
  /** Earth masses. */
  mass: number;
  /** By radius. */
  counts: { over1km: number; over10km: number; over100km: number };
  /** km. */
  largestRadius: number;
  composition: Record<BeltClass, number>;
}

/** Outward. */
export const BELTS: readonly BeltRow[] = [
  {
    id: 'main-belt',
    name: 'Main Belt',
    kind: 'asteroid',
    inner: 2.1,
    outer: 3.3,
    e: 0.154,
    i: 12.3,
    mass: 4.008e-4,
    counts: { over1km: 600_000, over10km: 1_884, over100km: 22 },
    largestRadius: 469.7,
    composition: { stony: 0.17, carbonaceous: 0.75, metal: 0.08, icy: 0 },
  },
  {
    id: 'kuiper-belt',
    name: 'Kuiper Belt',
    kind: 'kuiper',
    inner: 30,
    outer: 50,
    e: 0.152,
    i: 15.4,
    mass: 1.97e-2,
    counts: { over1km: 370_000_000, over10km: 2_900_000, over100km: 10_000 },
    largestRadius: 1188.3,
    composition: { stony: 0, carbonaceous: 0, metal: 0, icy: 1 },
  },
];
