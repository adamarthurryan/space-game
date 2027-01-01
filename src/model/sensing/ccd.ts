/** A detector that counts light: the CCD and the thermal sensor (sprint 16e). */

import type { Filter, Sensor, Telescope } from '../../foundation/content/telescopes';
import { LIGHT_SPEED, PLANCK } from './light';
import { pixelAngleOf, wavelengthOf } from './optics';
import type { View } from './framing';

export interface Exposure {
  /** Seconds of game time. */
  seconds: number;
}

/** How full the automatic exposure leaves the brightest pixel: a choice, with room above it for the grain. */
export const AUTO_FILL = 0.8;
/**
 * Seconds: the longest exposure the automatic one takes, as Hubble's Wide Field Camera 3 does (0.5 to 3,600 s; STScI, WFC3
 * Instrument Handbook, 6.2). There is no shortest: see `autoExposure`.
 */
export const LONGEST = 3600;

/** Electrons for each joule of light that falls on the sensor: a photon's energy is that of the band's middle. */
export const electronsPerJoule = (sensor: Sensor, filter: Filter): number =>
  (sensor.efficiency * wavelengthOf(sensor, filter)) / (PLANCK * LIGHT_SPEED);

/**
 * Electrons a pixel collects from a radiance in the filter's band, W/m²/sr: by the aperture's area, the sky a
 * pixel covers (`pixelAngle`, rad on a side), the time and the band. The colour picture is three exposures, so it is
 * counted by the red, green and blue filters, each with its own band's radiance. No light is lost at mirrors or filters, as
 * the telescopes' figures don't say how much.
 *
 * **Its twin is in `COUNT`, in `app/render/sensor/sensorPasses.ts`**: in proportion to the radiance, so its factor is this of a radiance of 1.
 */
export function electrons(
  radiance: number,
  telescope: Telescope,
  sensor: Sensor,
  pixelAngle: number,
  exposure: Exposure,
  filter: Filter,
): number {
  const area = Math.PI * (telescope.aperture / 2) ** 2;
  const joules = radiance * area * pixelAngle ** 2 * exposure.seconds;
  return joules * electronsPerJoule(sensor, filter);
}

/**
 * The spread of the count (one standard deviation): photon noise, read noise and dark current together, electrons. The dark current's
 * mean is taken off the count, as it is in every published picture; its noise stays. **Its twin is in `COUNT` too.**
 */
export const noiseOf = (electrons: number, sensor: Sensor, { seconds }: Exposure): number =>
  Math.sqrt(Math.max(0, electrons) + sensor.dark * seconds + sensor.readNoise ** 2);

/**
 * The time that puts the brightest part, a radiance in W/m²/sr, just under saturation (`AUTO_FILL`), or `LONGEST`. It may be
 * far shorter than any shutter's, for a bright world in a large telescope: a real one would put a dark
 * filter in the way, and the picture would be the same but for the smear.
 */
export function autoExposure(
  brightest: number,
  telescope: Telescope,
  sensor: Sensor,
  pixelAngle: number,
  filter: Filter,
): Exposure {
  const rate = electrons(brightest, telescope, sensor, pixelAngle, { seconds: 1 }, filter);
  return {
    seconds: Math.min(LONGEST, (AUTO_FILL * sensor.fullWell) / (Math.max(0, rate) + sensor.dark)),
  };
}

/** How far the world turns in an exposure, in pixels at the disc's centre. `spin` is in rad/s. */
export const smearPixels = (
  spin: number,
  { seconds }: Exposure,
  view: View,
  angularDiameter: number,
): number => turnPixels(spin * seconds, view, angularDiameter);

/**
 * The same of a turn in rad, seen from any side: if the middle of its disc is a pole and stays, the ground at its edge goes nearly as far.
 */
export function turnPixels(turn: number, view: View, angularDiameter: number): number {
  if (turn === 0) return 0;
  // The ground there moves at the spin by the radius, and is nearer than the centre by a radius.
  const radius = Math.sin(angularDiameter / 2);
  return (Math.abs(turn) * (radius / (1 - radius))) / pixelAngleOf(view);
}

/** Pixels: what moves no farther than this in an exposure is drawn as it stands at its end (sprint 16e's step 14, as its plan has it). */
export const SMEAR_FROM = 0.5;

/**
 * At how many moments of an exposure something is drawn, which are then averaged, if it moves `pixels` meanwhile: one if that is no more than
 * `SMEAR_FROM`; else so many that it goes `step` pixels at most from one to the next, or `most` of them. `step` is a pixel, or the width of the
 * optics' blur if that is wider (`blurPixels`): Gaussians as far apart as they are wide add up to an even trail.
 */
export const momentsOf = (pixels: number, step: number, most: number): number =>
  pixels <= SMEAR_FROM ? 1 : Math.max(2, Math.min(most, Math.ceil(pixels / step)));
