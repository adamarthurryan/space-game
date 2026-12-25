/**
 * Burn ticks (S11-23 in planning/archive/sprint-11.md): a short stroke across the path where each burn
 * starts and where it ends, so a burn's extent reads on the ribbon. Pure: where the ticks are
 * (`burnTicks`), and a tick's two ends in the scene, across the path on screen (`tickEndsInto`).
 */

import { vec3, type Vec3 } from '../../foundation/math/vec3';
import { bodyStateIn, type BodyId, type BodySystem } from '../../model/system/body';
import type { NodeId } from '../../model/sim/maneuver';
import type { ShipId } from '../../model/sim/ship';
import { SAMPLE_STRIDE } from '../../model/sim/burn';
import type { Segment, ThrustSegment } from '../../model/sim/trajectory';
import type { FrameCamera } from './mapFrame';
import { projectScenePoint, type ScreenPoint } from './screenDash';

/** A tick's length across the path, px. */
export const TICK_PX = 12;

export interface BurnTick {
  shipId: ShipId;
  nodeId: NodeId;
  at: 'start' | 'end';
  t: number;
  /** Relative to the frame body, at t, km. */
  pos: Vec3;
  /** The path's direction there, in the frame body's frame (any length). */
  dir: Vec3;
}

/** Row `row` of a thrust segment's samples (−1: the last) as a position and a velocity. */
function row(seg: ThrustSegment, i: number): { r: Vec3; v: Vec3 } {
  const n = seg.samples.length / SAMPLE_STRIDE;
  const o = (i < 0 ? n - 1 : i) * SAMPLE_STRIDE;
  const s = seg.samples;
  return {
    r: vec3(s[o + 1]!, s[o + 2]!, s[o + 3]!),
    v: vec3(s[o + 4]!, s[o + 5]!, s[o + 6]!),
  };
}

/**
 * The start and end ticks of the burns on a path after `t`, relative to `frameBodyId`: a start
 * where a burn's first thrust segment begins, an end where its last one ends at 'thrust-end'
 * (a burn cut by an impact has its ✕ instead). Burns of zero duration have none.
 */
export function burnTicks(
  sys: BodySystem,
  shipId: ShipId,
  segments: readonly Segment[],
  t: number,
  frameBodyId: BodyId,
): BurnTick[] {
  const out: BurnTick[] = [];
  const push = (seg: ThrustSegment, at: 'start' | 'end') => {
    const tt = at === 'start' ? seg.tStart : seg.tEnd;
    if (!(tt > t)) return;
    const s = row(seg, at === 'start' ? 0 : -1);
    if (seg.parentId !== frameBodyId) {
      const off = bodyStateIn(sys, seg.parentId, frameBodyId, tt);
      s.r = vec3(s.r.x + off.r.x, s.r.y + off.r.y, s.r.z + off.r.z);
      s.v = vec3(s.v.x + off.v.x, s.v.y + off.v.y, s.v.z + off.v.z);
    }
    out.push({ shipId, nodeId: seg.nodeId, at, t: tt, pos: s.r, dir: s.v });
  };
  for (const seg of segments) {
    if (seg.kind !== 'thrust' || !(seg.burnEnd > seg.burnStart)) continue;
    if (seg.tStart === seg.burnStart) push(seg, 'start');
    if (seg.tEnd === seg.burnEnd && seg.endEvent === 'thrust-end') push(seg, 'end');
  }
  return out;
}

const a: ScreenPoint = { x: 0, y: 0, depth: 0 };
const b: ScreenPoint = { x: 0, y: 0, depth: 0 };

/**
 * A tick's two ends in the scene (origin-relative), into `out` (6 floats): `lengthPx` long on
 * screen, centred on `p` and square to the path's direction `dir` as projected. False if `p` is
 * behind the camera or the path points at it.
 */
export function tickEndsInto(
  cam: FrameCamera,
  p: Vec3,
  dir: Vec3,
  lengthPx: number,
  out: Float32Array,
  offset = 0,
): boolean {
  projectScenePoint(cam, p.x, p.y, p.z, a);
  if (!(a.depth > 0)) return false;
  // Scene km per px at the tick's depth.
  const kmPerPx = (2 * a.depth * Math.tan(cam.fovRad / 2)) / cam.height;
  const d = Math.hypot(dir.x, dir.y, dir.z);
  if (!(d > 0)) return false;
  const step = kmPerPx / d;
  projectScenePoint(cam, p.x + dir.x * step, p.y + dir.y * step, p.z + dir.z * step, b);
  if (!(b.depth > 0)) return false;
  const tx = b.x - a.x;
  const ty = b.y - a.y;
  const len = Math.hypot(tx, ty);
  // Under a tenth of a px for a px along the path: it points (nearly) at the camera.
  if (!(len > 0.1)) return false;
  // Across the path on screen (y down), then into the scene along the camera's right and up.
  const nx = -ty / len;
  const ny = tx / len;
  const h = (lengthPx / 2) * kmPerPx;
  const ox = (nx * cam.right.x - ny * cam.up.x) * h;
  const oy = (nx * cam.right.y - ny * cam.up.y) * h;
  const oz = (nx * cam.right.z - ny * cam.up.z) * h;
  out[offset] = p.x - ox;
  out[offset + 1] = p.y - oy;
  out[offset + 2] = p.z - oz;
  out[offset + 3] = p.x + ox;
  out[offset + 4] = p.y + oy;
  out[offset + 5] = p.z + oz;
  return true;
}
