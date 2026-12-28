/**
 * The camera controller (decisions S2-10 to S2-12 in planning/archive/sprint-2.md). Pure TypeScript, no
 * three.js, so it's tested headlessly; `input/cameraInput.ts` feeds it input and
 * `CameraStage.ts` applies it each frame.
 *
 * The camera orbits the scene origin at yaw and pitch about a reference pole, at a distance kept
 * as log10(km). Its orientation is built from the pole's basis, not with `lookAt`, so looking
 * straight down the pole (pitch ±90°) is not degenerate.
 */

import { cross, dot, normalize, vec3, type Vec3 } from '../../../foundation/math/vec3';
import type { FocusRef } from '../../store/useView';
import type { CameraPose } from '../../store/viewHint';
import { MAX_DISTANCE } from './framing';

/** One wheel notch zooms by ×2 (S2-10), but less near a body: see `zoomBy`. */
export const ZOOM_PER_NOTCH = Math.log10(2);
/**
 * The focused body's diameter, as a share of the view's height, at which a notch zooms by half as much (sprint 16d).
 * Well past it, each notch adds ln 2 times this to the diameter.
 */
export const ZOOM_SLOWS_AT = 0.2;
/** Radians of orbit per pixel of drag. */
export const ORBIT_RAD_PER_PX = 0.005;
/** Zoom easing time constant, s: about 95% of a notch in 150 ms. */
export const ZOOM_TAU = 0.05;
export const REFOCUS_DURATION = 0.8;
export const SNAP_DURATION = 0.5;
const HALF_PI = Math.PI / 2;

/** A press that moves less than this is a click, not a drag (S2-14). */
export const DRAG_THRESHOLD_PX = 4;
/** Wheel delta per notch: Chrome and Firefox send 100 px per mouse-wheel notch. */
const PX_PER_NOTCH = 100;
const LINES_PER_NOTCH = 3;

/** Wheel delta → notches; positive zooms out. Trackpad deltas scale proportionally (S2-10). */
export function wheelNotches(e: { deltaY: number; deltaMode: number }): number {
  if (e.deltaMode === 1) return e.deltaY / LINES_PER_NOTCH;
  if (e.deltaMode === 2) return e.deltaY;
  return e.deltaY / PX_PER_NOTCH;
}

export interface CameraController {
  /** The body or ship the camera orbits (S3-15). */
  focus: FocusRef;
  /** Reference pole, unit, ecliptic axes (S2-12). */
  pole: Vec3;
  /** About the pole, from the pole basis's u axis. */
  yaw: number;
  /** [−π/2, π/2]. */
  pitch: number;
  /** log10 km. */
  logDistance: number;
  target: { yaw: number; pitch: number; logDistance: number };
  refocus: {
    from: FocusRef;
    elapsed: number;
    duration: number;
    fromLogDistance: number;
  } | null;
  snap: { fromPole: Vec3; fromPitch: number; elapsed: number; duration: number } | null;
  limits: { minLogDistance: number; maxLogDistance: number };
  /** km: the distance at which the focused body is as wide as the view is high; 0 for a ship. */
  fillDistance: number;
}

const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi);

/** Smooth start and stop, 0 → 0 and 1 → 1. */
export function easeInOut(s: number): number {
  const x = clamp(s, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/**
 * The pole's basis: u = its ascending node on the ecliptic (X if the pole is ±Z), v = w × u,
 * w = the pole.
 */
export function poleBasis(pole: Vec3): { u: Vec3; v: Vec3; w: Vec3 } {
  const w = normalize(pole);
  // The node line is ẑ × w.
  const node = vec3(-w.y, w.x, 0);
  const u = Math.hypot(node.x, node.y) < 1e-12 ? vec3(1, 0, 0) : normalize(node);
  return { u, v: cross(w, u), w };
}

/** The start view (S5b-10): looking straight down on the ecliptic. */
export const START_PITCH = HALF_PI;

/**
 * A controller about the ecliptic pole, at `framing` from the focus, at `pitch` above the
 * ecliptic (by default 30°, an oblique look). `maxDist` is the system's (`maxDistance`), and holds
 * for the controller's life: a new system gets a new one.
 */
export function createController(
  focus: FocusRef,
  framing: number,
  minDist: number,
  pitch = Math.PI / 6,
  maxDist = MAX_DISTANCE,
): CameraController {
  const limits = { minLogDistance: Math.log10(minDist), maxLogDistance: Math.log10(maxDist) };
  const logDistance = clamp(Math.log10(framing), limits.minLogDistance, limits.maxLogDistance);
  const yaw = -HALF_PI;
  return {
    focus,
    pole: vec3(0, 0, 1),
    yaw,
    pitch,
    logDistance,
    target: { yaw, pitch, logDistance },
    refocus: null,
    snap: null,
    limits,
    fillDistance: 0,
  };
}

/**
 * Zooms by ×2 per notch (positive = out) while the focused body is small, and by ever less as it grows, until each
 * notch adds a fixed width to it (sprint 16d). Clamped to the limits; animated by stepController.
 *
 * With s the body's width over `ZOOM_SLOWS_AT`, a notch in changes it by ds/dn = s ln 2 / (1 + s), so ln s + s grows by
 * ln 2 a notch. That holds for any path: the same notches out undo those in, however they are split.
 */
export function zoomBy(c: CameraController, notches: number): void {
  let log = c.target.logDistance + notches * ZOOM_PER_NOTCH;
  if (c.fillDistance > 0) {
    const nearest = Math.log(c.fillDistance / ZOOM_SLOWS_AT);
    // ln s now, and the sum to reach.
    const from = nearest - c.target.logDistance * Math.LN10;
    const sum = from + Math.exp(from) - notches * Math.LN2;
    log = (nearest - logOfSum(sum)) / Math.LN10;
  }
  c.target.logDistance = clamp(log, c.limits.minLogDistance, c.limits.maxLogDistance);
}

/** The x with x + eˣ = `sum`, by Newton's method: it is convex and rising, so from above it never overshoots. */
function logOfSum(sum: number): number {
  let x = sum > 1 ? Math.log(sum) : sum;
  for (let i = 0; i < 20; i++) {
    const e = Math.exp(x);
    const step = (x + e - sum) / (1 + e);
    x -= step;
    if (Math.abs(step) < 1e-12) break;
  }
  return x;
}

/** Orbits by a drag of (dx, dy) px: right turns the camera left about the pole, down raises it. */
export function orbitBy(c: CameraController, dxPx: number, dyPx: number): void {
  c.snap = null;
  c.yaw -= dxPx * ORBIT_RAD_PER_PX;
  c.pitch = clamp(c.pitch + dyPx * ORBIT_RAD_PER_PX, -HALF_PI, HALF_PI);
  c.target.yaw = c.yaw;
  c.target.pitch = c.pitch;
}

/**
 * Starts a refocus on `to` (S2-11), moving to `distance`: its framing distance, or the current
 * distance when it is on screen (S5b-5). Yaw, pitch and pole are kept.
 */
export function beginRefocus(
  c: CameraController,
  to: FocusRef,
  distance: number,
  minDist: number,
): void {
  // A refocus mid-refocus starts from where the origin is now only approximately; it restarts
  // from the old target. Good enough for a camera.
  c.refocus = {
    from: c.focus,
    elapsed: 0,
    duration: REFOCUS_DURATION,
    fromLogDistance: c.logDistance,
  };
  c.focus = to;
  c.limits.minLogDistance = Math.log10(minDist);
  c.target.logDistance = clamp(
    Math.log10(distance),
    c.limits.minLogDistance,
    c.limits.maxLogDistance,
  );
}

/**
 * Snaps to look straight down `pole` (S2-12). The current camera direction is re-expressed in
 * the new pole's basis first, so the view doesn't jump; then pitch animates to 90°. The new
 * pole persists for orbiting.
 */
export function beginSnap(c: CameraController, pole: Vec3): void {
  const dir = offsetDirection(c);
  const fromPole = c.pole;
  c.pole = normalize(pole);
  const { u, v, w } = poleBasis(c.pole);
  c.pitch = Math.asin(clamp(dot(dir, w), -1, 1));
  c.yaw = Math.atan2(dot(dir, v), dot(dir, u));
  c.target.yaw = c.yaw;
  c.target.pitch = HALF_PI;
  c.snap = { fromPole, fromPitch: c.pitch, elapsed: 0, duration: SNAP_DURATION };
}

/** Advances the zoom, refocus and snap animations by dtWall seconds. */
export function stepController(c: CameraController, dtWall: number): void {
  const dt = Math.max(dtWall, 0);

  if (c.snap) {
    c.snap.elapsed += dt;
    const s = c.snap.elapsed / c.snap.duration;
    c.pitch = c.snap.fromPitch + (c.target.pitch - c.snap.fromPitch) * easeInOut(s);
    if (s >= 1) {
      c.pitch = c.target.pitch;
      c.snap = null;
    }
  }

  if (c.refocus) {
    c.refocus.elapsed += dt;
    const s = c.refocus.elapsed / c.refocus.duration;
    const from = c.refocus.fromLogDistance;
    c.logDistance = from + (c.target.logDistance - from) * easeInOut(s);
    if (s >= 1) {
      c.logDistance = c.target.logDistance;
      c.refocus = null;
    }
  } else {
    const diff = c.target.logDistance - c.logDistance;
    c.logDistance =
      Math.abs(diff) < 1e-9
        ? c.target.logDistance
        : c.logDistance + diff * (1 - Math.exp(-dt / ZOOM_TAU));
  }
}

/**
 * The scene origin, written into `out`: the focus, or the eased blend of the old and new focus
 * during a refocus. `focusWorld(id, out)` writes a body's world position at the current t, and
 * is called with two different output vectors. The focus may be a body or a ship. At the end of a refocus the origin is exactly
 * the new focus.
 */
export function controllerOriginInto(
  c: CameraController,
  focusWorld: (ref: FocusRef, out: Vec3) => Vec3,
  out: Vec3,
): Vec3 {
  focusWorld(c.focus, out);
  if (!c.refocus) return out;
  const k = easeInOut(c.refocus.elapsed / c.refocus.duration);
  const from = focusWorld(c.refocus.from, scratchFrom);
  out.x = from.x + (out.x - from.x) * k;
  out.y = from.y + (out.y - from.y) * k;
  out.z = from.z + (out.z - from.z) * k;
  return out;
}
const scratchFrom = vec3(0, 0, 0);

/** Unit vector from the origin to the camera. */
function offsetDirection(c: CameraController): Vec3 {
  const { u, v, w } = poleBasis(c.pole);
  const cp = Math.cos(c.pitch);
  const sp = Math.sin(c.pitch);
  const cy = Math.cos(c.yaw);
  const sy = Math.sin(c.yaw);
  return vec3(
    cp * (cy * u.x + sy * v.x) + sp * w.x,
    cp * (cy * u.y + sy * v.y) + sp * w.y,
    cp * (cy * u.z + sy * v.z) + sp * w.z,
  );
}

/**
 * The camera's position relative to the origin, and its orientation: forward (towards the
 * origin) and up (the direction of increasing pitch, so it is defined at ±90°). Orthonormal.
 */
export function controllerPose(c: CameraController): { offset: Vec3; forward: Vec3; up: Vec3 } {
  const { u, v, w } = poleBasis(c.pole);
  const dir = offsetDirection(c);
  const cp = Math.cos(c.pitch);
  const sp = Math.sin(c.pitch);
  // The horizontal direction (in the pole's plane) of the camera, then up = ∂dir/∂pitch.
  const hx = Math.cos(c.yaw) * u.x + Math.sin(c.yaw) * v.x;
  const hy = Math.cos(c.yaw) * u.y + Math.sin(c.yaw) * v.y;
  const hz = Math.cos(c.yaw) * u.z + Math.sin(c.yaw) * v.z;
  const d = 10 ** c.logDistance;
  return {
    offset: vec3(d * dir.x, d * dir.y, d * dir.z),
    forward: vec3(-dir.x, -dir.y, -dir.z),
    up: vec3(-sp * hx + cp * w.x, -sp * hy + cp * w.y, -sp * hz + cp * w.z),
  };
}

/**
 * The pose a save keeps (S10-9 in planning/archive/sprint-10.md): the settled yaw, pitch and distance
 * (an animation's targets), about the ecliptic pole. After a snap to an orbit's plane, the view
 * direction is re-expressed about the ecliptic (its roll about the view axis is not kept).
 */
export function controllerSavedPose(c: CameraController): CameraPose {
  const distance = 10 ** c.target.logDistance;
  const ecliptic = Math.abs(c.pole.z - 1) < 1e-12;
  if (ecliptic) return { yaw: c.target.yaw, pitch: c.target.pitch, distance };
  const dir = offsetDirection({ ...c, yaw: c.target.yaw, pitch: c.target.pitch });
  return {
    yaw: Math.atan2(dir.y, dir.x),
    pitch: Math.asin(clamp(dir.z, -1, 1)),
    distance,
  };
}

/**
 * Puts the camera at a pose about the ecliptic pole, centred on `focus`, with no animation (a
 * load, S10-9). The distance is clamped to the focus's limits.
 */
export function setControllerPose(
  c: CameraController,
  focus: FocusRef,
  pose: CameraPose,
  minDist: number,
): void {
  c.focus = focus;
  c.pole = vec3(0, 0, 1);
  c.refocus = null;
  c.snap = null;
  c.limits.minLogDistance = Math.log10(minDist);
  c.yaw = pose.yaw;
  c.pitch = clamp(pose.pitch, -HALF_PI, HALF_PI);
  c.logDistance = clamp(
    Math.log10(pose.distance),
    c.limits.minLogDistance,
    c.limits.maxLogDistance,
  );
  c.target = { yaw: c.yaw, pitch: c.pitch, logDistance: c.logDistance };
}
