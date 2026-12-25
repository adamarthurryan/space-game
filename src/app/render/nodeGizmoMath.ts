/**
 * The node gizmo's pure parts (decision S4-14 in planning/archive/sprint-4.md): the handles and their
 * axes, the drag sensitivity, the screen-constant size and the screen axis of a handle.
 */

import { vec3, type Vec3 } from '../../foundation/math/vec3';
import type { LocalDv, OrbitalBasis } from '../../foundation/orbital/frames';
import { afterBurnIndex, type Segment } from '../../model/sim/trajectory';
import type { FrameCamera } from './mapFrame';
import { projectScenePoint, type ScreenPoint } from './screenDash';
import { anomalyAt, positionAtAnomaly, type ConicGeometry } from './trajectoryGeometry';

/** Arm length on screen, px, at full size. */
export const GIZMO_ARM_PX = 60;
/** The shortest arm, px, just before the gizmo hides (decision 181). */
export const GIZMO_MIN_ARM_PX = 20;
/** At or above this width of the planned path on screen, px, the gizmo is full size (decision 181). */
export const GIZMO_FULL_CONIC_PX = 150;
/** Below this width of the planned path on screen, px, the gizmo is hidden (decision 181). */
export const GIZMO_MIN_CONIC_PX = GIZMO_FULL_CONIC_PX / 4;
/** Points sampled along an open conic's drawn piece to measure it. */
const OPEN_SAMPLES = 32;
/** The Δv change of a 100 px drag, km/s; the curve is cubic (S4-14). */
export const DRAG_SCALE = 0.1;
const DRAG_UNIT_PX = 100;

export type GizmoHandle =
  'prograde' | 'retrograde' | 'normal' | 'anti-normal' | 'radial-out' | 'radial-in';

export const GIZMO_HANDLES: readonly GizmoHandle[] = [
  'prograde',
  'retrograde',
  'normal',
  'anti-normal',
  'radial-out',
  'radial-in',
];

/** The Δv component a handle changes, and the sign of its direction. */
export const HANDLE_AXIS: Record<GizmoHandle, { component: keyof LocalDv; sign: 1 | -1 }> = {
  prograde: { component: 'prograde', sign: 1 },
  retrograde: { component: 'prograde', sign: -1 },
  normal: { component: 'normal', sign: 1 },
  'anti-normal': { component: 'normal', sign: -1 },
  'radial-out': { component: 'radial', sign: 1 },
  'radial-in': { component: 'radial', sign: -1 },
};

/** Handle colours: prograde yellow, normal magenta, radial cyan (S4-14). */
export const HANDLE_COLOR: Record<keyof LocalDv, string> = {
  prograde: '#f2d230',
  normal: '#e04fe0',
  radial: '#36d0e0',
};

export type DragMode = 'fine' | 'normal' | 'coarse';
const MODE_FACTOR: Record<DragMode, number> = { fine: 0.1, normal: 1, coarse: 10 };

/** Shift is fine, Alt coarse (S4-14). */
export const dragModeOf = (e: { shiftKey: boolean; altKey: boolean }): DragMode =>
  e.shiftKey ? 'fine' : e.altKey ? 'coarse' : 'normal';

/** The change of a handle's component for a drag of dPx along its screen axis, km/s. */
export function dragDelta(dPx: number, mode: DragMode = 'normal'): number {
  const u = Math.abs(dPx) / DRAG_UNIT_PX;
  return Math.sign(dPx) * DRAG_SCALE * u * u * u * MODE_FACTOR[mode];
}

/** The node's Δv after dragging handle h by `delta` (km/s) from `start`. */
export function handleEdit(h: GizmoHandle, start: LocalDv, delta: number): LocalDv {
  const { component, sign } = HANDLE_AXIS[h];
  return { ...start, [component]: start[component] + sign * delta };
}

/** A handle's direction in world axes. */
export function handleDirection(b: OrbitalBasis, h: GizmoHandle, out: Vec3): Vec3 {
  const { component, sign } = HANDLE_AXIS[h];
  const d = b[component];
  out.x = sign * d.x;
  out.y = sign * d.y;
  out.z = sign * d.z;
  return out;
}

/**
 * The gizmo's arm length on screen for a planned path `conicPx` across (decision 181): full size
 * at GIZMO_FULL_CONIC_PX and above, shrinking linearly to GIZMO_MIN_ARM_PX at GIZMO_MIN_CONIC_PX,
 * and null (hidden) below that.
 */
export function gizmoArmPx(conicPx: number): number | null {
  if (!(conicPx >= GIZMO_MIN_CONIC_PX)) return null;
  if (conicPx >= GIZMO_FULL_CONIC_PX) return GIZMO_ARM_PX;
  const f = (conicPx - GIZMO_MIN_CONIC_PX) / (GIZMO_FULL_CONIC_PX - GIZMO_MIN_CONIC_PX);
  return GIZMO_MIN_ARM_PX + f * (GIZMO_ARM_PX - GIZMO_MIN_ARM_PX);
}

/** World units that span GIZMO_ARM_PX on screen at `depth` km in front of the camera. */
export function gizmoScale(depth: number, cam: FrameCamera, armPx = GIZMO_ARM_PX): number {
  return (2 * depth * Math.tan(cam.fovRad / 2) * armPx) / cam.height;
}

const a: ScreenPoint = { x: 0, y: 0, depth: 0 };
const b: ScreenPoint = { x: 0, y: 0, depth: 0 };

/**
 * The handle's axis on screen, as a unit 2D vector (y down), from the node's scene position and
 * the axis direction; null if the axis points (nearly) at the camera or the node is behind it.
 */
export function screenAxis(
  cam: FrameCamera,
  node: Vec3,
  axis: Vec3,
): { x: number; y: number } | null {
  projectScenePoint(cam, node.x, node.y, node.z, a);
  if (!(a.depth > 0)) return null;
  const s = gizmoScale(a.depth, cam) * 0.1;
  projectScenePoint(cam, node.x + axis.x * s, node.y + axis.y * s, node.z + axis.z * s, b);
  if (!(b.depth > 0)) return null;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  // Under 0.3 px for a 6 px step: the axis is within ~3° of the view direction.
  if (len < 0.3) return null;
  return { x: dx / len, y: dy / len };
}

const p0: ScreenPoint = { x: 0, y: 0, depth: 0 };
const p1: ScreenPoint = { x: 0, y: 0, depth: 0 };
const pos = vec3(0, 0, 0);

/**
 * How wide the conic a node sits on is on screen, px (S5b-15 in planning/archive/sprint-5b.md): for an
 * ellipse, the larger of its projected major and minor axes (the major axis alone vanishes when
 * it points at the camera); for an open conic, the larger side of the screen box of its piece
 * from `from` to `to`. `toScene` maps a point relative to the conic's parent into the scene.
 * Infinity if any point measured is behind the camera: the view is inside the conic.
 */
export function conicScreenSize(
  cam: FrameCamera,
  g: ConicGeometry,
  from: number,
  to: number,
  toScene: (p: Vec3) => Vec3,
): number {
  const project = (x: number, out: ScreenPoint): boolean => {
    const s = toScene(positionAtAnomaly(g, x, pos));
    projectScenePoint(cam, s.x, s.y, s.z, out);
    return out.depth > 0;
  };
  if (g.kind === 'elliptic') {
    let size = 0;
    for (const x of [0, Math.PI / 2]) {
      if (!project(x, p0) || !project(x + Math.PI, p1)) return Infinity;
      size = Math.max(size, Math.hypot(p1.x - p0.x, p1.y - p0.y));
    }
    return size;
  }
  const x0 = anomalyAt(g, from);
  const x1 = anomalyAt(g, to);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let k = 0; k <= OPEN_SAMPLES; k++) {
    if (!project(x0 + ((x1 - x0) * k) / OPEN_SAMPLES, p0)) return Infinity;
    minX = Math.min(minX, p0.x);
    maxX = Math.max(maxX, p0.x);
    minY = Math.min(minY, p0.y);
    maxY = Math.max(maxY, p0.y);
  }
  return Math.max(maxX - minX, maxY - minY);
}

/**
 * The path that sizes a node's gizmo (decision 181, S11-23 in planning/archive/sprint-11.md): for an
 * enabled node, the path after its burn, the first segment after the burn's last thrust segment
 * that isn't a zero-length conic (a late start of the next burn); the burn's own segment `at`
 * if the trajectory ends in the burn. For a disabled node, the segment it sits on.
 */
export function gizmoPathSegment(
  segments: readonly Segment[],
  nodeId: string,
  enabled: boolean,
  at: Segment,
): Segment {
  if (!enabled) return at;
  const i = afterBurnIndex(segments, nodeId);
  if (i === 0) return at;
  for (let k = i; k < segments.length; k++) {
    const s = segments[k]!;
    if (s.kind === 'conic' && s.tEnd > s.tStart) return s;
  }
  return segments[i] ?? at;
}
