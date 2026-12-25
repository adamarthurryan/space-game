/**
 * Picking a point on the active ship's drawn path (decision S4-12 in planning/archive/sprint-4.md): the
 * nearest point on the projected polylines within a radius, with its time interpolated linearly
 * between the two neighbouring vertices.
 */

import type { ShipId } from '../../model/sim/ship';

/** One drawn piece of a trajectory, projected: 2 floats per vertex (NaN if behind the camera). */
export interface ProjectedPolyline {
  shipId: ShipId;
  segmentIndex: number;
  screen: Float32Array;
  times: Float64Array;
  count: number;
  /** A burn's piece (S11-23): it takes the pointer, but no node is added there. */
  thrust?: boolean;
}

export interface PathHit {
  shipId: ShipId;
  segmentIndex: number;
  t: number;
  screenX: number;
  screenY: number;
  distancePx: number;
  /** On a burn's piece (S11-23). */
  thrust: boolean;
}

/** Ghost nodes appear within this distance of the path, px (S4-12). */
export const PATH_PICK_PX = 8;

/** The nearest point on the polylines within radiusPx of (x, y), or null. */
export function nearestOnPath(
  lines: readonly ProjectedPolyline[],
  x: number,
  y: number,
  radiusPx = PATH_PICK_PX,
): PathHit | null {
  let best: PathHit | null = null;
  for (const l of lines) {
    for (let k = 0; k + 1 < l.count; k++) {
      const ax = l.screen[2 * k]!;
      const ay = l.screen[2 * k + 1]!;
      const bx = l.screen[2 * k + 2]!;
      const by = l.screen[2 * k + 3]!;
      if (!Number.isFinite(ax + ay + bx + by)) continue;
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const u = len2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / len2)) : 0;
      const px = ax + u * dx;
      const py = ay + u * dy;
      const d = Math.hypot(x - px, y - py);
      if (d > radiusPx || (best && d >= best.distancePx)) continue;
      const t0 = l.times[k]!;
      const t1 = l.times[k + 1]!;
      best = {
        shipId: l.shipId,
        segmentIndex: l.segmentIndex,
        t: t0 + u * (t1 - t0),
        screenX: px,
        screenY: py,
        distancePx: d,
        thrust: l.thrust === true,
      };
    }
  }
  return best;
}

/**
 * The ghost node under (x, y) on the active ship's path (S4-12), or null: none on a burn
 * (S11-23 in planning/archive/sprint-11.md), where the nearest point is on a thrust piece, so a click
 * there adds nothing, rather than a node on the coasting path next to it.
 */
export function ghostOnPath(
  lines: readonly ProjectedPolyline[],
  x: number,
  y: number,
  radiusPx = PATH_PICK_PX,
): PathHit | null {
  const h = nearestOnPath(lines, x, y, radiusPx);
  return h && !h.thrust ? h : null;
}
