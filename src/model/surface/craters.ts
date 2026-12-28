/**
 * Craters and basins (S16d-7 and S16d-21 in planning/sprint-16d.md): how many of each size, how old,
 * what shape on rock and on ice, and the grid that finds those near a place.
 *
 * **Sizes** follow one power law through the two counts a world saves: `density` at 1 km and `basins`
 * at 300 km. Craters are drawn largest first, so a map that shows only the larger ones shows the same
 * ones as a finer map does (S16d-19).
 *
 * **Shapes on rock** are the Moon's by width (Pike 1977, "Size-dependence in the shape of fresh impact
 * craters on the moon"), scaled by gravity. **On ice** craters are shallower, and past a width set by
 * gravity the ice flows level: a flat pale patch with faint rings (`relaxationOf`).
 */

import { createRng, fork, next, type Rng } from '../../foundation/math/rng';
import type { Vec3 } from '../../foundation/math/vec3';
import type { SurfaceInput } from './input';
import { chordOf, smoothstep } from './sphere';

// ---- Kinds of body --------------------------------------------------------------------------------

/**
 * Whether the body is ice itself, not rock with ice on it: a frozen-over rocky world has `water`, and
 * an icy one never does (S16d-11).
 */
export const isIcyBody = ({ world }: Pick<SurfaceInput, 'world'>): boolean =>
  (world.surface === 'icy' || world.surface === 'cratered-ice') && world.water === undefined;

// ---- Ages -----------------------------------------------------------------------------------------

/** Years for the early rain to fall by e, as in the generator (Neukum's chronology: 1 / 6.93 Gyr). */
const RAIN_DECAY = 1e9 / 6.93;
/** Craters ≥ 1 km per km² per year of the steady rain on the Moon today (the same chronology). */
const STEADY_RAIN = 8.38e-13;
/**
 * Years a crater stays brighter than its ground and keeps its rays: about the Moon's Copernican
 * period, 1.1 Gyr. A textbook figure; no source for it was read here.
 */
const RAY_LIFE = 1.1e9;
/** …but no more than this share of the oldest ground's age: young ground is all fresh, and shows none. */
const RAY_SHARE = 0.25;
/** Past this many layers of newer rays, over the whole world, older ones are lost among them (a judgement), and slow. */
const LAYERS_OF_RAYS = 3;
/** No more than this many are drawn with rays, the largest: finer ones are specks, and slow. */
const MOST_RAYED = 160;

/** Years since the oldest ground on this world, as far as its facts say. */
export function oldestGround({ world }: Pick<SurfaceInput, 'world'>): number {
  const dated = world.cratering?.dated ?? [];
  return Math.max(1e6, world.surfaceAge, ...dated.map((b) => b.age));
}

/**
 * Years for the rain that made this world's craters to fall by e. No less than the early rain's own; but the
 * dated basins are a sample of that rain, so where they are spread wider (a late spike, or a surface so
 * full that only the latest show), so is it.
 */
function rainSpan(input: Pick<SurfaceInput, 'world'>, oldest: number): number {
  const dated = input.world.cratering?.dated ?? [];
  if (dated.length < 2) return RAIN_DECAY;
  const gaps = dated.reduce((sum, b) => sum + oldest - b.age, 0);
  return Math.max(RAIN_DECAY, gaps / (dated.length - 1));
}

/**
 * A crater's age: from the early rain, so not long after the oldest ground, or from the steady one, at
 * any time since, by the share of the world's craters that one could have made. So few craters on a
 * battered world are young, and most are on a lightly cratered one.
 */
function drawAge(rng: Rng, oldest: number, span: number, density: number): number {
  const steady = next(rng) * density < STEADY_RAIN * oldest;
  const u = next(rng);
  if (steady) return u * oldest;
  return oldest + span * Math.log(1 - u * (1 - Math.exp(-oldest / span)));
}

/**
 * Years over which light and the star's wind darken new ground, by e: some hundreds of millions on the Moon,
 * whose rays are gone in about a billion (`RAY_LIFE`). A judgement between those, not a measured rate.
 */
const DARKENING = 3e8;

/**
 * 0 for ground just made to 1 for ground as worn as it gets, by its age and its craters: battered, or only
 * darkened, whichever is more. So the rays of a young crater show on old lava that few craters have hit.
 */
export const wornBy = (density: number, age: number): number =>
  Math.max(Math.min(1, (density / CRATER_CAP) ** 0.25), 1 - Math.exp(-age / DARKENING));

// ---- Sizes ----------------------------------------------------------------------------------------

/** km: a basin (`Cratering.basins` counts these). */
export const BASIN_KM = 300;
/** The generator's size law, N(≥ D) ∝ D^−2.3 (its `CRATER_SLOPE`), where no basin says otherwise. */
const CRATER_SLOPE = 2.3;
/** Craters ≥ 1 km per km² where new ones erase as many (the generator's `CRATER_CAP`; Gault 1970). */
export const CRATER_CAP = 0.154;

/** N(≥ D) ∝ D^−slope between the world's two counts, at 1 km and at 300. */
export function craterSlope({ radius, world }: Pick<SurfaceInput, 'radius' | 'world'>): number {
  const c = world.cratering;
  if (!c || c.basins === 0) return CRATER_SLOPE;
  const small = c.density * 4 * Math.PI * radius ** 2;
  if (!(small > c.basins)) return 1;
  // Gently: a surface that lost its small craters still has some, and no law is steeper than 3.
  return Math.max(1, Math.min(3, Math.log(small / c.basins) / Math.log(BASIN_KM)));
}

// ---- Shapes ---------------------------------------------------------------------------------------

/** m/s²: the Moon, whose craters the shapes are measured on, and Ganymede and Callisto between them. */
const MOON_GRAVITY = 1.62;
const ICE_MOON_GRAVITY = 1.33;

/**
 * km deep and km of rim height, a crater this wide on rock. Depth: 0.196 D^1.01 under 15 km and 1.044 D^0.301 over (Pike
 * 1977, as given by Feoktistova & Ipatov 2021, arXiv:2103.00291, eqs. 1 and 2). The widths at which the
 * shape changes go as 1 / gravity, so a crater is that of the Moon's at D × g / g☾, scaled back. Rims: 0.236 D^0.399
 * over 15 km and 0.036 D^1.014 under, quoted from memory as Pike's.
 */
export function rockShape(diameter: number, gravity: number): { depth: number; rim: number } {
  const s = MOON_GRAVITY / gravity;
  const d = diameter / s;
  // Basins are 3 to 5 km deep on the Moon (Baker et al. 2012, as the generator's `BASIN_FILL` cites).
  const depth = Math.min(5, 0.196 * d ** 1.01, 1.044 * d ** 0.301);
  const rim = Math.min(2, 0.036 * d ** 1.014, 0.236 * d ** 0.399);
  return { depth: depth * s, rim: rim * s };
}

/**
 * km: on ice of Ganymede's and Callisto's gravity, craters stop deepening at 1.1 km from about 26 km
 * wide, and from about 150 km they turn shallow and then to rings (Schenk 2002, Nature 417, 419, his
 * transitions II and III)…
 */
const ICE_DEEPEST = 1.1;
export const ICE_RINGS_KM = 150;

/**
 * How far a crater this wide on ice has sunk level: 0 for a bowl, 1 for a flat scar. The width goes as
 * 1 / gravity, as the stress under a bowl does: so Iapetus and Rhea (0.22 and 0.26 m/s²) keep their
 * basins of 400 to 600 km as bowls, as they do. A young one has had less time, and keeps a little
 * more (S16d-7): how much more is a guess.
 */
export function relaxationOf(
  diameter: number,
  gravity: number,
  age: number,
  oldest: number,
): number {
  const rings = (ICE_RINGS_KM * ICE_MOON_GRAVITY) / gravity;
  const young = 1 - Math.min(1, age / oldest);
  return smoothstep(Math.log(0.75), Math.log(1.5), Math.log(diameter / rings) - 0.3 * young);
}

export function iceShape(diameter: number, gravity: number): { depth: number; rim: number } {
  const s = ICE_MOON_GRAVITY / gravity;
  const d = diameter / s;
  // Simple craters are as deep as rock's; 0.3 D^0.4 joins them to 1.1 km at 26 km.
  const depth = Math.min(ICE_DEEPEST, 0.196 * d ** 1.01, 0.3 * d ** 0.4);
  return { depth: depth * s, rim: depth * s * 0.3 };
}

/**
 * km between a scar's rings: they break the stiff shell over the flowing ice, which is thicker under
 * less gravity. 50 km at Callisto's is about what its Valhalla shows in pictures, not a measured mean.
 */
const RING_SPACING = 50;

// ---- The craters of a map --------------------------------------------------------------------------

export interface Crater {
  /** The centre, a body-fixed unit vector. */
  x: number;
  y: number;
  z: number;
  /** km. */
  diameter: number;
  /** Years. */
  age: number;
  flooded: boolean;
}

/** A place anywhere, each as likely. */
export function drawPlace(rng: Rng): { x: number; y: number; z: number } {
  const z = 2 * next(rng) - 1;
  const angle = 2 * Math.PI * next(rng);
  const c = Math.sqrt(1 - z * z);
  return { x: c * Math.cos(angle), y: c * Math.sin(angle), z };
}

/**
 * A world's basins, largest first: the dated ones as saved, then as many smaller ones as it has, by the
 * size law. Which of the undated ones are flooded isn't said here: it goes by the ground
 * (`surfaceFeatures`).
 */
export function drawBasins(input: SurfaceInput): Crater[] {
  const c = input.world.cratering;
  if (!c) return [];
  const rng = fork(createRng(input.world.seed), 'basins');
  const slope = craterSlope(input);
  const oldest = oldestGround(input);
  const span = rainSpan(input, oldest);
  const under = c.dated.at(-1)?.diameter ?? c.largestBasin ?? BASIN_KM;
  const least = (BASIN_KM / under) ** slope;
  const sizes: number[] = [];
  for (let k = 0; k < c.basins; k++) {
    const u = next(rng);
    if (k < c.dated.length) continue;
    // The size law between 300 km and the smallest dated one.
    sizes.push(BASIN_KM * (least + u * (1 - least)) ** (-1 / slope));
  }
  // The largest is a fact too, even where no dated one is left.
  sizes.sort((a, b) => b - a);
  if (c.dated.length === 0 && c.largestBasin !== undefined) sizes[0] = c.largestBasin;
  const diameters = [...c.dated.map((b) => b.diameter), ...sizes];
  return diameters.map((diameter, k) => {
    const place = drawPlace(rng);
    const drawn = drawAge(rng, oldest, span, c.density);
    const { age = drawn, flooded = false } = c.dated[k] ?? {};
    return { ...place, diameter, age, flooded };
  });
}

/** The most craters drawn one by one on any map. */
const MOST_CRATERS = 40_000;

/**
 * The craters under 300 km and of at least `least` km, largest first. A finer map's list begins with
 * a coarser one's. Where lava covers a share of the ground the rest has that many more than the mean, as
 * those the lava buried are drawn too (up to the most a surface holds).
 */
export function drawCraters(input: SurfaceInput, least: number, buried: number): Crater[] {
  const c = input.world.cratering;
  if (!c || !(c.density > 0)) return [];
  const rng = fork(createRng(input.world.seed), 'craters');
  const slope = craterSlope(input);
  const oldest = oldestGround(input);
  const span = rainSpan(input, oldest);
  // Only the early ones: the steady rain's fell on the lava too.
  const late = Math.min(c.density, STEADY_RAIN * oldest);
  const density = Math.min(CRATER_CAP, late + (c.density - late) / Math.max(0.05, 1 - buried));
  const small = density * 4 * Math.PI * input.radius ** 2;
  const out: Crater[] = [];
  // The size law as a Poisson process: each next crater's count from the top is an exponential step on.
  let above = small * BASIN_KM ** -slope;
  while (out.length < MOST_CRATERS) {
    above -= Math.log(1 - next(rng));
    const diameter = (small / above) ** (1 / slope);
    if (diameter < least) break;
    const place = drawPlace(rng);
    out.push({ ...place, diameter, age: drawAge(rng, oldest, span, density), flooded: false });
  }
  return out;
}

// ---- The grid -------------------------------------------------------------------------------------

/** Rows of the grid's cells, twice as many columns: about 8 pixels a cell at 1024 × 512. */
const GRID_ROWS = 64;
const GRID_COLUMNS = 2 * GRID_ROWS;

/** Craters ready to draw, oldest first, with the cells each may touch (S16d-21). */
export interface CraterField {
  count: number;
  /** Cell k's craters are `items[starts[k]]` up to `items[starts[k + 1]]`, oldest first. */
  starts: Uint32Array;
  items: Uint32Array;
  /** `STRIDE` numbers a crater. */
  data: Float64Array;
  /** What each rayed crater threw out, by direction: `EJECTA_NUMBERS` each. */
  ejecta: Float32Array;
  /** Some lie under lava and some on it (`FieldOptions.over`), so they are stamped apart as well as together. */
  split: boolean;
}

/** What a field of craters is told of the ground they lie on. */
export interface FieldOptions {
  /** Whether a crater was made after the lava where it lies, so is on it and not under it. */
  over?: (c: Crater) => boolean;
  /** km: the least crater that lava's own level goes by, the same on every map. */
  shaping?: number;
}

const STRIDE = 23;
const X = 0;
const Y = 1;
const Z = 2;
/** The cosine of the angle it reaches to. */
const REACH = 3;
/** One over the chord from its centre to its rim. */
const INVERSE = 4;
const DEPTH = 5;
const RIM = 6;
/** The flat floor's share of the radius. */
const FLOOR = 7;
const AGE = 8;
/** Its class of size: it wipes out what smaller and like-sized ones left before. */
const CLASS = 9;
/** 1 when new to 0 when its rays are gone: brighter than its ground. */
const FRESH = 10;
const RAYS = 11;
/** 0 for a bowl to 1 for a flat scar. */
const SCAR = 12;
/** Rings from the centre to the rim, for a scar. */
const RINGS = 13;
const PHASE = 14;
/** A peak in the middle (complex craters) or a ring of them (basins), km high. */
const PEAK = 15;
const PEAK_RING = 16;
const FLOODED = 17;
/** How clearly a scar still shows. */
const SHOWS = 18;
/** Which of the field's `ejecta` is this crater's, when it has rays. */
const EJECTA = 19;
/** Where in the shared streaks its own begin. */
const STREAKS = 20;
/** 1 for one that lies on the lava round it. */
const OVER = 21;
/** 1 for one under the lava, and wide enough for its level to go by. */
const SHAPES = 22;

/** How far out the raised ground round a crater goes, in radii. */
const BLANKET = 1.7;

/** Rad: size classes by angular radius. */
const CLASSES = [0.35, 0.12, 0.035];

export function craterField(
  input: SurfaceInput,
  craters: readonly Crater[],
  { over, shaping = 0 }: FieldOptions = {},
): CraterField {
  const { radius, gravity } = input;
  const icy = isIcyBody(input);
  const oldest = oldestGround(input);
  const rayLife = Math.min(RAY_LIFE, RAY_SHARE * oldest);
  const rayed = new Set<Crater>();
  let layers = 0;
  for (const c of craters
    .filter((d) => d.age < rayLife)
    .slice(0, MOST_RAYED)
    .sort((d, e) => d.age - e.age)) {
    if (layers > LAYERS_OF_RAYS) break;
    layers += Math.min(1, ((LONGEST_RAY * c.diameter) / 2 / radius) ** 2 / 4);
    rayed.add(c);
  }
  const sorted = craters.slice().sort((a, b) => b.age - a.age);
  const data = new Float64Array(sorted.length * STRIDE);
  const ejecta = new Float32Array(rayed.size * EJECTA_NUMBERS);
  let thrown = 0;
  const cells: number[] = [];
  const ids: number[] = [];
  sorted.forEach((c, k) => {
    const o = k * STRIDE;
    const angle = c.diameter / 2 / radius;
    const basin = c.diameter >= BASIN_KM;
    const scar = icy ? relaxationOf(c.diameter, gravity, c.age, oldest) : 0;
    const { depth, rim } = icy ? iceShape(c.diameter, gravity) : rockShape(c.diameter, gravity);
    const old = Math.min(1, c.age / oldest);
    // Battered since, by those that came after: softer, as shared by all sizes.
    const kept = 1 - 0.45 * old;
    const fresh = Math.max(0, 1 - c.age / rayLife);
    const complex = c.diameter > (15 * MOON_GRAVITY) / gravity;
    const rays = rayed.has(c) && scar < 0.5 ? fresh : 0;
    // Its own, from its place, so that no other draw moves.
    const own = Math.abs(c.x * 7919 + c.y * 104729 + c.z * 1299709) % 1;
    let out = BLANKET;
    if (rays > 0) {
      out = throwEjecta(ejecta, thrown * EJECTA_NUMBERS, createRng(Math.floor(own * 2 ** 32)));
      data[o + EJECTA] = thrown++;
      data[o + STREAKS] = own * STREAK_AROUND;
    }
    const reach = Math.min(Math.PI, angle * out);
    data[o + X] = c.x;
    data[o + Y] = c.y;
    data[o + Z] = c.z;
    data[o + REACH] = Math.cos(reach);
    data[o + INVERSE] = 1 / chordOf(angle);
    data[o + DEPTH] = depth * (1 - 0.3 * old) * (1 - scar);
    data[o + RIM] = rim * kept * (1 - 0.8 * scar);
    data[o + FLOOR] = complex ? 0.62 : 0.2;
    data[o + AGE] = c.age;
    const cls = CLASSES.findIndex((a) => angle >= a);
    data[o + CLASS] = cls < 0 ? CLASSES.length : cls;
    data[o + FRESH] = fresh;
    data[o + RAYS] = rays;
    data[o + SCAR] = scar;
    data[o + RINGS] = (c.diameter / 2 / RING_SPACING) * (gravity / ICE_MOON_GRAVITY);
    data[o + PHASE] = own * 2 * Math.PI;
    data[o + PEAK] = complex && !basin ? 0.35 * depth * kept * (1 - scar) : 0;
    data[o + PEAK_RING] = basin && !icy ? 0.25 * depth * kept : 0;
    data[o + FLOODED] = c.flooded ? 1 : 0;
    data[o + SHOWS] = 1 - 0.5 * old;
    data[o + OVER] = over?.(c) ? 1 : 0;
    data[o + SHAPES] = data[o + OVER] === 0 && c.diameter >= shaping ? 1 : 0;
    addToCells(c, reach, k, cells, ids);
  });

  const { starts, items } = byCell(cells, ids);
  return { count: sorted.length, starts, items, data, ejecta, split: over !== undefined };
}

/** Things by cell: cell k's are `items[starts[k]]` up to `items[starts[k + 1]]`, in the order given. */
export interface ByCell {
  starts: Uint32Array;
  items: Uint32Array;
}

function byCell(cells: readonly number[], ids: readonly number[]): ByCell {
  const starts = new Uint32Array(GRID_ROWS * GRID_COLUMNS + 1);
  for (const cell of cells) starts[cell + 1]!++;
  for (let k = 0; k < starts.length - 1; k++) starts[k + 1]! += starts[k]!;
  const fill = starts.slice();
  const items = new Uint32Array(ids.length);
  for (let k = 0; k < ids.length; k++) items[fill[cells[k]!]!++] = ids[k]!;
  return { starts, items };
}

/** The same grid for other things than craters: each a place and how far it reaches, rad. */
export function gridOf(things: readonly { at: Vec3; reach: number }[]): ByCell {
  const cells: number[] = [];
  const ids: number[] = [];
  things.forEach(({ at, reach }, k) => addToCells(at, reach, k, cells, ids));
  return byCell(cells, ids);
}

/** Every cell a cap of this radius (rad) round a place may touch: rows it spans, and columns by its width. */
function addToCells(c: Vec3, reach: number, k: number, cells: number[], ids: number[]): void {
  const latitude = Math.asin(Math.max(-1, Math.min(1, c.z)));
  const longitude = Math.atan2(c.y, c.x);
  const rowOf = (lat: number) =>
    Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(((Math.PI / 2 - lat) / Math.PI) * GRID_ROWS)));
  const top = rowOf(latitude + reach);
  const bottom = rowOf(latitude - reach);
  const overPole = Math.abs(latitude) + reach >= Math.PI / 2;
  const half = overPole
    ? Math.PI
    : Math.asin(Math.min(1, Math.sin(reach) / Math.cos(latitude))) + 1e-9;
  const columnOf = (lon: number) => Math.floor(((lon + Math.PI) / (2 * Math.PI)) * GRID_COLUMNS);
  const first = columnOf(longitude - half);
  const last = Math.min(first + GRID_COLUMNS - 1, columnOf(longitude + half));
  for (let row = top; row <= bottom; row++) {
    for (let column = first; column <= last; column++) {
      cells.push(row * GRID_COLUMNS + (((column % GRID_COLUMNS) + GRID_COLUMNS) % GRID_COLUMNS));
      ids.push(k);
    }
  }
}

/** The grid cell a place is in. */
export function cellOf(latitude: number, longitude: number): number {
  const row = Math.floor(((Math.PI / 2 - latitude) / Math.PI) * GRID_ROWS);
  const column = Math.floor(((longitude + Math.PI) / (2 * Math.PI)) * GRID_COLUMNS);
  return (
    Math.max(0, Math.min(GRID_ROWS - 1, row)) * GRID_COLUMNS +
    (((column % GRID_COLUMNS) + GRID_COLUMNS) % GRID_COLUMNS)
  );
}

// ---- Ejecta ----------------------------------------------------------------------------------------

/** Directions round a crater that its ejecta are kept ready for. */
const AROUND = 512;
/** By direction: how far the blanket's edge lies, and how far the rays go, both in radii. */
const EJECTA_NUMBERS = 2 * AROUND;
/**
 * Radii from the centre to the edge of the unbroken blanket, about: 2.35 on the Moon (Moore, Hodges & Scott
 * 1974, quoted from memory). Past it what lands is scattered, in clumps and chains of small craters.
 */
const BLANKET_EDGE = 2.35;
/** Radii: the longest ray. Tycho's reach some 35, faintly; past this they would touch half a small moon. */
const LONGEST_RAY = 15;

/**
 * What one young crater threw out: a blanket with a lobed edge, and a few long rays among many short
 * ones, each its own length. One that struck at a slant (half of them came in under 45°) threw least back
 * the way it came: Tycho's gap to the west. Gives how far it reaches, in radii.
 */
function throwEjecta(out: Float32Array, start: number, rng: Rng): number {
  // From overhead, 1, to grazing, 0: as likely as the target that each angle shows (sin² of it).
  const height = Math.sqrt(next(rng));
  const slant = 0.9 * (1 - smoothstep(0.35, 0.8, height));
  const from = 2 * Math.PI * next(rng);
  const rays: { at: number; length: number; wide: number }[] = [];
  const long = 3 + Math.floor(5 * next(rng));
  for (let k = 0; k < long; k++) {
    rays.push({
      at: 2 * Math.PI * next(rng),
      length: 5 + (LONGEST_RAY - 5) * next(rng) ** 1.5,
      wide: 0.035 + 0.075 * next(rng),
    });
  }
  for (let k = 0; k < 26; k++) {
    rays.push({
      at: 2 * Math.PI * next(rng),
      length: 2.2 + 3.6 * next(rng) ** 2,
      wide: 0.05 + 0.12 * next(rng),
    });
  }
  const waves = [3, 5, 7, 11, 17].map((n) => ({ n, by: next(rng) / n ** 0.6, at: 7 * next(rng) }));
  const lessAt = new Float64Array(AROUND);
  for (let k = 0; k < AROUND; k++) {
    const angle = (2 * Math.PI * k) / AROUND;
    const back = Math.max(0, Math.cos(angle - from));
    const less = (lessAt[k] = 1 - slant * back * back);
    let lobes = 0;
    for (const { n, by, at } of waves) lobes += by * Math.sin(n * angle + at);
    out[start + k] = out[start + AROUND + k] = 1 + (BLANKET_EDGE - 1) * less * (1 + 0.35 * lobes);
  }
  // Each ray only over the directions it lies in.
  for (const { at, length, wide } of rays) {
    const middle = (at / (2 * Math.PI)) * AROUND;
    const half = (3 * wide * AROUND) / (2 * Math.PI);
    for (let n = Math.ceil(middle - half); n < middle + half; n++) {
      const k = ((n % AROUND) + AROUND) % AROUND;
      const across = ((n - middle) * 2 * Math.PI) / AROUND / wide;
      const edge = out[start + k]!;
      const far = edge + (length * lessAt[k]! - edge) * Math.exp(-across * across);
      if (far > out[start + AROUND + k]!) out[start + AROUND + k] = far;
    }
  }
  let farthest = 0;
  for (let k = 0; k < AROUND; k++) farthest = Math.max(farthest, out[start + AROUND + k]!);
  return farthest;
}

/** Streaks shared by every crater, each starting somewhere else in them: round it, and outward. */
const STREAK_AROUND = 128;
const STREAK_OUT = 64;
const STREAK_TABLE = (() => {
  const rng = createRng('ejecta');
  return Float32Array.from({ length: STREAK_AROUND * STREAK_OUT }, () => next(rng));
})();

/** Even numbers 0 to 1 read between, on a table that joins up both ways: streaks, where one is stretched. */
export function streakAt(around: number, outward: number): number {
  const i = Math.floor(around);
  const j = Math.floor(outward);
  const u = around - i;
  const v = outward - j;
  const s = u * u * (3 - 2 * u);
  const t = v * v * (3 - 2 * v);
  const i0 = i & (STREAK_AROUND - 1);
  const i1 = (i + 1) & (STREAK_AROUND - 1);
  const j0 = (j & (STREAK_OUT - 1)) * STREAK_AROUND;
  const j1 = ((j + 1) & (STREAK_OUT - 1)) * STREAK_AROUND;
  const a = STREAK_TABLE[j0 + i0]!;
  const b = STREAK_TABLE[j0 + i1]!;
  const c = STREAK_TABLE[j1 + i0]!;
  const d = STREAK_TABLE[j1 + i1]!;
  const near = a + s * (b - a);
  return near + t * (c + s * (d - c) - near);
}

/** What `ejectaAt` finds; module-level so that a pixel allocates nothing. */
const ejected = { bright: 0, rough: 0 };

/** A young crater's ejecta at a place `r` radii from its middle, past its rim, into `ejected`. */
function ejectaAt(
  data: Float64Array,
  o: number,
  ejecta: Float32Array,
  x: number,
  y: number,
  z: number,
  r: number,
): void {
  const cx = data[o]!;
  const cy = data[o + 1]!;
  const cz = data[o + 2]!;
  // Two directions across the centre's own: east and north, or any two at a pole.
  const across = Math.hypot(cx, cy) || 1e-12;
  const ex = -cy / across;
  const ey = cx / across;
  const east = x * ex + y * ey;
  const north = -x * cz * ey + y * cz * ex + z * (cx * ey - cy * ex);
  const turn = Math.atan2(north, east) / (2 * Math.PI) + 0.5;
  const at = turn * AROUND;
  const k = Math.floor(at);
  const part = at - k;
  const k0 = k % AROUND;
  const k1 = (k + 1) % AROUND;
  const start = data[o + EJECTA]! * EJECTA_NUMBERS;
  const edge = ejecta[start + k0]! * (1 - part) + ejecta[start + k1]! * part;
  const far = ejecta[start + AROUND + k0]! * (1 - part) + ejecta[start + AROUND + k1]! * part;
  ejected.bright = 0;
  ejected.rough = 0;
  if (r >= far) return;
  const own = data[o + STREAKS]!;
  const outward = Math.log(r);
  // Drawn out from the crater, with clumps where the small craters its larger blocks made lie.
  const streak = streakAt(turn * STREAK_AROUND + own, 3 * outward + own);
  const clump = streakAt(turn * STREAK_AROUND + 2 * own, 9 * outward + own);
  // Thinning as it lies farther out: as r^−3 by weight, but a dusting still brightens the ground.
  const blanket = 1 - smoothstep(0.7 * edge, 1.15 * edge, r + 0.5 * (streak - 0.5));
  const t = (r - 1) / (far - 1);
  const ray = ((1 - t * t) * (0.2 + 1.3 * streak * (0.4 + clump))) / (1 + 0.1 * (r - 1));
  ejected.bright = Math.min(1, Math.max(blanket * (0.62 + 0.4 * streak), ray));
  if (r > 1.2)
    ejected.rough =
      0.5 * smoothstep(1.2, 1.5, r) * (clump * streak - 0.25) * (1 - t) * Math.min(1, 3 / (r * r));
}

// ---- Stamping -------------------------------------------------------------------------------------

/**
 * What has made the ground at a place anew in part. All that is older fades out by each of them, not at a
 * line, which light on the relief would show as a cliff (S16d-22).
 */
export interface Renewals {
  count: number;
  /** Years. */
  readonly ages: Float64Array;
  /** How much of what is older each leaves, 0 to 1. */
  readonly keeps: Float64Array;
  /** Years over which it reaches full force: 0 for a blow, more for ground laid down at an age that varies. */
  readonly spans: Float64Array;
}

const MOST_RENEWALS = 32;
const createRenewals = (): Renewals => ({
  count: 0,
  ages: new Float64Array(MOST_RENEWALS),
  keeps: new Float64Array(MOST_RENEWALS),
  spans: new Float64Array(MOST_RENEWALS),
});

export function renew(list: Renewals, age: number, keep: number, span: number): void {
  if (list.count === MOST_RENEWALS) return;
  const n = list.count++;
  list.ages[n] = age;
  list.keeps[n] = keep;
  list.spans[n] = span;
}

/** How much is left of a crater of this age. */
function leftOf(list: Renewals, age: number): number {
  let left = 1;
  for (let n = 0; n < list.count; n++) {
    const older = age - list.ages[n]!;
    if (older <= 0) continue;
    const span = list.spans[n]!;
    left *= 1 - (1 - list.keeps[n]!) * (older < span ? older / span : 1);
  }
  return left;
}

/** What the craters at one place leave. Reused, so nothing is allocated for a pixel. */
export interface Stamp {
  /** km, against the ground before. */
  height: number;
  /** The same as a share of its crater's depth or rim: −1 on a floor to 1 on a crest. */
  crest: number;
  /** 0 as the ground is to 1 for freshly dug. */
  fresh: number;
  /** To 1 for the pale ground of an ice scar and its rings, and a little under 0 in the troughs between. */
  pale: number;
  /** Years: the age of the youngest one that made this ground anew; Infinity if none did. */
  renewed: number;
  /** Those since then that did so in part, round their edges. */
  partly: Renewals;
  /** Only from basins: under 0 in a flooded one, over 0 in a dry one, more so nearer the middle. */
  flood: number;
  /**
   * 0 where `flood` jumps, at a basin's edge, to 1 a little way off: what lies by `flood` is thinned to
   * nothing there, so that the ground has no step.
   */
  shore: number;
  /** −1 on the side of its crater towards the equator to 1 on the side towards the pole. */
  lean: number;
  /** In a crater, the sine of its centre's latitude, else 0. */
  centre: number;
  /** Of a field that is `split`, km: the height left by those the lava's level goes by… */
  below: number;
  /** …and by those made on the lava since, with how fresh these left the ground, 0 to 1. */
  above: number;
  freshAbove: number;
}

export const createStamp = (): Stamp => ({
  height: 0,
  crest: 0,
  fresh: 0,
  pale: 0,
  renewed: Infinity,
  partly: createRenewals(),
  flood: 0,
  shore: 1,
  lean: 0,
  centre: 0,
  below: 0,
  above: 0,
  freshAbove: 0,
});

/** km of relief by class of size; module-level so that a pixel allocates nothing. */
const heights = new Float64Array(CLASSES.length + 1);
const heightsBelow = new Float64Array(CLASSES.length + 1);
const heightsAbove = new Float64Array(CLASSES.length + 1);

/**
 * All of a field's craters at a place, oldest first, no older than `since` (years), into `out`. `wobble`,
 * about ±0.3, bends their outlines. `partly` fades the older ones.
 */
export function stampCraters(
  field: CraterField,
  cell: number,
  x: number,
  y: number,
  z: number,
  since: number,
  wobble: number,
  out: Stamp,
  partly?: Renewals,
): void {
  const { starts, items, data, ejecta, split } = field;
  // A plain loop: `fill` is a call out of the compiled code, slow for so few.
  for (let s = 0; s < heights.length; s++) heights[s] = heightsBelow[s] = heightsAbove[s] = 0;
  let freshAbove = 0;
  let crest = 0;
  let fresh = 0;
  let pale = 0;
  let renewed = Infinity;
  out.partly.count = 0;
  let flood = 0;
  let shore = 1;
  let centre = 0;
  let lean = 0;
  const end = starts[cell + 1]!;
  for (let k = starts[cell]!; k < end; k++) {
    const o = items[k]! * STRIDE;
    const dot = x * data[o]! + y * data[o + 1]! + z * data[o + 2]!;
    if (dot <= data[o + REACH]!) continue;
    const age = data[o + AGE]!;
    if (age > since) continue;
    const shows = partly ? leftOf(partly, age) : 1;
    if (shows === 0) continue;
    const chord = Math.sqrt(Math.max(0, 2 - 2 * dot));
    const r = chord * data[o + INVERSE]! * (1 + 0.22 * wobble);
    const cls = data[o + CLASS]!;
    const scar = data[o + SCAR]!;

    // Beyond the blanket there are only rays.
    if (r < BLANKET) {
      // How much of the older ground it wiped out.
      const wiped = shows * (r < 1 ? 1 : r < 1.4 ? 1 - (r - 1) / 0.4 : 0);
      const depth = shows * data[o + DEPTH]!;
      const rim = shows * data[o + RIM]!;
      const floor = data[o + FLOOR]!;
      let h: number;
      let c: number;
      if (r < floor) {
        h = -depth;
        c = -1;
        const peak = shows * data[o + PEAK]!;
        if (peak > 0 && r < 0.3) {
          const p = 1 - r / 0.3;
          h += peak * p * p;
          c += p * p;
        }
      } else if (r < 1) {
        const t = (r - floor) / (1 - floor);
        h = -depth + (depth + rim) * t * t;
        c = -1 + 2 * t * t;
      } else {
        const t = (BLANKET - r) / (BLANKET - 1);
        h = rim * t * t * t;
        c = t * t * t;
      }
      c *= shows;
      const ring = shows * data[o + PEAK_RING]!;
      if (ring > 0) {
        // Rings at about half and √2 of the rim's width, as the Moon's peak-ring and ringed basins.
        const inner = (r - 0.5) / 0.05;
        const outer = (r - 1.41) / 0.07;
        if (inner > -2.5 && inner < 2.5) h += ring * Math.exp(-inner * inner);
        if (outer > -2.5 && outer < 2.5) h += 0.5 * rim * Math.exp(-outer * outer);
      }
      /** How far it made the ground anew here. */
      let by: number;
      if (scar > 0) {
        const pales = data[o + SHOWS]! * scar;
        // A pale middle, ragged, then rings to the rim, fainter outward, each broken here and there.
        const patch = 1 - smoothstep(0.28, 0.42, r + 0.25 * wobble);
        let rings = 0;
        if (r > 0.3 && r < 1.06) {
          const n = data[o + RINGS]!;
          const wave = Math.cos(2 * Math.PI * n * r ** 0.85 + data[o + PHASE]!);
          const broken = Math.max(0, Math.min(1, 0.75 + 2.2 * wobble));
          // Narrow bright ridges with wide dark troughs between, as Valhalla's.
          rings = (Math.max(0, wave) ** 3 - 0.3) * broken * (1.25 - r) * 1.2;
          // Fading in and out: a ring cut off at a line would be a cliff.
          rings *= smoothstep(0.3, 0.36, r) * (1 - smoothstep(0.96, 1.06, r));
        }
        h += depthOfRing(rim) * rings;
        const w = 1 - scar;
        crest = crest * (r < 1 ? w : 1) + 0.8 * rings * pales;
        const p = Math.max(patch, 1.5 * rings) * pales;
        pale = r < 0.42 ? pale * (1 - patch) + p : Math.abs(p) > Math.abs(pale) ? p : pale;
        if (scar > 0.5) c = 0;
        by = smoothstep(0.1, 0.9, patch);
      } else {
        pale *= 1 - wiped;
        by = 1 - smoothstep(1.02, 1.3, r);
      }
      if (by >= 1) {
        renewed = Math.min(renewed, age);
        out.partly.count = 0;
      } else if (by > 0 && age < renewed) renew(out.partly, age, 1 - by, 0);
      // A scar has sunk, and only its middle hides what was there before.
      const hides = scar < 0.5 ? wiped : wiped * (1 - smoothstep(0.3, 0.55, r));
      if (hides > 0) {
        const keep = 1 - hides;
        for (let s = cls; s < heights.length; s++) heights[s]! *= keep;
        if (split) {
          if (data[o + SHAPES]! > 0)
            for (let s = cls; s < heights.length; s++) heightsBelow[s]! *= keep;
          else if (data[o + OVER]! > 0)
            for (let s = cls; s < heights.length; s++) heightsAbove[s]! *= keep;
        }
      }
      heights[cls]! += h;
      if (split) {
        if (data[o + SHAPES]! > 0) heightsBelow[cls]! += h;
        else if (data[o + OVER]! > 0) heightsAbove[cls]! += h;
      }
      if (scar < 0.5) crest = crest * (1 - wiped) + c;
      const f = shows * data[o + FRESH]!;
      const near = r < 1 ? 1 : (BLANKET - r) / (BLANKET - 1);
      if (f > 0 || r < 1) fresh = fresh * (1 - near) + f * near;
      if (data[o + OVER]! > 0) freshAbove = freshAbove * (1 - near) + f * near;
      if (r < 1) centre = data[o + Z]!;
      if (r < 1.2) {
        const cz = data[o + Z]!;
        lean = (z - cz) * data[o + INVERSE]! * (cz < 0 ? -1 : 1);
      }
      const off = smoothstep(0, 0.08, Math.abs(r - 1.02));
      if (r >= 1.02) shore *= off;
      else shore = data[o + FLOODED]! > 0 ? off * smoothstep(0, 0.08, Math.abs(r - 0.92)) : off;
      if (r < 1.02) flood = data[o + FLOODED]! > 0 ? (r < 0.92 ? r - 2 : 0) : 2 - r;
    }
    const rays = shows * data[o + RAYS]!;
    if (rays > 0 && r > 1) {
      ejectaAt(data, o, ejecta, x, y, z, r);
      const thrown = rays * ejected.bright;
      if (thrown > fresh) fresh = thrown;
      if (thrown > freshAbove && data[o + OVER]! > 0) freshAbove = thrown;
      heights[cls]! += data[o + RIM]! * ejected.rough;
    }
  }
  let height = 0;
  let below = 0;
  let above = 0;
  for (let s = 0; s < heights.length; s++) {
    height += heights[s]!;
    below += heightsBelow[s]!;
    above += heightsAbove[s]!;
  }
  out.height = height;
  out.below = below;
  out.above = above;
  out.freshAbove = Math.min(1, freshAbove);
  out.crest = Math.max(-1, Math.min(1, crest));
  out.fresh = Math.min(1, fresh);
  out.pale = Math.max(-0.5, Math.min(1, pale));
  out.renewed = renewed;
  out.flood = flood;
  out.shore = shore;
  out.centre = centre;
  out.lean = lean;
}

/** km: a ring's height, as a low rim's. */
const depthOfRing = (rim: number): number => Math.min(0.5, rim);
