/**
 * The star through time (S15-15 in planning/sprint-15.md): its brightening and its XUV, for stage 6.
 *
 * - **Brightening:** L(t) = L_now / (1 + 0.4 (1 − t/age)), the faint young Sun's rule of Gough
 *   (1981, Solar Physics 74, 21): L(t) = [1 + 2/5 (1 − t/t⊙)]⁻¹ L⊙, so a star starts at 1/1.4 ≈ 71%
 *   of its present light. Applied to every star with its own age.
 * - **XUV** (X-rays and extreme ultraviolet): saturated, a fixed share of the star's light, until
 *   `saturationTime`, then falling as t^−β. β = 1.23 is Ribas et al. (2005, ApJ 622, 680) for the
 *   Sun's 0.1–120 nm flux, F = 29.7 τ^−1.23 erg s⁻¹ cm⁻² at 1 AU (τ in Gyr), saturated before
 *   0.1 Gyr (the same law Zahnle & Catling 2017, arXiv:1702.03386, eq. 30, use with t_x = 0.1 Gyr).
 *   Jackson et al. (2012, arXiv:1111.0031) find FGK saturation times of 10^7.8 to 10^8.3 years with
 *   no clear trend; M dwarfs stay active far longer, to about 1 Gyr (the plan's figure). The XUV
 *   follows the star's present light, not the brightening: it is tied to the star's activity.
 */

import { lateTrack } from '../lateStar';
import type { LateStar, StarFacts, StarType } from '../../../model/system/record';

/** The brightening's strength: L was 1/(1 + this) of today's at the start (Gough 1981). */
export const BRIGHTENING = 0.4;
/** Ribas et al. (2005): the XUV falls as t^−β after saturation. */
export const XUV_DECAY = 1.23;
/** Years the XUV stays saturated, by star type (Jackson et al. 2012 for FGK; M dwarfs ~1 Gyr). */
export const SATURATION_TIME: Readonly<Record<StarType, number>> = {
  F: 1e8,
  G: 1e8,
  K: 2e8,
  M: 1e9,
};
/** The Sun's age, years, where its XUV is 1 by definition. */
export const SUN_AGE = 4.6e9;
/**
 * The Sun's XUV at 1 AU today, W/m² (Ribas et al. 2005: 29.7 × 4.6^−1.23 ≈ 4.6 erg s⁻¹ cm⁻²;
 * Zahnle & Catling's L_x = 1.6 × 10³⁰ erg/s saturated gives the same within 10%).
 */
export const SUN_XUV_FLUX = 4.6e-3;

/** How many times today's XUV the Sun gave while saturated: (age / t_sat)^β ≈ 111. */
const SATURATED_GAIN = (SUN_AGE / SATURATION_TIME.G) ** XUV_DECAY;

/** What the late track needs of the star (S16b-12). */
type LateFacts = Pick<StarFacts, 'luminosity' | 'age'> &
  Partial<Pick<StarFacts, 'late' | 'temperature' | 'mass' | 'lifetime'>>;

/**
 * An evolved star at `time` (S16b-12): undefined before turnoff and on the main sequence; `late`
 * itself from the star's age on, so the last step's star is today's to the bit.
 */
export function lateAt(star: LateFacts, time: number): LateStar | undefined {
  const { late } = star;
  if (!late || time <= late.turnoff) return undefined;
  if (time >= star.age) return late;
  return lateTrack(
    {
      luminosity: star.luminosity,
      temperature: star.temperature!,
      mass: star.mass!,
      lifetime: star.lifetime!,
    },
    (time - late.turnoff) / star.lifetime!,
  );
}

/**
 * The star's light at `time` years after collapse, relative to the Sun's today (S15-15). Gough's
 * brightening runs to the star's age, or to turnoff for an evolved star (whose `luminosity` is the
 * turnoff's), which then follows its late track (S16b-13).
 */
export function luminosityAt(star: LateFacts, time: number): number {
  const late = lateAt(star, time);
  if (late) return late.luminosity;
  const end = star.late ? star.late.turnoff : star.age;
  return star.luminosity / (1 + BRIGHTENING * (1 - Math.min(time, end) / end));
}

/** The star's mass at `time`, M☉: the main-sequence mass until it starts losing it (S16b-12). */
export function starMassAt(star: StarFacts, time: number): number {
  return lateAt(star, time)?.mass ?? star.mass;
}

/** The star's radius at `time`, R☉ (S16b-12). */
export function starRadiusAt(star: StarFacts, time: number): number {
  return lateAt(star, time)?.radius ?? star.radius;
}

/** The star's surface temperature at `time`, K (S16b-12). */
export function starTemperatureAt(star: StarFacts, time: number): number {
  return lateAt(star, time)?.temperature ?? star.temperature;
}

/**
 * How much wider orbits round the star are at `time` than when it formed: M_turnoff/M(t), as the
 * star loses mass slowly (adiabatically) on the giant branch (S16b-13). Exactly 1 before.
 */
export function orbitScaleAt(star: StarFacts, time: number): number {
  const late = lateAt(star, time);
  return late ? star.mass / late.mass : 1;
}

/** The star's XUV at `time`, relative to the Sun's today. */
export function xuvAt(star: Pick<StarFacts, 'luminosity' | 'type'>, time: number): number {
  const ts = SATURATION_TIME[star.type];
  return star.luminosity * SATURATED_GAIN * (Math.max(time, ts) / ts) ** -XUV_DECAY;
}

/** ∫₀ᵗ of `xuvAt` per unit of present light, years (the closed form of the saturated power law). */
function fluenceYears(type: StarType, time: number): number {
  const ts = SATURATION_TIME[type];
  if (time <= ts) return SATURATED_GAIN * time;
  return SATURATED_GAIN * (ts + (ts / (XUV_DECAY - 1)) * (1 - (time / ts) ** (1 - XUV_DECAY)));
}

/** What the Sun gave at 1 AU up to its age: the unit of `xuvFluence`. */
const EARTH_FLUENCE = fluenceYears('G', SUN_AGE);

/**
 * The XUV received at 1 AU from collapse to `time`, as a share of what the Sun has given Earth
 * (Zahnle & Catling's I_xuv, before dividing by a²).
 */
export function xuvFluence(star: Pick<StarFacts, 'luminosity' | 'type'>, time: number): number {
  return (star.luminosity * fluenceYears(star.type, Math.max(0, time))) / EARTH_FLUENCE;
}

/** The XUV received at 1 AU between `from` and `to`, relative to the Sun's today × years. */
export function xuvDose(
  star: Pick<StarFacts, 'luminosity' | 'type'>,
  from: number,
  to: number,
): number {
  return (
    star.luminosity * (fluenceYears(star.type, Math.max(0, to)) - fluenceYears(star.type, from))
  );
}
