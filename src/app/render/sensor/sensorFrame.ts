/** Where things are in a telescope's picture (sprint 16e): pure, in float64. */

import { addScaled, cross, dot, norm, normalize, type Vec3 } from '../../../foundation/math/vec3';
import { SENSOR_GRID, type View } from '../../../model/sensing';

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
