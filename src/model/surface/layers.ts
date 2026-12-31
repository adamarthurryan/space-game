/**
 * A surface as physical values over the sphere (S16d-9 in planning/sprint-16d.md): heights, what the
 * ground is, wear and temperature. Knows no colour: `paint.ts` reads these to make a map.
 *
 * `surfaceLayers` sends each world to the code of its family (`kinds/`). A kind it doesn't know is an error,
 * never another family's map: ask `familyOf` first.
 */

import type { WorldFacts } from '../system/body';
import { climateOf, type Climate } from './climate';
import { cellOf } from './craters';
import type { SurfaceFeatures } from './features';
import type { SurfaceInput } from './input';
import { createPlace, type Ground, type Prepare } from './kinds/ground';
import { giant } from './kinds/giant';
import { freshIce } from './kinds/freshIce';
import { hycean } from './kinds/hycean';
import { oldIce } from './kinds/ice';
import { molten } from './kinds/molten';
import { dryRock } from './kinds/rocky';
import { wet } from './kinds/wet';
import { makeupOf, type Makeup } from './makeup';
import { columnLongitude, rowLatitude } from './sphere';
import { UNITS, type SurfaceUnit } from './units';

export { UNITS, type SurfaceUnit } from './units';

/** The families of world, each drawn its own way. */
export type SurfaceFamily =
  | 'old-ice'
  | 'fresh-ice'
  | 'cratered-rock'
  | 'volcanic'
  | 'desert'
  | 'molten'
  | 'wet'
  | 'giant'
  | 'hycean';

const PREPARE: Record<SurfaceFamily, Prepare> = {
  'old-ice': oldIce,
  'fresh-ice': freshIce,
  // One history of rock, told apart by its facts: volcanoes, air, seas that have gone.
  'cratered-rock': dryRock,
  volcanic: dryRock,
  desert: dryRock,
  molten,
  wet,
  giant,
  hycean,
};

/** The family that draws a world, or null for a kind it doesn't know. */
export function familyOf(world: Pick<WorldFacts, 'surface'>): SurfaceFamily | null {
  switch (world.surface) {
    case 'cratered-ice':
      return 'old-ice';
    case 'icy':
      return 'fresh-ice';
    case 'cratered':
      return 'cratered-rock';
    case 'volcanic':
    case 'desert':
    case 'molten':
      return world.surface;
    case 'continental':
    case 'arid':
    case 'ocean':
      return 'wet';
    case 'gaseous':
      return 'giant';
    case 'hycean':
      return world.surface;
    default:
      return null;
  }
}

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
  /**
   * How much of a unit's second, darker material is in it, 0 to 1 as 0 to 255: rock and dust in ice, iron-rich
   * rock in a crust or a lava, tholins in methane-bearing ice.
   */
  mix: Uint8Array;
  /**
   * A second material in the same pixel, its own `mix`, and its share of the pixel, 0 to 1 as 0 to 255
   * (sprint 16d, look 1): where one kind of ground gives way to another by degrees, and at a sharp edge, how
   * much of the pixel lies past it. `unit` is what is at the pixel's middle, so its share of the world is
   * what the facts say; `share` can pass a half at a sharp edge.
   */
  other: Uint8Array;
  otherMix: Uint8Array;
  share: Uint8Array;
  /** K, the mean at that place. */
  temperature: Float32Array;
  /** K, of the molten rock (`UNITS`' `melt`) in the pixel; 0 with none. */
  melt: Uint16Array;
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
  /** How much of the unit's second, darker material is in it, 0 to 1. */
  mix: number;
  /** A second material that shares the ground there, and its share, 0 to a half; absent with none. */
  other?: { unit: SurfaceUnit; mix: number; share: number };
  /** K. */
  temperature: number;
  /** K, of the molten rock there; 0 with none. */
  melt: number;
  /** What the whole world's ground and seas are made of, which the units take after. */
  makeup: Makeup;
}

interface Prepared {
  ground: Ground;
  climate: Climate;
  makeup?: Makeup;
  /**
   * The last two rows a chunk looked at, before their edges were sharpened, and the first one's number: the next chunk down begins
   * with them. Only a saving of time, a sixteenth of a large map's.
   */
  seam?: { first: number; height: number; rows: SurfaceLayers };
}

/**
 * Grounds made ready, by their features and the map's width, so that each chunk of a map doesn't make its
 * own. Only a saving of time: the same input gives the same ground.
 */
const ready = new WeakMap<
  SurfaceFeatures,
  { input: SurfaceInput; byWidth: Map<number, Prepared> }
>();

function prepared(input: SurfaceInput, features: SurfaceFeatures, width: number): Prepared {
  let kept = ready.get(features);
  if (!kept || kept.input !== input) {
    kept = { input, byWidth: new Map() };
    ready.set(features, kept);
  }
  let p = kept.byWidth.get(width);
  if (!p) {
    const family = familyOf(input.world);
    if (!family) {
      throw new Error(`Surfaces of ${input.world.surface} worlds aren't built yet (sprint 16d)`);
    }
    p = { ground: PREPARE[family](input, features, width), climate: climateOf(input) };
    kept.byWidth.set(width, p);
  }
  return p;
}

/** Whether all there is to see is cloud and gas, with no ground under it: a hycean world's sea lies far below. */
export const isGas = (world: Pick<WorldFacts, 'surface'>): boolean =>
  world.surface === 'gaseous' || world.surface === 'hycean';

/** The families drawn as dry rock: one ground, by the same facts (`kinds/rocky.ts`). */
export const isDryRock = (family: SurfaceFamily | null): boolean =>
  family === 'cratered-rock' || family === 'volcanic' || family === 'desert';

const byte = (share: number): number => Math.round(255 * share);

/** Empty layers for so many rows of a map this wide. */
export function createLayers(width: number, height: number): SurfaceLayers {
  const size = width * height;
  return {
    width,
    height,
    elevation: new Float32Array(size),
    unit: new Uint8Array(size),
    wear: new Uint8Array(size),
    mix: new Uint8Array(size),
    other: new Uint8Array(size),
    otherMix: new Uint8Array(size),
    share: new Uint8Array(size),
    temperature: new Float32Array(size),
    melt: new Uint16Array(size),
  };
}

/** Each layer's name, for code that copies or compares them all. */
export const LAYERS = [
  'elevation',
  'unit',
  'wear',
  'mix',
  'other',
  'otherMix',
  'share',
  'temperature',
  'melt',
] as const;

/**
 * Rows `from` up to but not including `to`, so that a job can make a map in chunks. Pure and the
 * same at any chunking. Throws for a kind with no family (`familyOf`).
 */
export function surfaceLayers(
  input: SurfaceInput,
  features: SurfaceFeatures,
  { width, height }: SurfaceSpec,
  from: number,
  to: number,
): SurfaceLayers {
  const known = prepared(input, features, width);
  const { ground, climate } = known;
  // A row more on either side, as an edge is found by a pixel's neighbours.
  const first = Math.max(0, from - 1);
  const rows = Math.min(height, to + 1) - first;
  const layers = createLayers(width, rows);
  // `longitudes` and the crater grid's column by it are the same in every row.
  const longitudes = Float64Array.from({ length: width }, (_, k) => columnLongitude(k, width));
  const cosines = longitudes.map(Math.cos);
  const sines = longitudes.map(Math.sin);
  const columns = Uint32Array.from(longitudes, (l) => cellOf(Math.PI / 2, l));
  const place = createPlace();
  const { seam } = known;
  const kept = seam?.first === first && seam.height === height && rows >= SEAM;
  if (kept) for (const key of LAYERS) layers[key].set(seam.rows[key]);
  for (let row = kept ? SEAM : 0; row < rows; row++) {
    const latitude = rowLatitude(first + row, height);
    const z = Math.sin(latitude);
    const c = Math.cos(latitude);
    const firstCell = cellOf(latitude, -Math.PI);
    for (let column = 0; column < width; column++) {
      const x = c * cosines[column]!;
      const y = c * sines[column]!;
      const at = row * width + column;
      place.melt = 0;
      ground.at(firstCell + columns[column]!, x, y, z, place);
      layers.elevation[at] = place.elevation;
      layers.unit[at] = place.unit;
      layers.wear[at] = byte(place.wear);
      layers.mix[at] = byte(place.mix);
      layers.other[at] = place.other;
      layers.otherMix[at] = byte(place.otherMix);
      layers.share[at] = byte(place.share);
      layers.temperature[at] = climate.at(x, y, z);
      layers.melt[at] = place.melt;
    }
  }
  if (rows >= SEAM && to < height)
    known.seam = { first: to - 1, height, rows: rowsOf(layers, rows - SEAM, rows) };
  if (!ground.shared) sharpenEdges(layers, ground, height, first, from - first, to - first);
  return rowsOf(layers, from - first, to - first);
}

/** Rows that two chunks, one under the other, both look at. */
const SEAM = 2;

/** A copy of some rows of layers. */
function rowsOf(layers: SurfaceLayers, from: number, to: number): SurfaceLayers {
  const { width } = layers;
  const cut = <T extends Float32Array | Uint8Array | Uint16Array>(all: T) =>
    all.slice(from * width, to * width) as T;
  return {
    width,
    height: to - from,
    elevation: cut(layers.elevation),
    unit: cut(layers.unit),
    wear: cut(layers.wear),
    mix: cut(layers.mix),
    other: cut(layers.other),
    otherMix: cut(layers.otherMix),
    share: cut(layers.share),
    temperature: cut(layers.temperature),
    melt: cut(layers.melt),
  };
}

/** Where a pixel on an edge is looked at again, in lines of one latitude: pixels from its corner. */
const SAMPLE_ROWS = [0.125, 0.375, 0.625, 0.875];
const SAMPLE_COLUMNS = [
  [0.375, 0.875],
  [0.125, 0.625],
  [0.375, 0.875],
  [0.125, 0.625],
];
/** The same for `Ground.soft`: three round the pixel's middle, which is known already and counts as a fourth. */
const SOFT_ROWS = [0.14, 0.5, 0.86];
const SOFT_COLUMNS = [[0.36], [0.88], [0.24]];
/** A pixel is on an edge if a neighbour holds this much less of its material, 0 to 255. */
const STEP = 80;
/** …and for one that fades into its neighbours (`Ground.fading`), which shares the pixels between already. */
const FADING_STEP = 150;

/**
 * Clean edges between kinds of ground (sprint 16d, look 1). A pixel's middle says what lies there; where a
 * neighbour's is other ground, the pixel is asked at eight places more (three, if `soft`), and `share` is how much of it the
 * next material holds. Only the pixels on an edge, some tenth of a map, so it costs far less than a finer
 * map. What fades by degrees has its share already, and is left as it is.
 */
function sharpenEdges(
  layers: SurfaceLayers,
  ground: Ground,
  height: number,
  first: number,
  from: number,
  to: number,
): void {
  const { width, unit, mix, other, otherMix, share, melt } = layers;
  const place = createPlace();
  const steps = UNITS.map((_, u) => (ground.fading?.has(u) ? FADING_STEP : STEP));
  const holds = (at: number, u: number): number =>
    unit[at] === u ? 255 - share[at]! : other[at] === u ? share[at]! : 0;
  const found: { at: number; column: number }[][] = [];
  for (let row = from; row < to; row++) {
    const here: { at: number; column: number }[] = [];
    const start = row * width;
    for (let column = 0; column < width; column++) {
      const at = start + column;
      const u = unit[at]!;
      const left = 255 - share[at]! - steps[u]!;
      if (
        holds(start + (column === 0 ? width - 1 : column - 1), u) < left ||
        holds(start + (column === width - 1 ? 0 : column + 1), u) < left ||
        (row > 0 && holds(at - width, u) < left) ||
        (row < layers.height - 1 && holds(at + width, u) < left)
      ) {
        here.push({ at, column });
      }
    }
    found.push(here);
  }
  const [rows, columns] = ground.soft ? [SOFT_ROWS, SOFT_COLUMNS] : [SAMPLE_ROWS, SAMPLE_COLUMNS];
  // Found first and filled after, as filling changes what a neighbour holds.
  const units = UNITS.length;
  found.forEach((here, k) => {
    const held = new Float64Array(here.length * units);
    const mixes = new Float64Array(here.length * units);
    const heat = new Float64Array(here.length);
    if (ground.soft) {
      here.forEach(({ at }, n) => {
        const part = share[at]! / 255;
        const a = n * units + unit[at]!;
        const b = n * units + other[at]!;
        held[a]! += 1 - part;
        mixes[a]! += ((1 - part) * mix[at]!) / 255;
        held[b]! += part;
        mixes[b]! += (part * otherMix[at]!) / 255;
      });
    }
    rows.forEach((down, line) => {
      const latitude = Math.PI / 2 - ((first + from + k + down) * Math.PI) / height;
      const z = Math.sin(latitude);
      const c = Math.cos(latitude);
      here.forEach(({ column }, n) => {
        for (const along of columns[line]!) {
          const longitude = ((column + along) * 2 * Math.PI) / width - Math.PI;
          const x = c * Math.cos(longitude);
          place.melt = 0;
          ground.at(cellOf(latitude, longitude), x, c * Math.sin(longitude), z, place);
          const a = n * units + place.unit;
          const b = n * units + place.other;
          held[a]! += 1 - place.share;
          mixes[a]! += (1 - place.share) * place.mix;
          held[b]! += place.share;
          mixes[b]! += place.share * place.otherMix;
          if (place.melt > heat[n]!) heat[n] = place.melt;
        }
      });
    });
    here.forEach(({ at }, n) => {
      const u = unit[at]!;
      let most = -1;
      for (let v = 0; v < units; v++) {
        if (v !== u && held[n * units + v]! > (most < 0 ? 0 : held[n * units + most]!)) most = v;
      }
      melt[at] = Math.max(melt[at]!, heat[n]!);
      if (most < 0) return;
      const own = held[n * units + u]!;
      const next = held[n * units + most]!;
      other[at] = most;
      otherMix[at] = byte(mixes[n * units + most]! / next);
      share[at] = byte(next / (own + next));
    });
  });
}

/** The detail `surfaceAt` gives: that of the largest map (S16d-24). */
export const FINEST_WIDTH = 2048;

/**
 * One point's values (rad, east longitude), for surveys and landing sites later; agrees with
 * `surfaceLayers` on a map `FINEST_WIDTH` wide (a smaller one leaves out the least craters).
 */
export function surfaceAt(
  input: SurfaceInput,
  features: SurfaceFeatures,
  latitude: number,
  longitude: number,
): SurfacePoint {
  const known = prepared(input, features, FINEST_WIDTH);
  const { ground, climate } = known;
  const z = Math.sin(latitude);
  const x = Math.cos(latitude) * Math.cos(longitude);
  const y = Math.cos(latitude) * Math.sin(longitude);
  const place = createPlace();
  ground.at(cellOf(latitude, longitude), x, y, z, place);
  const { elevation, unit, wear, mix, other, otherMix, share } = place;
  return {
    elevation,
    unit: UNITS[unit]!,
    wear,
    mix,
    ...(share > 0 ? { other: { unit: UNITS[other]!, mix: otherMix, share } } : {}),
    temperature: climate.at(x, y, z),
    melt: place.melt,
    makeup: (known.makeup ??= makeupOf(input)),
  };
}
