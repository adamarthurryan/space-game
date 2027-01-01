/** Light in real units: what a star sheds on a body, and what the body sends to a viewer (sprint 16e). */

import type { StarInfo } from '../system/body';
import { notBuilt } from './notBuilt';

/** One value for each of the map's three bands: red, green, blue, as its colour maps are. */
export type Bands = readonly [number, number, number];

/** A body seen as a point: too small to show a disc. */
export interface PointBody {
  /** km. */
  radius: number;
  /** The mean share of light its surface sends back, by band. */
  reflectance: Bands;
}

/** The star's light on a body, W/m² in each band, by its temperature, its luminosity and the distance, km. */
export const sunlight: (star: StarInfo, distance: number) => Bands = notBuilt('sunlight');

/** What a lit, matt surface sends back, W/m²/sr per band. `cosine` is of the star's angle from overhead. */
export const radiance: (reflectance: Bands, light: Bands, cosine: number) => Bands =
  notBuilt('radiance');

/** What ground at a temperature gives off between two wavelengths, metres (Planck), W/m²/sr. */
export const thermalRadiance: (kelvin: number, range: readonly [number, number]) => number =
  notBuilt('thermalRadiance');

/**
 * All the light of a body too small to show a disc, W/m² at the viewer: by its phase (rad, the angle at the body
 * between star and viewer, 0 when full) and its distance, km.
 */
export const pointFlux: (body: PointBody, light: Bands, phase: number, distance: number) => Bands =
  notBuilt('pointFlux');
