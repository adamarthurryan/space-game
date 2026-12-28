/**
 * What hot ground shines by its own heat, as a picture of its own (sprint 16d's step 7): a map of light given
 * off, which sunlight doesn't brighten. Molten rock on any world, and the whole ground of a molten one.
 *
 * The colour and the brightness are a black body's at the rock's temperature: a dull red at 1,100 K, orange at 1,500,
 * yellow-white past 2,500. The true range is far more than a screen has (from 1,200 to 2,200 K it grows some
 * ten thousand times), so it is drawn in as an eye would (`SEEN`).
 */

import type { SurfaceInput } from './input';
import type { SurfaceLayers } from './layers';
import { srgbByte } from './palette';
import { rowLatitude } from './sphere';
import { UNIT } from './units';

/** Planck's second constant, hc / k, nm K. */
const C2 = 1.4388e7;

/** A lobe of a colour-matching function: nm of its middle, and its widths below and above. */
const lobe = (l: number, middle: number, below: number, above: number): number =>
  Math.exp(-0.5 * ((l - middle) / (l < middle ? below : above)) ** 2);

/** The CIE 1931 functions by the sums of lobes of Wyman, Sloan & Shirley (2013), quoted from memory. */
const MATCH = [
  (l: number) =>
    1.056 * lobe(l, 599.8, 37.9, 31) +
    0.362 * lobe(l, 442, 16, 26.7) -
    0.065 * lobe(l, 501.1, 20.4, 26.2),
  (l: number) => 0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1),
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
const STEP = 10;
const HOTTEST = 4000;
const LIGHT = Float64Array.from(
  { length: 3 * (HOTTEST / STEP + 1) },
  (_, k) => radiance(Math.floor(k / 3) * STEP)[k % 3]!,
);
const luminance = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const luminanceAt = (kelvin: number): number => luminance(...radiance(kelvin));

/**
 * The power by which light is drawn in: between an eye's, about a third (Stevens' law), and a camera's, 1. A
 * judgement, from pictures.
 */
const SEEN = 0.62;
/** K: rock this hot is drawn at full brightness, on a world that has none hotter; else, its hottest is. */
const EXPOSED = 1900;

/** …which is this much of a screen's: brighter, the film curve it is shown by would bleach orange to yellow. */
const BRIGHTEST = 0.7;

/** Whether a world has anything hot enough to shine. */
export const canGlow = ({ world }: Pick<SurfaceInput, 'world'>): boolean =>
  world.surface === 'molten' || (world.volcanic && world.surface === 'volcanic');

/** cd/m², a black body's at 2,042 K, where platinum freezes: what the candela was once defined by. */
const PLATINUM = 6e5;
/** Lux of full sunlight at the Earth, above its air; and K, a black ball's mean there. */
const SUNLIGHT = 1.28e5;
const BLACK_BALL = 278;

/**
 * How much of a world's glow is drawn where its star is high, 0 to 1: its share of all the light that comes off the
 * ground there, drawn in as the glow itself is (`SEEN`). Rock at 1,500 K lies so near its star that sunlight
 * outshines melt some sixty times, and its cracks look dark by day; at 2,900 K the two are about equal.
 * The sunlight is reckoned from the world's own heat, so too bright for one that its air keeps hot.
 */
export function glowByDay({ world }: Pick<SurfaceInput, 'world'>): number {
  const melt = world.surface === 'molten' ? world.temperature + 260 : 1450;
  const own = (PLATINUM * luminanceAt(melt)) / luminanceAt(2042);
  const lux = SUNLIGHT * (world.temperature / BLACK_BALL) ** 4;
  const thrownBack = (0.1 * lux) / Math.PI;
  const seen = (own / thrownBack) ** SEEN;
  return seen / (1 + seen);
}

/** A world's glow, RGBA in sRGB, as big as its map; null where nothing on it shines. */
export function glowMap(
  { width, height, unit, other, share, melt, temperature }: SurfaceLayers,
  input: SurfaceInput,
): Uint8ClampedArray<ArrayBuffer> | null {
  if (!canGlow(input)) return null;
  // Only where all the ground is molten or nearly: anywhere else rock so hot has a star over it that outshines it.
  const all = input.world.surface === 'molten';
  // Exposed for the hottest rock there is much of, a hundredth of the world.
  const heats = new Float64Array(HOTTEST / STEP + 1);
  const holds = (at: number): number =>
    (unit[at] === UNIT.melt ? 1 - share[at]! / 255 : 0) +
    (other[at] === UNIT.melt && unit[at] !== UNIT.melt ? share[at]! / 255 : 0);
  let area = 0;
  let any = false;
  const stepOf = (kelvin: number): number => Math.min(HOTTEST / STEP, Math.round(kelvin / STEP));
  for (let at = 0; at < unit.length; at++) {
    if (melt[at]! === 0 && !all) continue;
    const by = Math.cos(rowLatitude(Math.floor(at / width), height));
    const part = holds(at);
    if (part > 0) {
      heats[stepOf(melt[at]!)]! += part * by;
      any = true;
    }
    if (all) heats[stepOf(temperature[at]!)]! += (1 - part) * by;
  }
  if (!any && !all) return null;
  let brightest = heats.length - 1;
  while (brightest > 0 && (area += heats[brightest]!) < 0.006 * width * height) brightest--;
  const full = luminanceAt(Math.max(EXPOSED, all ? brightest * STEP : 0));
  const out = new Uint8ClampedArray(4 * unit.length);
  for (let at = 0; at < unit.length; at++) {
    const o = 4 * at;
    out[o + 3] = 255;
    const part = melt[at]! === 0 ? 0 : holds(at);
    if (part === 0 && !all) continue;
    let [r, g, b] = [0, 0, 0];
    const add = (kelvin: number, much: number) => {
      const k = 3 * stepOf(kelvin);
      r += much * LIGHT[k]!;
      g += much * LIGHT[k + 1]!;
      b += much * LIGHT[k + 2]!;
    };
    if (part > 0) add(melt[at]!, part);
    if (all) add(temperature[at]!, 1 - part);
    const y = luminance(r, g, b);
    if (!(y > 0)) continue;
    // Its own hue at every brightness: were the parts let run over, orange would clip to yellow.
    const by = (BRIGHTEST * Math.min(1, (y / full) ** SEEN)) / Math.max(r, g, b);
    out[o] = Math.round(srgbByte(r * by));
    out[o + 1] = Math.round(srgbByte(g * by));
    out[o + 2] = Math.round(srgbByte(b * by));
  }
  return out;
}
