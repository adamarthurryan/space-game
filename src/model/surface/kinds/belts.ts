/**
 * Belts of mountains along the lines where plates have met (sprint 16d's mountains step). A belt has an order that even noise
 * lacks: a steep front and a long back or a high plateau, a few ranges along it that end, overlap and fork, and spurs
 * across the ranges, each running down whatever slope is there. Any place is worked out by itself, from the nearest
 * point of each line. Where the lines run, how high each belt stands and which way it faces are `crust.ts`'s; the
 * great valleys are `rivers.ts`'s.
 *
 * After the "folds and slope-steered spurs" of `planning/notes/blind-artist-16d/round-3-mountains/`. Sizes are in
 * radians, taken there on an Earth, so that a map shows them the same on any world: real spurs are 10 to 30 km apart,
 * under two pixels of the largest map, and stand here some four times too wide.
 */

import { fork, next, nextUint32, type Rng } from '../../../foundation/math/rng';
import type { Vec3 } from '../../../foundation/math/vec3';
import { createNoise, octavesOf } from '../noise';
import { smoothstep } from '../sphere';
import type { Scatter } from './rivers';

/**
 * - `collision`: two thick plates, neither of which will sink: wide, with a high, flat plateau behind (Tibet).
 * - `coast`: a plate dives under another's edge: narrower, with volcanoes a little behind its front (the Andes).
 * - `inner`: a range raised far behind the front of either, both its sides steep (the Rockies, the Tien Shan).
 * - `block`: country broken into short, tilted blocks with basins between (the Basin and Range).
 * - `scarp`: the raised edge of land that has parted: a great step toward the rift or the young sea, and a long slope
 *   inland (the Drakensberg, the Western Ghats, the shoulders of the East African rift).
 * - `old`: long still and worn down to the edges of its folded beds (the Appalachians).
 * - `table`: only the high ground under a wide zone of the others: broad, and drawn with the crust, not here.
 */
export type BeltKind = 'collision' | 'coast' | 'inner' | 'block' | 'scarp' | 'old' | 'table';

export interface BeltLine {
  kind: BeltKind;
  /** Along the belt, its steep front on the right. */
  points: readonly Vec3[];
  /** By point, 0 to 1: how much of a belt there is; nothing at either end. */
  strong: readonly number[];
  /** The mean height of its crest, in units of the world's relief. */
  high: number;
  /** Times the usual width. */
  wide: number;
}

/** Rad for a km on the Earth. */
const KM = 1 / 6371;
/** Rad between a line's points. */
export const LINE_STEP = 70 * KM;

interface Shape {
  /** Half-widths before the crest and behind it. */
  front: number;
  back: number;
  /** The spacing of the ranges, and how long one is. */
  ranges: number;
  long: number;
  /** How flat a plateau there is behind. */
  plateau: number;
  /** How high its ground stands without its ranges, and how far a crest stands over that, as shares of its height. */
  base: number;
  relief: number;
  /** How fast it rises, 0 to 1. */
  rising: number;
}

/**
 * Widths are the Earth's, as commonly given (general knowledge): the Himalaya and Tibet some 900 km across, the Andes 250 in
 * the north to 700; the Rockies and the Tien Shan 300 to 500 with their foothills; the Basin and Range 800; the
 * great escarpments fall within 50 to 150 km and slope back over 300 to 800; the Urals 150 to the Appalachians' 500.
 */
const SHAPES: Record<BeltKind, Shape> = {
  collision: shape(240, 620, 165, 430, 1, 1, 0.42, 1),
  coast: shape(190, 290, 135, 430, 0.55, 1, 0.42, 1),
  inner: shape(125, 145, 125, 480, 0, 0.8, 0.42, 1),
  block: shape(300, 300, 130, 300, 0, 0.3, 0.36, 0.6),
  scarp: shape(105, 400, 135, 430, 0, 0.9, 0.3, 0.55),
  old: shape(190, 200, 135, 520, 0, 0.45, 0.33, 0.22),
  table: shape(300, 300, 135, 430, 0, 1, 0, 0.35),
};
/** Lengths in km on an Earth. */
function shape(
  front: number,
  back: number,
  ranges: number,
  long: number,
  plateau: number,
  base: number,
  relief: number,
  rising: number,
): Shape {
  return {
    front: front * KM,
    back: back * KM,
    ranges: ranges * KM,
    long: long * KM,
    plateau,
    base,
    relief,
    rising,
  };
}
/** Rad between spurs, the greater and those that branch off them. */
const SPURS = 115 * KM;
const BRANCHES = 66 * KM;

/** One place's mountains; reused. */
export interface BeltPlace {
  /** The belts' own height without ranges and valleys, in units of the world's relief. */
  base: number;
  /** How far a crest stands over it, and a valley under it. */
  relief: number;
  /** −1 on a valley's floor to 1 on a crest. */
  ridge: number;
  /** How much of `relief` is too fine for the map: crests stand over a place by so much, and valleys lie under it. */
  hidden: number;
  /** 0 outside, to 1 well inside: how much of the ground here is a belt's. */
  strength: number;
  /** The same, less in old belts: how fast the ground rises. */
  rising: number;
  /** 0 young to 1 old. */
  old: number;
  /** 0 to 1: a high plateau, between its ranges. */
  plateau: number;
  /** 0 to 1: a volcano. */
  volcano: number;
  /** 0 to 1: the sunk plain before a young belt, which it fills with what washes off it. */
  foredeep: number;
  /** None of the rest is over 0. */
  none: boolean;
  /** The high ground under a wide zone of belts, in units of the world's relief, and how much of it is here, 0 to 1. */
  table: number;
  high: number;
  /** The way uphill, by spurs and ranges too: a vector along the ground, as long as it is steep: 1 on a high range's flank. */
  upX: number;
  upY: number;
  upZ: number;
}

export const createBeltPlace = (): BeltPlace => ({
  base: 0,
  relief: 0,
  ridge: 0,
  hidden: 0,
  strength: 0,
  rising: 0,
  old: 0,
  plateau: 0,
  volcano: 0,
  foredeep: 0,
  none: false,
  table: 0,
  high: 0,
  upX: 0,
  upY: 0,
  upZ: 0,
});

/** Which belts reach each cell of some points' grid, and the point of each belt's line nearest to it. */
export interface BeltCells {
  starts: Uint32Array;
  /** A belt, then a point of its line. */
  items: Uint32Array;
}

export interface Belts {
  /** The belts at a place, from all of them: only their broad shape. */
  lie(x: number, y: number, z: number, out: BeltPlace): void;
  cellsOf(points: Scatter): BeltCells;
  /**
   * …and with their ranges and spurs, as a map with pixels this wide (rad) can show them. `ox`, `oy` and `oz` are the place
   * before anything bent it, where noise is asked: along a row of a map it costs far less there (`octavesOf`). Mountains
   * that nowhere here reach `least` get no ranges or spurs, as under a deep sea.
   */
  detailed(
    cells: BeltCells,
    pixel: number,
  ): (
    cell: number,
    x: number,
    y: number,
    z: number,
    out: BeltPlace,
    ox?: number,
    oy?: number,
    oz?: number,
    least?: number,
  ) => void;
}

/** A whole number to a number from 0 to 1, well stirred (MurmurHash3's finaliser). */
function lot(a: number, b: number, seed: number): number {
  let h = Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca77) ^ seed;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 8) / 16777216;
}

/** The sine of so many turns, within 0.001: a map asks for some ten million. */
function turns(x: number): number {
  const a = x - Math.floor(x + 0.5);
  const y = 8 * a - 16 * a * Math.abs(a);
  return y + 0.225 * (y * Math.abs(y) - y);
}

/** Raised by plates that close today. */
const isYoung = (kind: BeltKind): boolean => kind === 'collision' || kind === 'coast';
const clamp = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** A cosine made a roof: a sharp crest and valley with straight slopes between, which catch the light. */
function roof(c: number, sharp: number): number {
  const a = Math.min(1, Math.abs(c));
  // The arc cosine, within 0.01.
  const r = 1 - Math.sqrt(1 - a + 1e-4) * (1.5707 + a * (-0.2121 + a * 0.0743)) * 0.63662;
  return mix(c, c < 0 ? -r : r, sharp);
}

/** Uneven points in rows of one latitude, each carrying waves: where the spurs come from. */
interface Waves {
  size: number;
  rows: number;
  first: Uint32Array;
  /** x, y, z and a lot for each. */
  points: Float32Array;
}

function wavesOf(rng: Rng, size: number): Waves {
  const rows = Math.floor(Math.PI / size);
  const first = new Uint32Array(rows + 1);
  for (let row = 0; row < rows; row++) {
    // By its shorter edge, so that no cell is narrower than `size` where a place's neighbours are looked for.
    const girth = Math.min(
      Math.sin((row * Math.PI) / rows),
      Math.sin(((row + 1) * Math.PI) / rows),
    );
    first[row + 1] = first[row]! + Math.max(1, Math.floor((2 * Math.PI * girth) / size));
  }
  const points = new Float32Array(4 * first[rows]!);
  for (let row = 0; row < rows; row++) {
    const n = first[row + 1]! - first[row]!;
    for (let k = 0; k < n; k++) {
      const down = ((row + next(rng)) / rows) * Math.PI;
      const along = ((k + next(rng)) / n) * 2 * Math.PI - Math.PI;
      points.set(
        [
          Math.sin(down) * Math.cos(along),
          Math.sin(down) * Math.sin(along),
          Math.cos(down),
          next(rng),
        ],
        4 * (first[row]! + k),
      );
    }
  }
  return { size, rows, first, points };
}

/** A cosine and a sine that several waves have been added up to; module-level, so that a place allocates nothing. */
const sum = { cosine: 0, sine: 0 };

/** Waves whose crests run along the slope: each of the nearest points has its own, across (dx, dy, dz). */
function spursAt(
  { size, rows, first, points }: Waves,
  x: number,
  y: number,
  z: number,
  /** Rad from the north pole and of longitude. */
  down: number,
  along: number,
  dx: number,
  dy: number,
  dz: number,
  apart: number,
): void {
  let cosine = 0;
  let sine = 0;
  let all = 0;
  const row = Math.floor((down / Math.PI) * rows);
  const inverse = 1 / (size * size);
  const often = 1 / apart;
  for (let j = Math.max(0, row - 1); j <= Math.min(rows - 1, row + 1); j++) {
    const start = first[j]!;
    const n = first[j + 1]! - start;
    const column = Math.floor((along / (2 * Math.PI) + 0.5) * n);
    const few = n < 3;
    for (let i = few ? 0 : column - 1; i <= (few ? n - 1 : column + 1); i++) {
      const at = 4 * (start + (i < 0 ? i + n : i >= n ? i - n : i));
      const ex = x - points[at]!;
      const ey = y - points[at + 1]!;
      const ez = z - points[at + 2]!;
      const near = 1 - (ex * ex + ey * ey + ez * ez) * inverse;
      if (near <= 0) continue;
      const own = points[at + 3]!;
      const w = near * near * near * near * (0.5 + own);
      const phase = (ex * dx + ey * dy + ez * dz) * often * (0.65 + 0.7 * own);
      cosine += w * turns(phase + 0.25);
      sine += w * turns(phase);
      all += w;
    }
  }
  const one = 1 / Math.max(Math.sqrt(cosine * cosine + sine * sine), 0.25 * all + 1e-6);
  sum.cosine = cosine * one;
  sum.sine = sine * one;
}

/** Ranges: waves across the belt in cells that are long along it, so that each ends somewhere, beside others. */
function rangesAt(seed: number, along: number, across: number, apart: number, long: number): void {
  const wide = 1.5 * apart;
  let cosine = 0;
  let sine = 0;
  let all = 0;
  const row = Math.floor(across / wide);
  for (let j = row - 1; j <= row + 1; j++) {
    const at = along / long + lot(j, 77, seed);
    const column = Math.floor(at);
    for (let i = column - 1; i <= column + 1; i++) {
      const own = lot(j, 5, seed + Math.imul(i, 7919));
      const b = across / wide - (j + own);
      if (b * b >= 1) continue;
      const a = at - (i + lot(i, j, seed));
      const near = 1 - a * a - b * b;
      if (near <= 0) continue;
      const w = near * near;
      // Each lies a little askew, and has its own spacing.
      const askew = (lot(i, j, seed + 17) - 0.5) * 0.1 * (long / apart);
      const phase = (b * 1.5 + askew * a) * (0.85 + 0.3 * lot(i, j, seed + 31)) + 0.45 * own;
      cosine += w * turns(phase + 0.25);
      sine += w * turns(phase);
      all += w;
    }
  }
  const one = 1 / Math.max(Math.sqrt(cosine * cosine + sine * sine), 0.25 * all + 1e-6);
  sum.cosine = cosine * one;
  sum.sine = sine * one;
}

/** Rad: foothills run out about this far past a belt's foot (150 km, as the Himalaya's and the Alps'), … */
const HILLS = 150 * KM;
/** …and half as far again at the most; a belt's edges stray by so much from its line, and its width by such a share. */
const MOST_HILLS = 1.5;
const MOST_SHIFT = 130 * KM;
const MOST_WIDE = 1.35;
/** Fronts' widths from its crest to where the sunk plain before a young belt has run out. */
const SAG_ENDS = 4.25;
/** How much of a belt there must be at a place for its ranges and spurs to be drawn there. */
const LEAST_HILLS = 0.04;
/** How high the foot is, as a share of the belt's height. */
const HILLS_HIGH = 0.13;

/** A belt cut across: its height, 0 to 1, from −1 at the front's foot over 0 on the crest to 1 at the back's. */
function section(x: number, kind: BeltKind, plateau: number, hilly: number): number {
  const a = 1 - Math.abs(x);
  // The foothills are lower the farther out, and end nowhere sharply.
  const out = 1 + a / hilly;
  if (out <= 0) return 0;
  const tail = out < 1 ? out * out * (1.5 - 0.5 * out) : 1;
  if (a <= 0) return HILLS_HIGH * tail;
  return HILLS_HIGH + (1 - HILLS_HIGH) * upland(x, a, kind, plateau);
}

function upland(x: number, a: number, kind: BeltKind, plateau: number): number {
  if (kind === 'old') {
    const b = 1 - x * x;
    return b * (0.75 + 0.25 * b);
  }
  if (kind === 'block' || kind === 'table') return smoothstep(0, 0.6, a);
  if (x < 0) return 0.4 * a + 0.6 * a * a * (3 - 2 * a);
  const slope = a * Math.sqrt(a);
  if (plateau === 0) return slope;
  const flat = smoothstep(0, 0.3, a) * (0.8 + 0.2 * (1 - smoothstep(0, 0.25, x)));
  return mix(slope, flat, plateau);
}

/** Two heights over one place: at least the higher, and more where both are high, so that no crossing is a hollow. */
const together = (a: number, b: number): number =>
  a <= 0 ? b : b <= 0 ? a : Math.cbrt(a * a * a + b * b * b);

/**
 * Points along a curve, evenly spaced, and eased until it bends no more tightly than its belt is wide: inside a tighter
 * bend the lines across it would meet, and leave a crease.
 */
export function eased(points: readonly Vec3[], strong: readonly number[], tightest: number) {
  const unit = (x: number, y: number, z: number): Vec3 => {
    const long = Math.sqrt(x * x + y * y + z * z);
    return { x: x / long, y: y / long, z: z / long };
  };
  const between = (a: Vec3, b: Vec3) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const spaced = (from: readonly Vec3[], much: readonly number[]) => {
    const run = [0];
    for (let k = 1; k < from.length; k++) run.push(run[k - 1]! + between(from[k - 1]!, from[k]!));
    const steps = Math.max(2, Math.round(run[run.length - 1]! / LINE_STEP));
    const out: Vec3[] = [];
    const own: number[] = [];
    let k = 1;
    for (let n = 0; n <= steps; n++) {
      const at = (n / steps) * run[run.length - 1]!;
      while (k < from.length - 1 && run[k]! < at) k++;
      const t = Math.min(1, (at - run[k - 1]!) / Math.max(1e-9, run[k]! - run[k - 1]!));
      const [a, b] = [from[k - 1]!, from[k]!];
      out.push(unit(mix(a.x, b.x, t), mix(a.y, b.y, t), mix(a.z, b.z, t)));
      own.push(mix(much[k - 1]!, much[k]!, t));
    }
    return { points: out, strong: own };
  };
  let line = spaced(points, strong);
  for (let round = 0; round < 60; round++) {
    let sharp = false;
    const p = line.points;
    for (let k = 1; k < p.length - 1; k++) {
      const [a, b, c] = [p[k - 1]!, p[k]!, p[k + 1]!];
      const bend = Math.hypot(a.x + c.x - 2 * b.x, a.y + c.y - 2 * b.y, a.z + c.z - 2 * b.z);
      sharp ||= bend > between(a, b) ** 2 / tightest;
    }
    if (!sharp && round >= 3) break;
    for (let pass = 0; pass < 6; pass++) {
      const old = line.points.slice();
      for (let k = 1; k < old.length - 1; k++) {
        const [a, b, c] = [old[k - 1]!, old[k]!, old[k + 1]!];
        line.points[k] = unit(a.x + 2 * b.x + c.x, a.y + 2 * b.y + c.y, a.z + 2 * b.z + c.z);
      }
    }
    line = spaced(line.points, line.strong);
  }
  return line;
}

/** A line's numbers by point: itself, the way along it and the way across it (to its left), and its strength. */
const LINE = 10;
/** Rad over which a high range's flank rises by a unit of height, as drawn: spurs of some 1.6 units, `SPURS` apart. */
const STEEP = SPURS / 6;

/** Cells looked at together for the lines near them. */
const RUN = 16;

/** null with no belts. */
export function beltsOf(rng: Rng, lines: readonly BeltLine[]): Belts | null {
  if (lines.length === 0) return null;
  const seed = nextUint32(fork(rng, 'lots'));
  const spurs = wavesOf(fork(rng, 'spurs'), 1.25 * SPURS);
  const branches = wavesOf(fork(rng, 'branches'), 1.3 * BRANCHES);
  // Edges wander by these, from continents' breadth down.
  const wander1 = octavesOf(createNoise(fork(rng, 'wander')), 1 / (620 * KM), 2);
  const wander2 = octavesOf(createNoise(fork(rng, 'wander-2')), 1 / (170 * KM), 1);
  const wander3 = octavesOf(createNoise(fork(rng, 'wander-3')), 1 / (900 * KM), 1);
  const bedsAt = octavesOf(createNoise(fork(rng, 'beds')), 1 / (260 * KM), 1);

  const first = new Uint32Array(lines.length + 1);
  lines.forEach(({ points }, b) => (first[b + 1] = first[b]! + points.length));
  const data = new Float64Array(LINE * first[lines.length]!);
  const step = new Float64Array(lines.length);
  lines.forEach(({ points, strong }, b) => {
    const n = points.length;
    points.forEach((p, k) => {
      const from = points[Math.max(0, k - 1)]!;
      const to = points[Math.min(n - 1, k + 1)]!;
      let [tx, ty, tz] = [to.x - from.x, to.y - from.y, to.z - from.z];
      const lean = tx * p.x + ty * p.y + tz * p.z;
      tx -= lean * p.x;
      ty -= lean * p.y;
      tz -= lean * p.z;
      const one = 1 / Math.sqrt(tx * tx + ty * ty + tz * tz);
      tx *= one;
      ty *= one;
      tz *= one;
      data.set(
        [
          p.x,
          p.y,
          p.z,
          tx,
          ty,
          tz,
          p.y * tz - p.z * ty,
          p.z * tx - p.x * tz,
          p.x * ty - p.y * tx,
          strong[k]!,
        ],
        LINE * (first[b]! + k),
      );
    });
    const [p, q] = [points[0]!, points[1]!];
    step[b] = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
  });
  /** How far before it and behind it a belt can reach, rad. */
  const reach = (half: number, { kind, wide }: BeltLine): number =>
    half * wide * MOST_WIDE * MOST_WIDE + (kind === 'table' ? 0 : MOST_HILLS * HILLS) + MOST_SHIFT;
  // The sunk plain before a young one lies farther out than its foothills.
  const fronts = lines.map((line) =>
    Math.max(
      reach(SHAPES[line.kind].front, line),
      isYoung(line.kind) ? 4 * SHAPES[line.kind].front * line.wide : 0,
    ),
  );
  const backs = lines.map((line) => reach(SHAPES[line.kind].back, line));
  const reaches = fronts.map((front, b) => Math.max(front, backs[b]!));

  // By line, a cap that holds all it reaches: its middle and the chord to its edge.
  const caps = lines.map(({ points }, b) => {
    let [x, y, z] = [0, 0, 0];
    for (const p of points) {
      x += p.x;
      y += p.y;
      z += p.z;
    }
    const one = 1 / Math.max(1e-9, Math.hypot(x, y, z));
    const at = { x: x * one, y: y * one, z: z * one };
    const out = points.map((p) => Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z));
    return { ...at, reach: Math.max(...out) + reaches[b]! + LINE_STEP };
  });
  const near = (b: number, x: number, y: number, z: number, more: number): boolean => {
    const cap = caps[b]!;
    const dx = x - cap.x;
    const dy = y - cap.y;
    const dz = z - cap.z;
    return dx * dx + dy * dy + dz * dz < (cap.reach + more) ** 2;
  };

  const far = (at: number, x: number, y: number, z: number): number => {
    const dx = x - data[at]!;
    const dy = y - data[at + 1]!;
    const dz = z - data[at + 2]!;
    return dx * dx + dy * dy + dz * dz;
  };
  const nearestTo = (b: number, x: number, y: number, z: number): number => {
    if (!near(b, x, y, z, 0)) return -1;
    let best = 0;
    let least = 9;
    for (let k = first[b]!; k < first[b + 1]!; k++) {
      const d = far(k * LINE, x, y, z);
      if (d < least) {
        least = d;
        best = k;
      }
    }
    return least <= (reaches[b]! + LINE_STEP) ** 2 ? best : -1;
  };

  /** The point of a line nearest to a place, or −1 where none is within `limit`; `guess` is one that may well be it. */
  const pointNearest = (
    b: number,
    x: number,
    y: number,
    z: number,
    limit: number,
    guess: number,
  ): number => {
    let least = limit;
    let best = -1;
    const start = Math.sqrt(far(guess * LINE, x, y, z));
    if (start < least) {
      least = start;
      best = guess;
    }
    for (let k = first[b]!; k < first[b + 1]!; k++) {
      const gap = Math.sqrt(far(k * LINE, x, y, z));
      if (gap < least || (gap === least && k < best)) {
        least = gap;
        best = k;
      }
      // No nearer than this many points on.
      const skip = Math.floor((gap - least) / (1.1 * LINE_STEP)) - 1;
      if (skip > 0) k += skip;
    }
    return best;
  };

  // The belts at one place, added up as they are found: in fields of one object, as a number in a variable that functions
  // share is a new thing in memory each time it changes, some fifty million times a map.
  let any = false;
  const total = {
    wx: 0.5,
    wy: 0.5,
    wz: 0.5,
    n1: 0.5,
    n2: 0.5,
    n3: 0.5,
    base: 0.5,
    relief: 0.5,
    strength: 0.5,
    rising: 0.5,
    old: 0.5,
    plateau: 0.5,
    volcano: 0.5,
    foredeep: 0.5,
    table: 0.5,
    tabled: 0.5,
    weights: 0.5,
    cosine: 0.5,
    sine: 0.5,
    ranged: 0.5,
    sharp: 0.5,
    slopeX: 0.5,
    slopeY: 0.5,
    slopeZ: 0.5,
    steep: 0.5,
  };
  const clear = (): void => {
    any = false;
    total.base = 0;
    total.relief = 0;
    total.strength = 0;
    total.rising = 0;
    total.old = 0;
    total.plateau = 0;
    total.volcano = 0;
    total.foredeep = 0;
    total.table = 0;
    total.tabled = 0;
    total.weights = 0;
    total.cosine = 0;
    total.sine = 0;
    total.ranged = 0;
    total.sharp = 0;
    total.slopeX = 0;
    total.slopeY = 0;
    total.slopeZ = 0;
    total.steep = 0;
  };

  /** One belt, whose line's nearest point is about `from`; `pixel` 0 for its broad shape alone. */
  const add = (b: number, from: number, x: number, y: number, z: number, pixel: number): void => {
    const start = first[b]!;
    const end = first[b + 1]! - 1;
    let k = from;
    let here = far(k * LINE, x, y, z);
    for (;;) {
      const after = k < end ? far((k + 1) * LINE, x, y, z) : 9;
      const before = k > start ? far((k - 1) * LINE, x, y, z) : 9;
      if (after < here && after <= before) {
        k++;
        here = after;
      } else if (before < here) {
        k--;
        here = before;
      } else break;
    }
    if (here > reaches[b]! ** 2) return;
    // Between two points, where the way along it, taken from one to the other, is square to the way here: with no
    // jump from one stretch to the next.
    let i = k * LINE;
    const ahead =
      (x - data[i]!) * data[i + 3]! +
      (y - data[i + 1]!) * data[i + 4]! +
      (z - data[i + 2]!) * data[i + 5]!;
    if ((ahead < 0 && k > start) || k === end) {
      k--;
      i -= LINE;
    }
    const j = i + LINE;
    const g0 =
      (x - data[i]!) * data[i + 3]! +
      (y - data[i + 1]!) * data[i + 4]! +
      (z - data[i + 2]!) * data[i + 5]!;
    const g1 =
      (x - data[j]!) * data[j + 3]! +
      (y - data[j + 1]!) * data[j + 4]! +
      (z - data[j + 2]!) * data[j + 5]!;
    const t = Math.abs(g0 - g1) > 1e-9 ? g0 / (g0 - g1) : 0;
    // Past either end there is none of it.
    if (t < 0 && k === start) return;
    if (t > 1 && k === end - 1) return;
    const u = t < 0 ? 0 : t > 1 ? 1 : t;
    const strong = mix(data[i + 9]!, data[j + 9]!, u);
    if (strong <= 0) return;
    const cx = mix(data[i + 6]!, data[j + 6]!, u);
    const cy = mix(data[i + 7]!, data[j + 7]!, u);
    const cz = mix(data[i + 8]!, data[j + 8]!, u);
    const off =
      (x - mix(data[i]!, data[j]!, u)) * cx +
      (y - mix(data[i + 1]!, data[j + 1]!, u)) * cy +
      (z - mix(data[i + 2]!, data[j + 2]!, u)) * cz;
    if (off < -fronts[b]! || off > backs[b]!) return;
    const line = lines[b]!;
    const { kind } = line;
    const shape = SHAPES[kind];
    const isOld = kind === 'old';
    const young = isYoung(kind);
    // Narrower where it is weak: past the most it can reach here there is no need to ask how it strays.
    const most = Math.min(1, strong * (1 + (1 - strong) * (isOld ? 2.4 : 1.2) * 2.5));
    const girth = line.wide * (0.5 + 0.5 * Math.sqrt(most)) * MOST_WIDE;
    const outer = MOST_SHIFT + (kind === 'table' ? 0 : MOST_HILLS * HILLS);
    if (off > 0) {
      if (off > shape.back * girth * MOST_WIDE + outer) return;
    } else if (
      -off > shape.front * girth * MOST_WIDE + outer &&
      (!young || -off > SAG_ENDS * shape.front * girth + MOST_SHIFT)
    )
      return;
    const along = (k - start + u) * step[b]!;

    if (!any) {
      any = true;
      total.n1 = wander1(total.wx, total.wy, total.wz);
      total.n2 = wander2(total.wx, total.wy, total.wz);
      total.n3 = wander3(total.wx, total.wy, total.wz);
    }
    // Broken up where it is weak, toward its ends.
    let much = Math.min(
      1,
      strong * (1 + (1 - strong) * (isOld ? 2.4 : 1.2) * (total.n1 + 0.7 * total.n2)),
    );
    // Broken country has no edge of its own: plains reach in among its ranges.
    if (kind === 'block')
      much *= smoothstep(-0.45, 0.25, total.n1 + 0.9 * total.n2 + 0.25 * strong);
    if (much <= 0) return;
    let shift = !young
      ? (30 * total.n3 + 75 * total.n1 + 45 * total.n2) * KM
      : (80 * total.n3 + 60 * total.n1 + 40 * total.n2) * KM;
    if (young) {
      // The front is a chain of arcs that meet in cusps.
      const arc = turns(along / (2300 * KM) + 0.185 * b + 0.1 * total.n3);
      shift += 95 * KM * (Math.sqrt(arc * arc + 0.03) - 0.6);
    }
    const d = off + Math.max(-MOST_SHIFT, Math.min(MOST_SHIFT, shift));
    const wide =
      line.wide *
      (0.5 + 0.5 * Math.sqrt(much)) *
      Math.max(0.5, Math.min(MOST_WIDE, 1 + 0.7 * total.n3 + (young ? 0.3 : 0.6) * total.n1));
    const front =
      shape.front *
      wide *
      Math.max(0.55, Math.min(MOST_WIDE, 1 + 0.25 * total.n1 + 0.2 * total.n2));
    const inland = shape.plateau * smoothstep(0.55, 0.9, much + 0.1 * total.n1);
    const back = shape.back * wide * (kind === 'collision' ? mix(0.55, 1, inland) : 1);
    if (young) {
      const deep = shape.front * wide;
      const sag = (d + 2 * deep) / (0.75 * deep);
      // Deep here and shallow there.
      if (sag * sag < 9)
        total.foredeep = Math.max(
          total.foredeep,
          much * Math.exp(-sag * sag) * clamp(0.75 + 1.1 * total.n1 + 0.8 * total.n3),
        );
    }
    const span =
      d < 0
        ? front
        : back * Math.max(0.4, Math.min(MOST_WIDE, 1 + 0.45 * total.n1 + 0.35 * total.n2));
    const at = d / span;
    const hills =
      kind === 'table'
        ? 0.01
        : Math.max(0.3, Math.min(MOST_HILLS, 1 + 0.8 * total.n1 + 1.1 * total.n2));
    // Past the last of its foothills, as nearly half of what is asked for is.
    if (Math.abs(d) >= span + hills * HILLS) return;
    const hilly = (hills * HILLS) / span;
    const rise = section(at, kind, inland, hilly);
    if (rise <= 0) return;
    if (kind === 'table') {
      total.table = together(total.table, rise * line.high * much);
      total.tabled = Math.max(total.tabled, rise * much);
      return;
    }
    const m = smoothstep(0, 0.4, rise) * much;
    const w = m * m;
    const high =
      line.high * (0.22 + 0.78 * much) * (0.95 + 0.4 * total.n1) * smoothstep(0, 0.35, much);
    total.base = together(total.base, rise * high * shape.base);
    // The slope behind a scarp is only high ground.
    const rough = kind === 'scarp' && at > 0 ? 1 - smoothstep(0, 0.5, at) : 1;
    total.strength += rough * m * (1 - total.strength);
    total.rising += shape.rising * m * (1 - total.rising);
    total.weights += w;
    if (isOld) total.old += w;
    const level =
      inland > 0 && at > 0
        ? inland * smoothstep(0.16, 0.34, at) * smoothstep(0.12, 0.32, 1 - at)
        : 0;
    total.plateau += w * level;
    if (pixel === 0) return;

    const calm = kind === 'scarp' && at > 0 ? 1 - smoothstep(0, 0.5, at) : mix(1, 0.42, level);
    // Lower and lower through the foothills, to nothing on the plain.
    const own = calm * high * shape.relief * (0.2 + 0.8 * smoothstep(0, 0.55, rise));
    total.relief = together(total.relief, own * smoothstep(0, 0.4, m));
    // The outermost hills are too low for any of the rest to be seen on them.
    if (m < LEAST_HILLS) return;

    const sway = 60 * KM * total.n1;
    let c = 0;
    let s = 0;
    // The edge of a tableland has no ranges, only spurs down its step.
    if (kind !== 'scarp') {
      rangesAt(seed + Math.imul(b, 131), along + sway, d, shape.ranges, shape.long);
      c = sum.cosine;
      s = sum.sine;
    }
    if (isOld) {
      // Hard beds stand up where the worn folds cut them: ridges are the level lines of a bent layer, in canoes and
      // zigzags where a fold dips.
      const bed =
        c * (0.5 + 0.25 * total.n1) +
        0.55 * bedsAt(x + 0.7 * cx * d, y + 0.7 * cy * d, z) +
        0.12 * total.n2;
      s = turns(bed) * -s * 0.5 * 2 * Math.PI;
      c = turns(bed + 0.25);
    }
    // Ranges weaken on the outer flanks, where spurs run on to the plain.
    const kept =
      kind === 'scarp'
        ? 0
        : isOld || kind === 'block'
          ? // Strong here and nearly gone there, or many alike would lie side by side like a comb.
            clamp(0.62 + 0.8 * total.n1 + 0.9 * total.n2)
          : 1 - 0.6 * smoothstep(0.35, 0.8, Math.abs(at));
    total.cosine += w * c;
    total.sine += w * s;
    total.ranged += w * kept;
    total.sharp += w * (isOld ? 0 : 1) * smoothstep(3, 8, shape.ranges / pixel);
    // Downhill: by the belt's own shape and its ranges', with no look at a second place.
    const nearby = 0.03;
    // The crest is level: the slope of one side would else turn into the other's at one stroke, and spurs with it.
    const edge = smoothstep(0, 0.15, Math.abs(at));
    const fall =
      edge *
      ((section(at + nearby, kind, inland, hilly) - rise) / (nearby * span)) *
      high *
      shape.base;
    const often = (2 * Math.PI) / shape.ranges;
    const tilt = 2 * fall - kept * own * often * s;
    // Valleys seldom run straight across: they lean one way here and the other there.
    const lean = 1.3 * total.n2 * own * often;
    total.slopeX += w * (tilt * cx + lean * mix(data[i + 3]!, data[j + 3]!, u));
    total.slopeY += w * (tilt * cy + lean * mix(data[i + 4]!, data[j + 4]!, u));
    total.slopeZ += w * (tilt * cz + lean * mix(data[i + 5]!, data[j + 5]!, u));
    total.steep += w * own * often;

    // Volcanoes stand no farther from their line than this.
    if (kind === 'coast' && Math.abs(d - 0.4 * back) < 145 * KM) {
      // Where the diving plate is deep enough to melt what lies over it: here and there, well apart.
      const each = along / (230 * KM);
      const about = Math.floor(each);
      for (let q = about - 1; q <= about + 1; q++) {
        const own1 = lot(q, b, seed + 99);
        if (own1 < 0.22) continue;
        const own2 = lot(q, b, seed + 100);
        const own3 = lot(q, b, seed + 101);
        const a = (each - (q + 0.2 + 0.6 * own2)) * 230 * KM;
        const e = d - 0.4 * back - (own3 - 0.5) * 60 * KM;
        const round = (32 + 18 * own1) * KM;
        const r2 = (a * a + e * e) / (round * round);
        if (r2 < 5)
          total.volcano = Math.max(
            total.volcano,
            Math.exp(-1.1 * r2) *
              (0.6 + 0.4 * own2) *
              much *
              smoothstep(0.8, 1.8, (2 * round) / pixel),
          );
      }
    }
  };

  const write = (out: BeltPlace): void => {
    const one = total.weights > 0 ? 1 / total.weights : 0;
    out.base = total.base;
    out.relief = total.relief;
    out.ridge = 0;
    out.hidden = total.relief;
    out.strength = total.strength;
    out.rising = Math.min(1, total.rising);
    out.old = total.old * one;
    out.plateau = total.plateau * one;
    out.volcano = total.volcano;
    out.foredeep = total.foredeep;
    out.table = total.table;
    out.high = total.tabled;
    out.upX = out.upY = out.upZ = 0;
  };

  return {
    lie(x, y, z, out) {
      clear();
      total.wx = x;
      total.wy = y;
      total.wz = z;
      for (let b = 0; b < lines.length; b++) {
        const k = nearestTo(b, x, y, z);
        if (k >= 0) add(b, k, x, y, z, 0);
      }
      write(out);
    },

    cellsOf(points) {
      const { nearest, spacing } = points;
      const starts = new Uint32Array(nearest.length + 1);
      const items: number[] = [];
      // By the lines' own cells first, so that ground far from all of them costs next to nothing.
      const around = spacing + LINE_STEP;
      let about: number[] = [];
      // The point nearest to the last cell looked at, by line: mostly the next one's too.
      const guesses = first.slice(0, lines.length);
      for (let cell = 0; cell < nearest.length; cell++) {
        const p = nearest[cell]!;
        const x = points.x[p]!;
        const y = points.y[p]!;
        const z = points.z[p]!;
        if (cell % RUN === 0) {
          // The lines that come near any of the next few cells, which lie side by side.
          let wide = 0;
          for (let c = cell; c < Math.min(cell + RUN, nearest.length); c++) {
            const q = nearest[c]!;
            wide = Math.max(wide, Math.hypot(points.x[q]! - x, points.y[q]! - y, points.z[q]! - z));
          }
          about = [];
          for (let b = 0; b < lines.length; b++) {
            if (lines[b]!.kind === 'table' || !near(b, x, y, z, around + wide)) continue;
            const best = pointNearest(b, x, y, z, reaches[b]! + around + wide, guesses[b]!);
            if (best < 0) continue;
            guesses[b] = best;
            about.push(b);
          }
        }
        for (const b of about) {
          if (!near(b, x, y, z, around)) continue;
          const best = pointNearest(b, x, y, z, reaches[b]! + around, guesses[b]!);
          const last = first[b + 1]! - 1;
          if (best < 0) continue;
          guesses[b] = best;
          // Wholly past an end, where there is none of it.
          if (best === first[b] || best === last) {
            const i = best * LINE;
            const ahead =
              (x - data[i]!) * data[i + 3]! +
              (y - data[i + 1]!) * data[i + 4]! +
              (z - data[i + 2]!) * data[i + 5]!;
            if (best === last ? ahead > around : ahead < -around) continue;
          }
          items.push(b, best);
        }
        starts[cell + 1] = items.length;
      }
      return { starts, items: new Uint32Array(items) };
    },

    detailed({ starts, items }, pixel) {
      const shownA = smoothstep(1.8, 4.2, SPURS / pixel);
      const shownB = smoothstep(2, 4.6, BRANCHES / pixel);
      const sharpA = 0.85 * smoothstep(2.5, 7, SPURS / pixel);
      const sharpB = 0.85 * smoothstep(3, 7, BRANCHES / pixel);
      const shownRanges = smoothstep(1.6, 3.2, SHAPES.coast.ranges / pixel);
      return (cell, x, y, z, out, ox = x, oy = y, oz = z, least = -Infinity) => {
        const end = starts[cell + 1]!;
        // Most of a world, where the last place was as bare.
        if (starts[cell] === end && out.none) return;
        clear();
        total.wx = ox;
        total.wy = oy;
        total.wz = oz;
        for (let n = starts[cell]!; n < end; n += 2) add(items[n]!, items[n + 1]!, x, y, z, pixel);
        write(out);
        out.none = total.weights === 0 && total.foredeep === 0;
        out.hidden = total.relief * (1 - shownRanges);
        // Smooth slopes and the last of the foothills have nothing to show, and are much of the ground here.
        if (total.weights <= 1e-6 || shownRanges === 0 || total.relief < 0.015) return;
        if (total.base + 1.25 * total.relief + 1.8 * total.volcano < least) return;
        const one = 1 / total.weights;
        const young = 1 - out.old;
        const by =
          1 /
          Math.max(
            Math.sqrt(total.cosine * total.cosine + total.sine * total.sine),
            0.35 * total.weights,
          );
        const c = total.cosine * by;
        const kept = total.ranged * one;
        const r0 = roof(c, 0.9 * total.sharp * one);
        let r = r0;
        let gx = total.slopeX;
        let gy = total.slopeY;
        let gz = total.slopeZ;
        if (shownA > 0) {
          const usual = 0.5 * total.steep;
          let g = Math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-12;
          // Spurs hang from the crests: none where the ground is level, for there "downhill" turns about, and what
          // is drawn by it would show the turn as a crack.
          const f = shownA * smoothstep(0.25, 0.9, g / usual) * (1 - 0.25 * out.old);
          r = r0 * kept * mix(1, 0.62, f);
          if (f > 0) {
            const down = Math.acos(z > 1 ? 1 : z < -1 ? -1 : z);
            const longitude = Math.atan2(y, x);
            const dx = (y * gz - z * gy) / g;
            const dy = (z * gx - x * gz) / g;
            const dz = (x * gy - y * gx) / g;
            spursAt(spurs, x, y, z, down, longitude, dx, dy, dz, SPURS);
            r += f * mix(0.62, 0.25, out.old) * roof(sum.cosine, young * sharpA);
            if (shownB > 0) {
              const cross =
                -f * 0.6 * total.relief * total.weights * ((2 * Math.PI) / SPURS) * sum.sine;
              gx += cross * dx;
              gy += cross * dy;
              gz += cross * dz;
              g = Math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-12;
              const h = shownB * smoothstep(0.25, 0.9, g / usual) * (1 - 0.35 * out.old);
              if (h > 0) {
                spursAt(
                  branches,
                  x,
                  y,
                  z,
                  down,
                  longitude,
                  (y * gz - z * gy) / g,
                  (z * gx - x * gz) / g,
                  (x * gy - y * gx) / g,
                  BRANCHES,
                );
                r =
                  r * mix(1, 0.85, h) +
                  h * mix(0.42, 0.18, out.old) * roof(sum.cosine, young * sharpB);
              }
            }
          }
        }
        const long = one * STEEP;
        out.upX = gx * long;
        out.upY = gy * long;
        out.upZ = gz * long;
        // Passes, where a range sags.
        out.ridge =
          shownRanges * smoothstep(0.015, 0.08, total.relief) * r * (0.875 + 0.25 * total.n2);
      };
    },
  };
}
