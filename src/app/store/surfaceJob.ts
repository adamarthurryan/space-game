/**
 * The job that makes one generated world's map (S16d-23 and S16d-24 in planning/sprint-16d.md): its
 * layers in chunks of rows, then the painting, which needs them all, in steps. What the chunks have made
 * so far stays where they run, and only the finished pixels are sent on.
 */

import { surfaceFeatures, type SurfaceFeatures } from '../../model/surface/features';
import type { SurfaceInput } from '../../model/surface/input';
import { surfaceLayers, type SurfaceLayers, type SurfaceSpec } from '../../model/surface/layers';
import { paintSteps, startPainting, type Painting } from '../../model/surface/paint';
import type { JobDef } from './jobProtocol';

/** A map's size: 0 the least, for a world just large enough to see, to 2, for one that fills the view. */
export type SurfaceLevel = 0 | 1 | 2;
const WIDTHS: Readonly<Record<SurfaceLevel, number>> = { 0: 128, 1: 1024, 2: 2048 };
export const surfaceSpec = (level: SurfaceLevel): SurfaceSpec => ({
  width: WIDTHS[level],
  height: WIDTHS[level] / 2,
});

export interface SurfaceArgs {
  input: SurfaceInput;
  level: SurfaceLevel;
}

/**
 * Pixels of layers in a chunk: about 50 ms of work, so that a cancel gets in soon. The least map is one
 * chunk, painting and all.
 */
const PIXELS_PER_CHUNK = 1 << 16;

interface Making {
  /** The next chunk. */
  next: number;
  features: SurfaceFeatures;
  /** The whole map's, filled chunk by chunk. */
  layers: SurfaceLayers;
  painting: Painting | null;
}

/** By the job's own arguments, so that what a cancelled job made goes with them. */
const making = new WeakMap<SurfaceArgs, Making>();

function start({ input, level }: SurfaceArgs): Making {
  const { width, height } = surfaceSpec(level);
  const size = width * height;
  return {
    next: 0,
    features: surfaceFeatures(input),
    layers: {
      width,
      height,
      elevation: new Float32Array(size),
      unit: new Uint8Array(size),
      wear: new Uint8Array(size),
      mix: new Uint8Array(size),
      temperature: new Float32Array(size),
    },
    painting: null,
  };
}

const layerChunks = ({ width, height }: SurfaceSpec): number =>
  Math.ceil((width * height) / PIXELS_PER_CHUNK);
const isSmall = ({ width, height }: SurfaceSpec): boolean => width * height <= PIXELS_PER_CHUNK;

/** One chunk's work; the finished pixels after the last. */
function advance(m: Making, { input, level }: SurfaceArgs): void {
  const spec = surfaceSpec(level);
  const chunks = layerChunks(spec);
  const k = m.next++;
  if (k < chunks) {
    const rows = Math.ceil(spec.height / chunks);
    const from = k * rows;
    const part = surfaceLayers(input, m.features, spec, from, Math.min(spec.height, from + rows));
    const at = from * spec.width;
    m.layers.elevation.set(part.elevation, at);
    m.layers.unit.set(part.unit, at);
    m.layers.wear.set(part.wear, at);
    m.layers.mix.set(part.mix, at);
    m.layers.temperature.set(part.temperature, at);
    return;
  }
  m.painting ??= startPainting(m.layers, input, 'visible');
  m.painting.step(k - chunks);
}

type Pixels = Uint8ClampedArray<ArrayBuffer>;

/** RGBA pixels, sRGB, row by row from the north pole. */
export const surfaceJob: JobDef<SurfaceArgs, Pixels | null, Pixels> = {
  chunks: ({ level }) => {
    const spec = surfaceSpec(level);
    return isSmall(spec) ? 1 : layerChunks(spec) + paintSteps(spec);
  },
  chunk: (args, i) => {
    const spec = surfaceSpec(args.level);
    const last = layerChunks(spec) + paintSteps(spec);
    const upTo = isSmall(spec) ? last : i + 1;
    let m = making.get(args);
    // The runner asks for the chunks in order; asked for another, it makes those before it again.
    if (!m || m.next >= upTo) making.set(args, (m = start(args)));
    while (m.next < upTo) advance(m, args);
    if (upTo < last) return null;
    making.delete(args);
    return m.painting!.pixels;
  },
  merge: (_, parts) => parts.at(-1)!,
};
