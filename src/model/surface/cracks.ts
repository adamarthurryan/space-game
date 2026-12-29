/**
 * Cracks in a shell of ice, one by one (sprint 16d's step 8): long lines that cross each other in sets, as Europa's
 * and Enceladus's do. A tide pulls the shell one way for an age, and as the shell slips round over its ocean, another:
 * so the lines of one age run together, and cut across those of the ages before. Here each age has an axis of its
 * own, and its lines run round that at an angle. Drawn oldest first.
 */

import { next, range, type Rng } from '../../foundation/math/rng';
import type { Vec3 } from '../../foundation/math/vec3';
import { gridOf } from './craters';
import { smoothstep } from './sphere';

export interface CrackSet {
  count: number;
  /** Rad, the least and the greatest length: most are near the least. */
  long: readonly [number, number];
  /** Rad, half the width of one, least and greatest, most near the least. */
  half: readonly [number, number];
  /** What the caller draws it as. */
  kind: number;
  /** The share of them in scallops: each arc opened by one tide, from one cusp to the next (Hoppa et al. 1999). */
  scalloped?: number;
  /** How far each strays from its set's course, rad. */
  strays?: number;
  /** Rad: how far its course turns to and fro along the way, as the ice's weak places lead it; 0 for a smooth curve. */
  wanders?: number;
  /** The share of them that end where they meet one of their own age: a crack can't cross one that stands open. */
  stops?: number;
  /** How much of its width a line loses where it is weakest, 0 to 1. */
  uneven?: number;
}

/** A line laid by hand, by its points. */
export interface CrackLine {
  points: readonly Vec3[];
  half: number;
  kind: number;
}

export interface Cracks {
  count: number;
  kinds: Uint8Array;
  /** By crack: 0 for the oldest to 1 for the newest. */
  young: Float64Array;
  /** By crack, a number of its own, 0 to 1. */
  lots: Float64Array;
  /**
   * Calls `visit` for each crack near a direction, oldest first: which, how far off its middle (in half widths, by side),
   * how much of its width it has there, tapering to its ends, 0 to 1, and its half width, rad.
   */
  near(cell: number, x: number, y: number, z: number, visit: Visit): void;
}
export type Visit = (crack: number, off: number, open: number, half: number) => void;

/** How many half widths from a crack's middle, as it is drawn, it is still looked for. */
export const CRACK_REACH = 4;
/** The same for one drawn at the finest width, and so fainter. */
const DRAWN_REACH = 2.5;
/** Of the finest width drawn, how much of it a crack must have to show at all. */
const FAINTEST = 0.06;
/** Rad: the straight pieces a line is made of. */
const PIECE = 0.03;
/** How much of a turn is left a piece on: a line keeps its course for some five of them. */
const KEPT = 0.8;
/** Half width over length, at the most, for lines that swell and thin: wider, they would look like leaves. */
const SLIM = 0.012;
/** Fewer pieces than this are no line. */
const STUB = 3;
/** Pieces to an arc of a scalloped line, and rad along one. */
const ARC_PIECES = 6;

const unit = (x: number, y: number, z: number): Vec3 => {
  const one = 1 / Math.sqrt(x * x + y * y + z * z);
  return { x: x * one, y: y * one, z: z * one };
};
const anywhere = (rng: Rng): Vec3 => {
  const z = range(rng, -1, 1);
  const a = range(rng, -Math.PI, Math.PI);
  const c = Math.sqrt(1 - z * z);
  return { x: c * Math.cos(a), y: c * Math.sin(a), z };
};

/** One line's points: a walk round its age's axis. */
function walk(rng: Rng, axis: Vec3, slant: number, set: CrackSet): Vec3[] {
  const { long, strays = 0.3, scalloped = 0, wanders = 0 } = set;
  let p = anywhere(rng);
  // Round the axis itself there is no course to keep.
  for (let k = 0; k < 6 && Math.abs(p.x * axis.x + p.y * axis.y + p.z * axis.z) > 0.78; k++)
    p = anywhere(rng);
  const length = long[0] * (long[1] / long[0]) ** (next(rng) ** 1.8);
  const arcs = next(rng) < scalloped;
  const arc = range(rng, 0.07, 0.13);
  const piece = arcs ? arc / ARC_PIECES : PIECE;
  const steps = Math.max(2, Math.round(length / piece));
  const own = slant + range(rng, -strays, strays) + (next(rng) < 0.5 ? Math.PI : 0);
  let bends = 0;
  let turns = range(rng, -0.4, 0.4);
  const side = next(rng) < 0.5 ? -1 : 1;
  let veer = 0;
  const out: Vec3[] = [];
  for (let k = 0; k <= steps; k++) {
    // Near the axis a course round it would wind up into a coil.
    if (k > 1 && Math.abs(p.x * axis.x + p.y * axis.y + p.z * axis.z) > 0.9) break;
    // East round the axis, and towards it.
    const e = unit(
      axis.y * p.z - axis.z * p.y,
      axis.z * p.x - axis.x * p.z,
      axis.x * p.y - axis.y * p.x,
    );
    const n = { x: p.y * e.z - p.z * e.y, y: p.z * e.x - p.x * e.z, z: p.x * e.y - p.y * e.x };
    if (wanders > 0) veer = KEPT * veer + range(rng, -wanders, wanders);
    const c = Math.cos(own + bends + veer);
    const s = Math.sin(own + bends + veer);
    const [dx, dy, dz] = [c * e.x + s * n.x, c * e.y + s * n.y, c * e.z + s * n.z];
    if (arcs) {
      const bow = side * 0.28 * arc * Math.sin((Math.PI * (k % ARC_PIECES)) / ARC_PIECES);
      out.push(
        unit(
          p.x + bow * (c * n.x - s * e.x),
          p.y + bow * (c * n.y - s * e.y),
          p.z + bow * (c * n.z - s * e.z),
        ),
      );
    } else out.push(p);
    p = unit(p.x + piece * dx, p.y + piece * dy, p.z + piece * dz);
    turns += range(rng, -0.35, 0.35) * Math.sqrt(piece);
    turns *= 0.97;
    bends += turns * piece * 2;
  }
  return out;
}

/** Where the pieces of one age's lines lie, to find those near a place. */
class Laid {
  private readonly at = new Map<number, Vec3[]>();
  private static cell(p: Vec3, dx = 0, dy = 0, dz = 0): number {
    const of = (v: number) => Math.floor((v + 1) / (1.05 * PIECE)) + 1;
    return ((of(p.x) + dx) * 128 + of(p.y) + dy) * 128 + of(p.z) + dz;
  }

  add(points: readonly Vec3[]): void {
    for (let k = 1; k < points.length; k++) {
      const [a, b] = [points[k - 1]!, points[k]!];
      const cell = Laid.cell({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
      const there = this.at.get(cell);
      if (there) there.push(a, b);
      else this.at.set(cell, [a, b]);
    }
  }

  /** Whether one of them crosses the piece from `a` to `b`. */
  crosses(a: Vec3, b: Vec3): boolean {
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          const there = this.at.get(Laid.cell(middle, dx, dy, dz));
          if (!there) continue;
          for (let k = 0; k < there.length; k += 2) {
            const [c, d] = [there[k]!, there[k + 1]!];
            if (turnOf(a, b, c) * turnOf(a, b, d) < 0 && turnOf(c, d, a) * turnOf(c, d, b) < 0)
              return true;
          }
        }
    return false;
  }
}
/** Which side of the way from `a` to `b` a place lies on, by its sign. */
const turnOf = (a: Vec3, b: Vec3, p: Vec3): number =>
  (a.y * b.z - a.z * b.y) * p.x + (a.z * b.x - a.x * b.z) * p.y + (a.x * b.y - a.y * b.x) * p.z;

const lengthOf = (points: readonly Vec3[]): number => {
  let far = 0;
  for (let k = 1; k < points.length; k++) {
    const [a, b] = [points[k - 1]!, points[k]!];
    far += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }
  return far;
};

/** A line cut short at the first of its age it meets, or begun there if that is at once. */
function stopped(points: readonly Vec3[], laid: Laid): readonly Vec3[] {
  let from = 0;
  for (let k = 1; k < points.length; k++) {
    if (!laid.crosses(points[k - 1]!, points[k]!)) continue;
    if (k - from >= STUB) return points.slice(from, k + 1);
    from = k - 1;
  }
  return points.length - from > STUB ? points.slice(from) : points;
}

/** Cracks made ready: the sets' own, mixed by age over `ages` ages, then `lines` over them all. */
export function cracksOf(
  rng: Rng,
  ages: number,
  sets: readonly CrackSet[],
  lines: readonly CrackLine[] = [],
  /** Rad: the half width that the finest is drawn at, on this size of map. */
  finest = 0,
): Cracks {
  const made: {
    points: readonly Vec3[];
    half: number;
    kind: number;
    uneven?: number;
    stops?: boolean;
  }[] = [];
  for (let age = 0; age < ages; age++) {
    const axis = anywhere(rng);
    const slant = range(rng, -0.6, 0.6);
    const own: typeof made = [];
    for (const set of sets) {
      const count =
        Math.round((set.count * (age + 1)) / ages) - Math.round((set.count * age) / ages);
      for (let k = 0; k < count; k++) {
        const half = set.half[0] * (set.half[1] / set.half[0]) ** (next(rng) ** 2);
        const { kind, uneven = 0, stops = 0 } = set;
        const points = walk(rng, axis, slant, set);
        own.push({ points, half, kind, uneven, stops: stops > 0 && next(rng) < stops });
      }
    }
    // Wide and narrow opened side by side, in no order.
    for (let k = own.length - 1; k > 0; k--) {
      const j = Math.floor(next(rng) * (k + 1));
      [own[k], own[j]] = [own[j]!, own[k]!];
    }
    if (sets.some((set) => set.stops)) {
      const laid = new Laid();
      for (const line of own) {
        if (line.stops) line.points = stopped(line.points, laid);
        // A short one opened less.
        if (line.uneven) line.half = Math.min(line.half, SLIM * lengthOf(line.points));
        laid.add(line.points);
      }
    }
    made.push(...own);
  }
  made.push(...lines);
  const total = made.reduce((a, l) => a + l.points.length - 1, 0);
  const ends = new Float64Array(8 * total);
  const of = new Uint32Array(total);
  const kinds = Uint8Array.from(made, (l) => l.kind);
  const halves = Float64Array.from(made, (l) => l.half);
  const unevens = Float64Array.from(made, (l) => l.uneven ?? 0);
  const young = Float64Array.from(made, (_, k) => (k + 1) / made.length);
  const reaches = halves.map((h) => Math.max(CRACK_REACH * h, DRAWN_REACH * finest));
  const lots = Float64Array.from(made, () => next(rng));
  /** How many times in its length it narrows, about once in 0.25 rad. */
  const swells = Float64Array.from(made, ({ points }) => {
    return (2 * Math.PI * lengthOf(points)) / 0.25;
  });
  const places: { at: Vec3; reach: number }[] = [];
  let at = 0;
  made.forEach(({ points, half }, c) => {
    if (half < FAINTEST * finest) return;
    const last = points.length - 1;
    for (let k = 0; k < last; k++) {
      const [a, b] = [points[k]!, points[k + 1]!];
      ends.set([a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, k / last, 1 / last], 8 * at);
      of[at++] = c;
      places.push({
        at: unit(a.x + b.x, a.y + b.y, a.z + b.z),
        reach: 0.51 * Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) + reaches[c]!,
      });
    }
  });
  const grid = gridOf(places);
  return {
    count: made.length,
    kinds,
    young,
    lots,
    near(cell, x, y, z, visit) {
      let crack = -1;
      let nearest = Infinity;
      let side = 1;
      let along = 0;
      const end = grid.starts[cell + 1]!;
      for (let n = grid.starts[cell]!; n <= end; n++) {
        const s = n < end ? grid.items[n]! : -1;
        const c = s < 0 ? -1 : of[s]!;
        if (c !== crack) {
          if (crack >= 0) {
            const off = Math.sqrt(nearest);
            if (off < reaches[crack]!) {
              const half = halves[crack]!;
              const from = Math.min(along, 1 - along);
              let open = from <= 0 ? 0 : Math.min(1, 7 * from) ** 0.6;
              const uneven = unevens[crack]!;
              if (uneven > 0) {
                const turn = swells[crack]! * along;
                const lot = 40 * lots[crack]!;
                const weak = Math.sin(turn + lot) + Math.sin(0.43 * turn + 2.7 * lot);
                open *= 1 - uneven * smoothstep(0.1, 1.7, weak);
              }
              visit(crack, (side * off) / half, open, half);
            }
          }
          if (s < 0) return;
          crack = c;
          nearest = Infinity;
        }
        const o = 8 * s;
        const ex = ends[o + 3]!;
        const ey = ends[o + 4]!;
        const ez = ends[o + 5]!;
        const px = x - ends[o]!;
        const py = y - ends[o + 1]!;
        const pz = z - ends[o + 2]!;
        let t = (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = px - t * ex;
        const dy = py - t * ey;
        const dz = pz - t * ez;
        const d = dx * dx + dy * dy + dz * dz;
        if (d < nearest) {
          nearest = d;
          along = ends[o + 6]! + t * ends[o + 7]!;
          // Which side: by the turn from its course to the place, seen from above.
          side =
            (ey * pz - ez * py) * x + (ez * px - ex * pz) * y + (ex * py - ey * px) * z < 0
              ? -1
              : 1;
        }
      }
    },
  };
}
