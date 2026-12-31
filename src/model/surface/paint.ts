/**
 * Readings of a surface's physical layers as pictures (S16d-9 in planning/sprint-16d.md): the only
 * place that knows a colour. A map at another wavelength would be another `Band`.
 *
 * It decides nothing but colour: it is given the layers and the world's `Makeup`, never the world itself, so whatever a
 * player could find out has been settled before (`makeup.ts`).
 * Clouds are `clouds.ts`'s.
 */

import { isDryRock, type SurfaceLayers, type SurfaceSpec } from './layers';
import type { Makeup } from './makeup';
import {
  DUSTY_LAVA,
  GIANT_COLOURS,
  GLOW_COLOURS,
  HAZE_COLOURS,
  HEMATITE,
  HYCEAN_COLOURS,
  IRON_SEA,
  METHANE_COLOURS,
  NEW_ROCK,
  OCHRE,
  PALETTE,
  RED_STORM,
  SEA_LAVA,
  WEATHERED_LAVA,
  srgbByte,
  type Reflectance,
} from './palette';
import { smoothstep } from './sphere';
import { UNIT, UNITS, type SurfaceUnit } from './units';

export { SURFACE_VERSION } from './version';

/** What a map is a picture of. 'thermal', 'radar'… would be added here. */
export type Band = 'visible';

/** An sRGB colour, each part 0 to 255. */
export type Rgb = readonly [number, number, number];

/** Steps of brightness kept ready as sRGB bytes. */
const BYTES = Uint8Array.from({ length: 4097 }, (_, k) => Math.round(srgbByte(k / 4096)));
const byteOf = (linear: number): number =>
  BYTES[linear <= 0 ? 0 : linear >= 1 ? 4096 : Math.round(linear * 4096)]!;

/**
 * What space does to bare rock's colour, by the world's mean temperature, K: red and blue over green, on the mean
 * over ground that no lava has covered. Held to the two bodies measured: the Moon, and Mercury, past whose
 * heat nothing more is known, so nothing changes. Colder ground is worn more slowly and is greyer: that end
 * is a judgement.
 *
 * Sources, read for those figures only: Mercury's geometric albedos in U, B, V, RC and IC (0.087, 0.105, 0.142, 0.158,
 * 0.180) from Mallama, Krobusek & Pavlov 2017 (arXiv:1609.05048), its table 7; the Moon reddens sunlight
 * by 0.26 magnitudes in B − V, Thejll et al. 2014 (arXiv:1401.1994), whose slope from blue to green was
 * carried on into the red. Both were turned into red, green and blue through approximate CIE 1931
 * functions, with sunlight as white.
 */
const WORN: readonly { balance: number; red: number; blue: number }[] = [
  { balance: 150, red: 1.1, blue: 0.88 },
  { balance: 250, red: 1.2, blue: 0.8 },
  // Mercury's 1.155 and 0.764, moved within their error (4 to 5%) towards grey: by MESSENGER's first flyby it is less red than
  // the Moon, not more, and on the numbers as they stand it looked olive.
  { balance: 440, red: 1.18, blue: 0.79 },
];
/** Red and blue over green of the regolith in `PALETTE`, on the mean: what `WORN` is to be reached from. */
const POWDER = { red: 1.108, blue: 0.884 };

/**
 * The same as a factor on red, green and blue. Ground near its star is darker, too, by its light and wind; and rock
 * light enough to hold water or carbon is dark and neutral (Ceres). Metal reddens nothing: Mercury, most of it
 * iron, is no redder than the Moon.
 */
function wornTint({ temperature, crust: { carbon } }: Makeup): Reflectance {
  const heat = Math.max(0, (Math.min(temperature, 440) - 150) / 800);
  const light = (1 - 0.35 * heat) * (1 - 0.4 * carbon);
  const [red, blue] = between(WORN, temperature, (a, b, share) => [
    a.red + share * (b.red - a.red),
    a.blue + share * (b.blue - a.blue),
  ]);
  const grey = 0.6 * carbon;
  return [
    light * (1 + (1 - grey) * (red / POWDER.red - 1)),
    light,
    light * (1 + (1 - grey) * (blue / POWDER.blue - 1)),
  ];
}

/**
 * …and to the dark matter in its ice: neutral, as on Umbriel, where it is only what fell on clean ice; browner
 * where the body never separated, and its own carbon-bearing rock shows (Callisto); redder the colder
 * it is, where sunlight and rays have worked longest on frozen gases, as beyond Neptune.
 *
 * Callisto's is measured: Hubble's spectra (arXiv:2506.00151, its figure 1b, read off), as red, green and blue under
 * sunlight, give its dark ground 1.08 of red and 0.83 of blue over green, and bright young Lofn 1.04 and 0.88.
 */
function dirtTint({ ice: { ownRock, tholins } }: Makeup): Reflectance {
  return [1 + 0.09 * ownRock + 0.35 * tholins, 1, 1 - 0.18 * ownRock - 0.28 * tholins];
}

const greyOf = (c: Reflectance): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const mixed = (a: Reflectance, b: Reflectance, share: number): Reflectance => [
  a[0] + share * (b[0] - a[0]),
  a[1] + share * (b[1] - a[1]),
  a[2] + share * (b[2] - a[2]),
];
const times = (a: Reflectance, b: Reflectance): Reflectance => [
  a[0] * b[0],
  a[1] * b[1],
  a[2] * b[2],
];

/** Rust, as a factor: ochre to red (`Makeup.rust`). */
const rustTint = ({ rust: { share, hematite } }: Makeup): Reflectance =>
  mixed([1, 1, 1], mixed(OCHRE, HEMATITE, hematite), share);

/**
 * …and wet worlds' ground is not all of it alike (its `mix`): sand that wind and water have rubbed clean is paler and yellower, and soil that has lain
 * long on old, hard ground redder, as Africa's and Australia's shields are beside their dunes. As factors on that.
 */
const WASHED_SAND: Reflectance = [1.06, 1.04, 1.02];
const OLD_SOIL: Reflectance = [1.4, 1, 0.78];

/** A world's own colour of rock, as a factor on every rocky unit's. How pale or dark each place is goes by its `mix`. */
const rockColour = (makeup: Makeup): Reflectance => {
  const { pale, warm } = makeup.crust;
  const bare: Reflectance = makeup.weathered
    ? [pale * (1 + warm), pale, pale * (1 - warm)]
    : wornTint(makeup);
  return times(bare, rustTint(makeup));
};

/**
 * Plants' green by their star, as a factor (look 1, the user's choice: Earth-like, shifted a little). Under a cool star,
 * with little blue or green in its light, leaves that waste none are darker and browner; under a hot one, with light to
 * spare, paler and yellower. A judgement: what colour life elsewhere would be isn't known.
 */
export function starGreen(temperature: number): Reflectance {
  const cool = 1 - smoothstep(2900, 5400, temperature);
  const hot = smoothstep(6200, 9000, temperature);
  return [1 - 0.12 * cool + 0.2 * hot, 1 - 0.32 * cool + 0.08 * hot, 1 - 0.08 * cool + 0.02 * hot];
}

/** The entry for `at` in a list by temperature, mixed between the two nearest. */
function between<T extends { balance: number }, C>(
  list: readonly T[],
  at: number,
  mix: (a: T, b: T, share: number) => C,
): C {
  const after = list.findIndex((e) => e.balance > at);
  if (after <= 0) {
    const end = list[after === 0 ? 0 : list.length - 1]!;
    return mix(end, end, 0);
  }
  const a = list[after - 1]!;
  const b = list[after]!;
  return mix(a, b, (at - a.balance) / (b.balance - a.balance));
}

/** A giant's colours, by how hot, how rich in methane and how hazy its air is. */
function giantRamps(
  gas: NonNullable<Makeup['gas']>,
): Partial<Record<SurfaceUnit, readonly Reflectance[]>> {
  const { balance, methane, stain, haze, redStorms: red } = gas;
  const clouds = between(GIANT_COLOURS, balance, (a, b, share) =>
    a.tops.map((c, k) => mixed(c, b.tops[k]!, share)),
  );
  const smog = between(HAZE_COLOURS, balance, (a, b, share) => mixed(a.colour, b.colour, share));
  const stained = (c: Reflectance, much: number): Reflectance => {
    const grey = greyOf(c);
    return mixed([grey, grey, grey], c, much).map((v) => Math.max(0.005, v)) as never;
  };
  const smoke = stained(smog, 0.4 + 1.2 * stain);
  const hidden = Math.min(0.9, 1.1 * haze);
  const seen = clouds.map((c, k) =>
    mixed(
      mixed(stained(c, 0.5 + 0.6 * stain), METHANE_COLOURS[k]!, methane),
      // Dark clouds still show a little through it.
      times(smoke, [1.16 - 0.12 * k, 1.16 - 0.13 * k, 1.16 - 0.14 * k]),
      hidden,
    ),
  );
  return {
    'cloud-tops': seen,
    storm: [seen[0]!, mixed(seen[2]!, RED_STORM, 0.5 * red), mixed(seen[4]!, RED_STORM, red)],
    // It begins at the clouds' own middle tone.
    'glowing-gas': [...GLOW_COLOURS, seen[2]!],
  };
}

/** A unit's colours on one world, from its clean end to its dark one, and how much brighter it is when fresh. */
export interface Ramp {
  ramp: readonly Reflectance[];
  fresh: number;
}

/** The colour at a `mix` from 0 to 1. A little dark dust hides much ice, so the ends mix as their logarithms do. */
export function rampAt({ ramp }: Ramp, mix: number): Reflectance {
  const at = mix * (ramp.length - 1);
  const k = Math.min(ramp.length - 2, Math.floor(at));
  const [from, to] = [ramp[k]!, ramp[k + 1]!];
  return from.map((c, p) => c * (to[p]! / c) ** (at - k)) as never;
}

/** Its cleanest ice, too, where rock was never parted from it: from the same spectra, by Lofn's. */
const iceTint = ({ ice }: Makeup): Reflectance => (ice.neverParted ? [1.035, 1, 0.9] : [1, 1, 1]);

/**
 * How far an eye or a camera takes the ground it looks at for white, 0 to 1: CIECAM02's degree of adaptation (Moroney et al.
 * 2002), 0.8 (1 − e^(−(L + 42) / 92) / 3.6), in a dark room before a screen, whose field is some 20 cd/m² (L).
 */
const ADAPTED = 0.8 * (1 - Math.exp(-(20 + 42) / 92) / 3.6);

/**
 * What a viewer's eye makes of a bare world's colours, as a factor on the light it sends back (S16d-22); null for no
 * change. Ground without air is redder than sunlight, the Moon by a fifth over green, and on a black screen that is
 * plain brown; yet anyone who looks at the Moon calls it grey, as the eye takes most of an even cast for the light's, and
 * published pictures are balanced so. White is taken for the world's own plain, worn ground: so what differs from
 * that on it (rust, tholins, sulfur, dust, new rock, lava) differs as much as before. The painted map stays what is measured.
 *
 * Only for battered airless rock and old ice, whose plain ground is most of what is seen.
 */
export function eyeWhite(makeup: Makeup): Reflectance | null {
  const { family } = makeup;
  if (makeup.weathered) return null;
  const plain =
    family === 'cratered-rock'
      ? times(rampAt({ ramp: rampOf('regolith'), fresh: 0 }, 0.55), wornTint(makeup))
      : family === 'old-ice'
        ? rampAt(rampsOf(makeup)[UNIT['water-ice']]!, makeup.ice.dirt)
        : null;
  if (!plain) return null;
  const grey = greyOf(plain);
  const seen = plain.map((c) => (grey / c) ** ADAPTED) as never as Reflectance;
  // As bright as it was.
  const keep = grey / greyOf(times(plain, seen));
  return [seen[0] * keep, seen[1] * keep, seen[2] * keep];
}
const rampOf = (unit: SurfaceUnit): readonly Reflectance[] => {
  const { clean, dark } = PALETTE[unit]!;
  return [clean, dark];
};

/** Each unit's on this world, by its index; null for one with no colour yet. */
export function rampsOf(makeup: Makeup): (Ramp | null)[] {
  const { family, weathered, rust, gas } = makeup;
  const giant: ReturnType<typeof giantRamps> =
    family === 'hycean' ? { 'cloud-tops': HYCEAN_COLOURS } : gas ? giantRamps(gas) : {};
  const dry = isDryRock(family);
  const rock = rockColour(makeup);
  const dirt = dirtTint(makeup);
  const stain = iceTint(makeup);
  const leaves = starGreen(makeup.leavesFor);
  return UNITS.map((u) => {
    const own = giant[u];
    if (own) return { ramp: own, fresh: 0 };
    const colour = u === 'water' && makeup.sea.iron ? IRON_SEA : PALETTE[u];
    if (!colour) return null;
    let { clean, dark } = colour;
    if (u === 'lava' && family === 'cratered-rock') dark = SEA_LAVA;
    let fresh = colour.fresh - 1;
    if (ROCK.has(u)) {
      if (weathered) {
        // No wind of the star's wears ground under air, so new ground is no brighter; nor has new lava rusted.
        fresh = 0;
        if (u === 'lava') {
          clean = mixed(clean, DUSTY_LAVA, makeup.dusted);
          dark = mixed(dark, WEATHERED_LAVA, makeup.weatheredLava);
        }
        const less = u === 'bare-rock' && dry ? 0.6 : 1;
        clean = times(clean, mixed([1, 1, 1], rock, less));
        dark = times(dark, mixed([1, 1, 1], rock, u === 'lava' ? 0.25 : less));
        if (!dry && (u === 'soil' || u === 'dunes')) {
          clean = times(clean, mixed([1, 1, 1], WASHED_SAND, rust.share));
          dark = times(dark, mixed([1, 1, 1], OLD_SOIL, rust.share));
        }
      } else {
        clean = times(clean, rock);
        // New flows haven't had the time to rust.
        dark = times(dark, u === 'lava' ? mixed(rock, [1, 1, 1], 0.6 * rust.share) : rock);
      }
    }
    if (u === 'water-ice') {
      dark = times(dark, dirt);
      clean = times(clean, stain);
    }
    if (u === 'plants') {
      clean = times(clean, leaves);
      dark = times(dark, leaves);
    }
    return { ramp: [clean, dark], fresh };
  });
}

/**
 * Relief drawn into the colour (S16d-22): ground above what lies round it is lighter, and hollows are
 * darker, at three breadths, from a crater's rim to a basin. The map is lit when it is drawn, so
 * nothing here has a direction. Each: rad to either side, how much it shows, and the km, on the Moon,
 * at which it shows half of that. Heights go as 1 / gravity, so the km do too.
 *
 * A map worn with its slopes (`slopes.ts`) leaves the first breadth out, from `LIT_FROM` on: crater rims and walls
 * slope by some degrees, so the light draws them, and painting them too would draw them twice.
 *
 * **Bare rock and ice have none of the three** (`isBare`): height is no colour. On the Moon the lowest tenth of the
 * ground is 2 to 4% darker than level ground, and that is lava; painted by height, every crater was a dark disc with a
 * pale rim under the highest sun. What is bright there is new ground and steep slopes, in the layers' `wear`. Only
 * a map without slopes (surface detail under High, or far away) keeps a little of the first, `UNLIT`, in the
 * place of the light it doesn't get. On wet worlds the breadths are the look of thicker soil and damp in the valleys:
 * they say no more than the layers' `elevation` does. Molten ones keep all three.
 */
const RELIEF_SHADES: readonly (readonly [number, number, number])[] = [
  [0.011, 0.5, 1],
  [0.04, 0.35, 1.8],
  [0.16, 0.3, 3],
];
const LIT_FROM = 1;
/** How much of the first breadth bare ground keeps on a map without slopes. */
const UNLIT = 0.5;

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
const ROCK = new Set(['bare-rock', 'lava', 'regolith', 'pale-crust', 'soil', 'dunes', 'sea-bed']);

/** Open water, which mirrors its star (`app/render/bodyLight.ts`), with or without life in it; ice on it doesn't. */
const OPEN_WATER = UNITS.map((_, u) => (u === UNIT.water || u === UNIT.plankton ? 1 : 0));

/** Pixels coloured in one step of a painting, about as long as levelling one breadth of relief. */
const PIXELS_PER_STEP = 1 << 19;

/** A picture's use: `lit` is a map worn with its slopes (`slopes.ts`), whose light shows the finest relief. */
export interface PaintOptions {
  lit?: boolean;
}

const shadesOf = (height: number, lit: boolean) =>
  RELIEF_SHADES.slice(lit ? LIT_FROM : 0).filter(([reach]) => reach > Math.PI / height);
const rowsPerStep = (width: number): number => Math.ceil(PIXELS_PER_STEP / width);

/** How many steps `startPainting` takes for a map of this size. */
export const paintSteps = (
  { width, height }: SurfaceSpec,
  { lit = false }: PaintOptions = {},
): number => shadesOf(height, lit).length + Math.ceil(height / rowsPerStep(width));

/** A map being painted, a step at a time, so that a job can be cancelled between them. */
export interface Painting {
  /**
   * RGBA, 8 bits each: the colour in sRGB, and in the alpha how much of the pixel is anything but open water, 255
   * for none. Done after the last step.
   */
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;
  /** Steps 0 up to `paintSteps`, each once and in order. */
  step(k: number): void;
}

/**
 * Starts to paint a map as it is drawn. Give it a whole map's layers, not a chunk's: relief is read from the
 * ground round about.
 */
export function startPainting(
  layers: SurfaceLayers,
  makeup: Makeup,
  band: Band,
  { lit = false }: PaintOptions = {},
): Painting {
  void band;
  const { width, height, elevation, unit, wear, mix, other, otherMix, share } = layers;
  const out = new Uint8ClampedArray(4 * width * height);
  const { family, relief: heights } = makeup;
  const breadths = shadesOf(height, lit);
  const shades: { level: Float32Array; up: number; down: number; half: number }[] = [];
  // Every colour worked out once, by unit and mix.
  const colours = rampsOf(makeup).map((c, u) => {
    if (!c) return null;
    const table = new Float32Array(3 * 256);
    for (let m = 0; m < 256; m++) table.set(rampAt(c, m / 255), 3 * m);
    // …and when new, as a factor on each part.
    return { table, fresh: NEW_ROCK.map((h) => (ROCK.has(UNITS[u]!) ? h : 1) * (1 + c.fresh)) };
  });
  // Clouds have no ground under them to shade.
  const flat = family === 'giant' || family === 'hycean';
  // Weathered ground takes its shade from what it is made of. A whole range is no paler for its height, nor the plain beside
  // it darker, or mountains would lie on the land like an inlay; a crest is still paler than the valley next to it.
  const wet = family === 'wet';
  const isBare = !wet && family !== 'molten';

  const colourOf = (u: number) => {
    const colour = colours[u];
    if (!colour) throw new Error(`No colour yet for ${UNITS[u]} (sprint 16d)`);
    return colour;
  };

  const colourRows = (from: number, to: number): void => {
    for (let at = from * width; at < to * width; at++) {
      const colour = colourOf(unit[at]!);
      const h = elevation[at]!;
      const young = 1 - wear[at]! / 255;
      let relief = 1;
      for (const { level, up, down, half } of shades) {
        const d = h - level[at]!;
        relief *= 1 + ((d < 0 ? down : up) * d) / (half + Math.abs(d));
      }
      // Reflectances add by the ground each kind covers, so the two are mixed as light, before sRGB.
      const part = share[at]! / 255;
      const m = 3 * mix[at]!;
      const own = relief * (1 - part);
      const f = colour.fresh;
      let r = own * (1 + (f[0]! - 1) * young) * colour.table[m]!;
      let g = own * (1 + (f[1]! - 1) * young) * colour.table[m + 1]!;
      let b = own * (1 + (f[2]! - 1) * young) * colour.table[m + 2]!;
      if (part > 0) {
        const next = colourOf(other[at]!);
        const n = 3 * otherMix[at]!;
        const its = relief * part;
        const e = next.fresh;
        r += its * (1 + (e[0]! - 1) * young) * next.table[n]!;
        g += its * (1 + (e[1]! - 1) * young) * next.table[n + 1]!;
        b += its * (1 + (e[2]! - 1) * young) * next.table[n + 2]!;
      }
      const o = 4 * at;
      out[o] = byteOf(r);
      out[o + 1] = byteOf(g);
      out[o + 2] = byteOf(b);
      const open = OPEN_WATER[unit[at]!]! * (1 - part) + OPEN_WATER[other[at]!]! * part;
      out[o + 3] = Math.round(255 * (1 - open));
    }
  };

  return {
    pixels: out,
    step(k) {
      const breadth = breadths[k];
      if (breadth) {
        const [reach, strength, km] = breadth;
        if (flat || (isBare && breadth !== RELIEF_SHADES[0])) return;
        const much = isBare ? UNLIT * strength : strength;
        shades.push({
          level: levelled(elevation, width, height, reach),
          up: much * (wet ? (reach > 0.1 ? 0.25 : 0.8) : 1),
          down: much * (wet ? (reach > 0.1 ? 0.1 : 0.45) : 1),
          half: km * heights,
        });
        return;
      }
      const from = (k - breadths.length) * rowsPerStep(width);
      colourRows(from, Math.min(height, from + rowsPerStep(width)));
    },
  };
}

/** RGBA, as `Painting.pixels`: the whole map at once. */
export function paint(
  layers: SurfaceLayers,
  makeup: Makeup,
  band: Band,
  options: PaintOptions = {},
): Uint8ClampedArray<ArrayBuffer> {
  const painting = startPainting(layers, makeup, band, options);
  for (let k = 0; k < paintSteps(layers, options); k++) painting.step(k);
  return painting.pixels;
}
