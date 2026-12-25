/**
 * Screen-space projection of scene vertices (decisions S4-11 and S4-12 in planning/archive/sprint-4.md),
 * for picking the active ship's path, and the scale of the dashes of planned paths (S12-37 in
 * planning/archive/sprint-12.md: laid out along the path in space, at a scale fixed to an octave of the
 * zoom). Scene coordinates are relative to the origin, as the camera's position in the
 * `FrameCamera` is.
 */

import type { FrameCamera } from './mapFrame';

/** Screen x, y in CSS px and the depth along the view axis (≤ 0 if behind the camera). */
export interface ScreenPoint {
  x: number;
  y: number;
  depth: number;
}

/** Projects one scene point (relative to the origin). */
export function projectScenePoint(
  cam: FrameCamera,
  px: number,
  py: number,
  pz: number,
  out: ScreenPoint,
): ScreenPoint {
  const rx = px - cam.position.x;
  const ry = py - cam.position.y;
  const rz = pz - cam.position.z;
  const z = rx * cam.forward.x + ry * cam.forward.y + rz * cam.forward.z;
  const tanHalf = Math.tan(cam.fovRad / 2);
  const aspect = cam.width / cam.height;
  out.depth = z;
  if (z <= 0) {
    out.x = NaN;
    out.y = NaN;
    return out;
  }
  out.x =
    ((1 + (rx * cam.right.x + ry * cam.right.y + rz * cam.right.z) / (z * tanHalf * aspect)) / 2) *
    cam.width;
  out.y = ((1 - (rx * cam.up.x + ry * cam.up.y + rz * cam.up.z) / (z * tanHalf)) / 2) * cam.height;
  return out;
}

const scratch: ScreenPoint = { x: 0, y: 0, depth: 0 };

/** Projects `count` scene vertices (3 floats each) into `out` (2 floats each; NaN if behind). */
export function projectVerticesInto(
  cam: FrameCamera,
  positions: Float32Array,
  count: number,
  out: Float32Array,
): void {
  for (let k = 0; k < count; k++) {
    projectScenePoint(
      cam,
      positions[3 * k]!,
      positions[3 * k + 1]!,
      positions[3 * k + 2]!,
      scratch,
    );
    out[2 * k] = scratch.x;
    out[2 * k + 1] = scratch.y;
  }
}

/** How far past half an octave the dash scale may drift before it changes level (S12-37). */
export const DASH_LEVEL_HYSTERESIS = 0.15;

/**
 * log2 of the screen scale, px per km, at the geometric mean depth of the vertices in front of
 * the camera (S12-37); NaN if none is. Vertices are scene coordinates, 3 floats each.
 */
export function dashScaleLog2(cam: FrameCamera, positions: Float32Array, count: number): number {
  let sum = 0;
  let m = 0;
  for (let k = 0; k < count; k++) {
    const z =
      (positions[3 * k]! - cam.position.x) * cam.forward.x +
      (positions[3 * k + 1]! - cam.position.y) * cam.forward.y +
      (positions[3 * k + 2]! - cam.position.z) * cam.forward.z;
    if (z > 0) {
      sum += Math.log2(z);
      m++;
    }
  }
  if (m === 0) return NaN;
  return Math.log2(cam.height / (2 * Math.tan(cam.fovRad / 2))) - sum / m;
}

/**
 * The dash scale's level, a whole log2 of px per km (S12-37): the nearest to `log2Scale`, but
 * `prev` is kept until the scale is more than half an octave and the hysteresis away from it, so
 * the dashes only re-lay at a zoom or a large change of depth, never from frame to frame.
 */
export function dashLevel(log2Scale: number, prev: number): number {
  if (!Number.isFinite(log2Scale)) return prev;
  if (Number.isFinite(prev) && Math.abs(log2Scale - prev) <= 0.5 + DASH_LEVEL_HYSTERESIS) {
    return prev;
  }
  return Math.round(log2Scale);
}

/**
 * Dash distances, px, per vertex (S12-37): the path's arc length in space, km from a fixed
 * sample of the path (`SegmentPolyline.arc`), times 2^level. The pattern is fixed to the path, so
 * it doesn't crawl as the camera follows a ship or the path's first drawn point moves.
 */
export function steadyDashDistancesInto(
  arc: Float64Array,
  count: number,
  level: number,
  out: Float32Array,
): void {
  const s = Number.isFinite(level) ? 2 ** level : 0;
  for (let k = 0; k < count; k++) out[k] = arc[k]! * s;
}
