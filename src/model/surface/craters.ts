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
/** No more than this many are drawn with rays, the largest: finer ones are specks, and slow. */
const MOST_RAYED = 250;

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
}

const STRIDE = 20;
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

/** How far past the rim a crater's own ejecta blanket and rays go, in radii. */
const BLANKET = 1.7;
const RAY_REACH = 7;

/** Rad: size classes by angular radius. */
const CLASSES = [0.35, 0.12, 0.035];

export function craterField(input: SurfaceInput, craters: readonly Crater[]): CraterField {
  const { radius, gravity } = input;
  const icy = isIcyBody(input);
  const oldest = oldestGround(input);
  const rayLife = Math.min(RAY_LIFE, RAY_SHARE * oldest);
  const rayed = new Set(craters.filter((c) => c.age < rayLife).slice(0, MOST_RAYED));
  const sorted = craters.slice().sort((a, b) => b.age - a.age);
  const data = new Float64Array(sorted.length * STRIDE);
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
    const reach = Math.min(Math.PI, angle * (rays > 0 ? RAY_REACH : scar > 0.5 ? 1.05 : BLANKET));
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
    // Its own, from its place, so that no other draw moves.
    data[o + PHASE] = (Math.abs(c.x * 7919 + c.y * 104729 + c.z * 1299709) % 1) * 2 * Math.PI;
    data[o + PEAK] = complex && !basin ? 0.35 * depth * kept * (1 - scar) : 0;
    data[o + PEAK_RING] = basin && !icy ? 0.25 * depth * kept : 0;
    data[o + FLOODED] = c.flooded ? 1 : 0;
    data[o + SHOWS] = 1 - 0.5 * old;
    addToCells(c, reach, k, cells, ids);
  });

  const starts = new Uint32Array(GRID_ROWS * GRID_COLUMNS + 1);
  for (const cell of cells) starts[cell + 1]!++;
  for (let k = 0; k < starts.length - 1; k++) starts[k + 1]! += starts[k]!;
  const fill = starts.slice();
  const items = new Uint32Array(ids.length);
  for (let k = 0; k < ids.length; k++) items[fill[cells[k]!]!++] = ids[k]!;
  return { count: sorted.length, starts, items, data };
}

/** Every cell a cap of this radius round the crater may touch: rows it spans, and columns by its width. */
function addToCells(c: Crater, reach: number, k: number, cells: number[], ids: number[]): void {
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

// ---- Stamping -------------------------------------------------------------------------------------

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
  /** Only from basins: under 0 in a flooded one, over 0 in a dry one, more so nearer the middle. */
  flood: number;
  /** −1 on the side of its crater towards the equator to 1 on the side towards the pole. */
  lean: number;
  /** In a crater, the sine of its centre's latitude, else 0. */
  centre: number;
}

export const createStamp = (): Stamp => ({
  height: 0,
  crest: 0,
  fresh: 0,
  pale: 0,
  renewed: Infinity,
  flood: 0,
  lean: 0,
  centre: 0,
});

/** km of relief by class of size; module-level so that a pixel allocates nothing. */
const heights = new Float64Array(CLASSES.length + 1);

/**
 * All of a field's craters at a place, oldest first, no older than `since` (years), into `out`. `wobble`,
 * about ±0.3, bends their outlines.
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
): void {
  const { starts, items, data } = field;
  // A plain loop: `fill` is a call out of the compiled code, slow for so few.
  for (let s = 0; s < heights.length; s++) heights[s] = 0;
  let crest = 0;
  let fresh = 0;
  let pale = 0;
  let renewed = Infinity;
  let flood = 0;
  let centre = 0;
  let lean = 0;
  const end = starts[cell + 1]!;
  for (let k = starts[cell]!; k < end; k++) {
    const o = items[k]! * STRIDE;
    const dot = x * data[o]! + y * data[o + 1]! + z * data[o + 2]!;
    if (dot <= data[o + REACH]!) continue;
    if (data[o + AGE]! > since) continue;
    const chord = Math.sqrt(Math.max(0, 2 - 2 * dot));
    const r = chord * data[o + INVERSE]! * (1 + 0.22 * wobble);
    const cls = data[o + CLASS]!;
    const scar = data[o + SCAR]!;

    // Beyond the blanket there are only rays.
    if (r < BLANKET) {
      // How much of the older ground it wiped out.
      const wiped = r < 1 ? 1 : r < 1.4 ? 1 - (r - 1) / 0.4 : 0;
      const depth = data[o + DEPTH]!;
      const rim = data[o + RIM]!;
      const floor = data[o + FLOOR]!;
      let h: number;
      let c: number;
      if (r < floor) {
        h = -depth;
        c = -1;
        const peak = data[o + PEAK]!;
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
      const ring = data[o + PEAK_RING]!;
      if (ring > 0) {
        // Rings at about half and √2 of the rim's width, as the Moon's peak-ring and ringed basins.
        const inner = (r - 0.5) / 0.05;
        const outer = (r - 1.41) / 0.07;
        if (inner > -2.5 && inner < 2.5) h += ring * Math.exp(-inner * inner);
        if (outer > -2.5 && outer < 2.5) h += 0.5 * rim * Math.exp(-outer * outer);
      }
      if (scar > 0) {
        const shows = data[o + SHOWS]! * scar;
        // A pale middle, ragged, then rings to the rim, fainter outward, each broken here and there.
        const patch = 1 - smoothstep(0.28, 0.42, r + 0.25 * wobble);
        let rings = 0;
        if (r > 0.3 && r < 1.02) {
          const n = data[o + RINGS]!;
          const wave = Math.cos(2 * Math.PI * n * r ** 0.85 + data[o + PHASE]!);
          const broken = Math.max(0, Math.min(1, 0.75 + 2.2 * wobble));
          // Narrow bright ridges with wide dark troughs between, as Valhalla's.
          rings = (Math.max(0, wave) ** 3 - 0.3) * broken * (1.25 - r) * 1.2;
        }
        h += depthOfRing(rim) * rings;
        const w = 1 - scar;
        crest = crest * (r < 1 ? w : 1) + 0.8 * rings * shows;
        const p = Math.max(patch, 1.5 * rings) * shows;
        pale = r < 0.42 ? pale * (1 - patch) + p : Math.abs(p) > Math.abs(pale) ? p : pale;
        if (scar > 0.5) c = 0;
        if (patch > 0.5) renewed = Math.min(renewed, data[o + AGE]!);
      } else {
        pale *= 1 - wiped;
        if (r < 1.12) renewed = data[o + AGE]!;
      }
      if (wiped > 0 && (scar < 0.5 || r < 0.42)) {
        const keep = 1 - wiped;
        for (let s = cls; s < heights.length; s++) heights[s]! *= keep;
      }
      heights[cls]! += h;
      if (scar < 0.5) crest = crest * (1 - wiped) + c;
      const f = data[o + FRESH]!;
      const near = r < 1 ? 1 : (BLANKET - r) / (BLANKET - 1);
      if (f > 0 || r < 1) fresh = fresh * (1 - near) + f * near;
      if (r < 1) centre = data[o + Z]!;
      if (r < 1.2) {
        const cz = data[o + Z]!;
        lean = (z - cz) * data[o + INVERSE]! * (cz < 0 ? -1 : 1);
      }
      if (r < 1.02) flood = data[o + FLOODED]! > 0 ? (r < 0.92 ? r - 2 : 0) : 2 - r;
    }
    const rays = data[o + RAYS]!;
    if (rays > 0 && r > 1) {
      const t = Math.max(0, 1 - (r - 1) / (RAY_REACH - 1));
      const most = rays * t * t;
      // A streak is 1 at most, and slow to work out.
      if (most > fresh) fresh = Math.max(fresh, most * rayAt(data, o, x, y, z));
    }
  }
  let height = 0;
  for (let s = 0; s < heights.length; s++) height += heights[s]!;
  out.height = height;
  out.crest = Math.max(-1, Math.min(1, crest));
  out.fresh = Math.min(1, fresh);
  out.pale = Math.max(-0.5, Math.min(1, pale));
  out.renewed = renewed;
  out.flood = flood;
  out.centre = centre;
  out.lean = lean;
}

/** km: a ring's height, as a low rim's. */
const depthOfRing = (rim: number): number => Math.min(0.5, rim);

/** 0 to 1: the rays of a young crater by direction round it. */
function rayAt(data: Float64Array, o: number, x: number, y: number, z: number): number {
  const cx = data[o]!;
  const cy = data[o + 1]!;
  const cz = data[o + 2]!;
  // Two directions across the centre's own: east and north, or any two at a pole.
  const across = Math.hypot(cx, cy) || 1e-12;
  const ex = -cy / across;
  const ey = cx / across;
  const east = x * ex + y * ey;
  const north = -x * cz * ey + y * cz * ex + z * (cx * ey - cy * ex);
  const angle = Math.atan2(north, east);
  const p = data[o + PHASE]!;
  const s =
    Math.sin(5 * angle + p) + Math.sin(8 * angle + 2.3 * p) + Math.sin(13 * angle + 3.1 * p);
  return s <= 0.3 ? 0.12 : Math.min(1, 0.12 + (s - 0.3) * 0.6);
}
