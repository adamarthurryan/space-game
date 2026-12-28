/** What each family of world gives `layers.ts`: the ground at any one place. */

import type { Crater } from '../craters';
import type { SurfaceFeatures } from '../features';
import type { SurfaceInput } from '../input';
import { directionOf, evenPoints } from '../sphere';

/** One place's values; reused, so that nothing is allocated for a pixel. As `SurfacePoint`, but `unit` an index. */
export interface Place {
  elevation: number;
  unit: number;
  wear: number;
  mix: number;
}

export interface Ground {
  /** Writes the values at a body-fixed direction, whose crater grid cell is `cell`, into `out`. */
  at(cell: number, x: number, y: number, z: number, out: Place): void;
}

/** Makes a world's ground ready, with the detail a map this many pixels wide can show. */
export type Prepare = (input: SurfaceInput, features: SurfaceFeatures, width: number) => Ground;

/** Pixels across the least crater drawn by itself; smaller ones are texture (S16d-21). */
const LEAST_CRATER_PIXELS = 3;

/** km. */
export const leastCrater = (input: SurfaceInput, width: number): number =>
  (LEAST_CRATER_PIXELS * 2 * Math.PI * input.radius) / width;

/** The features that are basins, to draw. */
export const basinCraters = (features: SurfaceFeatures): Crater[] =>
  features.features.flatMap(({ kind, latitude, longitude, diameter, age, flooded = false }) =>
    (kind === 'basin' || kind === 'ice-scar') && diameter !== undefined && age !== undefined
      ? [{ ...directionOf(latitude, longitude), diameter, age, flooded }]
      : [],
  );

/** Where a level that holds a share of the ground is looked for. */
export const LEVEL_POINTS = evenPoints(8192);

/**
 * The level under which `value` lies over this share of the sphere, so that what a fact says covers a
 * share of the ground does (S16d-20): the same for every size of map and every chunk of one.
 */
export const levelFor = (
  share: number,
  value: (x: number, y: number, z: number) => number,
): number =>
  !(share > 0) || share >= 1
    ? levelOf(share, new Float64Array(0))
    : levelOf(
        share,
        Float64Array.from(LEVEL_POINTS, (p) => value(p.x, p.y, p.z)),
      );

/** The same, from the values at `LEVEL_POINTS`. */
export function levelOf(share: number, at: Float64Array): number {
  if (!(share > 0)) return -Infinity;
  if (share >= 1) return Infinity;
  const values = at.slice().sort();
  const place = share * values.length - 0.5;
  const k = Math.max(0, Math.min(values.length - 2, Math.floor(place)));
  return values[k]! + (place - k) * (values[k + 1]! - values[k]!);
}
