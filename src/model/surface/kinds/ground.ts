/** What each family of world gives `layers.ts`: the ground at any one place. */

import type { Crater } from '../craters';
import type { SurfaceFeatures } from '../features';
import type { SurfaceInput } from '../input';
import { directionOf, evenPoints, smoothstep } from '../sphere';

/** One place's values; reused, so that nothing is allocated for a pixel. As `SurfacePoint`, but units are indexes. */
export interface Place {
  elevation: number;
  unit: number;
  wear: number;
  mix: number;
  /** A second material that shares the ground here, its own `mix`, and how much of the ground it is, 0 to 1. */
  other: number;
  otherMix: number;
  share: number;
  /** K: how hot the molten rock here is; 0 with none. */
  melt: number;
}

export const createPlace = (): Place => ({
  elevation: 0,
  unit: 0,
  wear: 0,
  mix: 0,
  other: 0,
  otherMix: 0,
  share: 0,
  melt: 0,
});

/** The ground is all of one material: what a kind begins each place with. */
export function lay(out: Place, unit: number, mix: number): void {
  out.unit = out.other = unit;
  out.mix = out.otherMix = clamp(mix);
  out.share = 0;
}

/**
 * Lays a material over a share of the ground here, `cover`, 0 to 1. It is the place's `unit` from a half
 * up, whatever lies beneath, so that a cover which is a half where a level is crossed leaves the material
 * over just the share of the world that the level was found for. Where three meet, the least is left out.
 */
export function layOver(out: Place, unit: number, mix: number, cover: number): void {
  if (!(cover > 0)) return;
  if (cover >= 1) {
    lay(out, unit, mix);
    return;
  }
  if (cover >= 0.5) {
    out.other = out.unit;
    out.otherMix = out.mix;
    out.unit = unit;
    out.mix = clamp(mix);
    out.share = 1 - cover;
  } else if (cover >= out.share * (1 - cover)) {
    // What it lies over holds less of the ground than before, or a veil would break off wherever two others share a pixel.
    out.other = unit;
    out.otherMix = clamp(mix);
    out.share = cover;
  }
}

/** How much of the ground a material covers, by how far within its edge a place is: a half on the edge itself. */
export const coverOf = (within: number, half: number): number =>
  within >= half ? 1 : within <= -half ? 0 : smoothstep(-half, half, within);

export const clamp = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

export interface Ground {
  /**
   * Its materials share every pixel on their edges already, by how wide each crack is against it, so that
   * `sharpenEdges` has nothing to add.
   */
  shared?: boolean;
  /**
   * Its materials fade into each other over a pixel or more of the largest map, rather than end at a line, so three
   * more looks at a pixel on an edge, with the one at its middle, show how they share it.
   */
  soft?: boolean;
  /**
   * Units that fade into one another, like soil into sand, by a share worked out from the ground: a pixel of one of these
   * is looked at again only by a neighbour far unlike it.
   */
  fading?: ReadonlySet<number>;
  /** Writes the values at a body-fixed direction, whose crater grid cell is `cell`, into `out`. */
  at(cell: number, x: number, y: number, z: number, out: Place): void;
}

/** Makes a world's ground ready, with the detail a map this many pixels wide can show. */
export type Prepare = (input: SurfaceInput, features: SurfaceFeatures, width: number) => Ground;

/** Pixels across the least crater drawn with a shape (S16d-21); smaller ones that are young show as bright specks. */
const LEAST_CRATER_PIXELS = 2;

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

/** The same, from the values at `LEVEL_POINTS`; or from some of more, with how many others lie `under` and over them all. */
export function levelOf(
  share: number,
  at: Float64Array,
  [under, over]: readonly [under: number, over: number] = [0, 0],
): number {
  if (!(share > 0)) return -Infinity;
  if (share >= 1) return Infinity;
  const values = at.slice().sort();
  const count = under + values.length + over;
  const place = share * count - 0.5;
  const k = Math.max(0, Math.min(count - 2, Math.floor(place)));
  const valueAt = (n: number): number =>
    values[Math.max(0, Math.min(values.length - 1, n - under))]!;
  return valueAt(k) + (place - k) * (valueAt(k + 1) - valueAt(k));
}
