/**
 * What hot ground shines by its own heat, as a picture of its own (sprint 16d's step 7): a map of light given
 * off, which sunlight doesn't brighten. Molten rock on any world, and any ground or giant's gas hot enough (step 12).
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

/** Planck's second constant, hc / k, nm K. */
const C2 = 1.4388e7;

/** A lobe of a colour-matching function: nm of its middle, and its widths below and above. */
const lobe = (l: number, middle: number, below: number, above: number): number =>
  Math.exp(-0.5 * ((l - middle) / (l < middle ? below : above)) ** 2);

/** The CIE 1931 functions by the sums of lobes of Wyman, Sloan & Shirley (2013, J. Comput. Graph. Tech. 2, 1). */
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
/** …by step of the table. */
const SHINING = Float64Array.from({ length: HOTTEST / STEP + 1 }, (_, k) => shining(k * STEP));
/** K: under this nothing shows. */
const DARK = 900;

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

/** A world's glow, RGBA in sRGB, as big as its map; null where nothing on it shines. */
export function glowMap(
  { unit, other, share, mix, melt, temperature }: SurfaceLayers,
  input: SurfaceInput,
): Uint8ClampedArray<ArrayBuffer> | null {
  if (!canGlow(input)) return null;
  const gas = isGiant(input.world);
  const holds = (at: number): number =>
    (unit[at] === UNIT.melt ? 1 - share[at]! / 255 : 0) +
    (other[at] === UNIT.melt && unit[at] !== UNIT.melt ? share[at]! / 255 : 0);
  let any = false;
  const out = new Uint8ClampedArray(4 * unit.length);
  for (let at = 0; at < unit.length; at++) {
    const o = 4 * at;
    out[o + 3] = 255;
    const part = melt[at]! === 0 ? 0 : holds(at);
    const own = temperature[at]!;
    if (part === 0 && own < DARK) continue;
    let [r, g, b] = [0, 0, 0];
    // Its own hue at every brightness: were the parts let run over, orange would clip to yellow.
    const add = (kelvin: number, much: number) => {
      const step = Math.min(HOTTEST / STEP, Math.round(kelvin / STEP));
      const k = 3 * step;
      const by =
        (much * SHINING[step]!) / Math.max(LIGHT[k]!, LIGHT[k + 1]!, LIGHT[k + 2]!, 1e-300);
      r += by * LIGHT[k]!;
      g += by * LIGHT[k + 1]!;
      b += by * LIGHT[k + 2]!;
    };
    if (part > 0) add(melt[at]!, part);
    // Gas shines from the deep, dark gaps between its high clouds: as hot as at 1 bar, which its temperature is saved for.
    if (own >= DARK) add(own, gas ? 0.35 + 0.65 * (mix[at]! / 255) : 1 - part);
    if (!(r > 0)) continue;
    any = true;
    out[o] = Math.round(srgbByte(r));
    out[o + 1] = Math.round(srgbByte(g));
    out[o + 2] = Math.round(srgbByte(b));
  }
  return any ? out : null;
}
