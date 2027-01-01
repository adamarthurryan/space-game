/** How sharp a telescope can be: every picture is diffraction limited (S16e-24). */

import type { Filter, Sensor, Telescope } from '../../foundation/content/telescopes';
import type { View } from './framing';

/** Pixels: how high every sensor's picture is, whatever the screen's. One is one pixel of the sensor (S16e-21). */
export const SENSOR_GRID = 1024;

/** rad: the sky one pixel covers, on a side. */
export const pixelAngleOf = (view: View): number => view.field / SENSOR_GRID;

/**
 * The wavelengths a sensor counts through a filter, metres. The filters are for visible light, so a sensor that sees none
 * of it (the thermal one) has its own whole range.
 */
export function bandOf(sensor: Sensor, { centre, width }: Filter): readonly [number, number] {
  const sees = centre >= sensor.range[0] && centre <= sensor.range[1];
  return sees ? [centre - width / 2, centre + width / 2] : sensor.range;
}
/** …and their middle, which stands for all of them in the blur and in a photon's energy. */
export function wavelengthOf(sensor: Sensor, filter: Filter): number {
  const [from, to] = bandOf(sensor, filter);
  return (from + to) / 2;
}

/** The finest detail, rad: 1.22 × wavelength ÷ aperture, both in metres. */
export const sharpness = (aperture: number, wavelength: number): number =>
  (1.22 * wavelength) / aperture;

/**
 * A round mirror's pattern has a bright middle that a Gaussian of 0.42 × wavelength ÷ aperture (its standard
 * deviation) fits best, about a third of the way out to its first dark ring (Zhang, Zerubia and Olivo-Marin 2007, Appl. Opt. 46, 1819;
 * Wikipedia's "Airy disk" gives its double). The rings are left out.
 */
const GAUSSIAN = 0.42 / 1.22;

/** The blur to draw, as a Gaussian's width (its standard deviation) in pixels of a picture `SENSOR_GRID` high. */
export const blurPixels = (telescope: Telescope, wavelength: number, view: View): number =>
  (GAUSSIAN * sharpness(telescope.aperture, wavelength)) / pixelAngleOf(view);

/** 2 J₁(x) / x, with J₁ Bessel's function (Abramowitz and Stegun 1964, 9.4.4 and 9.4.6). */
export function jinc(x: number): number {
  const at = Math.abs(x);
  const sum = (t: number, parts: readonly number[]) => parts.reduceRight((s, c) => s * t + c, 0);
  if (at <= 3) return 2 * sum((at / 3) ** 2, NEAR);
  const t = 3 / at;
  return (2 * sum(t, FAR) * Math.cos(at + sum(t, TURN))) / (at * Math.sqrt(at));
}
const NEAR = [0.5, -0.56249985, 0.21093573, -0.03954289, 0.00443319, -0.00031761, 0.00001109];
const FAR = [0.79788456, 0.00000156, 0.01659667, 0.00017105, -0.00249511, 0.00113653, -0.00020033];
const TURN = [-2.35619449, 0.12499612, 0.0000565, -0.00637879, 0.00074348, 0.00079824, -0.00029166];

/** The error function, to 1.5 × 10⁻⁷ (Abramowitz and Stegun 1964, 7.1.26). */
function erf(x: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-x * x);
  return x < 0 ? -y : y;
}

/** Pixels: the finest detail from which a point shows its rings, and to which it is the smooth blur that discs have. */
export const RINGS_FROM = [2, 4] as const;

/**
 * The share of a point's light that falls in a pixel `dx`, `dy` pixels from it, where the finest detail (`sharpness`) is `finest` pixels
 * wide: the pattern a round mirror gives, with its rings (S16e-24; Airy 1835: (π / 4) (D / λ)² (2 J₁(x) / x)², with x = π θ D / λ). Under a few
 * pixels the rings are finer than the picture, and it is the blur's Gaussian (`blurPixels`). Over all pixels it comes to 1. **Its
 * twin is `POINT_SHARE` in `app/render/sensor/sensorPasses.ts`.**
 */
export function pointShare(dx: number, dy: number, finest: number): number {
  const [from, to] = RINGS_FROM;
  const t = Math.min(1, Math.max(0, (finest - from) / (to - from)));
  const rings = t * t * (3 - 2 * t);
  let share = 0;
  if (rings < 1) {
    const wide = Math.max(GAUSSIAN * finest, 1e-3) * Math.SQRT2;
    const across = (d: number) => 0.5 * (erf((d + 0.5) / wide) - erf((d - 0.5) / wide));
    share += (1 - rings) * across(dx) * across(dy);
  }
  if (rings > 0) {
    let sum = 0;
    // The mean over the pixel, by four places in it.
    for (const x of [-0.25, 0.25])
      for (const y of [-0.25, 0.25])
        sum += jinc((Math.PI * 1.22 * Math.hypot(dx + x, dy + y)) / finest) ** 2;
    share += (rings * (Math.PI / 4) * (1.22 / finest) ** 2 * sum) / 4;
  }
  return share;
}
/** …and how far out the rings' peaks have sunk to `faint` of a point's whole light, pixels: past that they needn't be drawn. */
export function pointReach(finest: number, faint: number): number {
  const least = 1.5 + 4 * GAUSSIAN * finest;
  if (finest <= RINGS_FROM[0]) return least;
  // Far out (2 J₁(x) / x)² peaks at 8 / (π x³).
  const x = ((1.22 / finest) ** 2 * (2 / faint)) ** (1 / 3);
  return Math.max(least, (x * finest) / (Math.PI * 1.22));
}
