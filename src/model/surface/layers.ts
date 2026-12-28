/**
 * A surface as physical values over the sphere (S16d-9 in planning/sprint-16d.md): heights, what the
 * ground is, wear and temperature. Knows no colour: `paint.ts` reads these to make a map.
 *
 * `surfaceLayers` sends each world to the code of its family (`kinds/`). A family not built yet is an error,
 * never another family's map: ask `familyOf` first.
 */

import type { WorldFacts } from '../system/body';
import { climateOf, type Climate } from './climate';
import { cellOf } from './craters';
import type { SurfaceFeatures } from './features';
import type { SurfaceInput } from './input';
import type { Ground, Place, Prepare } from './kinds/ground';
import { giant } from './kinds/giant';
import { oldIce } from './kinds/ice';
import { crateredRock } from './kinds/rocky';
import { wet } from './kinds/wet';
import { columnLongitude, rowLatitude } from './sphere';
import { UNITS, type SurfaceUnit } from './units';

export { UNITS, type SurfaceUnit } from './units';

/** The families of world that have been built. */
export type SurfaceFamily = 'old-ice' | 'cratered-rock' | 'wet' | 'giant';

const PREPARE: Record<SurfaceFamily, Prepare> = {
  'old-ice': oldIce,
  'cratered-rock': crateredRock,
  wet,
  giant,
};

/** The family that draws a world, or null for one that isn't built yet (sprint 16d, being built). */
export function familyOf(world: Pick<WorldFacts, 'surface'>): SurfaceFamily | null {
  switch (world.surface) {
    case 'cratered-ice':
      return 'old-ice';
    case 'cratered':
      return 'cratered-rock';
    case 'continental':
    case 'arid':
    case 'ocean':
      return 'wet';
    case 'gaseous':
      return 'giant';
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
  /** How much of the unit's second, darker material is in it, 0 to 1. */
  mix: number;
  /** K. */
  temperature: number;
}

interface Prepared {
  ground: Ground;
  climate: Climate;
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

const byte = (share: number): number => Math.round(255 * share);

/**
 * Rows `from` up to but not including `to`, so that a job can make a map in chunks. Pure and the
 * same at any chunking. Throws for a world whose family isn't built (`familyOf`).
 */
export function surfaceLayers(
  input: SurfaceInput,
  features: SurfaceFeatures,
  { width, height }: SurfaceSpec,
  from: number,
  to: number,
): SurfaceLayers {
  const { ground, climate } = prepared(input, features, width);
  const rows = to - from;
  const size = rows * width;
  const layers: SurfaceLayers = {
    width,
    height: rows,
    elevation: new Float32Array(size),
    unit: new Uint8Array(size),
    wear: new Uint8Array(size),
    mix: new Uint8Array(size),
    temperature: new Float32Array(size),
  };
  // `longitudes` and the crater grid's column by it are the same in every row.
  const longitudes = Float64Array.from({ length: width }, (_, k) => columnLongitude(k, width));
  const cosines = longitudes.map(Math.cos);
  const sines = longitudes.map(Math.sin);
  const columns = Uint32Array.from(longitudes, (l) => cellOf(Math.PI / 2, l));
  const place: Place = { elevation: 0, unit: 0, wear: 0, mix: 0 };
  for (let row = 0; row < rows; row++) {
    const latitude = rowLatitude(from + row, height);
    const z = Math.sin(latitude);
    const c = Math.cos(latitude);
    const firstCell = cellOf(latitude, -Math.PI);
    for (let column = 0; column < width; column++) {
      const x = c * cosines[column]!;
      const y = c * sines[column]!;
      const at = row * width + column;
      ground.at(firstCell + columns[column]!, x, y, z, place);
      layers.elevation[at] = place.elevation;
      layers.unit[at] = place.unit;
      layers.wear[at] = byte(place.wear);
      layers.mix[at] = byte(place.mix);
      layers.temperature[at] = climate.at(x, y, z);
    }
  }
  return layers;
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
  const { ground, climate } = prepared(input, features, FINEST_WIDTH);
  const z = Math.sin(latitude);
  const x = Math.cos(latitude) * Math.cos(longitude);
  const y = Math.cos(latitude) * Math.sin(longitude);
  const place: Place = { elevation: 0, unit: 0, wear: 0, mix: 0 };
  ground.at(cellOf(latitude, longitude), x, y, z, place);
  const { elevation, unit, wear, mix } = place;
  return { elevation, unit: UNITS[unit]!, wear, mix, temperature: climate.at(x, y, z) };
}
