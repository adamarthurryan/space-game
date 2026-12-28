/**
 * The ground of a world with seas, before anything is laid on it: its heights, where the sea stands and
 * where lava has run (sprint 16d's step 4). Apart from `wet.ts` so that `features.ts` lists the very
 * seas and plains that are drawn. Nothing here depends on the map's width but the finest octaves, which
 * are too weak to move a level.
 */

import { createRng, fork, range } from '../../../foundation/math/rng';
import { cellOf, craterField, createStamp, stampCraters, type Crater } from '../craters';
import type { SurfaceInput } from '../input';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { baseRelief } from '../relief';
import { smoothstep } from '../sphere';
import { LEVEL_POINTS, levelOf } from './ground';

/** km from the coarse relief's middle to about its ends, at the Moon's gravity, as cratered rock's. */
const MOON_RELIEF = 6;
const MOON_GRAVITY = 1.62;
const MOST_RELIEF = 0.012;

/** km: seas at least this deep, as a layer, are an ocean world's (the generator's `OCEAN_WORLD_DEPTH`)… */
const OCEAN_WORLD_DEPTH = 5;
/** …and from here they cover the ground (its `COVER_FULL_DEPTH`): between the two, only islands stand out. */
const COVER_FULL_DEPTH = 3.8;
/**
 * The share of the globe those islands hold where the sea has just closed: about as much as half a row
 * of pixels at 1024 × 512, so the seas' own share stays what the facts say. The Earth's islands far from
 * any continent hold less.
 */
const ISLANDS = 0.0025;

/** The share of the sphere under the sea on this world, islands taken off. */
export function seaShare({ world: { water } }: Pick<SurfaceInput, 'world'>): number {
  if (!water) return 0;
  if (water.cover < 1) return water.cover;
  const short = (OCEAN_WORLD_DEPTH - water.depth) / (OCEAN_WORLD_DEPTH - COVER_FULL_DEPTH);
  return 1 - ISLANDS * Math.max(0, Math.min(1, short));
}

/** One place's ground; reused. */
export interface WetPlace {
  /** The height in units of `scale` km. */
  height: number;
  /** Its coarse part. */
  coarse: number;
  /** 0 to 1: how much of a mountain chain it is. */
  chain: number;
  /** As `Stamp.flood`, from the basins. */
  flood: number;
  /** About ±0.3: bends outlines. */
  wobble: number;
  /** Lava runs where this is lowest. */
  lavaOrder: number;
}

export const createWetPlace = (): WetPlace => ({
  height: 0,
  coarse: 0,
  chain: 0,
  flood: 0,
  wobble: 0,
  lavaOrder: 0,
});

export interface WetGround {
  at(cell: number, x: number, y: number, z: number, out: WetPlace): void;
  /** km for one unit of height. */
  scale: number;
  /** The height the sea stands at; −Infinity without one, and the highest ground where it covers all. */
  seaLevel: number;
  /** Not even an island stands out. */
  drowned: boolean;
  /** How far under `seaLevel` the sea's floor lies on the mean, in units of height. */
  seaDepth: number;
  /** Lava lies on dry ground whose `lavaOrder` is under this. */
  lavaLevel: number;
  /** The height and lava's order at each of `LEVEL_POINTS`. */
  heights: Float64Array;
  orders: Float64Array;
}

/** Octaves of the finest map (2048 wide), which the levels are found with. */
const LEVEL_WIDTH = 2048;

/** Each world's levels, as its features and every size of its map ask for them. Only a saving of time. */
const levels = new WeakMap<SurfaceInput, Omit<WetGround, 'at' | 'scale'>>();

/** `basins` are the world's own, at their places (`surfaceFeatures`); `width` is the map's. */
export function wetGround(
  input: SurfaceInput,
  basins: readonly Crater[],
  width: number,
): WetGround {
  const { world, radius, gravity } = input;
  const root = createRng(world.seed);
  const relief = baseRelief(input);
  const bend = createNoise(fork(root, 'outlines'));
  const crust = createNoise(fork(root, 'crust'));
  const chains = createNoise(fork(root, 'chains'));
  const rng = fork(root, 'coasts');
  // Each world its own: torn coasts or smooth, many chains or few.
  const torn = range(rng, 0.8, 2.2);
  const steep = range(rng, 0.12, 0.4);
  const chainWidth = range(rng, 0.07, 0.16);
  const chainPlace = octavesOf(chains, range(rng, 1.2, 2.4), 2, 0.4);
  const crustAt = octavesOf(crust, 1.6, 3, 0.6);
  const wobbleAt = octavesOf(bend, 5, 3);
  const scale = Math.min((MOON_RELIEF * MOON_GRAVITY) / gravity, MOST_RELIEF * radius);
  const field = basins.length > 0 ? craterField(input, basins) : null;
  const stamp = createStamp();

  const ground = (wide: number): WetGround['at'] => {
    const detail = relief.detail(wide);
    const peaks = octavesOf(chains, 11, Math.min(4, octavesFor(11, wide)), 0.6);
    return (cell, x, y, z, out) => {
      const wobble = wobbleAt(x, y, z);
      const coarse = relief.coarse(x, y, z);
      const kind = crustAt(x, y, z);
      // Mountains along the lines where a field is zero, strong here and lost there.
      const line = Math.abs(chainPlace(x, y, z) + 0.06 * wobble) / chainWidth;
      const chain = line < 1 ? (1 - line) * smoothstep(-0.12, 0.2, kind) : 0;
      const fine = detail(x, y, z);
      let height = coarse + torn * (1 + 1.6 * kind) * (fine + 0.12 * wobble);
      if (chain > 0) height += steep * chain * (0.6 + 1.6 * peaks(x, y, z));
      out.flood = 0;
      if (field) {
        stampCraters(field, cell, x, y, z, Infinity, wobble, stamp);
        height += stamp.height / scale;
        out.flood = stamp.flood;
      }
      out.height = height;
      out.coarse = coarse;
      out.chain = chain;
      out.wobble = wobble;
      // Flooded basins from the middle out, then provinces of their own, rather low than high; dry basins last.
      out.lavaOrder =
        out.flood === 0
          ? 0.45 * coarse + kind + 0.5 * wobble + 1.4 * fine + 0.15 * chain
          : 10 * out.flood;
    };
  };

  const kept = levels.get(input);
  if (kept) return { ...kept, at: ground(width), scale };

  const finest = ground(LEVEL_WIDTH);
  const place = createWetPlace();
  const heights = new Float64Array(LEVEL_POINTS.length);
  const orders = new Float64Array(LEVEL_POINTS.length);
  LEVEL_POINTS.forEach(({ x, y, z }, k) => {
    finest(cellOf(Math.asin(z), Math.atan2(y, x)), x, y, z, place);
    heights[k] = place.height;
    orders[k] = place.lavaOrder;
  });
  const sea = seaShare(input);
  const drowned = sea >= 1;
  const seaLevel = drowned ? heights.reduce((a, b) => Math.max(a, b)) : levelOf(sea, heights);
  const under = heights.filter((h) => h < seaLevel);
  const seaDepth = seaLevel - under.reduce((sum, h) => sum + h, 0) / Math.max(1, under.length);
  // A share of the ground, not of the globe: what lies under the sea isn't seen.
  const lava = drowned ? 0 : (world.cratering?.lavaCover ?? 0) * (1 - sea);
  const lavaLevel = levelOf(
    lava,
    orders.map((order, k) => (heights[k]! < seaLevel ? 1e6 : order)),
  );
  const found = { seaLevel, drowned, seaDepth, lavaLevel, heights, orders };
  levels.set(input, found);
  return { ...found, at: ground(width), scale };
}
