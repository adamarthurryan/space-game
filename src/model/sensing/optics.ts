/** How sharp a telescope can be: every picture is diffraction limited (S16e-24). */

import type { Telescope } from '../../foundation/content/telescopes';
import type { View } from './framing';
import { notBuilt } from './notBuilt';

/** The finest detail, rad: 1.22 × wavelength ÷ aperture, both in metres. */
export const sharpness: (aperture: number, wavelength: number) => number = notBuilt('sharpness');

/** The blur to draw, as a Gaussian's width (its standard deviation) in pixels of a picture `SENSOR_GRID` high. */
export const blurPixels: (telescope: Telescope, wavelength: number, view: View) => number =
  notBuilt('blurPixels');
