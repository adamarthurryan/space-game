/**
 * Maps packed for the disk cache (sprint 16e, step 7): the way that step 6 measured to be the smallest, and
 * it loses nothing (planning/notes/16e-sizes.md). Each layer is written as its differences from the pixel to the left,
 * channels apart, and then through the browser's `deflate-raw`; colours have green taken from red and blue first,
 * and two-byte numbers are differenced whole, then written as all their high bytes before all their low ones. Packing
 * the largest map takes about half a second and unpacking it a fifth of one, so both are jobs for the maps' worker.
 */

import { CLOUD_GLOW } from '../../model/surface/clouds';
import { GRID } from '../../model/surface/weather';
import type { AsyncJobDef } from './jobProtocol';
import {
  surfaceJob,
  surfaceSpec,
  type SurfaceArgs,
  type SurfaceLevel,
  type SurfacePixels,
} from './surfaceJob';

type Values = Uint8Array<ArrayBuffer> | Uint8ClampedArray<ArrayBuffer> | Uint16Array<ArrayBuffer>;

/** One layer, packed. It says itself how to unpack it. */
export interface PackedLayer {
  /** Values to a row's pixel, pixels to a row, and values in all. */
  channels: number;
  width: number;
  length: number;
  /** The one value that it has everywhere, if it is so; then there are no bytes. */
  all: number | null;
  bytes: Uint8Array<ArrayBuffer>;
}

/** A layer of numbers, or an object of them, with the numbers packed and the rest as it is. */
type Packed<T> = T extends Values
  ? PackedLayer
  : T extends readonly unknown[]
    ? T
    : T extends object
      ? { [K in keyof T]: Packed<T[K]> }
      : T;

/** `SurfacePixels`, its layers packed. */
export type PackedMap = Packed<SurfacePixels>;

/** Runs bytes through a compression or decompression stream. */
async function through(
  stream: CompressionStream | DecompressionStream,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  const writer = stream.writable.getWriter();
  // Its errors come out at the reader too.
  writer.write(bytes).catch(() => {});
  writer.close().catch(() => {});
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

/** Red and blue less green (`sign` -1), or with it again (1), in place: they mostly go together. */
function withGreen(rgba: Uint8Array, sign: 1 | -1): void {
  for (let k = 0; k < rgba.length; k += 4) {
    const green = sign * rgba[k + 1]!;
    rgba[k] = rgba[k]! + green;
    rgba[k + 2] = rgba[k + 2]! + green;
  }
}

/**
 * Each value less the one to its left, and the first of a row less the one above; each channel's together, one
 * channel after another. `high` takes the high bytes of two-byte numbers.
 */
function differences(
  from: Uint8Array | Uint16Array,
  { channels, width }: Pick<PackedLayer, 'channels' | 'width'>,
  low: Uint8Array,
  high: Uint8Array | null,
): void {
  const row = width * channels;
  let k = 0;
  for (let channel = 0; channel < channels; channel++) {
    let above = 0;
    for (let start = channel; start < from.length; start += row) {
      let before = above;
      above = from[start]!;
      for (let i = start; i < start + row; i += channels, k++) {
        const value = from[i]!;
        const difference = value - before;
        low[k] = difference;
        if (high) high[k] = difference >> 8;
        before = value;
      }
    }
  }
}

/** The values again, from their differences. */
function sums(
  to: Uint8Array | Uint16Array,
  { channels, width }: Pick<PackedLayer, 'channels' | 'width'>,
  low: Uint8Array,
  high: Uint8Array | null,
): void {
  const row = width * channels;
  let k = 0;
  for (let channel = 0; channel < channels; channel++) {
    let above = 0;
    for (let start = channel; start < to.length; start += row) {
      let value = above;
      for (let i = start; i < start + row; i += channels, k++) {
        // What is over the number's size is dropped as it is stored.
        value += high ? (high[k]! << 8) | low[k]! : low[k]!;
        to[i] = value;
        if (i === start) above = value;
      }
    }
  }
}

/** The one value of a layer that has no other, or null. An empty one counts as all 0. */
function onlyValue(values: Values): number | null {
  const first = values[0] ?? 0;
  for (let k = 1; k < values.length; k++) if (values[k] !== first) return null;
  return first;
}

/** Packs a layer of `channels` values to a pixel and `width` pixels to a row. `green`: it is colours. */
export async function packLayer(
  values: Values,
  width: number,
  channels = 1,
  green = false,
): Promise<PackedLayer> {
  const { length } = values;
  const shape = { channels, width, length };
  const all = onlyValue(values);
  if (all !== null) return { ...shape, all, bytes: new Uint8Array(0) };
  if (length % (width * channels) !== 0) throw new Error('a layer whose rows are not whole');
  let coded: Uint8Array<ArrayBuffer>;
  if (values instanceof Uint16Array) {
    coded = new Uint8Array(2 * length);
    differences(values, shape, coded.subarray(length), coded.subarray(0, length));
  } else {
    // As plain bytes, since a clamped array doesn't go round from 0 to 255.
    let bytes = new Uint8Array(values.buffer, values.byteOffset, length);
    if (green) withGreen((bytes = bytes.slice()), -1);
    coded = new Uint8Array(length);
    differences(bytes, shape, coded, null);
  }
  return {
    ...shape,
    all,
    bytes: await through(new CompressionStream('deflate-raw'), coded),
  };
}

async function inflated({ bytes }: PackedLayer, size: number): Promise<Uint8Array<ArrayBuffer>> {
  const coded = await through(new DecompressionStream('deflate-raw'), bytes);
  // The codec has no checksum, but a layer of the wrong size is surely damaged.
  if (coded.length !== size) throw new Error(`a damaged layer: ${coded.length} bytes, not ${size}`);
  return coded;
}

/** A layer of bytes again. */
export async function unpackBytes(
  packed: PackedLayer,
  green = false,
): Promise<Uint8Array<ArrayBuffer>> {
  const out = new Uint8Array(packed.length);
  if (packed.all !== null) return out.fill(packed.all);
  sums(out, packed, await inflated(packed, packed.length), null);
  if (green) withGreen(out, 1);
  return out;
}

/** A layer of two-byte numbers again. */
export async function unpackWords(packed: PackedLayer): Promise<Uint16Array<ArrayBuffer>> {
  const { length } = packed;
  const out = new Uint16Array(length);
  if (packed.all !== null) return out.fill(packed.all);
  const coded = await inflated(packed, 2 * length);
  sums(out, packed, coded.subarray(length), coded.subarray(0, length));
  return out;
}

const clamped = (bytes: Uint8Array<ArrayBuffer>) => new Uint8ClampedArray(bytes.buffer);

/** What is there, or null. */
const ifAny = <T, R>(layer: T | null, f: (layer: T) => Promise<R>): Promise<R | null> =>
  layer ? f(layer) : Promise.resolve(null);

/** Packs a finished map. One layer after another: together they would only need more memory. */
export async function packMap(map: SurfacePixels, level: SurfaceLevel): Promise<PackedMap> {
  const { width } = surfaceSpec(level);
  const { color, slopes, heat, clouds, wind } = map;
  return {
    color: await packLayer(color, width, 4, true),
    slopes: await ifAny(slopes, (l) => packLayer(l, width, 2)),
    heat: heat && {
      ...heat,
      temperature: await packLayer(heat.temperature, heat.width),
      melt: await ifAny(heat.melt, (l) => packLayer(l, heat.width)),
      molten: await ifAny(heat.molten, (l) => packLayer(l, heat.width)),
      clear: await ifAny(heat.clear, (l) => packLayer(l, heat.width)),
    },
    clouds: clouds && {
      ...clouds,
      cover: await packLayer(clouds.cover, width, 2),
      glow: await ifAny(clouds.glow, (l) => packLayer(l, CLOUD_GLOW.width, 4)),
    },
    wind: await ifAny(wind, (l) => packLayer(l, GRID.width)),
  };
}

/** The map again, exactly. Rejects for one that is damaged. */
export async function unpackMap(map: PackedMap): Promise<SurfacePixels> {
  const { color, slopes, heat, clouds, wind } = map;
  return {
    color: clamped(await unpackBytes(color, true)),
    slopes: await ifAny(slopes, unpackOne),
    heat: heat && {
      ...heat,
      temperature: await unpackWords(heat.temperature),
      melt: await ifAny(heat.melt, unpackOne),
      molten: await ifAny(heat.molten, unpackWords),
      clear: await ifAny(heat.clear, unpackOne),
    },
    clouds: clouds && {
      ...clouds,
      cover: await unpackOne(clouds.cover),
      glow: await ifAny(clouds.glow, async (l) => clamped(await unpackOne(l))),
    },
    wind: await ifAny(wind, unpackOne),
  };
}
const unpackOne = (layer: PackedLayer) => unpackBytes(layer);

/** Bytes a packed map takes, but for the few that say what it is. */
export function packedBytes({ color, slopes, heat, clouds, wind }: PackedMap): number {
  const { temperature, melt, molten, clear } = heat ?? {};
  const layers = [color, slopes, temperature, melt, molten, clear, clouds?.cover, clouds?.glow];
  return [...layers, wind].reduce((sum, l) => sum + (l?.bytes.byteLength ?? 0), 0);
}

export interface PackedSurface {
  pixels: SurfacePixels;
  /** Null if the browser couldn't pack it; then `problem` says why. */
  packed: PackedMap | null;
  problem?: string;
}

/** By the job's own arguments, as in `surfaceJob.ts`. */
const finished = new WeakMap<SurfaceArgs, SurfacePixels>();

/** `surfaceJob`, and one chunk more that packs the map. */
export const packedSurfaceJob: AsyncJobDef<SurfaceArgs, PackedSurface | null, PackedSurface> = {
  chunks: (args) => surfaceJob.chunks(args) + 1,
  chunk: async (args, i) => {
    if (i < surfaceJob.chunks(args)) {
      const pixels = surfaceJob.chunk(args, i);
      if (pixels) finished.set(args, pixels);
      return null;
    }
    const pixels = finished.get(args)!;
    finished.delete(args);
    try {
      return { pixels, packed: await packMap(pixels, args.level) };
    } catch (e) {
      // The map itself is good.
      return { pixels, packed: null, problem: e instanceof Error ? e.message : String(e) };
    }
  },
  merge: (_, parts) => parts.at(-1)!,
};

export const unpackJob: AsyncJobDef<PackedMap, SurfacePixels, SurfacePixels> = {
  chunks: () => 1,
  chunk: unpackMap,
  merge: (_, parts) => parts[0]!,
};
