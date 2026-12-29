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
 * - `old`: long still and worn down to the edges of its folded beds (the Appalachians).
 */
export type BeltKind = 'collision' | 'coast' | 'old';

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

/** Half-widths before the crest and behind it, the spacing of the ranges, how long a range is, and how flat a plateau. */
const SHAPES: Record<
  BeltKind,
  { front: number; back: number; ranges: number; long: number; plateau: number }
> = {
  collision: { front: 240 * KM, back: 620 * KM, ranges: 165 * KM, long: 430 * KM, plateau: 1 },
  coast: { front: 190 * KM, back: 290 * KM, ranges: 135 * KM, long: 430 * KM, plateau: 0.55 },
  old: { front: 190 * KM, back: 200 * KM, ranges: 135 * KM, long: 520 * KM, plateau: 0 },
};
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
  /** …and with their ranges and spurs, as a map with pixels this wide (rad) can show them. */
  detailed(
    cells: BeltCells,
    pixel: number,
  ): (cell: number, x: number, y: number, z: number, out: BeltPlace) => void;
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
      const a = at - (i + lot(i, j, seed));
      const b = across / wide - (j + own);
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

/** Foothills run out this far past a belt's foot, as a share of its width, and are this high there, as one of its height. */
const HILLS = 0.7;
const HILLS_HIGH = 0.1;

/** A belt cut across: its height, 0 to 1, from −1 at the front's foot over 0 on the crest to 1 at the back's. */
function section(x: number, plateau: number, old: boolean): number {
  const out = 1 + HILLS - Math.abs(x);
  if (out <= 0) return 0;
  const hills = HILLS_HIGH * smoothstep(0, 1, out);
  if (out <= HILLS) return hills;
  return hills + (1 - HILLS_HIGH) * upland(x, plateau, old);
}

function upland(x: number, plateau: number, old: boolean): number {
  if (old) {
    const a = 1 - x * x;
    return a * (0.75 + 0.25 * a);
  }
  const a = 1 - Math.abs(x);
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
  /** How far to either side a belt can reach, rad. */
  const reaches = lines.map(({ kind, wide }) => {
    const { front, back } = SHAPES[kind];
    return Math.max(3.3 * front, 2.3 * back) * wide + 130 * KM;
  });

  const far = (at: number, x: number, y: number, z: number): number => {
    const dx = x - data[at]!;
    const dy = y - data[at + 1]!;
    const dz = z - data[at + 2]!;
    return dx * dx + dy * dy + dz * dz;
  };
  const nearestTo = (b: number, x: number, y: number, z: number): number => {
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

  // The belts at one place, added up as they are found.
  let any = false;
  let n1 = 0;
  let n2 = 0;
  let n3 = 0;
  let base = 0;
  let relief = 0;
  let strength = 0;
  let rising = 0;
  let old = 0;
  let plateau = 0;
  let volcano = 0;
  let foredeep = 0;
  let weights = 0;
  let cosine = 0;
  let sine = 0;
  let ranged = 0;
  let sharp = 0;
  let slopeX = 0;
  let slopeY = 0;
  let slopeZ = 0;
  let steep = 0;
  const clear = (): void => {
    any = false;
    base = relief = strength = rising = old = plateau = volcano = foredeep = 0;
    weights = cosine = sine = ranged = sharp = slopeX = slopeY = slopeZ = steep = 0;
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
    const along = (k - start + u) * step[b]!;

    if (!any) {
      any = true;
      n1 = wander1(x, y, z);
      n2 = wander2(x, y, z);
      n3 = wander3(x, y, z);
    }
    const line = lines[b]!;
    const { kind } = line;
    const shape = SHAPES[kind];
    const isOld = kind === 'old';
    // Broken up where it is weak, toward its ends.
    const much = Math.min(1, strong * (1 + (1 - strong) * (isOld ? 2.4 : 1.2) * (n1 + 0.7 * n2)));
    if (much <= 0) return;
    let shift = isOld ? (30 * n3 + 75 * n1 + 45 * n2) * KM : (80 * n3 + 60 * n1 + 40 * n2) * KM;
    if (!isOld) {
      // The front is a chain of arcs that meet in cusps.
      const arc = turns(along / (2300 * KM) + 0.185 * b + 0.1 * n3);
      shift += 95 * KM * (Math.sqrt(arc * arc + 0.03) - 0.6);
    }
    const d = off + shift;
    const wide =
      line.wide *
      (0.5 + 0.5 * Math.sqrt(much)) *
      Math.max(0.5, 1 + 0.7 * n3 + (isOld ? 0.6 : 0.3) * n1);
    const front = shape.front * wide;
    const inland = shape.plateau * smoothstep(0.55, 0.9, much + 0.1 * n1);
    const back = shape.back * wide * (kind === 'collision' ? mix(0.55, 1, inland) : 1);
    if (!isOld) {
      const sag = (d + 2 * front) / (0.75 * front);
      if (sag * sag < 9) foredeep = Math.max(foredeep, much * Math.exp(-sag * sag));
    }
    const span = d < 0 ? front : back * Math.max(0.4, 1 + 0.45 * n1 + 0.35 * n2);
    const at = d / span;
    const rise = section(at, inland, isOld);
    if (rise <= 0) return;
    const m = smoothstep(0, 0.22, rise) * much;
    const w = m * m;
    const high = line.high * (0.22 + 0.78 * much) * (0.95 + 0.4 * n1) * smoothstep(0, 0.35, much);
    // Little is left of an old one but its ridges.
    base = together(base, rise * high * (isOld ? 0.45 : 1));
    strength += m - strength * m;
    rising += (isOld ? 0.22 : 1) * m * (1 - rising);
    weights += w;
    if (isOld) old += w;
    const level =
      inland > 0 && at > 0
        ? inland * smoothstep(0.16, 0.34, at) * smoothstep(0.12, 0.32, 1 - at)
        : 0;
    plateau += w * level;
    if (pixel === 0) return;

    const sway = 60 * KM * n1;
    rangesAt(seed + Math.imul(b, 131), along + sway, d, shape.ranges, shape.long);
    let c = sum.cosine;
    let s = sum.sine;
    if (isOld) {
      // Hard beds stand up where the worn folds cut them: ridges are the level lines of a bent layer, in canoes and
      // zigzags where a fold dips.
      const bed =
        c * (0.5 + 0.25 * n1) + 0.55 * bedsAt(x + 0.7 * cx * d, y + 0.7 * cy * d, z) + 0.12 * n2;
      s = turns(bed) * -s * 0.5 * 2 * Math.PI;
      c = turns(bed + 0.25);
    }
    // Ranges weaken on the outer flanks, where spurs run on to the plain.
    const kept = isOld ? 1 : 1 - 0.62 * smoothstep(0.3, 0.75, Math.abs(at));
    const calm = isOld ? 0.55 : mix(1, 0.42, level);
    const own = calm * high * (isOld ? 0.6 : 0.42) * (0.3 + 0.7 * smoothstep(0, 0.5, rise));
    relief = together(relief, own * smoothstep(0, 0.35, m));
    cosine += w * c;
    sine += w * s;
    ranged += w * kept;
    sharp += w * (isOld ? 0 : 1) * smoothstep(3, 8, shape.ranges / pixel);
    // Downhill: by the belt's own shape and its ranges', with no look at a second place.
    const nearby = 0.03;
    const fall = ((section(at + nearby, inland, isOld) - rise) / (nearby * span)) * high;
    const often = (2 * Math.PI) / shape.ranges;
    const tilt = 2 * fall - kept * own * often * s;
    // Valleys seldom run straight across: they lean one way here and the other there.
    const lean = 1.3 * n2 * own * often;
    slopeX += w * (tilt * cx + lean * mix(data[i + 3]!, data[j + 3]!, u));
    slopeY += w * (tilt * cy + lean * mix(data[i + 4]!, data[j + 4]!, u));
    slopeZ += w * (tilt * cz + lean * mix(data[i + 5]!, data[j + 5]!, u));
    steep += w * own * often;

    if (kind === 'coast') {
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
          volcano = Math.max(
            volcano,
            Math.exp(-1.1 * r2) *
              (0.6 + 0.4 * own2) *
              much *
              smoothstep(0.8, 1.8, (2 * round) / pixel),
          );
      }
    }
  };

  const write = (out: BeltPlace): void => {
    const one = weights > 0 ? 1 / weights : 0;
    out.base = base;
    out.relief = relief;
    out.ridge = 0;
    out.hidden = relief;
    out.strength = strength;
    out.rising = Math.min(1, rising);
    out.old = old * one;
    out.plateau = plateau * one;
    out.volcano = volcano;
    out.foredeep = foredeep;
  };

  return {
    lie(x, y, z, out) {
      clear();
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
      for (let cell = 0; cell < nearest.length; cell++) {
        const p = nearest[cell]!;
        const [x, y, z] = [points.x[p]!, points.y[p]!, points.z[p]!];
        for (let b = 0; b < lines.length; b++) {
          let best = -1;
          let least = (reaches[b]! + around) ** 2;
          // Every fourth point first: the rest is a walk.
          for (let k = first[b]!; k < first[b + 1]!; k++) {
            const gap = Math.sqrt(far(k * LINE, x, y, z));
            if (gap * gap < least) {
              least = gap * gap;
              best = k;
            }
            // No nearer than this many points on.
            const skip = Math.floor((gap - Math.sqrt(least)) / (1.1 * LINE_STEP)) - 1;
            if (skip > 0) k += skip;
          }
          if (best >= 0) items.push(b, best);
        }
        starts[cell + 1] = items.length;
      }
      return { starts, items: Uint32Array.from(items) };
    },

    detailed({ starts, items }, pixel) {
      const shownA = smoothstep(1.8, 4.2, SPURS / pixel);
      const shownB = smoothstep(2, 4.6, BRANCHES / pixel);
      const sharpA = 0.85 * smoothstep(2.5, 7, SPURS / pixel);
      const sharpB = 0.85 * smoothstep(3, 7, BRANCHES / pixel);
      const shownRanges = smoothstep(1.6, 3.2, SHAPES.coast.ranges / pixel);
      return (cell, x, y, z, out) => {
        const end = starts[cell + 1]!;
        clear();
        for (let n = starts[cell]!; n < end; n += 2) add(items[n]!, items[n + 1]!, x, y, z, pixel);
        write(out);
        out.hidden = relief * (1 - shownRanges);
        if (weights <= 1e-6 || shownRanges === 0) return;
        const one = 1 / weights;
        const young = 1 - out.old;
        const by = 1 / Math.max(Math.sqrt(cosine * cosine + sine * sine), 0.35 * weights);
        const c = cosine * by;
        const kept = ranged * one;
        const r0 = roof(c, 0.9 * sharp * one);
        let r = r0;
        if (shownA > 0) {
          const usual = 0.5 * steep;
          let gx = slopeX;
          let gy = slopeY;
          let gz = slopeZ;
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
              const cross = -f * 0.6 * relief * weights * ((2 * Math.PI) / SPURS) * sum.sine;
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
        // Passes, where a range sags.
        out.ridge = shownRanges * r * (0.875 + 0.25 * n2);
      };
    },
  };
}
