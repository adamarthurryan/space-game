/** Light in real units: what a star sheds on a body, and what the body sends to a viewer (sprint 16e). */

import { FILTERS } from '../../foundation/content/telescopes';
import { AU_KM } from '../../foundation/math/units';
import { daylightSight } from '../surface/heat';
import type { StarInfo } from '../system/body';

/** One value for each of the map's three bands: red, green, blue, as its colour maps are. */
export type Bands = readonly [number, number, number];

/** A body seen as a point: too small to show a disc. */
export interface PointBody {
  /** km. */
  radius: number;
  /** The mean share of light its surface sends back, by band. */
  reflectance: Bands;
}

/** The three bands' wavelengths, metres: those of the red, green and blue filters. */
export const BAND_RANGES: readonly [red: Range, green: Range, blue: Range] = [
  rangeOf(FILTERS.red),
  rangeOf(FILTERS.green),
  rangeOf(FILTERS.blue),
];
type Range = readonly [number, number];
function rangeOf({ centre, width }: { centre: number; width: number }): Range {
  return [centre - width / 2, centre + width / 2];
}

/** Planck's constant (J s), the speed of light (m/s) and Boltzmann's constant (J/K), exact by the SI of 2019. */
export const PLANCK = 6.62607015e-34;
export const LIGHT_SPEED = 299_792_458;
const BOLTZMANN = 1.380649e-23;
/** hc / k, m K. */
const C2 = (PLANCK * LIGHT_SPEED) / BOLTZMANN;
/** 2 k⁴ / (h³ c²), W/(m² sr K⁴): a black body's whole radiance is π⁴ / 15 of this by its temperature's fourth power. */
const RADIANCE = (2 * BOLTZMANN ** 4) / (PLANCK ** 3 * LIGHT_SPEED ** 2);

/** W/m² at 1 AU: the Sun's light of every wavelength (IAU 2015 resolution B3, arXiv:1510.07674). */
export const SOLAR_CONSTANT = 1361;

/** The star's light of every wavelength on a body, W/m², at a distance in km. */
export const allSunlight = (star: StarInfo, distance: number): number =>
  (SOLAR_CONSTANT * star.luminosity) / (distance / AU_KM) ** 2;

/**
 * The share of a black body's light between two wavelengths, metres. A star is taken for one at its surface temperature. The
 * Sun's measured light above the air (ASTM G173-03) is 4, 6 and 8% more than this in red, green and blue. Red
 * dwarfs, whose molecules take light away, fit less well.
 */
export const shareOf = (kelvin: number, range: Range): number =>
  thermalRadiance(kelvin, range) / (((RADIANCE * Math.PI ** 4) / 15) * kelvin ** 4);

/** The star's light on a body, W/m² in each band, by its temperature, its luminosity and the distance, km. */
export function sunlight(star: StarInfo, distance: number): Bands {
  const all = allSunlight(star, distance);
  const [red, green, blue] = BAND_RANGES;
  const part = (range: Range) => all * shareOf(star.temperature, range);
  return [part(red), part(green), part(blue)];
}

/**
 * What a lit, matt surface sends back, W/m²/sr per band (Lambert's law). `cosine` is of the star's angle from
 * overhead. **Three.js's own light is its twin** (`BRDF_Lambert`), given the light in these units.
 */
export function radiance(reflectance: Bands, light: Bands, cosine: number): Bands {
  const lit = Math.max(0, cosine) / Math.PI;
  return [
    reflectance[0] * light[0] * lit,
    reflectance[1] * light[1] * lit,
    reflectance[2] * light[2] * lit,
  ];
}

/** Terms of the sum in `tail`: enough for 1 part in 1,000 up to 4,000 K at 8 to 12 µm, the hardest case. */
const TERMS = 32;
/** ∫ x³ / (eˣ − 1) from x to infinity (Widger and Woodall 1976, Bull. Am. Meteorol. Soc. 57, 1217). */
function tail(x: number): number {
  let sum = 0;
  for (let n = 1; n <= TERMS; n++) {
    sum += Math.exp(-n * x) * (x ** 3 / n + (3 * x ** 2) / n ** 2 + (6 * x) / n ** 3 + 6 / n ** 4);
  }
  return sum;
}

/**
 * What ground at a temperature gives off between two wavelengths, metres, W/m²/sr: Planck's law, as if it were black, which
 * rock and ice nearly are at 8 to 12 µm. For what shines in a visible band too, by `BAND_RANGES`. **Will have a twin in a
 * shader** (step 13): the sum as it stands, or a table made from it.
 */
export function thermalRadiance(kelvin: number, range: Range): number {
  if (kelvin <= 0) return 0;
  const at = (wavelength: number) => tail(C2 / (wavelength * kelvin));
  return RADIANCE * kelvin ** 4 * (at(range[1]) - at(range[0]));
}

/**
 * All the light of a body too small to show a disc, W/m² at the viewer: by its phase (rad, the angle at the body
 * between star and viewer, 0 when full) and its distance, km. A matt ball's: two thirds of its reflectance when full, and
 * (sin α + (π − α) cos α) / π of that at a phase α (as in arXiv:1112.4476). So it is the sum of what its disc would show
 * by `radiance`, and a body doesn't jump in brightness as it turns to a point.
 */
export function pointFlux(body: PointBody, light: Bands, phase: number, distance: number): Bands {
  const shown = (Math.sin(phase) + (Math.PI - phase) * Math.cos(phase)) / Math.PI;
  const k = (2 / 3) * Math.max(0, shown) * (body.radius / distance) ** 2;
  const part = (band: 0 | 1 | 2) => k * body.reflectance[band] * light[band];
  return [part(0), part(1), part(2)];
}

/**
 * Lumens per watt of each band: 683 at 555 nm (the candela's definition), times how well the eye sees the band on average
 * (`daylightSight`).
 */
export const EFFICACY: Bands = [
  efficacy(BAND_RANGES[0]),
  efficacy(BAND_RANGES[1]),
  efficacy(BAND_RANGES[2]),
];
function efficacy([from, to]: Range): number {
  const steps = 100;
  let sum = 0;
  for (let k = 0; k < steps; k++) {
    sum += daylightSight((from + ((k + 0.5) / steps) * (to - from)) * 1e9);
  }
  return (683 * sum) / steps;
}

/** An eye's measure of light: cd/m² from W/m²/sr per band, or lux from W/m². In the eye's shaders it is a product with `EFFICACY`. */
export const luminanceOf = (light: Bands): number =>
  EFFICACY[0] * light[0] + EFFICACY[1] * light[1] + EFFICACY[2] * light[2];
