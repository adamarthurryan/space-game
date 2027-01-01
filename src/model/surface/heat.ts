/**
 * What a world's heat is: how hot its ground is, and where it is molten (sprint 16e, S16e-1; until then `glow.ts`, sprint
 * 16d's step 7, which kept only how it looks). The thermal sensor reads the temperature itself. `glowOf` is what an
 * eye makes of it, for the map: a light given off, which sunlight doesn't brighten, by molten rock on any world, and any
 * ground or giant's gas hot enough (step 12).
 *
 * The colour and the brightness are a black body's at the rock's temperature: a dull red at 1,100 K, orange at 1,500,
 * yellow-white past 2,500. The true range is far more than a screen has (from 1,200 to 2,200 K it grows some
 * ten thousand times), so it is drawn in as an eye would (`shining`).
 */

import { climateOf } from './climate';
import type { SurfaceInput } from './input';
import type { SurfaceLayers } from './layers';
import { srgbByte } from './palette';
import { UNIT } from './units';

/** What the ground's heat is, not how it looks. One value a pixel in each layer, rows from the north pole, as in the colour map. */
export interface HeatMap {
  width: number;
  height: number;
  /**
   * K, as float16s (`halfOf`, `kelvinOf`): within 0.05% at any heat, so that frozen moons are told apart as well as
   * lava. The mean at that place, of what isn't molten; on a giant its gas's at 1 bar.
   */
  temperature: Uint16Array<ArrayBuffer>;
  /** The share of each pixel that is melt, 0 to 1 as 0 to 255: null with none anywhere. */
  melt: Uint8Array<ArrayBuffer> | null;
  /** K, as float16s: the melt's own heat, 0 where there is none. Null as `melt` is. */
  molten: Uint16Array<ArrayBuffer> | null;
  /**
   * On a giant, the share of its deep gas's light that gets out between its high clouds, 0 to 1 as 0 to 255. Null
   * on ground, which hides nothing.
   */
  clear: Uint8Array<ArrayBuffer> | null;
}

const FLOAT = new Float32Array(1);
const BITS = new Uint32Array(FLOAT.buffer);
/** A float16's bits, to the nearest, for 0 and for numbers from 1e-4 to 65,000. */
export function halfOf(value: number): number {
  FLOAT[0] = value;
  return value < 1e-4 ? 0 : ((BITS[0]! - 0x38000000 + 0x1000) >>> 13) & 0xffff;
}
/** …and the number they stand for. */
export function kelvinOf(half: number): number {
  BITS[0] = half === 0 ? 0 : (half << 13) + 0x38000000;
  return FLOAT[0]!;
}

/** Planck's second constant, hc / k, nm K. */
const C2 = 1.4388e7;

/** A lobe of a colour-matching function: nm of its middle, and its widths below and above. */
const lobe = (l: number, middle: number, below: number, above: number): number =>
  Math.exp(-0.5 * ((l - middle) / (l < middle ? below : above)) ** 2);

/** How well an eye in good light sees a wavelength, nm: 1 at its best, 555 (the second of `MATCH`, CIE 1931's V). */
export function daylightSight(l: number): number {
  return 0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1);
}

/** The CIE 1931 functions by the sums of lobes of Wyman, Sloan & Shirley (2013, J. Comput. Graph. Tech. 2, 1). */
const MATCH = [
  (l: number) =>
    1.056 * lobe(l, 599.8, 37.9, 31) +
    0.362 * lobe(l, 442, 16, 26.7) -
    0.065 * lobe(l, 501.1, 20.4, 26.2),
  daylightSight,
  (l: number) => 1.217 * lobe(l, 437, 11.8, 36) + 0.681 * lobe(l, 459, 26, 13.8),
];

/** Light given off at a temperature: linear red, green and blue, in units of a black body's luminance at `EXPOSED`. */
function radiance(kelvin: number): [number, number, number] {
  const [x, y, z] = MATCH.map((f) => {
    let sum = 0;
    for (let l = 380; l <= 780; l += 10) {
      sum += f(l) * (560 / l) ** 5 * (1 / Math.expm1(C2 / (l * Math.max(1, kelvin))));
    }
    return sum;
  }) as [number, number, number];
  return [
    Math.max(0, 3.2406 * x - 1.5372 * y - 0.4986 * z),
    Math.max(0, -0.9689 * x + 1.8758 * y + 0.0415 * z),
    Math.max(0, 0.0557 * x - 0.204 * y + 1.057 * z),
  ];
}

/** K, by step of the table. */
export const GLOW_STEP = 10;
const HOTTEST = 4000;
const LIGHT = Float64Array.from(
  { length: 3 * (HOTTEST / GLOW_STEP + 1) },
  (_, k) => radiance(Math.floor(k / 3) * GLOW_STEP)[k % 3]!,
);
const luminance = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export const luminanceAt = (kelvin: number): number => luminance(...radiance(kelvin));

/**
 * **The one curve of brightness by heat** (sprint 16d's step 12), for melt, hot ground and hot gas alike. Light is drawn in by a power:
 * one somewhat under an eye's, a third (Stevens' law), in good light (`BRIGHT`), which leaves melt of 2,300 and of 3,000 K apart, and a steeper
 * one in the dark (`DIM`), as the foot of a film's curve is, so that cracks stand out from their skin. They meet at `JOIN`. So rock begins to show at some
 * 1,000 K (Draper's point, where an eye first sees it, is 798), is a dull red at 1,450, and is as bright as a screen should go
 * at some 3,200 (`TOP`): more, and the film curve would bleach orange to yellow. These numbers are judgements, from pictures.
 */
const BRIGHT = 0.25;
const DIM = 0.82;
const JOIN = 1750;
const TOP = { kelvin: 3200, light: 0.85 };
const drawnIn = (kelvin: number): number => {
  const y = luminanceAt(kelvin) / luminanceAt(JOIN);
  return 1 / Math.hypot(y ** -DIM, y ** -BRIGHT);
};
export const shining = (kelvin: number): number =>
  kelvin < 500 ? 0 : (TOP.light * drawnIn(Math.min(kelvin, TOP.kelvin))) / drawnIn(TOP.kelvin);
/**
 * …in its colour, linear red, green and blue, by `GLOW_STEP` K from 0. Its own hue at every brightness: were the parts let run over, orange
 * would clip to yellow.
 */
export const GLOWS = Float64Array.from(LIGHT, (part, k) => {
  const own = 3 * Math.floor(k / 3);
  const most = Math.max(LIGHT[own]!, LIGHT[own + 1]!, LIGHT[own + 2]!, 1e-300);
  return (shining((own / 3) * GLOW_STEP) * part) / most;
});
/** K: under this nothing shows. */
export const DARK = 900;

const isGiant = ({ surface }: SurfaceInput['world']): boolean => surface === 'gaseous';

/** Whether a world has anything hot enough to shine: melt, ground, or a giant's gas. */
export const canGlow = ({ world, frame }: Pick<SurfaceInput, 'world' | 'frame'>): boolean =>
  world.surface === 'molten' ||
  (world.volcanic && world.surface === 'volcanic') ||
  // The middle of a day side that never ends is far hotter than the mean.
  world.temperature > (frame.dayside ? 0.72 : 0.95) * DARK;

/** cd/m², a black body's at 2,042 K, where platinum freezes: what the candela was once defined by. */
const PLATINUM = 6e5;
/** Lux of the Sun's light on ground square to it at the Earth, above its air. */
export const SUNLIGHT = 1.28e5;
/** K, a black ball's mean there. */
const BLACK_BALL = 278;

/**
 * How much of a world's glow is drawn where its star is high, 0 to 1: its share of all the light that comes off the
 * ground there, drawn in as dim glow is (`DIM`). Rock at 1,500 K lies so near its star that sunlight
 * outshines melt some sixty times, and its cracks look dark by day; at 2,900 K the two are about equal.
 * The sunlight is reckoned from the world's own heat, so too bright for one that its air keeps hot.
 */
export function glowByDay({ world }: Pick<SurfaceInput, 'world'>): number {
  const melt =
    world.surface === 'molten'
      ? world.temperature + 260
      : world.volcanic
        ? 1450
        : world.temperature;
  const own = (PLATINUM * luminanceAt(melt)) / luminanceAt(2042);
  const lux = SUNLIGHT * (world.temperature / BLACK_BALL) ** 4;
  const thrownBack = (0.1 * lux) / Math.PI;
  const seen = (own / thrownBack) ** DIM;
  return seen / (1 + seen);
}

/**
 * How much of what glows at a place by day the night has too, 0 to 1: all of it on a world that turns, or whose air keeps its night as hot. A day side is
 * never darker than such ground at night, as it has sunlight besides. But under a star that never moves, over bare rock, ground far hotter than any
 * night's is there to be compared with its sunlight alone, and that outshines it.
 */
export function nightGlow(input: SurfaceInput): number {
  const { frame } = input;
  if (!frame.dayside) return 1;
  const [x, y] = [Math.cos(frame.facing ?? 0), Math.sin(frame.facing ?? 0)];
  const climate = climateOf(input);
  return shining(climate.at(-x, -y, 0)) / Math.max(shining(climate.at(x, y, 0)), 1e-9);
}

/** How a world's glow is drawn by day (`app/render/glowMaterial.ts`). */
export interface GlowLook {
  byDay: number;
  night: number;
}
export const glowLook = (input: SurfaceInput): GlowLook => ({
  byDay: glowByDay(input),
  night: nightGlow(input),
});

/** A world's heat, from its layers, as big as they are. */
export function heatMap(
  { width, height, unit, other, share, mix, melt: melts, temperature }: SurfaceLayers,
  { world }: Pick<SurfaceInput, 'world'>,
): HeatMap {
  const size = unit.length;
  const heat: HeatMap = {
    width,
    height,
    temperature: new Uint16Array(size),
    melt: null,
    molten: null,
    clear: isGiant(world) ? new Uint8Array(size) : null,
  };
  const { clear } = heat;
  for (let at = 0; at < size; at++) {
    heat.temperature[at] = halfOf(temperature[at]!);
    // The deep shows in the dark gaps between the high clouds.
    if (clear) clear[at] = Math.round(255 * 0.35 + 0.65 * mix[at]!);
    if (melts[at] === 0) continue;
    const part =
      unit[at] === UNIT.melt ? 255 - share[at]! : other[at] === UNIT.melt ? share[at]! : 0;
    if (part === 0) continue;
    (heat.melt ??= new Uint8Array(size))[at] = part;
    (heat.molten ??= new Uint16Array(size))[at] = halfOf(melts[at]!);
  }
  return heat;
}

/** Whether any of a world shines enough to be drawn. */
export const glows = (input: Pick<SurfaceInput, 'world' | 'frame'>, heat: HeatMap): boolean =>
  // Float16s of no less than 0 are in order as they stand.
  canGlow(input) && (heat.melt !== null || heat.temperature.some((half) => half >= DARK_HALF));
const DARK_HALF = halfOf(DARK);

/**
 * What an eye makes of a place's heat: the light of ground at a temperature, K, with a share `melt` (0 to 1) of it molten, at
 * `molten` K, of which `clear` gets out. Linear red, green and blue, as the map draws it in the dark. Its twin is `GLOW_OF` in
 * `app/render/glowMaterial.ts`: change both together (`test/smoke/shaders.mjs` compares them).
 */
export function glowOf(kelvin: number, melt = 0, molten = 0, clear = 1): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  const add = (hot: number, much: number) => {
    const k = 3 * Math.min(HOTTEST / GLOW_STEP, Math.round(hot / GLOW_STEP));
    for (let c = 0; c < 3; c++) out[c]! += much * GLOWS[k + c]!;
  };
  if (melt > 0) add(molten, melt);
  if (kelvin >= DARK) add(kelvin, (1 - melt) * clear);
  return out;
}

/** What a heat map shines, RGBA in sRGB, for where no shader draws it: clouds lit from below, and pictures made outside the game. */
export function glowMap({
  temperature,
  melt,
  molten,
  clear,
}: HeatMap): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(4 * temperature.length);
  for (let at = 0; at < temperature.length; at++) {
    const o = 4 * at;
    out[o + 3] = 255;
    if (temperature[at]! < DARK_HALF && !melt?.[at]) continue;
    const light = glowOf(
      kelvinOf(temperature[at]!),
      (melt?.[at] ?? 0) / 255,
      kelvinOf(molten?.[at] ?? 0),
      (clear?.[at] ?? 255) / 255,
    );
    for (let c = 0; c < 3; c++) out[o + c] = Math.round(srgbByte(light[c]!));
  }
  return out;
}
