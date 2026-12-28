/**
 * Readings of a surface's physical layers as pictures (S16d-9 in planning/sprint-16d.md): the only
 * place that knows a colour. A map at another wavelength would be another `Band`.
 *
 * `cloudMap` throws until sprint 16d's step 9.
 */

import type { SurfaceInput } from './input';
import type { SurfaceLayers, SurfaceSpec } from './layers';
import { notBuilt } from './notBuilt';
import { PALETTE, SATURATION, shown, srgbByte } from './palette';
import { UNITS } from './units';

export { SURFACE_VERSION } from './version';

/** What a map is a picture of. 'thermal', 'radar'… would be added here. */
export type Band = 'visible';

/** An sRGB colour, each part 0 to 255. */
export type Rgb = readonly [number, number, number];

/** A cloud shell's look. */
export interface CloudMap {
  /** The alpha map, one byte a pixel. */
  cover: Uint8ClampedArray;
  color: Rgb;
  /** It hides the ground everywhere (S16d-3). */
  opaque: boolean;
}

/** Steps of brightness kept ready as sRGB bytes. */
const BYTES = Uint8Array.from({ length: 4097 }, (_, k) => Math.round(srgbByte(k / 4096)));
const byteOf = (linear: number): number =>
  BYTES[linear <= 0 ? 0 : linear >= 1 ? 4096 : Math.round(linear * 4096)]!;

/** `shown` made ready at even steps from 0 to `SHOWN_TO`, to read between: a map asks it for every pixel. */
const SHOWN_TO = 4;
const SHOWN_STEPS = 4096 * SHOWN_TO;
const SHOWN = Float64Array.from({ length: SHOWN_STEPS + 2 }, (_, k) => shown(k / 4096));
const shownOf = (reflectance: number): number => {
  const at = Math.min(SHOWN_STEPS, reflectance * 4096);
  const k = at | 0;
  return SHOWN[k]! + (at - k) * (SHOWN[k + 1]! - SHOWN[k]!);
};

/**
 * What a world's own facts do to its rock's colour, as a factor on red, green and blue. Ground near its
 * star is worn darker and redder by its light and wind, as the Moon's worn soil is against its fresh. Rock
 * light enough to hold water or carbon is dark and neutral (Ceres); rock dense with metal is redder.
 * The directions are known; how far each goes is a judgement for look 1.
 */
function rockTint({ world, density }: SurfaceInput): [number, number, number] {
  const heat = Math.max(0, Math.min(1, (world.temperature - 150) / 800));
  const carbon = Math.max(0, Math.min(1, (3300 - density) / 900));
  const metal = Math.max(0, Math.min(1, (density - 4200) / 1800));
  const light = (1 - 0.35 * heat) * (1 - 0.4 * carbon) * (1 - 0.1 * metal);
  const red = 0.16 * heat + 0.12 * metal - 0.08 * carbon;
  return [light * (1 + red), light * (1 - 0.3 * red), light * (1 - red)];
}

/**
 * …and to the dark matter in its ice: neutral, as on Umbriel, where it is only what fell on clean ice; browner
 * where the body never separated, and its own carbon-bearing rock shows (Callisto); redder the colder
 * it is, where sunlight and rays have worked longest on frozen gases, as beyond Neptune.
 */
function dirtTint({ world }: SurfaceInput): [number, number, number] {
  const own = world.traits.includes('unlayered') ? 1 : world.traits.includes('layered') ? 0 : 0.45;
  const cold = Math.max(0, Math.min(1, (75 - world.temperature) / 45));
  const red = 0.45 * own + 0.45 * cold - 0.18;
  return [1 + 0.45 * red, 1, 1 - 0.5 * red];
}

/**
 * Relief drawn into the colour (S16d-22): ground above what lies round it is lighter, and hollows are
 * darker, at three breadths, from a crater's rim to a basin. The map is lit when it is drawn, so
 * nothing here has a direction. Each: rad to either side, how much it shows, and the km, on the Moon,
 * at which it shows half of that. Heights go as 1 / gravity, so the km do too.
 */
const RELIEF_SHADES: readonly (readonly [number, number, number])[] = [
  [0.011, 0.5, 1],
  [0.04, 0.35, 1.8],
  [0.16, 0.3, 3],
];
const MOON_GRAVITY = 1.62;
const MOON_RADIUS = 1737;

/**
 * The mean height round each pixel, to `reach` (rad) either way: a square's, twice over. East and west it
 * takes in as much ground at any latitude, and over a pole it goes on down the other side.
 */
function levelled(from: Float32Array, width: number, height: number, reach: number): Float32Array {
  const rows = Math.max(1, Math.round((reach * height) / Math.PI / 1.5));
  const along = new Float32Array(from.length);
  let source = from;
  const sum = new Float64Array(width);
  for (let pass = 0; pass < 2; pass++) {
    for (let row = 0; row < height; row++) {
      const latitude = Math.PI / 2 - ((row + 0.5) * Math.PI) / height;
      const by = Math.min(width / 2 - 1, Math.round(rows / Math.cos(latitude)));
      const start = row * width;
      let total = 0;
      for (let k = -by; k <= by; k++) total += source[start + ((k + width) % width)]!;
      const share = 1 / (2 * by + 1);
      let enter = by + 1;
      let leave = width - by;
      for (let column = 0; column < width; column++) {
        along[start + column] = total * share;
        total += source[start + enter]! - source[start + (leave === width ? 0 : leave)]!;
        if (++enter === width) enter = 0;
        if (leave >= width) leave = 0;
        leave++;
      }
    }
    // Down the columns, a row at a time.
    const add = (row: number, sign: number) => {
      const over = row < 0 || row >= height;
      const start = (row < 0 ? -row - 1 : row >= height ? 2 * height - 1 - row : row) * width;
      const shift = over ? width / 2 : 0;
      for (let k = 0; k < width; k++) {
        const c = k + shift;
        sum[k]! += sign * along[start + (c >= width ? c - width : c)]!;
      }
    };
    const down = new Float32Array(from.length);
    sum.fill(0);
    for (let row = -rows; row <= rows; row++) add(row, 1);
    for (let row = 0; row < height; row++) {
      for (let k = 0; k < width; k++) down[row * width + k] = sum[k]! / (2 * rows + 1);
      add(row + rows + 1, 1);
      add(row - rows, -1);
    }
    source = down;
  }
  return source;
}

/** Which units are rock, and take the world's own tint. */
const ROCK = new Set(['bare-rock', 'lava', 'regolith']);

/** Pixels coloured in one step of a painting, about as long as levelling one breadth of relief. */
const PIXELS_PER_STEP = 1 << 19;

const shadesOf = (height: number) => RELIEF_SHADES.filter(([reach]) => reach > Math.PI / height);
const rowsPerStep = (width: number): number => Math.ceil(PIXELS_PER_STEP / width);

/** How many steps `startPainting` takes for a map of this size. */
export const paintSteps = ({ width, height }: SurfaceSpec): number =>
  shadesOf(height).length + Math.ceil(height / rowsPerStep(width));

/** A map being painted, a step at a time, so that a job can be cancelled between them. */
export interface Painting {
  /** RGBA, 8 bits each, in sRGB: done after the last step. */
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;
  /** Steps 0 up to `paintSteps`, each once and in order. */
  step(k: number): void;
}

/**
 * Starts to paint a map as it is drawn. Give it a whole map's layers, not a chunk's: relief is read from the
 * ground round about.
 */
export function startPainting(layers: SurfaceLayers, input: SurfaceInput, band: Band): Painting {
  void band;
  const { width, height, elevation, unit, wear, mix } = layers;
  const out = new Uint8ClampedArray(4 * width * height);
  const rockColour = rockTint(input);
  const dirtColour = dirtTint(input);
  // On a small world the craters are small too, so shallower than its weak gravity would let them be.
  const weak = MOON_GRAVITY / input.gravity;
  const heights = Math.min(weak, Math.sqrt((weak * input.radius) / MOON_RADIUS));
  const breadths = shadesOf(height);
  const shades: { level: Float32Array; much: number; half: number }[] = [];
  // Every colour worked out once, by unit and mix.
  const mixed = UNITS.map((u) => {
    const colour = PALETTE[u];
    if (!colour) return null;
    const table = new Float32Array(3 * 256);
    for (let m = 0; m < 256; m++) {
      for (let c = 0; c < 3; c++) {
        // A little dark dust hides much ice, so the two mix as their logarithms do.
        const dark = colour.dark[c]! * (u === 'water-ice' ? dirtColour[c]! : 1);
        const v = colour.clean[c]! * (dark / colour.clean[c]!) ** (m / 255);
        table[3 * m + c] = v * (ROCK.has(u) ? rockColour[c]! : 1);
      }
    }
    return { table, fresh: colour.fresh - 1 };
  });

  const colourRows = (from: number, to: number): void => {
    for (let at = from * width; at < to * width; at++) {
      const colour = mixed[unit[at]!];
      if (!colour) throw new Error(`No colour yet for ${UNITS[unit[at]!]} (sprint 16d)`);
      const h = elevation[at]!;
      let light = 1 + colour.fresh * (1 - wear[at]! / 255);
      for (const { level, much, half } of shades) {
        const d = h - level[at]!;
        light *= 1 + (much * d) / (half + Math.abs(d));
      }
      const m = 3 * mix[at]!;
      const r = colour.table[m]!;
      const g = colour.table[m + 1]!;
      const b = colour.table[m + 2]!;
      const grey = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const scale = shownOf(grey * light) / grey;
      const o = 4 * at;
      out[o] = byteOf(scale * (grey + SATURATION * (r - grey)));
      out[o + 1] = byteOf(scale * (grey + SATURATION * (g - grey)));
      out[o + 2] = byteOf(scale * (grey + SATURATION * (b - grey)));
      out[o + 3] = 255;
    }
  };

  return {
    pixels: out,
    step(k) {
      const breadth = breadths[k];
      if (breadth) {
        const [reach, much, km] = breadth;
        shades.push({
          level: levelled(elevation, width, height, reach),
          much,
          half: km * heights,
        });
        return;
      }
      const from = (k - breadths.length) * rowsPerStep(width);
      colourRows(from, Math.min(height, from + rowsPerStep(width)));
    },
  };
}

/** RGBA, 8 bits each, in sRGB: the whole map at once. */
export function paint(
  layers: SurfaceLayers,
  input: SurfaceInput,
  band: Band,
): Uint8ClampedArray<ArrayBuffer> {
  const painting = startPainting(layers, input, band);
  for (let k = 0; k < paintSteps(layers); k++) painting.step(k);
  return painting.pixels;
}

/** The cloud shell: null without clouds. */
export function cloudMap(input: SurfaceInput, spec: SurfaceSpec): CloudMap | null {
  return notBuilt('cloudMap', 9, input, spec);
}
