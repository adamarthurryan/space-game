/** A detector that counts light: the CCD and the thermal sensor (sprint 16e). */

import {
  MIRRORS_GLOW,
  type Filter,
  type Sensor,
  type Telescope,
} from '../../foundation/content/telescopes';
import { LIGHT_SPEED, PLANCK, thermalRadiance } from './light';
import { pixelAngleOf, wavelengthOf } from './optics';
import { cameraOf, type View } from './framing';

export interface Exposure {
  /** Seconds of game time. */
  seconds: number;
  /** How many dark filters are in the way, each of which passes a tenth of the light: none if it isn't said. */
  darkFilters?: number;
}

/** The share of the light that a dark filter passes: an assumption, one of the usual strengths (an optical density of 1). */
export const DARK_FILTER = 0.1;
/** The most there are: more than a star's own surface needs, in the largest telescope. */
export const MOST_DARK_FILTERS = 12;
/** The share of the light that an exposure's dark filters pass. */
export const passedBy = ({ darkFilters = 0 }: Pick<Exposure, 'darkFilters'>): number =>
  DARK_FILTER ** darkFilters;

/** How full the automatic exposure leaves the brightest pixel: a choice, with room above it for the grain. */
export const AUTO_FILL = 0.8;
/**
 * Seconds: the longest exposure the automatic one takes, as Hubble's Wide Field Camera 3 does (0.5 to 3,600 s; STScI, WFC3
 * Instrument Handbook, 6.2). The shortest is each camera's own (`Camera.shortest`).
 */
export const LONGEST = 3600;

/** Electrons for each joule of light that falls on the sensor: a photon's energy is that of the band's middle. */
export const electronsPerJoule = (sensor: Sensor, filter: Filter): number =>
  (sensor.efficiency * wavelengthOf(sensor, filter)) / (PLANCK * LIGHT_SPEED);

/**
 * Electrons a pixel collects from a radiance in the filter's band, W/m²/sr: by the aperture's area, the sky a
 * pixel covers (`pixelAngle`, rad on a side: a real one's, `Camera.pixel`, whatever the picture's), the time, the dark filters and the band. The colour
 * picture is three exposures, so it is counted by the red, green and blue filters, each with its own band's radiance. No light is lost at mirrors
 * or filters, as the telescopes' figures don't say how much.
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
  const joules = radiance * area * pixelAngle ** 2 * exposure.seconds * passedBy(exposure);
  return joules * electronsPerJoule(sensor, filter);
}

/** W/m²/sr that a telescope's own warm mirrors send a sensor of heat; none to one of light, as no telescope is so hot. */
export const ownWarmth = ({ opticsTemperature }: Telescope, sensor: Sensor): number =>
  sensor.id === 'thermal' ? MIRRORS_GLOW * thermalRadiance(opticsTemperature, sensor.range) : 0;

/**
 * Electrons that come to a real pixel in an exposure from no world at all: the detector's own, in the dark, and those of the telescope's warmth. Their
 * mean is taken off the count, as it is in every published picture, and their noise stays; and they take their room in the well.
 */
export function unwanted(
  telescope: Telescope,
  sensor: Sensor,
  exposure: Exposure,
  filter: Filter,
): number {
  const pixel = cameraOf(telescope, sensor)?.pixel ?? 0;
  const warmth = electrons(ownWarmth(telescope, sensor), telescope, sensor, pixel, exposure, filter); // prettier-ignore
  return sensor.dark * exposure.seconds + warmth;
}

/**
 * The spread of a count (one standard deviation), electrons: photon noise, read noise, and that of what is `unwanted`, together; of the mean of `many` real
 * pixels, which one of the picture's shows where it is wider than they are. **Its twin is in `COUNT` too.**
 */
export const noiseOf = (electrons: number, sensor: Sensor, unwanted: number, many = 1): number =>
  Math.sqrt((Math.max(0, electrons) + unwanted + sensor.readNoise ** 2) / many);

/** Electrons that a pixel can still hold over what is `unwanted`: at the least one, so that a full one counts as that. */
export const roomIn = (sensor: Sensor, unwanted: number): number =>
  Math.max(1, sensor.fullWell - unwanted);

/** How many real pixels one of the picture's covers, `pictures` and `real` rad on a side: one at the least, as a picture may show one of them over many. */
export const pixelsIn = (pictures: number, real: number): number =>
  Math.max(1, (pictures / real) ** 2);

/**
 * The exposure that puts the brightest part just under saturation (`AUTO_FILL`), or `LONGEST`. `brightest` is its radiance in W/m²/sr through each
 * of the filters, of which the fastest to fill sets the time for all. Where that is shorter than the camera can, dark filters make it longer, as few as will do.
 */
export function autoExposure(
  brightest: readonly number[],
  telescope: Telescope,
  sensor: Sensor,
  filters: readonly Filter[],
): Exposure {
  const camera = cameraOf(telescope, sensor)!;
  const wanted = AUTO_FILL * sensor.fullWell;
  /** Electrons a second, all but the detector's own. */
  const rate = Math.max(
    ...brightest.map((light, k) =>
      electrons(
        Math.max(0, light) + ownWarmth(telescope, sensor),
        telescope,
        sensor,
        camera.pixel,
        { seconds: 1 },
        filters[k]!,
      ),
    ),
  );
  const open = wanted / (rate + sensor.dark);
  if (open >= camera.shortest) return { seconds: Math.min(LONGEST, open) };
  const needed = Math.ceil(Math.log10(camera.shortest / open) - 1e-9);
  const darkFilters = Math.min(MOST_DARK_FILTERS, needed);
  const seconds = wanted / (rate * passedBy({ darkFilters }) + sensor.dark);
  return { seconds: Math.max(camera.shortest, seconds), darkFilters };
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
