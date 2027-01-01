/**
 * The drifters (steps 16e and 16f of sprint 16c, decisions 676 and 677): the asteroids that cross the
 * inner planets' orbits. How many a system's impact rate needs, for their statistics
 * (`evolution/background.ts`), and the named strays, which are the largest few of them (`fitStrays`).
 * Pure, with no draws. All sizes are radii; the sources count by diameter.
 *
 * A number of bodies N, each with a mean chance P a year of hitting a planet, strikes it F = N P times
 * a year, so N = F / P, with F the rate that makes the system's craters today (`impactRate.ts`): the
 * two can't disagree. P goes as the speed the bodies meet the planet at over the volume they roam
 * (Öpik 1951, Proc. R. Irish Acad. 54A, 165), so as M★^½ R^−3.5 for a region reaching out to R. Round
 * a small star, whose inner region is small, few bodies keep up the same rate.
 */

import type { Piece } from './evolution/belts';
import { ASTEROID_SHARE, EARLY_CRATERS, LARGEST_LEFTOVER, rainAt, STEADY_RATE } from './impactRate';
import { lateOrbitScale, todayStar } from './lateStar';
import { smallRadiusKm, totalMass } from './physical';
import { massAt } from './smallBodies';
import type { SystemRate } from '../../model/system/record';
import type { WorkingSmallBody, WorkingSystem } from './types';

// ---- How many ------------------------------------------------------------------------------------

/**
 * Near-Earth asteroids over 1 km in diameter strike Earth 1.62 times in a million years (1.51 to 1.74:
 * NEOMOD3, Nesvorný et al. 2024, arXiv:2404.18805, table 5)…
 */
const EARTH_STRIKES = 1.62e-6;
/** …and each has this chance a year of it, at 1 km (the same, sect. 5.4, between its 15 and 20 mag). */
const EARTH_CHANCE = 1.84e-9;
/**
 * Of those over 1 km in diameter, the share over 1 km in radius: the same paper's slopes, 1.86 up to
 * 1.39 km and 2.63 above (table 2).
 */
const TWICE_AS_WIDE = 1.39 ** -1.86 * (2 / 1.39) ** -2.63;
/** Drifters over 1 km in radius for the Sun's rate and region: 180 or so. */
export const SOLAR_DRIFTERS = (EARTH_STRIKES / EARTH_CHANCE) * TWICE_AS_WIDE;
/** Their cumulative slope from 1 km up (the same table 2). */
export const DRIFTER_SLOPE = 2.63;
/** AU: how far out the Sun's inner region reaches, the main belt's outer edge. */
const SOLAR_EDGE = 3.3;

/**
 * Today's rain of impactors on the inner planets by where it comes from, each as a share of the
 * whole steady rain on the Sun's: what building the planets left over, asteroids and comets. They
 * add up to `rainAt` of an inner planet's rate.
 */
export function rainToday(
  rate: SystemRate,
  age: number,
): { leftovers: number; asteroids: number; comets: number } {
  const from = (early: number, steady: number, spike?: SystemRate['spike']) =>
    rainAt({ scale: 1, early, steady, ...(spike ? { spike } : {}) }, age) / STEADY_RATE;
  return {
    leftovers: from(EARLY_CRATERS * rate.leftovers, 0),
    asteroids: ASTEROID_SHARE * rate.asteroids,
    comets: from(0, STEADY_RATE * (1 - ASTEROID_SHARE) * rate.comets, rate.spike),
  };
}

/**
 * Drifters over 1 km (N = F / P, above) under a rain relative to the Sun's, in a region reaching out
 * to `edge` (AU) round a star of this mass.
 */
export const drifterCount = (rain: number, edge: number, starMass: number): number =>
  (SOLAR_DRIFTERS * rain * (edge / SOLAR_EDGE) ** 3.5) / Math.sqrt(starMass);

/**
 * One slope, from its number over 1 km, up to the largest thing left over (`LARGEST_LEFTOVER`); none under one
 * body.
 */
export function drifterLaw(over1km: number): Piece[] {
  if (!(over1km >= 1)) return [];
  const from = Math.min(over1km ** (1 / DRIFTER_SLOPE), LARGEST_LEFTOVER / 2);
  return [{ from, count: over1km / from ** DRIFTER_SLOPE, slope: DRIFTER_SLOPE }];
}

// ---- The named strays (step 16f) ------------------------------------------------------------------

/** km: the smallest stray worth a name, a named comet's smallest too. */
export const SMALLEST_STRAY = 1;

/**
 * Holds the named strays to the drifters' size law: going from the largest, the n-th is no larger than
 * the n-th largest drifter, and one that would be under `SMALLEST_STRAY` isn't there. So there are never
 * more of them than drifters of their size, and in a system with plenty they stay as drawn. One made
 * smaller keeps its orbit, make-up and dates.
 *
 * It runs last in stage 5, once the rate is known. The rate counts the belt's asteroids, the leftovers
 * and the comets but no strays, so nothing goes round in a circle. The other bodies keep their ids,
 * which may skip a number.
 */
export function fitStrays(ws: WorkingSystem): WorkingSystem {
  const { star, disk, impactRate } = ws;
  if (!star || !disk || !impactRate) throw new Error('fitStrays: the rate is not set yet');
  const strays = ws.smallBodies.filter((b) => b.group === 'stray');
  if (strays.length === 0) return ws;
  // As `backgroundStep` will count them today, a red giant's widened orbits with it.
  const belt = ws.belts.find((b) => b.group === 'inner-belt');
  const edge = (belt?.outer ?? disk.iceLines.water) * lateOrbitScale(star);
  const { leftovers, asteroids, comets } = rainToday(impactRate, star.age);
  const [law] = drifterLaw(
    drifterCount(leftovers + asteroids + comets, edge, todayStar(star).mass),
  );

  const fitted = new Map<string, WorkingSmallBody | null>();
  const history = { ...ws.history };
  strays
    .map((b) => ({ b, radius: smallRadiusKm(b.mass) }))
    .sort((p, q) => q.radius - p.radius)
    .forEach(({ b, radius }, k) => {
      const most = law ? law.from * (law.count / (k + 1)) ** (1 / law.slope) : 0;
      if (most < SMALLEST_STRAY) {
        fitted.set(b.id, null);
        delete history[b.id];
      } else if (radius > most) {
        const mass = massAt(b.mass, most, b.a, star.mass);
        fitted.set(b.id, { ...b, mass });
        history[b.id] = history[b.id]!.map((e) =>
          e.event === 'formed' ? { ...e, data: { ...e.data, mass: totalMass(mass) } } : e,
        );
      }
    });
  if (fitted.size === 0) return ws;
  const smallBodies = ws.smallBodies.flatMap(
    (b) => fitted.get(b.id) ?? (fitted.has(b.id) ? [] : [b]),
  );
  return { ...ws, smallBodies, history };
}
