/**
 * The sphere cut into plates of uneven size (sprint 16d's step 7): which one a place is in, and how far it is
 * from the crack beside it. Cells round scattered middles, each with a lead of its own over its neighbours, so
 * that some are several times as wide as others.
 */

import { next, type Rng } from '../../foundation/math/rng';
import { cellOf, gridOf } from './craters';
import { evenPoints } from './sphere';

export interface Plates {
  /** The plate at a direction (`plate`) and rad to the middle of the nearest crack (`gap`). */
  find(cell: number, x: number, y: number, z: number, out: PlateAt): void;
  /** By plate, a number from 0 to 1 of its own. */
  lots: Float64Array;
}

export interface PlateAt {
  plate: number;
  gap: number;
}

export const createPlateAt = (): PlateAt => ({ plate: 0, gap: 0 });

/** The greatest lead, as a share of the square of the spacing between middles. */
const LEAD = 0.75;

export function createPlates(rng: Rng, count: number): Plates {
  const spacing = Math.sqrt((4 * Math.PI) / count);
  const xs = new Float64Array(count);
  const ys = new Float64Array(count);
  const zs = new Float64Array(count);
  const leads = new Float64Array(count);
  const lots = new Float64Array(count);
  const points = evenPoints(count).map((p, k) => {
    const jump = 0.75 * spacing;
    const x = p.x + jump * (next(rng) - 0.5) * 2;
    const y = p.y + jump * (next(rng) - 0.5) * 2;
    const z = p.z + jump * (next(rng) - 0.5) * 2;
    const long = Math.hypot(x, y, z);
    xs[k] = x / long;
    ys[k] = y / long;
    zs[k] = z / long;
    leads[k] = LEAD * spacing * spacing * next(rng) ** 2;
    lots[k] = next(rng);
    return { x: xs[k]!, y: ys[k]!, z: zs[k]! };
  });
  // Hardly a place is farther from the two middles nearest it than this.
  const grid = gridOf(points.map((at) => ({ at, reach: Math.min(Math.PI, 1.9 * spacing) })));
  return {
    lots,
    find(cell, x, y, z, out) {
      let first = -1;
      let second = -1;
      let a = Infinity;
      let b = Infinity;
      const end = grid.starts[cell + 1]!;
      for (let n = grid.starts[cell]!; n < end; n++) {
        const k = grid.items[n]!;
        // Squares of the straight lines between, less each one's lead.
        const d = 2 - 2 * (x * xs[k]! + y * ys[k]! + z * zs[k]!) - leads[k]!;
        if (d < a) {
          b = a;
          second = first;
          a = d;
          first = k;
        } else if (d < b) {
          b = d;
          second = k;
        }
      }
      out.plate = Math.max(0, first);
      if (second < 0) {
        out.gap = spacing;
        return;
      }
      const apart = Math.hypot(
        xs[first]! - xs[second]!,
        ys[first]! - ys[second]!,
        zs[first]! - zs[second]!,
      );
      out.gap = (b - a) / (2 * Math.max(1e-6, apart));
    },
  };
}

/** The grid cell of a direction bent a little off the one asked for. */
export const cellAt = (x: number, y: number, z: number): number =>
  cellOf(Math.asin(Math.max(-1, Math.min(1, z))), Math.atan2(y, x));
