/**
 * Which way the wind blows along the ground, by place (sprint 16d): what carries a volcano's ash and draws out
 * sand and dust. Only a direction: wind speeds aren't stored.
 */

import type { Vec3 } from '../../foundation/math/vec3';
import type { SurfaceInput } from './input';
import { smoothstep } from './sphere';

/** rad and h: where the Earth's dry belts lie, at its spin and size. */
const EARTH_BELT = (28 * Math.PI) / 180;
export const EARTH_SPIN = 6371 / 23.93;

/**
 * Rad: the latitude where the air that rose at the equator sinks again. It nears the equator as spin and size
 * grow; the power of a half lies between a fixed belt and the 1 / (spin × radius) of Held & Hou (1980), who
 * leave out the storms outside it. Past the pole: one great cell, and no belt.
 */
export const beltEdge = ({ radius, dayHours }: Pick<SurfaceInput, 'radius' | 'dayHours'>): number =>
  EARTH_BELT * Math.sqrt(EARTH_SPIN / (radius / dayHours));

/**
 * The way the wind goes at a place, a unit vector along the ground. On a world that turns: trades to the
 * west and the equator inside the belt, westerlies to the east and the pole outside it, and polar easterlies
 * past twice as far, as on the Earth. On one locked to its star: in along the ground to the point under the
 * star, where the air rises.
 */
export function windOf(input: SurfaceInput): (d: Vec3) => Vec3 {
  const { frame } = input;
  const edge = Math.min(Math.PI / 2, beltEdge(input));
  const fx = Math.cos(frame.facing ?? 0);
  const fy = Math.sin(frame.facing ?? 0);
  return ({ x, y, z }) => {
    let u: number;
    let v: number;
    let w: number;
    if (frame.dayside) {
      const dot = x * fx + y * fy;
      [u, v, w] = [fx - dot * x, fy - dot * y, -dot * z];
    } else {
      const c = Math.hypot(x, y) || 1e-9;
      const latitude = Math.asin(Math.max(-1, Math.min(1, z)));
      const at = Math.abs(latitude) / edge;
      // East is positive, and so is towards the pole.
      const east = -1 + 2 * smoothstep(0.85, 1.15, at) - 2 * smoothstep(2, 2.3, at);
      const north = 0.45 * east * Math.sign(z || 1);
      [u, v, w] = [(-y * east - x * z * north) / c, (x * east - y * z * north) / c, c * north];
    }
    const length = Math.hypot(u, v, w) || 1;
    return { x: u / length, y: v / length, z: w / length };
  };
}
