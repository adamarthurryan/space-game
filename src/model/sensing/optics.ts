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
