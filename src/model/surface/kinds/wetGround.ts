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
import { LEVEL_POINTS, levelFor, levelOf } from './ground';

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

/**
 * How far weather has worn this world's relief down, 0 to 1 (sprint 16d, look 1): shores and ice margins are smooth
 * where rain, rivers and waves have had time under thick air, and rough where little has, or where the ground
 * still rises as fast as it wears. No measured law: each factor is known to matter, and how much is a judgement.
 */
export function erosionOf({ world }: Pick<SurfaceInput, 'world'>): number {
  const pressure = world.atmosphere.pressure ?? 0;
  // Air carries the rain and drives the waves: half of its effect by 0.1 bar.
  const air = pressure / (pressure + 0.1);
  // More sea, more rain to fall on the land.
  const rain = 0.6 + 0.4 * Math.sqrt(world.water?.cover ?? 0);
  // Rock rots faster warm than cold.
  const warm = 0.75 + 0.25 * smoothstep(260, 310, world.temperature);
  // A surface renewed all the time (`surfaceAge` 0, as the Earth's is) is worn as fast as it is raised; one long
  // dead has nothing left to raise it, and goes on wearing down over some tens of millions of years.
  const still = 0.8 + 0.2 * (world.surfaceAge / (world.surfaceAge + 5e7));
  const rebuilt = world.volcanic ? 0.9 : 1;
  return air * rain * warm * still * rebuilt;
}

/** Units of height either side of the sea over which its shores are worn and filled. */
const LOWLAND = 0.22;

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
  /** The height before weather's smoothing, without its finest part: what ice margins and plains go by. */
  broad: number;
  /** 0 to 1: how much weather has smoothed the ground here, most in the lowlands and on the shelves. */
  worn: number;
  /** Lava runs where this is lowest. */
  lavaOrder: number;
}

export const createWetPlace = (): WetPlace => ({
  height: 0,
  coarse: 0,
  chain: 0,
  flood: 0,
  wobble: 0,
  broad: 0,
  worn: 0,
  lavaOrder: 0,
});

export interface WetGround {
  at(cell: number, x: number, y: number, z: number, out: WetPlace): void;
  /** km for one unit of height. */
  scale: number;
  /** About where the sea stands, by the broadest lie of the land. */
  shore: number;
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
  // Each world its own hills, high or low, on top of what its weather makes of them; many chains or few.
  const torn = range(rng, 0.8, 1.6);
  const erosion = erosionOf(input);
  const steep = range(rng, 0.12, 0.4);
  const chainWidth = range(rng, 0.07, 0.16);
  const chainPlace = octavesOf(chains, range(rng, 1.2, 2.4), 2, 0.4);
  const crustAt = octavesOf(crust, 1.6, 3, 0.6);
  const wobbleAt = octavesOf(bend, 5, 3);
  const scale = Math.min((MOON_RELIEF * MOON_GRAVITY) / gravity, MOST_RELIEF * radius);
  const field = basins.length > 0 ? craterField(input, basins) : null;
  const stamp = createStamp();

  /** `shore`: about where the sea stands, so that the ground near it can be worn. */
  const ground = (wide: number, shore: number): WetGround['at'] => {
    const fineAt = relief.fine(wide);
    const peaks = octavesOf(chains, 11, Math.min(4, octavesFor(11, wide)), 0.6);
    return (cell, x, y, z, out) => {
      const wobble = wobbleAt(x, y, z);
      const coarse = relief.coarse(x, y, z);
      const kind = crustAt(x, y, z);
      // Mountains along the lines where a field is zero, strong here and lost there.
      const line = Math.abs(chainPlace(x, y, z) + 0.06 * wobble) / chainWidth;
      const chain = line < 1 ? (1 - line) * smoothstep(-0.12, 0.2, kind) : 0;
      const hilly = torn * (1 + 1.6 * kind);
      // Sediment fills the ground near the shore, on land and under the sea: coastal plains, deltas and
      // shelves. Less where hard rock or mountains meet the water, which keep their headlands and inlets.
      const from = (coarse - shore) / LOWLAND;
      const soft = smoothstep(0.28, -0.12, kind) * (1 - 0.7 * chain);
      const worn = Math.min(1, 1.2 * erosion) * (0.6 + 0.4 * soft) * Math.exp(-from * from);
      const broad = coarse + hilly * relief.hills(x, y, z) * (0.8 - 0.45 * worn);
      const fine = hilly * (fineAt(x, y, z) + 0.12 * wobble) * (1 - 0.35 * erosion);
      // Hills and mountains bring the shore to ground whose broadest lie is well above the sea or under it. There the
      // waves cut the finest relief back too, so that a chain meets the sea in capes and bays, not in shreds.
      const rise = 0.6 * steep * chain;
      const above = (broad + rise - shore) / LOWLAND;
      const cut = Math.max(worn, 0.85 * Math.min(1, 1.2 * erosion) * Math.exp(-above * above));
      let height = broad + rise + fine * (1 - cut);
      if (chain > 0) height += 1.6 * steep * chain * peaks(x, y, z) * (1 - 0.85 * cut);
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
      out.broad = broad;
      out.worn = worn;
      // Flooded basins from the middle out, then provinces of their own, rather low than high; dry basins last.
      // A flow's margin is lobed, not torn: it takes little of the finest relief.
      out.lavaOrder =
        out.flood === 0
          ? 0.4 * coarse + 0.12 * broad + kind + 0.3 * wobble + 0.3 * fine + 0.15 * chain
          : 10 * out.flood;
    };
  };

  const kept = levels.get(input);
  if (kept) return { ...kept, at: ground(width, kept.shore), scale };

  const sea = seaShare(input);
  const drowned = sea >= 1;
  const place = createWetPlace();
  // Where the sea would stand on the broadest lie of the land alone.
  const shore = drowned ? Infinity : levelFor(sea, relief.coarse);
  const finest = ground(LEVEL_WIDTH, shore);
  const heights = new Float64Array(LEVEL_POINTS.length);
  const orders = new Float64Array(LEVEL_POINTS.length);
  LEVEL_POINTS.forEach(({ x, y, z }, k) => {
    finest(cellOf(Math.asin(z), Math.atan2(y, x)), x, y, z, place);
    heights[k] = place.height;
    orders[k] = place.lavaOrder;
  });
  const seaLevel = drowned ? heights.reduce((a, b) => Math.max(a, b)) : levelOf(sea, heights);
  const under = heights.filter((h) => h < seaLevel);
  const seaDepth = seaLevel - under.reduce((sum, h) => sum + h, 0) / Math.max(1, under.length);
  // A share of the ground, not of the globe: what lies under the sea isn't seen.
  const lava = drowned ? 0 : (world.cratering?.lavaCover ?? 0) * (1 - sea);
  const lavaLevel = levelOf(
    lava,
    orders.map((order, k) => (heights[k]! < seaLevel ? 1e6 : order)),
  );
  const found = { shore, seaLevel, drowned, seaDepth, lavaLevel, heights, orders };
  levels.set(input, found);
  return { ...found, at: ground(width, shore), scale };
}
