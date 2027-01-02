/** Where things are in a telescope's picture (sprint 16e): pure, in float64. */

import { addScaled, cross, dot, norm, normalize, type Vec3 } from '../../../foundation/math/vec3';
import { SENSOR_GRID, type View } from '../../../model/sensing';
import type { BodyBasis } from '../../../model/system/orientation';

/** A picture's place and way of looking. All is seen from the ship, which is the origin. */
export interface SensorFrame {
  forward: Vec3;
  right: Vec3;
  up: Vec3;
  /** Pixels: how wide it is; it is `SENSOR_GRID` high. */
  width: number;
  /** Pixels to one unit across at a unit's distance. */
  focal: number;
}

const NORTH: Vec3 = { x: 0, y: 0, z: 1 };
const ASIDE: Vec3 = { x: 1, y: 0, z: 0 };

/** Looks at a place `target` from the origin, with the ecliptic's north up, turned off it by the view's offset. */
export function lookAt(target: Vec3, { field, offset }: View, width: number): SensorFrame {
  const to = normalize(target);
  const aside = cross(to, NORTH);
  // Straight up or down, north is nowhere.
  const right0 = normalize(norm(aside) > 1e-9 ? aside : cross(to, ASIDE));
  const up0 = cross(right0, to);
  const forward = normalize(
    addScaled(addScaled(to, right0, Math.tan(offset[0])), up0, Math.tan(offset[1])),
  );
  const right = normalize(cross(forward, up0));
  return {
    forward,
    right,
    up: cross(right, forward),
    width,
    focal: SENSOR_GRID / 2 / Math.tan(field / 2),
  };
}

/** A target to turn about, where all that matters is what is beside it. */
const AHEAD: Vec3 = { x: 1, y: 0, z: 0 };

/** rad from the target, as `View.offset` is: what is at a place in the picture, pixels from its left and bottom edges. */
export function offsetAt(view: View, width: number, x: number, y: number): [number, number] {
  const { forward, right, up, focal } = lookAt(AHEAD, view, width);
  const aside = addScaled(forward, right, (x - width / 2) / focal);
  const way = addScaled(aside, up, (y - SENSOR_GRID / 2) / focal);
  const ahead = lookAt(AHEAD, { ...view, offset: [0, 0] }, width);
  const along = dot(way, ahead.forward);
  return [Math.atan(dot(way, ahead.right) / along), Math.atan(dot(way, ahead.up) / along)];
}

/** A part of a picture, pixels from its left and bottom edges. */
export interface Part {
  left: number;
  right: number;
  low: number;
  high: number;
}
/** Where a square of the sky is in a picture, past its edges too; null if none of it is in it. */
export function partOf(
  { offset, size }: { offset: View['offset']; size: number },
  view: View,
  width: number,
): Part | null {
  const frame = lookAt(AHEAD, view, width);
  const { x, y, depth } = placeIn(frame, lookAt(AHEAD, { ...view, offset }, width).forward, 0);
  const half = (frame.focal * size) / 2;
  const part = { left: x - half, right: x + half, low: y - half, high: y + half };
  const within = part.right > 0 && part.left < width && part.high > 0 && part.low < SENSOR_GRID;
  return depth > 0 && within ? part : null;
}
/** Whether any of a disc is in a part of a picture. */
export function meets(
  { left, right, low, high }: Part,
  { x, y, disc }: Pick<Placed, 'x' | 'y' | 'disc'>,
): boolean {
  const near = (v: number, from: number, to: number) => v - Math.min(to, Math.max(from, v));
  return Math.hypot(near(x, left, right), near(y, low, high)) <= disc;
}

/** A body's place in a picture, pixels from its left and bottom edges. */
export interface Placed {
  x: number;
  y: number;
  /** km along the line of sight; 0 or less is behind. */
  depth: number;
  /** km. */
  distance: number;
  /** Its disc's radius, pixels. */
  disc: number;
}

/** Where a ball of a radius (km) at a place seen from the ship (km) is. */
export function placeIn(
  { forward, right, up, width, focal }: SensorFrame,
  at: Vec3,
  radius: number,
): Placed {
  const depth = dot(at, forward);
  const distance = norm(at);
  return {
    x: width / 2 + (focal * dot(at, right)) / depth,
    y: SENSOR_GRID / 2 + (focal * dot(at, up)) / depth,
    depth,
    distance,
    disc: radius < distance ? (focal * radius) / Math.sqrt(distance ** 2 - radius ** 2) : Infinity,
  };
}

/** Whether any of it, out to `reach` pixels from its middle, is in the picture. */
export function inPicture(
  { width }: SensorFrame,
  { x, y, depth, disc }: Placed,
  reach = disc,
): boolean {
  if (disc === Infinity) return true;
  // Close by, the plane through the eye can cut it: then it may be anywhere.
  if (depth <= 0) return false;
  return x > -reach && x < width + reach && y > -reach && y < SENSOR_GRID + reach;
}

/** A body's own axes (`bodyOrientation`) as the ship has them: across, up and along its sight of a body at `at`. */
export function seenTurned({ x, y, z }: BodyBasis, at: Vec3): readonly Vec3[] {
  const { forward, right, up } = lookAt(at, { field: 1, offset: [0, 0] }, 1);
  return [x, y, z].map((v) => ({ x: dot(v, right), y: dot(v, up), z: dot(v, forward) }));
}

/** rad: the least turn that takes one set of axes to another: how far a body turned in the eyes of the ship, its spin and the change of side together. */
export function angleBetweenBases(a: readonly Vec3[] | null, b: readonly Vec3[] | null): number {
  if (!a || !b) return 0;
  // Of a turn by θ about a unit axis, the three cross products add up to 2 sin θ along it, and the dot products to 1 + 2 cos θ.
  let sines: Vec3 = { x: 0, y: 0, z: 0 };
  let dots = 0;
  a.forEach((v, k) => {
    sines = addScaled(sines, cross(v, b[k]!), 1);
    dots += dot(v, b[k]!);
  });
  return Math.atan2(norm(sines), dots - 1);
}
