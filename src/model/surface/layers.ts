/**
 * A surface as physical values over the sphere (S16d-9 in planning/sprint-16d.md): heights, what the
 * ground is, wear and temperature. Knows no colour: `paint.ts` reads these to make a map.
 *
 * Only the types are here so far: the functions throw until sprint 16d's step 3.
 */

import type { SurfaceFeatures } from './features';
import type { SurfaceInput } from './input';
import { notBuilt } from './notBuilt';

/**
 * What the ground can be; `SurfaceLayers.unit` holds an index into this list. The plan's first
 * eight: the steps that draw each kind of world add theirs at the end.
 */
export const UNITS = [
  'bare-rock',
  'lava',
  'regolith',
  'water',
  'water-ice',
  'salt',
  'sulfur',
  'tholin',
] as const;
export type SurfaceUnit = (typeof UNITS)[number];

/**
 * Physical values over the sphere, row by row from the north pole, east longitudes with 0° at the
 * centre.
 */
export interface SurfaceLayers {
  width: number;
  /** The rows held: the whole map's, or a chunk's. */
  height: number;
  /** km above the mean. */
  elevation: Float32Array;
  /** What the ground is, an index into `UNITS`. */
  unit: Uint8Array;
  /** 0 for fresh ground to 1 for the oldest, as 0 to 255: how worn and cratered. */
  wear: Uint8Array;
  /** K, the mean at that place. */
  temperature: Float32Array;
}

/** The size of a whole map, pixels. */
export interface SurfaceSpec {
  width: number;
  height: number;
}

/** One place's values, as `SurfaceLayers` holds them. */
export interface SurfacePoint {
  /** km above the mean. */
  elevation: number;
  unit: SurfaceUnit;
  /** 0 for fresh ground to 1 for the oldest. */
  wear: number;
  /** K. */
  temperature: number;
}

/**
 * Rows `from` up to but not including `to`, so that a job can make a map in chunks. Pure and the
 * same at any chunking.
 */
export function surfaceLayers(
  input: SurfaceInput,
  features: SurfaceFeatures,
  spec: SurfaceSpec,
  from: number,
  to: number,
): SurfaceLayers {
  return notBuilt('surfaceLayers', 3, input, features, spec, from, to);
}

/**
 * One point's values (rad, east longitude), for surveys and landing sites later; agrees with
 * `surfaceLayers`.
 */
export function surfaceAt(
  input: SurfaceInput,
  features: SurfaceFeatures,
  latitude: number,
  longitude: number,
): SurfacePoint {
  return notBuilt('surfaceAt', 3, input, features, latitude, longitude);
}
