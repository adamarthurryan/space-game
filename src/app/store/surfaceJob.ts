/**
 * The job that makes one generated world's map (S16d-23 and S16d-24 in planning/sprint-16d.md): its
 * layers in chunks of rows, then the painting, which needs them all, in steps. What the chunks have made
 * so far stays where they run, and only the finished pixels are sent on.
 */

import { surfaceFeatures, type SurfaceFeatures } from '../../model/surface/features';
import type { SurfaceInput } from '../../model/surface/input';
import {
  createLayers,
  LAYERS,
  surfaceLayers,
  type SurfaceLayers,
  type SurfaceSpec,
} from '../../model/surface/layers';
import { paintSteps, startPainting, type Painting } from '../../model/surface/paint';
import { canGlow, glowMap } from '../../model/surface/glow';
import { slopeMap } from '../../model/surface/slopes';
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
  /** With its slopes, to be lit by (S16d-22): only for the larger maps, as `slopesAt` says. */
  lit: boolean;
}

/** What a finished map holds. */
export interface SurfacePixels {
  /**
   * RGBA, 8 bits each, in sRGB, rows from the north pole, 0° east at the centre. The alpha is 1 less the share
   * of open water (`paint.ts`), for the star's glint: not how clear it is.
   */
  color: Uint8ClampedArray<ArrayBuffer>;
  /** Its normal map, two bytes a pixel (`model/surface/slopes.ts`): null if not asked for, or with no ground. */
  slopes: Uint8Array<ArrayBuffer> | null;
  /** What it shines by its own heat, RGBA in sRGB (`model/surface/glow.ts`): null where nothing does. */
  glow: Uint8ClampedArray<ArrayBuffer> | null;
}

/** Whether a map of this level can have slopes: a pixel of the least is 3°, too wide for any to show. */
export const slopesAt = (level: SurfaceLevel): boolean => level > 0;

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
  slopes: SurfacePixels['slopes'];
  glow: SurfacePixels['glow'];
}

/** By the job's own arguments, so that what a cancelled job made goes with them. */
const making = new WeakMap<SurfaceArgs, Making>();

function start({ input, level }: SurfaceArgs): Making {
  const { width, height } = surfaceSpec(level);
  return {
    next: 0,
    features: surfaceFeatures(input),
    layers: createLayers(width, height),
    painting: null,
    slopes: null,
    glow: null,
  };
}

const layerChunks = ({ width, height }: SurfaceSpec): number =>
  Math.ceil((width * height) / PIXELS_PER_CHUNK);
const isSmall = ({ width, height }: SurfaceSpec): boolean => width * height <= PIXELS_PER_CHUNK;

/** One chunk's work; the finished pixels after the last. */
function advance(m: Making, { input, level, lit }: SurfaceArgs): void {
  const spec = surfaceSpec(level);
  const chunks = layerChunks(spec);
  const k = m.next++;
  if (k < chunks) {
    const rows = Math.ceil(spec.height / chunks);
    const from = k * rows;
    const part = surfaceLayers(input, m.features, spec, from, Math.min(spec.height, from + rows));
    const at = from * spec.width;
    for (const key of LAYERS) m.layers[key].set(part[key], at);
    return;
  }
  m.painting ??= startPainting(m.layers, input, 'visible', { lit });
  const painted = chunks + paintSteps(spec, { lit });
  if (k < painted) m.painting.step(k - chunks);
  else if (lit && k === painted) m.slopes = slopeMap(m.layers, input);
  else m.glow = glowMap(m.layers, input);
}

/** The layers' chunks, the painting's steps, and one more each for the slopes and the glow. */
function stepsOf({ input, level, lit }: SurfaceArgs): number {
  const spec = surfaceSpec(level);
  return layerChunks(spec) + paintSteps(spec, { lit }) + (lit ? 1 : 0) + (canGlow(input) ? 1 : 0);
}

export const surfaceJob: JobDef<SurfaceArgs, SurfacePixels | null, SurfacePixels> = {
  chunks: (args) => (isSmall(surfaceSpec(args.level)) ? 1 : stepsOf(args)),
  chunk: (args, i) => {
    const last = stepsOf(args);
    const upTo = isSmall(surfaceSpec(args.level)) ? last : i + 1;
    let m = making.get(args);
    // The runner asks for the chunks in order; asked for another, it makes those before it again.
    if (!m || m.next >= upTo) making.set(args, (m = start(args)));
    while (m.next < upTo) advance(m, args);
    if (upTo < last) return null;
    making.delete(args);
    return { color: m.painting!.pixels, slopes: m.slopes, glow: m.glow };
  },
  merge: (_, parts) => parts.at(-1)!,
};
