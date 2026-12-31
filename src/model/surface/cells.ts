/**
 * Angular cells of a set size (sprint 16d's step 8): floes, plates of an ice shell, cells of ice that turns over.
 * Points scattered in space, one to a cube of a lattice, and the ground cut by which is nearest (Worley 1996): the
 * sphere slices the solid cells anywhere, so big ones lie beside slivers. Asked place by place, with nothing made
 * ready but a table, so that cells of any size cost the same, and only where they are asked for.
 */

import { next, shuffle, type Rng } from '../../foundation/math/rng';

export interface CellAt {
  /** From the nearest edge, in spacings of the cells: 0 on it, about a third in a large cell's middle. */
  gap: number;
  /**
   * How much farther the second nearest point is than the nearest: 0 on an edge too, but not as far from it on every
   * one. It never jumps, as `gap` can well inside a cell, where another edge becomes the nearest: for heights.
   */
  past: number;
  /** The cell's own number, 0 to 1. */
  lot: number;
}

export const createCellAt = (): CellAt => ({ gap: 0, past: 0, lot: 0 });

/** The cells at a body-fixed direction. */
export type Cells = (x: number, y: number, z: number, out: CellAt) => void;

/** The lattice's cubes round a place's own, nearest first. */
const AROUND = Array.from(
  { length: 27 },
  (_, k) => [(k % 3) - 1, (Math.floor(k / 3) % 3) - 1, Math.floor(k / 9) - 1] as const,
).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
const DX = Int8Array.from(AROUND, (d) => d[0]);
const DY = Int8Array.from(AROUND, (d) => d[1]);
const DZ = Int8Array.from(AROUND, (d) => d[2]);

/** Which of `sides` tells how far off each cube is, east and west, north and south, up and down. */
const SX = DX.map((d) => d + 1);
const SY = DY.map((d) => d + 4);
const SZ = DZ.map((d) => d + 7);
/** By way: the square of how far the sides of a place's own cube are from it, and 0 for no way at all. */
const sides = new Float64Array(9);

/** Cells `frequency` to a radius. */
export function cellsOf(rng: Rng, frequency: number): Cells {
  const order = shuffle(
    rng,
    Array.from({ length: 256 }, (_, k) => k),
  );
  const perm = Uint8Array.from([...order, ...order]);
  const jump = Float64Array.from({ length: 3 * 256 }, () => next(rng));
  const lots = Float64Array.from({ length: 256 }, () => next(rng));
  const ox = 256 * next(rng);
  const oy = 256 * next(rng);
  const oz = 256 * next(rng);
  // The points round the cube last asked about, as a map's neighbours mostly share one: found when first needed.
  let [ki, kj, kk] = [NaN, NaN, NaN];
  const found = new Uint8Array(27);
  const qx = new Float64Array(27);
  const qy = new Float64Array(27);
  const qz = new Float64Array(27);
  const which = new Uint8Array(27);
  return (x, y, z, out) => {
    const px = x * frequency + ox;
    const py = y * frequency + oy;
    const pz = z * frequency + oz;
    const i = Math.floor(px);
    const j = Math.floor(py);
    const k = Math.floor(pz);
    const fx = px - i;
    const fy = py - j;
    const fz = pz - k;
    if (i !== ki || j !== kj || k !== kk) {
      ki = i;
      kj = j;
      kk = k;
      found.fill(0);
    }
    sides[0] = fx * fx;
    sides[2] = (1 - fx) * (1 - fx);
    sides[3] = fy * fy;
    sides[5] = (1 - fy) * (1 - fy);
    sides[6] = fz * fz;
    sides[8] = (1 - fz) * (1 - fz);
    let a = Infinity;
    let b = Infinity;
    let ax = 0;
    let ay = 0;
    let az = 0;
    let bx = 0;
    let by = 0;
    let bz = 0;
    let lot = 0;
    for (let n = 0; n < 27; n++) {
      // A cube whose nearest side is past the second point found holds nothing nearer.
      if (sides[SX[n]!]! + sides[SY[n]!]! + sides[SZ[n]!]! >= b) continue;
      if (found[n] === 0) {
        const sx = DX[n]!;
        const sy = DY[n]!;
        const sz = DZ[n]!;
        const h = perm[perm[perm[(i + sx) & 255]! + ((j + sy) & 255)]! + ((k + sz) & 255)]!;
        found[n] = 1;
        which[n] = h;
        qx[n] = sx + jump[3 * h]!;
        qy[n] = sy + jump[3 * h + 1]!;
        qz[n] = sz + jump[3 * h + 2]!;
      }
      const dx = qx[n]! - fx;
      const dy = qy[n]! - fy;
      const dz = qz[n]! - fz;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < a) {
        b = a;
        bx = ax;
        by = ay;
        bz = az;
        a = d;
        ax = dx;
        ay = dy;
        az = dz;
        lot = lots[which[n]!]!;
      } else if (d < b) {
        b = d;
        bx = dx;
        by = dy;
        bz = dz;
      }
    }
    const apart = Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2);
    out.gap = (b - a) / (2 * Math.max(1e-6, apart));
    out.past = Math.sqrt(b) - Math.sqrt(a);
    out.lot = lot;
  };
}
