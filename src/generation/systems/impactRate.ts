/**
 * The bombardment's rate (S16c-36, S16c-38 in planning/sprint-16c.md): how many craters fall on a
 * body, in closed form, so any span of years is integrated exactly. Pure but for the few draws of
 * `drawSpike` and `drawBasins`.
 *
 * **The Sun's curve.** Neukum's lunar chronology (Neukum, Ivanov & Hartmann 2001, Space Sci. Rev. 96,
 * 55; the form and numbers as in Nesvorný et al. 2023, arXiv:2303.17736, eq. 1): the Moon gathered,
 * in the last T Gyr, N₁ = 5.44 × 10⁻¹⁴ (e^(6.93 T) − 1) + 8.38 × 10⁻⁴ T craters of 1 km or more per
 * km². Run forward from the Solar System's start, 4.57 Gyr ago, that is a rate falling by e every
 * 144 Myr (`BOMBARD_DECAY`) over a steady tail. The falling part is what building the planets left
 * over (Morbidelli et al. 2018, arXiv:1801.03756; Nesvorný et al. 2023: asteroids and comets gave
 * the Moon's basins next to nothing), so a system's late spike comes on top without counting twice.
 *
 * **Sizes.** N(≥ D) = N₁ (D / 1 km)^−`CRATER_SLOPE`, one power law. Its 2.3 joins Neukum's production
 * function as this chronology was fitted with it (N₂₀/N₁ = 10⁻³, Nesvorný et al. 2023, sect. 11) and
 * the Moon's largest craters: about 200 of 150 km or more (Bottke & Norman 2017) and 43 of 300 km
 * (Neumann et al. 2015) also fall by that slope. The 2001 polynomial, extrapolated or not, gives 2.3
 * times more at 300 km. On the Moon's 3.8 × 10⁷ km² that is 76 N₁ basins.
 *
 * **A body's share** (`bodyScale`): gravity gathers impactors (1 + v_esc²/v∞²; for a moon, its planet's
 * at the moon's distance, 2 v_orb², too: Zahnle et al. 2003, Icarus 163, 263), and the same impactor
 * leaves a larger crater at higher speed and lower gravity (D ∝ g^−0.22 v^0.44 d^0.78: Schmidt &
 * Housen 1987; Holsapple 1993). With no more than that, the Moon's steady rate gives Ganymede and Titan
 * within a factor of 1.5 of the comet rates of Nesvorný et al. (2023, arXiv:2307.15670), and Mars 1.2
 * times the Moon's impacts per area, as theirs.
 *
 * Below, Nesvorný et al. 2023 without an arXiv number, and every section of it, is arXiv:2303.17736.
 */

import { next, normal, type Rng } from '../../foundation/math/rng';
import { DATED_BASINS, MAX_CRATER_RADII } from '../../model/system/body';
import type { SystemRate } from '../../model/system/record';
import type { BodyRate, Impact } from './types';

// ---- The Sun's curve ------------------------------------------------------------------------------

/** Years since the Solar System began (Nesvorný et al. 2023), where Neukum's T starts. */
const SOLAR_AGE = 4.57e9;
/** Years for the early rate to fall by e: 1 / 6.93 Gyr. */
export const BOMBARD_DECAY = 1e9 / 6.93;
/** Craters ≥ 1 km per km² the Moon's place would gather from the falling part, from the start on. */
export const EARLY_CRATERS = 5.44e-14 * Math.exp(SOLAR_AGE / BOMBARD_DECAY);
/** …and from the steady tail, per year: today's rate on the Moon. */
export const STEADY_RATE = 8.38e-13;

// ---- Sizes ----------------------------------------------------------------------------------------

/** The cumulative slope of crater sizes, 1 km to basins. */
export const CRATER_SLOPE = 2.3;
/** A basin: a crater at least this wide, km. */
export const BASIN_KM = 300;
/** How many basins are dated, and the widest crater in radii: the model's, which checks them (S16d-14). */
export { DATED_BASINS, MAX_CRATER_RADII };
/** km: the impactor that leaves a 300 km crater on the Moon (Miljković et al. 2016)… */
export const BASIN_IMPACTOR = 20;
/** …and the largest leftover, about Ceres. Anything larger is an embryo: a giant impact. */
export const LARGEST_LEFTOVER = 940;
/** The crater grows as the impactor's width, the speed and the gravity to these powers. */
export const SIZE_EXPONENT = 0.78;
const SPEED_EXPONENT = 0.44;
const GRAVITY_EXPONENT = -0.22;

// ---- The late spike (S16c-36) ---------------------------------------------------------------------

/** Years after the collapse at which the giants' orbits go unstable: uniform. */
export const SPIKE_TIME = [5e7, 1e9] as const;
/**
 * Years for the spike to fall by e. Comets loosed by the giants' instability have done 90% of their
 * hitting in 55 Myr and 99% in 370 Myr (Nesvorný et al. 2023, sect. 4.2): 24 and 80 Myr as
 * exponentials, so between them.
 */
export const SPIKE_DECAY = 5e7;
/** The Moon's surface, km². */
export const MOON_AREA = 3.79e7;
/**
 * What a spike brings the Moon's place, in craters ≥ 1 km per km², log-uniform, for the Sun's 20 M⊕
 * of comets (`SOLAR_DEBRIS`): 100 comets of 10 km or more hit the Moon if most break up on the way
 * in, 600 if none do (1 700 to 10⁴ hit Earth, 17 times as many: Nesvorný et al. 2023, sect. 4.2),
 * each leaving a crater of 150 km or more (their sect. 4.2, after Johnson et al. 2016).
 */
export const SPIKE_CRATERS = [100, 600].map((n) => (n / MOON_AREA) * 150 ** CRATER_SLOPE) as [
  number,
  number,
];
/**
 * …and this many times more where a giant crossed the system (a grand tack or a giant that moved
 * in), as for the water it throws in (`GRAND_TACK_WATER_BOOST`, S14-7).
 */
export const SPIKE_MOVED_BOOST = 3;
/** M⊕ of solids beyond the outermost planet when the Sun's giants went unstable (Nesvorný 2018). */
export const SOLAR_DEBRIS = 20;

// ---- The record's start ---------------------------------------------------------------------------

/**
 * Years a body that melted through needs before its crust holds a basin. The Moon's magma ocean took
 * 150 to 200 Myr to freeze under its crust (Maurice et al. 2020, Sci. Adv. 6, eaba8949), and basins
 * made before sank away (Miljković et al. 2021): it is why the Moon has about 50 and not ten times as
 * many (Nesvorný et al. 2023, sect. 8; Zhu et al. 2019). Used for every such body: Mars's oldest
 * ground starts as late (4.27 to 4.4 Gyr ago, their sect. 13) and Mercury's later still (Marchi et
 * al. 2013), for reasons not agreed on.
 */
export const CRUST_DELAY = 1.75e8;

// ---- A body's share -------------------------------------------------------------------------------

/**
 * Impactors meet a planet at this share of its orbital speed round the star (S16c-16): ecliptic
 * comets' encounter speeds, about 5 km/s at Jupiter and 3 at Saturn (Zahnle, Schenk, Levison and
 * Dones 2003, "Cratering rates in the outer Solar System", Icarus 163, 263).
 */
export const ENCOUNTER_SHARE = 0.4;
/** Earth's orbital speed, km/s: a planet's round a star of mass M at a AU is this times √(M/a). */
const EARTH_ORBIT_SPEED = 29.78;

/** What is hit: AU from the star, km/s, and gravity relative to Earth's. */
export interface Target {
  a: number;
  escapeSpeed: number;
  gravity: number;
  /** A moon's speed round its planet, km/s. */
  orbitSpeed?: number | undefined;
}

/** The speed impactors come at before the body or its planet pulls them, km/s. */
export const encounterSpeed = (a: number, starMass: number): number =>
  ENCOUNTER_SHARE * EARTH_ORBIT_SPEED * Math.sqrt(starMass / a);

/**
 * The typical speed of impacts, km/s (S16c-16; Zahnle et al. 2003): an impactor meets the planet at
 * v∞, falls to a moon's orbit (gaining 2 v_orb²), meets the moon moving at v_orb in any direction (one
 * v_orb² more on average), then falls onto the body: v² = v∞² + 3 v_orb² + v_esc².
 */
export const hitSpeed = (t: Omit<Target, 'gravity'>, starMass: number): number =>
  Math.sqrt(encounterSpeed(t.a, starMass) ** 2 + 3 * (t.orbitSpeed ?? 0) ** 2 + t.escapeSpeed ** 2);

/** Impacts per area, relative to a body with no pull far from any planet. */
const focusing = (t: Target, starMass: number): number =>
  1 + (2 * (t.orbitSpeed ?? 0) ** 2 + t.escapeSpeed ** 2) / encounterSpeed(t.a, starMass) ** 2;

/** The Moon, which the curve was measured on. */
const MOON_TARGET: Target = { a: 1, escapeSpeed: 2.38, gravity: 0.1654, orbitSpeed: 1.02 };
const MOON_FOCUSING = focusing(MOON_TARGET, 1);
/** The typical speed of impacts on the Moon, km/s: 12.4. */
export const MOON_SPEED = hitSpeed(MOON_TARGET, 1);

/** How wide the crater of one impactor is, relative to its crater on the Moon. */
export const craterScale = (t: Target, starMass: number): number =>
  (t.gravity / MOON_TARGET.gravity) ** GRAVITY_EXPONENT *
  (hitSpeed(t, starMass) / MOON_SPEED) ** SPEED_EXPONENT;

/** Craters of a size per area, relative to the Moon's for the same rain of impactors. */
export const bodyScale = (t: Target, starMass: number): number =>
  (focusing(t, starMass) / MOON_FOCUSING) * craterScale(t, starMass) ** CRATER_SLOPE;

/** The width of the impactor that leaves a crater of `craterKm`, km. */
export const impactorKm = (craterKm: number, t: Target, starMass: number): number =>
  BASIN_IMPACTOR * (craterKm / (BASIN_KM * craterScale(t, starMass))) ** (1 / SIZE_EXPONENT);

/** The widest crater a body can have, km: `MAX_CRATER_RADII`, or `LARGEST_LEFTOVER`'s. */
export const widestCrater = (t: Target, radiusKm: number, starMass: number): number =>
  Math.min(
    MAX_CRATER_RADII * radiusKm,
    BASIN_KM * craterScale(t, starMass) * (LARGEST_LEFTOVER / BASIN_IMPACTOR) ** SIZE_EXPONENT,
  );

// ---- The rate, integrated -------------------------------------------------------------------------

/** ∫ of (1/τ) e^−(t−t₀)/τ e^−k(to−t) dt over `from` to `to`, `from` ≥ t₀. */
function decayed(t0: number, tau: number, k: number, from: number, to: number): number {
  const start = Math.exp(-(from - t0) / tau);
  const span = to - from;
  if (k === 0) return start * -Math.expm1(-span / tau);
  const x = (1 / tau - k) * span;
  // (e^−kΔ − e^−Δ/τ) / (1 − kτ), steady as kτ nears 1.
  const ratio = Math.abs(x) < 1e-9 ? 1 : -Math.expm1(-x) / x;
  return (start * Math.exp(-k * span) * ratio * span) / tau;
}

/**
 * Craters of 1 km or more per km² a body gathers between two dates (years after the collapse) and
 * keeps at the second, if they are lost at `loss` per year (by lava, `craters.ts`): none by default.
 */
export function cratersBetween(b: BodyRate, from: number, to: number, loss = 0): number {
  const start = Math.max(from, 0);
  if (!(to > start)) return 0;
  const span = to - start;
  const steady = loss === 0 ? span : -Math.expm1(-loss * span) / loss;
  let sum = b.early * decayed(0, BOMBARD_DECAY, loss, start, to) + b.steady * steady;
  if (b.spike && to > b.spike.time) {
    const { time, craters } = b.spike;
    sum += craters * decayed(time, SPIKE_DECAY, loss, Math.max(start, time), to);
  }
  return b.scale * sum;
}

/** The rate at `time` without the body's own `scale`: the rain where it is, per km² per year. */
export function rainAt(b: BodyRate, time: number): number {
  const { spike } = b;
  return (
    (b.early / BOMBARD_DECAY) * Math.exp(-time / BOMBARD_DECAY) +
    b.steady +
    (spike && time >= spike.time
      ? (spike.craters / SPIKE_DECAY) * Math.exp(-(time - spike.time) / SPIKE_DECAY)
      : 0)
  );
}

/**
 * Asteroids' part of today's large impacts inside the belt, the rest being comets': about 3 a Gyr of
 * 10 km or more on Earth against 0.7 (Nesvorný et al. 2023, sects. 4.1 and 4.2, with disruption).
 */
export const ASTEROID_SHARE = 0.8;

/**
 * A body's rate in a system: its steady part from asteroids and comets if it is `inner` (inside the
 * asteroid belt), from comets alone if not, and its pull.
 */
export function bodyRate(
  system: SystemRate,
  t: Target,
  starMass: number,
  inner: boolean,
): BodyRate {
  const steady = inner
    ? ASTEROID_SHARE * system.asteroids + (1 - ASTEROID_SHARE) * system.comets
    : system.comets;
  return {
    scale: bodyScale(t, starMass),
    early: EARLY_CRATERS * system.leftovers,
    steady: STEADY_RATE * steady,
    ...(system.spike ? { spike: { ...system.spike } } : {}),
  };
}

// ---- Draws ----------------------------------------------------------------------------------------

const logUniform = (rng: Rng, lo: number, hi: number) => lo * (hi / lo) ** next(rng);

/** The system's late spike for `debris` (relative to the Sun's), `moved` by a giant that crossed it. */
export function drawSpike(
  rng: Rng,
  debris: number,
  moved: boolean,
): NonNullable<SystemRate['spike']> {
  const [early, late] = SPIKE_TIME;
  const time = early + (late - early) * next(rng);
  const craters = logUniform(rng, ...SPIKE_CRATERS) * debris * (moved ? SPIKE_MOVED_BOOST : 1);
  return { time, craters };
}

/** A Poisson number of this mean; past 50 by its normal limit. */
export function poisson(rng: Rng, mean: number): number {
  if (!(mean > 0)) return 0;
  if (mean > 50) return Math.max(0, Math.round(normal(rng, mean, Math.sqrt(mean))));
  const u = next(rng);
  let p = Math.exp(-mean);
  let sum = p;
  let n = 0;
  while (u > sum && n < 1000) {
    n++;
    p *= mean / n;
    sum += p;
  }
  return n;
}

/** A date between two, by the rate: which part of the rain, then its own law inverted. */
function drawTime(rng: Rng, b: BodyRate, from: number, to: number): number {
  const early = b.early * decayed(0, BOMBARD_DECAY, 0, from, to);
  const steady = b.steady * (to - from);
  const spikeFrom = b.spike ? Math.max(from, b.spike.time) : to;
  const spike =
    b.spike && to > spikeFrom
      ? b.spike.craters * decayed(b.spike.time, SPIKE_DECAY, 0, spikeFrom, to)
      : 0;
  const part = next(rng) * (early + steady + spike);
  const u = next(rng);
  const falling = (start: number, tau: number) =>
    Math.min(to, start - tau * Math.log1p(u * Math.expm1(-(to - start) / tau)));
  if (part < early) return falling(from, BOMBARD_DECAY);
  if (part < early + spike) return falling(spikeFrom, SPIKE_DECAY);
  return from + u * (to - from);
}

/** A body's basins (S16c-38): how many in all, and the largest, dated, oldest first. */
export interface Basins {
  count: number;
  largest: Impact[];
}

/**
 * A crater `drawBasins` drew up to `drawnTo` km, at the same place in the size law cut off at `widest`
 * instead: the width the same draw gives on a body with that limit (S16d-7 in planning/sprint-16d.md).
 * From 300 km to `widest`, in the same order, and hardly changed when far under both limits. `widest`
 * is over 300 km.
 */
export function resizedCrater(craterKm: number, drawnTo: number, widest: number): number {
  // Nothing lost, so the same limit but for rounding.
  if (Math.abs(widest / drawnTo - 1) < 1e-9) return craterKm;
  const least = BASIN_KM ** -CRATER_SLOPE;
  const share = (least - craterKm ** -CRATER_SLOPE) / (least - drawnTo ** -CRATER_SLOPE);
  const size = least - share * (least - widest ** -CRATER_SLOPE);
  return Math.min(widest, Math.max(BASIN_KM, size ** (-1 / CRATER_SLOPE)));
}

/**
 * The basins a body of this radius gathers from `from` (when its crust could hold them) to `to`: a
 * Poisson number of the mean its rate, area and the size law give, and the `DATED_BASINS` largest of
 * that many drawn from the law, up to `widest`, each with a date of its own.
 */
export function drawBasins(
  rng: Rng,
  b: BodyRate,
  radiusKm: number,
  widest: number,
  from: number,
  to: number,
): Basins {
  if (!(widest > BASIN_KM) || !(to > from)) return { count: 0, largest: [] };
  const least = BASIN_KM ** -CRATER_SLOPE;
  const most = widest ** -CRATER_SLOPE;
  const area = 4 * Math.PI * radiusKm ** 2;
  const count = poisson(rng, cratersBetween(b, from, to) * area * (least - most));
  const largest: Impact[] = [];
  // The largest of n from the law, then the largest of the n − 1 below it, and so on.
  let below = 1;
  for (let k = 0; k < Math.min(count, DATED_BASINS); k++) {
    below *= next(rng) ** (1 / (count - k));
    largest.push({
      time: drawTime(rng, b, from, to),
      craterKm: (most + (1 - below) * (least - most)) ** (-1 / CRATER_SLOPE),
    });
  }
  return { count, largest: largest.sort((p, q) => p.time - q.time) };
}
