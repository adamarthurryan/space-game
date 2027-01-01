/**
 * The clouds and hazes over a generated world (sprint 16d's step 9a), as the shell over its map wears them. What
 * a world has follows from its saved facts (`skyOf`): none under thin air, broken water cloud over worlds with
 * seas, a deck that closes by about Venus's pressure, orange haze where there is methane.
 *
 * Clouds are weather: where each one lies on the day drawn is no fact, but where they gather is. They follow the winds that
 * roughen the sea too (`weather.ts`): rain along the belts where air rises, clear sky where it sinks, storm tracks past
 * that, low cloud on cool seas, less over dry land, and one great bank under a sun that stands still. Each patch is noise laid
 * down where its air was some days before, so the winds have drawn it out, and lows have wound it up.
 */

import { createRng, fork, range } from '../../foundation/math/rng';
import { climateOf } from './climate';
import { surfaceFeatures } from './features';
import { canGlow, glowMap, glows, heatMap } from './heat';
import { surfaceKey, type SurfaceInput } from './input';
import { familyOf, isGas, surfaceLayers, type SurfaceLayers, type SurfaceSpec } from './layers';
import { createNoise, fbm, noiseAt, octavesFor, octavesOf, type Noise } from './noise';
import { srgbByte, type Reflectance } from './palette';
import { beltsOf } from './rain';
import { smoothstep } from './sphere';
import { UNIT } from './units';
import { GRID, weatherOf, type Below, type Weather } from './weather';
import { beltEdge, carriage, furtherBelts, swirlsOf } from './winds';

/** Water; sulfuric acid; carbon dioxide's own ice; steam dirty with rock dust; carbon dioxide with sulfur and dust in it; or smog that light makes of methane. */
export type CloudStuff = 'water' | 'acid' | 'carbon-ice' | 'dirty-steam' | 'fumes' | 'smog';

/** What is in a world's sky, by its facts alone. */
export interface Sky {
  /** Broken cloud of water; a dry world's deck of acid, dust or steam; or smog that sunlight makes from methane. */
  kind: 'water' | 'deck' | 'haze';
  /** How far the sky has closed over, 0 to 1; a haze's is how much it hides. */
  closed: number;
  /** It hides the ground everywhere (S16d-3), so nobody need draw that. */
  opaque: boolean;
  /** What its clouds are made of. */
  made: CloudStuff;
  /** The thickest cloud's own colour, linear, and the thinnest's: `made`'s, as the world's heat and sulfur shade it. */
  color: Reflectance;
  dark: Reflectance;
}

/** A cloud shell's look. */
export interface CloudMap extends Pick<Sky, 'color' | 'dark' | 'opaque'> {
  /**
   * Two bytes a pixel: how thick and bright the cloud is, from `dark` to `color`; and how much of what lies under it
   * it hides.
   */
  cover: Uint8Array<ArrayBuffer>;
  /** What hot ground lights the clouds with from below, RGBA in sRGB, `CLOUD_GLOW` wide; null with none. */
  glow: Uint8ClampedArray<ArrayBuffer> | null;
}

/** bar: under this no cloud to speak of forms: Mars has 0.006, and wisps. */
const THIN_AIR = 0.05;
/** bar: a dry world's sky begins to close at the first, and is shut from about the second, Venus's. */
const CLOSES = [2, 92] as const;
/** bar: …and one with seas, whose rain keeps clearing it, later. */
const CLOSES_WET = [12, 92] as const;
/** `closed` from here hides all there is. */
const SHUT = 0.985;
/** K: under this air holds too little water for more than frost. */
const FREEZES_OUT = 190;

/**
 * Optical depth of the smog over this much methane, bar: over Titan's 0.07 about 5, which hides its ground; over
 * Pluto's some 5e-8, about 0.02, seen only against the dark (both from general knowledge). One power joins the two.
 */
const smogOf = (methane: number): number => 5 * (methane / 0.07) ** 0.4;
/** Smog forms where methane is over a tenth of the carbon dioxide or more, and no oxygen burns it (Trainer et al. 2006, as commonly given). */
const SMOG_SHARE = 0.1;

const WATER_CLOUD: [Reflectance, Reflectance] = [
  [0.86, 0.87, 0.88],
  [0.5, 0.53, 0.57],
];
/** Venus's, sulfuric acid: pale yellow, by what soaks up its blue. */
const ACID: [Reflectance, Reflectance] = [
  [0.84, 0.76, 0.58],
  [0.64, 0.5, 0.31],
];
/** …with next to no sulfur, only pale dust; and with much, as over ground that is all fresh lava. */
const POOR_ACID: [Reflectance, Reflectance] = [
  [0.82, 0.78, 0.7],
  [0.6, 0.54, 0.45],
];
const RICH_ACID: [Reflectance, Reflectance] = [
  [0.84, 0.7, 0.42],
  [0.6, 0.41, 0.18],
];
/** Frost of carbon dioxide, white, with blue shade in its thin ends, as Mars's high clouds. */
const CARBON_ICE: [Reflectance, Reflectance] = [
  [0.82, 0.85, 0.88],
  [0.47, 0.53, 0.61],
];
/** Over molten ground: steam, dirty with rock dust; and the same in carbon dioxide, with sulfur. A judgement: none has been seen. */
const DIRTY_STEAM: [Reflectance, Reflectance] = [
  [0.68, 0.64, 0.59],
  [0.34, 0.3, 0.27],
];
const FUMES: [Reflectance, Reflectance] = [
  [0.62, 0.5, 0.35],
  [0.3, 0.21, 0.13],
];
/** A thin smog's, of little methane; Titan's, as it looks from outside; and a thick one's, of much. The first and last are judgements. */
const THIN_SMOG: [Reflectance, Reflectance] = [
  [0.66, 0.5, 0.29],
  [0.44, 0.32, 0.18],
];
const THICK_SMOG: [Reflectance, Reflectance] = [
  [0.55, 0.24, 0.06],
  [0.33, 0.12, 0.03],
];
const SMOG: [Reflectance, Reflectance] = [
  [0.66, 0.39, 0.12],
  [0.42, 0.22, 0.06],
];

type Shades = readonly [thick: Reflectance, thin: Reflectance];
const blend = (a: Shades, b: Shades, t: number): Shades =>
  a.map((c, k) => c.map((v, n) => v + t * (b[k]![n]! - v))) as never;
const madeOf = (made: CloudStuff, [color, dark]: Shades): Pick<Sky, 'made' | 'color' | 'dark'> => ({
  made,
  color,
  dark,
});

/** K at the ground: under the second a dry world's clouds are mostly frozen carbon dioxide, over the first none are; and from the second pair on salts and dust brown them. */
const FROSTY = [330, 260] as const;
const SCORCHED = [850, 1300] as const;

/**
 * What a dry world's deck is made of, by its facts (sprint 16d's step 12). Volcanoes feed the sulfur in it, which is what soaks up its blue: Venus's, with
 * some, lies between a world with none and one all lava. Dense carbon dioxide over cold ground freezes on its way up (it does at 273 K under 35 bar). And no acid
 * lasts near ground past some 1,000 K, whose own salts and dust hang there. The ways from one to the next are judgements.
 */
function deckOf({ atmosphere, surface, temperature, volcanic, cratering }: SurfaceInput['world']) {
  const steam = atmosphere.main === 'water';
  if (surface === 'molten') {
    // The hotter its melt, the more rock boils off into its clouds.
    const dirt = 0.45 + 0.55 * smoothstep(1300, 2400, temperature);
    return steam
      ? madeOf('dirty-steam', blend(WATER_CLOUD, DIRTY_STEAM, dirt))
      : madeOf('fumes', blend(ACID, FUMES, dirt));
  }
  if (steam) return madeOf('water', WATER_CLOUD);
  const sulfur = volcanic ? 0.35 + 0.65 * (cratering?.lavaCover ?? 0) : 0;
  const acid =
    sulfur < 0.5 ? blend(POOR_ACID, ACID, 2 * sulfur) : blend(ACID, RICH_ACID, 2 * sulfur - 1);
  const frost = 1 - smoothstep(FROSTY[1], FROSTY[0], temperature);
  const burnt = 0.6 * smoothstep(...SCORCHED, temperature);
  return madeOf(
    frost > 0.5 ? 'carbon-ice' : 'acid',
    blend(blend(acid, FUMES, burnt), CARBON_ICE, frost),
  );
}

/** Smog's colour by how much methane feeds it, bar: Titan has 0.07. */
function smogShades(methane: number): Shades {
  const much = Math.log10(methane / 0.07);
  return much < 0
    ? blend(SMOG, THIN_SMOG, smoothstep(0, -0.8, much))
    : blend(SMOG, THICK_SMOG, smoothstep(0, 0.35, much));
}

const between = (over: readonly [number, number], bar: number): number =>
  smoothstep(Math.log(over[0]), Math.log(over[1]), Math.log(bar));

/** What clouds a world has; null for none, and for a giant, which is all cloud and draws its own. */
export function skyOf({ world }: Pick<SurfaceInput, 'world'>): Sky | null {
  const { atmosphere, temperature, water } = world;
  const { pressure = 0, gases, main, oxygen } = atmosphere;
  if (isGas(world) || !(pressure >= THIN_AIR)) return null;
  const methane = gases.methane ?? 0;
  if (methane > 0 && !oxygen && methane > SMOG_SHARE * (gases['carbon-dioxide'] ?? 0)) {
    const closed = 1 - Math.exp(-smogOf(methane));
    return { kind: 'haze', closed, opaque: closed > 0.96, ...madeOf('smog', smogShades(methane)) };
  }
  const wet = familyOf(world) === 'wet';
  if (wet || (water && temperature > FREEZES_OUT && !(pressure > CLOSES[0]))) {
    // Air that is mostly steam rains all the time.
    const steam = main === 'water' ? 1 : (gases.water ?? 0) / pressure;
    const closed = Math.max(between(CLOSES_WET, pressure), 0.85 * smoothstep(0.1, 0.7, steam));
    return { kind: 'water', closed, opaque: closed > SHUT, ...madeOf('water', WATER_CLOUD) };
  }
  const closed = between(CLOSES, pressure);
  if (!(closed > 0)) return null;
  return { kind: 'deck', closed, opaque: closed > SHUT, ...deckOf(world) };
}

/** The ground is looked at this coarsely for its weather: for seas, green land, and what glows. */
const LOOK = { width: 256, height: 128 } as const;
export const CLOUD_GLOW = LOOK;

/** How many worlds' weather is kept: each size of a world's clouds, and the wind on its seas, ask for the same. */
const REMEMBERED = 3;
/** A function of a world that is worked out once while it is among the last few asked for. */
function remembered<T>(work: (input: SurfaceInput) => T): (input: SurfaceInput) => T {
  const kept = new Map<string, T>();
  return (input) => {
    const key = surfaceKey(input);
    const made = kept.get(key) ?? work(input);
    kept.delete(key);
    kept.set(key, made);
    if (kept.size > REMEMBERED) kept.delete(kept.keys().next().value!);
    return made;
  };
}

/** The ground in brief. */
const lookAt = remembered((input): SurfaceLayers =>
  surfaceLayers(input, surfaceFeatures(input), LOOK, 0, LOOK.height),
);

const shareOf = ({ unit, other, share }: SurfaceLayers, u: number, at: number): number =>
  (unit[at] === u ? 1 - share[at]! / 255 : 0) +
  (other[at] === u && unit[at] !== u ? share[at]! / 255 : 0);

/** The mean over a disc about this far (rad) either way, as a picture on `LOOK`: boxes, three times over. */
function blurred(from: Float32Array, reach: number): Float32Array {
  const { width, height } = LOOK;
  const rows = Math.max(1, Math.round((reach * height) / Math.PI / 1.7));
  let source = from;
  for (let pass = 0; pass < 3; pass++) {
    const along = new Float32Array(from.length);
    for (let row = 0; row < height; row++) {
      const latitude = Math.PI / 2 - ((row + 0.5) * Math.PI) / height;
      const by = Math.min(width / 2 - 1, Math.round(rows / Math.max(0.02, Math.cos(latitude))));
      let sum = 0;
      for (let k = -by; k <= by; k++) sum += source[row * width + ((k + width) % width)]!;
      for (let c = 0; c < width; c++) {
        along[row * width + c] = sum / (2 * by + 1);
        sum +=
          source[row * width + ((c + by + 1) % width)]! -
          source[row * width + ((c - by + width) % width)]!;
      }
    }
    const down = new Float32Array(from.length);
    for (let row = 0; row < height; row++)
      for (let k = -rows; k <= rows; k++) {
        const r = row + k;
        const over = r < 0 || r >= height;
        const start = (r < 0 ? -r - 1 : r >= height ? 2 * height - 1 - r : r) * width;
        for (let c = 0; c < width; c++)
          down[row * width + c]! +=
            along[start + (over ? (c + width / 2) % width : c)]! / (2 * rows + 1);
      }
    source = down;
  }
  return source;
}

const at = (from: Float32Array, x: number, y: number, z: number): number => {
  const { width, height } = LOOK;
  const c = Math.min(width - 1, Math.floor((Math.atan2(y, x) / (2 * Math.PI) + 0.5) * width));
  const r = Math.min(
    height - 1,
    Math.floor((0.5 - Math.asin(Math.max(-1, Math.min(1, z))) / Math.PI) * height),
  );
  return from[r * width + c]!;
};

/** A world's own weather, with its seas under it: what its clouds follow, and the wind on its water. */
export const weatherOver = remembered((input): Weather =>
  weatherOf(input, familyOf(input.world) === 'wet' ? groundOf(input).below : null),
);

interface GroundBelow {
  below: Below;
  /** The share of sea near by, and how much water the air over a place can take up, 0 to 1. */
  near: Float32Array;
  moist: Float32Array;
}

const groundOf = remembered((input): GroundBelow => {
  const layers = lookAt(input);
  const size = LOOK.width * LOOK.height;
  const sea = new Float32Array(size);
  const damp = new Float32Array(size);
  for (let k = 0; k < size; k++) {
    sea[k] = shareOf(layers, UNIT.water, k) + shareOf(layers, UNIT.plankton, k);
    // Forests give back much of their rain; ice next to nothing.
    damp[k] =
      sea[k]! + 0.75 * shareOf(layers, UNIT.plants, k) + 0.3 * shareOf(layers, UNIT['sea-ice'], k);
  }
  const climate = climateOf(input);
  return {
    below: {
      sea: (x, y, z) => at(sea, x, y, z),
      temperature: (x, y, z) => climate.at(x, y, z),
    },
    near: blurred(sea, 0.025),
    moist: blurred(damp, 0.16),
  };
});

/** What is kept by the grid's place, and read between its points: the air's two origins, how much of each sort of cloud, and the broad pattern. */
const [FAR, NEAR, FRONT, TOWER, LOW, FAIR, BROAD] = [0, 3, 6, 7, 8, 9, 10];
const KEPT = 11;

/** Clouds being made, some rows at a time, so that a job can be cancelled between them. */
export interface Skying {
  readonly map: CloudMap;
  /** Steps 0 up to `cloudSteps`, each once and in order; `map` is done after the last. */
  step(k: number): void;
}

const PIXELS_PER_STEP = 1 << 18;
const rowsPerStep = (width: number): number => Math.ceil(PIXELS_PER_STEP / width);
/** How many steps `startClouds` takes for a map of this size: the ground's look, the weather, the kinds of cloud by place, then rows. */
export const cloudSteps = ({ width, height }: SurfaceSpec): number =>
  3 + Math.ceil(height / rowsPerStep(width));

/** Starts on a world's clouds: null without any. */
export function startClouds(input: SurfaceInput, spec: SurfaceSpec): Skying | null {
  const sky = skyOf(input);
  if (!sky) return null;
  const { width, height } = spec;
  const cover = new Uint8Array(2 * width * height);
  const map: CloudMap = { cover, color: sky.color, dark: sky.dark, opaque: sky.opaque, glow: null };
  let rows: ((from: number, to: number) => void) | null = null;
  return {
    map,
    step(k) {
      if (k === 0) return void (sky.kind === 'water' && groundOf(input));
      if (k === 1) return void weatherOver(input);
      if (k === 2) {
        rows = (sky.kind === 'water' ? waterClouds : sky.kind === 'haze' ? smog : dryDeck)(
          input,
          sky,
          spec,
          cover,
        );
        if (canGlow(input)) map.glow = litFromBelow(input);
        return;
      }
      const from = (k - 3) * rowsPerStep(width);
      rows!(from, Math.min(height, from + rowsPerStep(width)));
    },
  };
}

/** The cloud shell, all at once: null without clouds. */
export function cloudMap(input: SurfaceInput, spec: SurfaceSpec): CloudMap | null {
  const skying = startClouds(input, spec);
  if (!skying) return null;
  for (let k = 0; k < cloudSteps(spec); k++) skying.step(k);
  return skying.map;
}

/**
 * Where the air at a place of the weather's grid was, `much` of the way back that the winds of an Earth would have brought it: dense air's slower winds have
 * drawn out and folded their clouds less (`carriage`).
 */
function carriedFrom(
  { far, near }: Weather,
  k: number,
  much: number,
  x: number,
  y: number,
  z: number,
  out: Float64Array,
): void {
  // `near` is a third of the way.
  const a = much > 1 / 3 ? near : null;
  const b = a ? far : near;
  const t = a ? (much - 1 / 3) * 1.5 : 3 * much;
  const [px, py, pz] = a ? [a[3 * k]!, a[3 * k + 1]!, a[3 * k + 2]!] : [x, y, z];
  const [u, v, w] = [
    px + t * (b[3 * k]! - px),
    py + t * (b[3 * k + 1]! - py),
    pz + t * (b[3 * k + 2]! - pz),
  ];
  const long = Math.sqrt(u * u + v * v + w * w) || 1;
  out[0] = u / long;
  out[1] = v / long;
  out[2] = w / long;
}

type Rows = (from: number, to: number) => void;
type Pixel = (values: Float64Array, x: number, y: number, z: number, out: Float64Array) => void;

/** Goes over the pixels of some rows with what the grid keeps read between its points. */
const overPixels =
  (
    kept: Float32Array,
    stride: number,
    { width, height }: SurfaceSpec,
    cover: Uint8Array,
    pixel: Pixel,
  ): Rows =>
  (from, to) => {
    const values = new Float64Array(stride);
    const out = new Float64Array(2);
    const cos = Float64Array.from({ length: width }, (_, c) =>
      Math.cos(((c + 0.5) * 2 * Math.PI) / width - Math.PI),
    );
    const sin = Float64Array.from({ length: width }, (_, c) =>
      Math.sin(((c + 0.5) * 2 * Math.PI) / width - Math.PI),
    );
    for (let row = from; row < to; row++) {
      const latitude = Math.PI / 2 - ((row + 0.5) * Math.PI) / height;
      const z = Math.sin(latitude);
      const c = Math.cos(latitude);
      const v = Math.max(
        0,
        Math.min(GRID.height - 1.001, ((row + 0.5) * GRID.height) / height - 0.5),
      );
      const r0 = Math.floor(v);
      const b = v - r0;
      for (let column = 0; column < width; column++) {
        const u = ((column + 0.5) * GRID.width) / width - 0.5;
        const c0 = Math.floor(u);
        const a = u - c0;
        const p = stride * (r0 * GRID.width + (c0 < 0 ? c0 + GRID.width : c0));
        const q =
          stride * (r0 * GRID.width + (c0 + 1 >= GRID.width ? c0 + 1 - GRID.width : c0 + 1));
        const down = stride * GRID.width;
        const [w0, w1, w2, w3] = [(1 - b) * (1 - a), (1 - b) * a, b * (1 - a), b * a];
        for (let k = 0; k < stride; k++)
          values[k] =
            w0 * kept[p + k]! +
            w1 * kept[q + k]! +
            w2 * kept[p + down + k]! +
            w3 * kept[q + down + k]!;
        pixel(values, c * cos[column]!, c * sin[column]!, z, out);
        const o = 2 * (row * width + column);
        cover[o] = Math.max(0, Math.min(255, Math.round(255 * out[0]!)));
        cover[o + 1] = Math.max(0, Math.min(255, Math.round(255 * out[1]!)));
      }
    }
  };

/** Every place of the weather's grid. */
function overGrid(
  each: (k: number, x: number, y: number, z: number, latitude: number) => void,
): void {
  for (let row = 0, k = 0; row < GRID.height; row++) {
    const latitude = Math.PI / 2 - ((row + 0.5) * Math.PI) / GRID.height;
    const c = Math.cos(latitude);
    for (let column = 0; column < GRID.width; column++, k++) {
      const longitude = ((column + 0.5) * 2 * Math.PI) / GRID.width - Math.PI;
      each(k, c * Math.cos(longitude), c * Math.sin(longitude), Math.sin(latitude), latitude);
    }
  }
}

/** The angle whose sine is `z`, for a `z` that rounding may have put past 1. */
const latitudeAt = (z: number): number => Math.asin(Math.max(-1, Math.min(1, z)));

/** The sine of the latitude whose sine is `z`, moved north by `by` (rad, small). */
const latitudeSine = (z: number, by: number): number =>
  Math.max(-1, Math.min(1, z + by * Math.sqrt(Math.max(0, 1 - z * z))));

/** The noise its clouds are made of. */
function noisesOf(
  input: SurfaceInput,
): Record<'broad' | 'veils' | 'billows' | 'cells' | 'puffs', Noise> {
  const root = fork(createRng(input.world.seed), 'sky');
  const one = (name: string) => createNoise(fork(root, name));
  return {
    broad: one('broad'),
    veils: one('veils'),
    billows: one('billows'),
    cells: one('cells'),
    puffs: one('puffs'),
  };
}

/**
 * Broken cloud over seas. Four sorts, each with its own shapes and edges: the storm tracks' broad sheets, feathered where they
 * thin; towers in the rain belt, small, thick and sharp, under ragged veils; low sheets of cells on cool seas; and
 * fair-weather puffs in rows.
 */
function waterClouds(input: SurfaceInput, sky: Sky, spec: SurfaceSpec, cover: Uint8Array): Rows {
  const { world, frame } = input;
  const { below, near, moist } = groundOf(input);
  const weather = weatherOver(input);
  const { broad, veils, billows, cells, puffs } = noisesOf(input);
  const edge = Math.min(Math.PI / 2, beltEdge(input));
  const rain = beltsOf(input);
  const swirls = swirlsOf(input);
  const [fx, fy] = [Math.cos(frame.facing ?? 0), Math.sin(frame.facing ?? 0)];
  const cold = smoothstep(FREEZES_OUT, 262, world.temperature);
  const some = 0.3 + 0.7 * cold;
  const { closed } = sky;

  // The more a sky has closed over, the broader its pattern: a lid of cloud shows where it is thick and thin, not its threads.
  const lidded = smoothstep(0.15, 0.85, closed);
  const much = carriage(world);
  const from = new Float64Array(3);
  const kept = new Float32Array(KEPT * GRID.width * GRID.height);
  overGrid((k, x, y, z, latitude) => {
    const o = KEPT * k;
    carriedFrom(weather, k, much, x, y, z, from);
    const [ox, oy, oz] = [from[0]!, from[1]!, from[2]!];
    const [nx, ny, nz] = [weather.near[3 * k]!, weather.near[3 * k + 1]!, weather.near[3 * k + 2]!];
    kept.set([ox, oy, oz, nx, ny, nz], o + FAR);
    const wet = at(moist, x, y, z);
    const sea = at(near, x, y, z);
    // Dry land has a third of the cloud there is over the sea.
    const water = 0.32 + 0.68 * smoothstep(0, 0.65, wet);
    const big = fbm(broad, ox, oy, oz, 0.8 * swirls, 3, 0.55);
    const kelvin = below.temperature(x, y, z);
    let front: number;
    let tower: number;
    let low: number;
    let fair: number;
    if (frame.dayside) {
      const noon = x * fx + y * fy;
      const was = ox * fx + oy * fy;
      // Air rises over all the warm middle of the day side; what it carries out aloft thins on the way (Yang et al. 2013).
      const bank = smoothstep(0.28, 0.82, noon + 0.22 * big);
      const out = smoothstep(-0.25, 0.75, was + 0.25 * big);
      front = 0.5 * bank + 0.44 * out + 0.5 * big - 0.1;
      tower = 0.78 * bank + 0.35 * big - 0.3;
      low = 0.42 * smoothstep(0.35, -0.2, noon) * sea + 0.5 * big - 0.12;
      fair = 0.35 * smoothstep(0.9, 0.2, Math.abs(noon - 0.25));
    } else {
      const belt = Math.abs(latitude) / edge;
      const dry = rain(z);
      // Air that has come towards the pole has risen over colder air, and rains; what comes back is dry.
      const lift = (Math.abs(latitude) - Math.abs(latitudeAt(oz))) * swirls * (belt < 3 ? 1 : 0.6);
      const track = smoothstep(0.95, 1.6, belt);
      // Each belt further on rises and sinks in turn, as the winds do.
      const further = 0.12 * furtherBelts(belt);
      front =
        track * (0.34 + further) -
        0.45 * Math.max(0, dry) * (1 - track) +
        0.85 * lift * (0.25 + 0.75 * track) +
        0.95 * big;
      // The rain belt wanders to either side of the equator, and gathers in great clusters with clear sky between.
      const wander = fbm(puffs, nx, ny, 0.4 * nz, 1.5, 3, 0.6);
      const middle = Math.max(0, -rain(latitudeSine(nz, 0.6 * edge * wander))) / 0.8;
      const cluster = fbm(cells, nx, ny, nz, 0.62 * swirls, 2, 0.6);
      tower =
        0.92 * middle ** 1.4 * (1 + 2 * cluster) -
        0.5 * Math.max(0, dry) +
        0.55 * big +
        0.22 * track -
        0.18;
      // Cool sea with land up the trade wind, as off Peru and Namibia, and cold sea near the ice.
      const c = Math.max(0.05, Math.cos(latitude));
      const back = (input.backwards ? -1 : 1) * 0.22;
      const [ux, uy] = [x - (y * back) / c, y + (x * back) / c];
      const long = Math.sqrt(ux * ux + uy * uy + z * z);
      const land = 1 - at(near, ux / long, uy / long, z / long);
      const cool = smoothstep(297, 284, kelvin);
      const sinks = Math.exp(-(((belt - 0.75) / 0.33) ** 2));
      low =
        smoothstep(0.3, 0.75, sea) * (0.35 * cool + sinks * (0.32 + 0.45 * land)) +
        0.6 * big -
        0.22 -
        0.4 * middle;
      fair = 0.5 * Math.exp(-(((belt - 0.55) / 0.4) ** 2)) + 0.18;
    }
    kept[o + FRONT] = (front - 0.3 * (1 - water)) * some + 0.75 * closed;
    kept[o + BROAD] = big;
    kept[o + TOWER] = (tower * (0.35 + 0.65 * water) - 0.12 * (1 - water)) * some + 0.3 * closed;
    kept[o + LOW] = low * water * some + 0.4 * closed;
    kept[o + FAIR] = fair * water * some;
  });

  const { width } = spec;
  const octaves = (f: number, most: number) => Math.min(most, octavesFor(f, width));
  // A slow world's eddies are as wide as it is, but its clouds are no larger than another's.
  const veil = Math.max(8, 2.6 * swirls);
  const billow = Math.max(17, 4.4 * swirls);
  const [vo, bo] = [octaves(veil, 6), octaves(billow, 6)];
  const cellAt = octavesOf(cells, 62, octaves(62, 2), 0.7);
  const puffAt = octavesOf(puffs, 95, octaves(95, 2), 0.7);
  const small = width >= 512;
  const tropical = weather.storms.filter((s) => s.tropical);
  const shut = smoothstep(0.75, 0.99, closed);

  return overPixels(kept, KEPT, spec, cover, (v, x, y, z, out) => {
    // Drawn out by the winds; and younger cloud, which they have hardly moved.
    const thread =
      (1 - 0.6 * lidded) * fbm(veils, v[FAR]!, v[FAR + 1]!, v[FAR + 2]!, veil, vo, 0.54) +
      0.9 * lidded * v[BROAD]!;
    const lump = fbm(billows, v[NEAR]!, v[NEAR + 1]!, v[NEAR + 2]!, billow, bo, 0.57);
    let front = v[FRONT]!;
    let tower = v[TOWER]!;
    let hole = 0;
    for (const s of tropical) {
      const dot = x * s.x + y * s.y + z * s.z;
      if (dot < 0.95) continue;
      const r = Math.acos(Math.min(1, dot)) / s.reach;
      if (r > 2.4) continue;
      // Rain bands wound in on a wall round the eye, ragged at their ends.
      const east = -x * s.y + y * s.x;
      const north = z - dot * s.z;
      const round = Math.atan2(north, east) - Math.sign(s.turned) * 2.6 * Math.log(r + 0.06);
      const arm =
        Math.cos(2 * round + 2.2 * lump + thread) *
        smoothstep(0.25, 0.8, r) *
        smoothstep(2.4, 1.1, r);
      const core = smoothstep(0.85, 0.3, r + 0.5 * thread + 0.15 * arm);
      front =
        front * smoothstep(0.6, 2.2, r) +
        1.15 * core +
        0.7 * Math.max(-0.8, arm) * smoothstep(2.4, 1.2, r);
      tower += 0.55 * core + 0.5 * arm;
      hole = Math.max(hole, smoothstep(0.1, 0.055, r));
    }
    // Each sort's thickness goes up as a power of what feeds it, so that a cloud thins out for a long way before it ends:
    // slowly for a sheet, fast for a tower.
    const grain = small ? cellAt(x, y, z) : 0;
    const sheet = Math.exp(5 * (front + 0.85 * thread + 0.3 * lump - 0.6) + 0.5 * grain);
    const heap = Math.exp(8.5 * (tower + 0.95 * lump + 0.15 * thread - 0.56) + 0.8 * grain);
    const anvil = Math.exp(4 * (tower + 0.7 * thread + 0.35 * lump - 0.62));
    const low = v[LOW]!;
    const flat = low > -0.2 ? Math.exp(7 * (low + 0.55 * lump - 0.3) + 1.6 * grain) : 0;
    const fair = v[FAIR]!;
    const puff =
      small && fair > 0.1
        ? 0.5 * Math.exp(9 * (0.75 * fair + 0.55 * puffAt(x, y, z) + 0.7 * lump - 0.62))
        : 0;
    const high = sheet + heap + 0.6 * anvil;
    const under = Math.min(1.1, flat) + Math.min(0.5, puff);
    // The faintest veils aren't seen.
    const deep = Math.max(0, high + under - 0.13) * (1 - 0.95 * hole);
    const all = 0.97 * (1 - Math.exp(-0.85 * deep));
    out[1] = all + (1 - all) * shut;
    // Thick cloud is white; a low sheet, or the thin end of a high one, greyer.
    const top = 0.62 * lump + 0.34 * thread + 0.16 * grain;
    const thick = 0.26 + 0.38 * (high / (high + 1.1)) + 0.1 * (under / (under + 1)) + top;
    out[0] =
      // The whitest keep some shape: a bank of rain cloud is heaped, not flat.
      (thick < 0.6 ? thick : 1 - 0.4 * Math.exp((0.6 - thick) / 0.4)) * (1 - 0.25 * shut) +
      shut * 0.3 * (0.5 + 1.2 * thread) -
      0.3 * hole;
  });
}

/**
 * A dry world's: streaks that the high winds have drawn out along the world, bent towards the poles as Venus's are,
 * thin and torn while the air is thinner than its, closed over by its pressure. On molten ground, heat from below heaps it into cells.
 */
function dryDeck(input: SurfaceInput, sky: Sky, spec: SurfaceSpec, cover: Uint8Array): Rows {
  const { world, frame } = input;
  const weather = weatherOver(input);
  const { broad, veils, billows, cells } = noisesOf(input);
  const rng = fork(createRng(world.seed), 'deck');
  const bend = range(rng, 0.5, 1.1);
  // A slow world's deck is one great wave round it, dark in a Y that lies along the equator, as Venus's; a fast one's lies in belts.
  const swirls = swirlsOf(input);
  const edge = Math.min(Math.PI / 2, beltEdge(input));
  const wave = frame.dayside ? 0 : 1 - smoothstep(1.8, 3.4, swirls);
  const banded = frame.dayside ? 0 : smoothstep(2.6, 4.6, swirls);
  const crest = range(rng, -Math.PI, Math.PI);
  const much = 0.6 * carriage(world);
  const from = new Float64Array(3);
  const boiling = world.surface === 'molten' ? 1 : 0;
  const { closed } = sky;
  const [fx, fy] = [Math.cos(frame.facing ?? 0), Math.sin(frame.facing ?? 0)];
  const spin = input.backwards ? -1 : 1;
  // Not the winds' places alone but turned on: the deck runs round the world in days, and its middle latitudes lead.
  const kept = new Float32Array(8 * GRID.width * GRID.height);
  overGrid((k, x, y, z, latitude) => {
    const o = 8 * k;
    carriedFrom(weather, k, much, x, y, z, from);
    const [ox, oy, oz] = [from[0]!, from[1]!, from[2]!];
    const turn = spin * bend * (1.6 * Math.abs(Math.sin(latitude)) - 0.5 * Math.sin(latitude) ** 2);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const [px, py] = [c * ox + s * oy, -s * ox + c * oy];
    kept.set([px, py, oz], o);
    kept.set(weather.near.subarray(3 * k, 3 * k + 3), o + 3);
    kept[o + 6] = fbm(broad, px, py, 1.7 * oz, 1.6, 3, 0.55);
    // Where the star stands still over it the deck is lifted by the heat, and banks up, the brighter for it.
    if (frame.dayside)
      kept[o + 7] = 0.42 * smoothstep(-0.1, 0.95, ox * fx + oy * fy + 0.3 * kept[o + 6]!) - 0.2;
    else {
      const wander = 0.5 * kept[o + 6]!;
      const belt = Math.abs(latitudeAt(oz)) / edge + 0.5 * wander;
      const along = spin * Math.atan2(oy, ox) - crest + 0.8 * wander;
      const lies = along - 2 * Math.PI * Math.round(along / (2 * Math.PI));
      // Its arms part from the stem as they run on, and it dies out behind.
      const arm = 0.85 * smoothstep(-0.6, 1.9, lies);
      const off = (Math.abs(latitude) - arm + 0.25 * wander) / (0.17 + 0.08 * arm);
      const y3 = Math.exp(-off * off) * smoothstep(-2.7, -1.6, lies) * smoothstep(2.8, 1.7, lies);
      kept[o + 7] = 0.3 * banded * (0.2 + Math.cos(Math.PI * belt)) - 0.5 * wave * y3;
    }
  });
  const { width } = spec;
  const [so, ho] = [Math.min(6, octavesFor(3.2, width)), Math.min(6, octavesFor(9, width))];
  const wo = Math.min(4, octavesFor(26, width));
  return overPixels(kept, 8, spec, cover, (v, _x, _y, _z, out) => {
    const streak = fbm(veils, v[0]!, v[1]!, 3.4 * v[2]!, 3.2, so, 0.56);
    const heap = fbm(billows, v[3]!, v[4]!, v[5]!, 9, ho, 0.58);
    const wisp = fbm(cells, v[0]!, v[1]!, 2.2 * v[2]!, 26, wo, 0.6);
    const much = 0.9 * v[6]! + 0.75 * streak + 0.28 * wisp + (0.2 + 0.5 * boiling) * heap;
    // Thin air's veils are torn; the last gaps close by Venus's pressure.
    const open = smoothstep(-0.35, 0.75, much + 1.5 * closed - 0.75);
    const shut = smoothstep(0.7, SHUT, closed);
    out[1] = open * (0.35 + 0.65 * Math.sqrt(closed)) * (1 - shut) + shut;
    const cell = boiling * 0.3 * smoothstep(-0.2, 0.55, heap + 0.3 * v[6]!);
    out[0] = 0.52 + v[7]! + 0.55 * much - 0.2 * boiling + cell;
  });
}

const STIRRED = 0.3;

/** Methane's smog: one even veil, a little darker on the half where it is winter, with a hood over a pole, as Titan has. */
function smog(input: SurfaceInput, sky: Sky, spec: SurfaceSpec, cover: Uint8Array): Rows {
  const weather = weatherOver(input);
  const { broad, veils } = noisesOf(input);
  const rng = fork(createRng(input.world.seed), 'smog');
  const side = range(rng, -1, 1) > 0 ? 1 : -1;
  // How far its two halves differ, by how far its seasons go: Titan's do, at 27°.
  const lean = 0.08 + 0.5 * Math.abs(Math.sin(input.tilt));
  // Fast spin draws it into belts.
  const banded = 0.14 + 0.26 * smoothstep(2.6, 5, swirlsOf(input));
  const hood = range(rng, 1.0, 1.25);
  const kept = new Float32Array(4 * GRID.width * GRID.height);
  overGrid((k) => {
    kept.set(weather.far.subarray(3 * k, 3 * k + 3), 4 * k);
    kept[4 * k + 3] = noiseAt(
      broad,
      1.3 * weather.far[3 * k]!,
      1.3 * weather.far[3 * k + 1]!,
      3 * weather.far[3 * k + 2]!,
    );
  });
  const so = Math.min(5, octavesFor(2.5, spec.width));
  return overPixels(kept, 4, spec, cover, (v, x, y, z, out) => {
    // It hangs for years, so only a little of what stirs it shows: no threads.
    const [a, b, c] = [
      x + STIRRED * (v[0]! - x),
      y + STIRRED * (v[1]! - y),
      z + STIRRED * (v[2]! - z),
    ];
    const band = fbm(veils, 0.7 * a, 0.7 * b, 5 * c, 2.5, so, 0.5);
    const latitude = side * latitudeAt(z);
    const cap = smoothstep(hood - 0.1, hood + 0.1, latitude + 0.1 * v[3]!);
    out[1] = sky.opaque ? 1 : sky.closed;
    out[0] =
      0.72 -
      lean * smoothstep(-0.25, 0.25, side * z + 0.15 * v[3]!) +
      banded * band +
      0.08 * v[3]! -
      0.3 * cap;
  });
}

/** Rad: how far what shines up through a deck has spread on its way: tens of km of scattering. */
const SPREADS = 0.022;
/** Linear red, green and blue of what comes through, for the ground's own light: the longest waves scatter least. */
const DULL_RED = [0.4, 0.042, 0.007] as const;

/**
 * What hot ground lights the clouds with from below (the user's wish at look 1): its own glow (`heat.ts`), spread by the way
 * up through the air, and reddened to a dull red. In truth next to nothing would come through a hundred bar.
 */
function litFromBelow(input: SurfaceInput): CloudMap['glow'] {
  const heat = heatMap(lookAt(input), input);
  if (!glows(input, heat)) return null;
  const own = glowMap(heat);
  const size = LOOK.width * LOOK.height;
  const light = new Float32Array(size);
  const linear = (v: number) => (v <= 10 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  for (let k = 0; k < size; k++)
    light[k] =
      0.5 * linear(own[4 * k]!) + 0.4 * linear(own[4 * k + 1]!) + 0.1 * linear(own[4 * k + 2]!);
  const spread = blurred(light, SPREADS);
  const wide = blurred(light, 4 * SPREADS);
  const out = new Uint8ClampedArray(4 * size);
  for (let k = 0; k < size; k++) {
    const much = 0.7 * spread[k]! + 0.3 * wide[k]!;
    // The hottest are held to a dull red too.
    const seen = (3 * much) / (1 + 3 * much);
    for (let c = 0; c < 3; c++) out[4 * k + c] = Math.round(srgbByte(seen * DULL_RED[c]!));
    out[4 * k + 3] = 255;
  }
  return out;
}
