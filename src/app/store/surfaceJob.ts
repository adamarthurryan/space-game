/**
 * The job that makes one generated world's map (S16d-23 and S16d-24 in planning/sprint-16d.md): its
 * layers in chunks of rows, then the painting, which needs them all, in steps. What the chunks have made
 * so far stays where they run, and only the finished pixels are sent on.
 */

import { hasSeas, surfaceFeatures, type SurfaceFeatures } from '../../model/surface/features';
import { sameWorld, type SurfaceInput } from '../../model/surface/input';
import {
  createLayers,
  LAYERS,
  surfaceLayers,
  type SurfaceLayers,
  type SurfaceSpec,
} from '../../model/surface/layers';
import { makeupOf } from '../../model/surface/makeup';
import { paintSteps, startPainting, type Painting } from '../../model/surface/paint';
import { canGlow, heatMap, type HeatMap } from '../../model/surface/heat';
import { hasSlopes, slopeMap } from '../../model/surface/slopes';
import {
  cloudSteps,
  startClouds,
  weatherOver,
  type CloudMap,
  type Skying,
} from '../../model/surface/clouds';
import { weatherOf, windMap, type WeatherInput } from '../../model/surface/weather';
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
  /** Its clouds, instead of its ground (sprint 16d's step 9a): a closed deck hides the ground, which then needn't be made. */
  clouds?: boolean;
}

/** What a finished map holds. */
export interface SurfacePixels {
  /**
   * RGBA, 8 bits each, in sRGB, rows from the north pole, 0° east at the centre. The alpha is 1 less the share
   * of open water (`paint.ts`), for the star's glint: not how clear it is. Empty for clouds.
   */
  color: Uint8ClampedArray<ArrayBuffer>;
  /** Its slopes, two bytes a pixel (`model/surface/slopes.ts`): null where `litAt` says there are none. */
  slopes: Uint8Array<ArrayBuffer> | null;
  /** How hot its ground is (`model/surface/heat.ts`): null for clouds, and for the least map of a world with nothing that glows. */
  heat: HeatMap | null;
  /** Its clouds, where they were asked for: null then, too, for a world without. */
  clouds: CloudMap | null;
  /** The wind over its seas, `GRID` wide (`windMap`), for the glint: null for the least map, and with no open water. */
  wind: Uint8Array<ArrayBuffer> | null;
}

/** Whether a world's map of this level comes with slopes, to be lit by (S16d-22): a pixel of the least is 3°, too wide for any to show. */
export const litAt = (input: Pick<SurfaceInput, 'world'>, level: SurfaceLevel): boolean =>
  level > 0 && hasSlopes(input);
/** …and with its heat: the least map is only drawn with it, and nothing measures by it. */
const heatAt = (input: SurfaceInput, level: SurfaceLevel): boolean => level > 0 || canGlow(input);

/**
 * Pixels of layers in a chunk: about 50 ms of work, so that a cancel gets in soon. The least map is one
 * chunk, painting and all.
 */
const PIXELS_PER_CHUNK = 1 << 16;

interface Making {
  /** The next chunk. */
  next: number;
  /** The world as it was asked about before, so that what was worked out for its last map is found again. */
  input: SurfaceInput;
  /** Null for clouds, which find what they need of the ground themselves. */
  features: SurfaceFeatures | null;
  /** The whole map's, filled chunk by chunk. */
  layers: SurfaceLayers;
  painting: Painting | null;
  slopes: SurfacePixels['slopes'];
  heat: SurfacePixels['heat'];
  wind: SurfacePixels['wind'];
  skying: Skying | null;
}

/** By the job's own arguments, so that what a cancelled job made goes with them. */
const making = new WeakMap<SurfaceArgs, Making>();

function start({ input: asked, level, clouds }: SurfaceArgs): Making {
  const { width, height } = surfaceSpec(level);
  const input = sameWorld(asked);
  return {
    next: 0,
    input,
    features: clouds ? null : surfaceFeatures(input),
    layers: clouds ? createLayers(0, 0) : createLayers(width, height),
    painting: null,
    slopes: null,
    heat: null,
    wind: null,
    skying: clouds ? startClouds(input, { width, height }) : null,
  };
}

const layerChunks = ({ width, height }: SurfaceSpec): number =>
  Math.ceil((width * height) / PIXELS_PER_CHUNK);
const isSmall = ({ width, height }: SurfaceSpec): boolean => width * height <= PIXELS_PER_CHUNK;

/** One chunk's work; the finished pixels after the last. */
function advance(m: Making, { level, clouds }: SurfaceArgs): void {
  const { input } = m;
  if (clouds) {
    const step = m.next++;
    m.skying?.step(step);
    return;
  }
  const spec = surfaceSpec(level);
  const lit = litAt(input, level);
  const chunks = layerChunks(spec);
  const k = m.next++;
  if (k < chunks) {
    const rows = Math.ceil(spec.height / chunks);
    const from = k * rows;
    const part = surfaceLayers(input, m.features!, spec, from, Math.min(spec.height, from + rows));
    const at = from * spec.width;
    for (const key of LAYERS) m.layers[key].set(part[key], at);
    return;
  }
  m.painting ??= startPainting(m.layers, makeupOf(input), 'visible', { lit });
  const painted = chunks + paintSteps(spec, { lit });
  if (k < painted) m.painting.step(k - chunks);
  else if (lit && k === painted) m.slopes = slopeMap(m.layers, input);
  else if (heatAt(input, level) && k === painted + (lit ? 1 : 0)) m.heat = heatMap(m.layers, input);
  else m.wind = windMap(weatherOver(input));
}

/** The layers' chunks, the painting's steps, and one more each for the slopes, the heat and the wind; or the clouds' own. */
function stepsOf({ input, level, clouds }: SurfaceArgs): number {
  const spec = surfaceSpec(level);
  if (clouds) return cloudSteps(spec);
  const lit = litAt(input, level);
  const more = [lit, heatAt(input, level), level > 0 && hasSeas(input)];
  return layerChunks(spec) + paintSteps(spec, { lit }) + more.filter(Boolean).length;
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
    return {
      color: m.painting?.pixels ?? new Uint8ClampedArray(0),
      slopes: m.slopes,
      heat: m.heat,
      clouds: m.skying?.map ?? null,
      wind: m.wind,
    };
  },
  merge: (_, parts) => parts.at(-1)!,
};

/** The wind over a body's seas by its spin alone: for the real Earth, which has no surface of ours (`EARTH_WEATHER`). */
export const windJob: JobDef<WeatherInput, Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>> = {
  chunks: () => 1,
  chunk: (input) => windMap(weatherOf(input, null)),
  merge: (_, parts) => parts[0]!,
};
