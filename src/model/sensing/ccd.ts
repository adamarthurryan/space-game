/** A detector that counts light: the CCD and the thermal sensor (sprint 16e). */

import type { Filter, Sensor, Telescope } from '../../foundation/content/telescopes';
import type { View } from './framing';
import { notBuilt } from './notBuilt';

export interface Exposure {
  /** Seconds of game time. */
  seconds: number;
}

/**
 * Electrons a pixel collects from a radiance in the filter's band, W/m²/sr: by the aperture's area, the sky a
 * pixel covers (`pixelAngle`, rad on a side), the time and the band.
 */
export const electrons: (
  radiance: number,
  telescope: Telescope,
  sensor: Sensor,
  pixelAngle: number,
  exposure: Exposure,
  filter: Filter,
) => number = notBuilt('electrons');

/** The spread of the count: photon noise, read noise and dark current together, electrons. */
export const noiseOf: (electrons: number, sensor: Sensor, exposure: Exposure) => number =
  notBuilt('noiseOf');

/** The time that puts the brightest part, a radiance in W/m²/sr, just under saturation. */
export const autoExposure: (
  brightest: number,
  telescope: Telescope,
  sensor: Sensor,
  pixelAngle: number,
  filter: Filter,
) => Exposure = notBuilt('autoExposure');

/** How far the world turns in an exposure, in pixels at the disc's centre. `spin` is in rad/s. */
export const smearPixels: (
  spin: number,
  exposure: Exposure,
  view: View,
  angularDiameter: number,
) => number = notBuilt('smearPixels');
