/**
 * Which way the wind blows along the ground on the mean, by place (sprint 16d): what carries a volcano's ash and draws out
 * sand and dust, brings rain, stirs the clouds and roughens the sea (`weather.ts`). A world stores no wind speeds: they are
 * the Earth's.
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

/** m/s, the mean winds near the ground in the first belts of winds on either side of the equator, and past those: the Earth's. */
const SPEEDS = [6.5, 9, 5] as const;

/** Eddies across a radius: many on a fast-turning world and a few great ones on a slow one, 5 on the Earth. */
export const swirlsOf = ({ radius, dayHours }: Pick<SurfaceInput, 'radius' | 'dayHours'>): number =>
  Math.max(1.5, Math.min(9, 5 * Math.sqrt(radius / dayHours / EARTH_SPIN)));

/** Which way a world turns about the pole its map has as north: 1 to the east, −1 to the west. */
export const spinOf = ({ backwards }: Pick<SurfaceInput, 'backwards'>): 1 | -1 =>
  backwards ? -1 : 1;

/** What the winds go by. */
export type WindInput = Pick<SurfaceInput, 'radius' | 'dayHours' | 'frame' | 'backwards'>;

/**
 * The wind at a latitude `at` times `beltEdge`, on a world that turns: how far to the way it turns and how far to
 * the pole, each −1 to 1. Trades back and to the equator inside the belt, westerlies on and to the pole outside it, and polar
 * easterlies past twice as far, as on the Earth; on a fast world, with its narrower belts, so on in turn to the pole.
 */
export function beltWind(at: number): { along: number; poleward: number } {
  let along = -1;
  for (let k = 1; k < 8; k++) {
    const from = k === 1 ? 0.85 : k === 2 ? 2 : k + 0.2;
    if (at <= from) break;
    along += (k % 2 ? 2 : -2) * smoothstep(from, from + 0.3, at);
  }
  return { along, poleward: 0.45 * along };
}

/**
 * How far air rises (1) or sinks (−1) over a latitude past the first dry belt, `at` times `beltEdge`, as the belts of `beltWind` meet and part in turn:
 * what clouds and rain both go by there. 0 up to that belt.
 */
export const furtherBelts = (at: number): number =>
  Math.cos(Math.PI * at) * smoothstep(1.7, 2.4, at);

/**
 * How far winds carry what hangs in them, over the Earth's: the power sunlight gives them, ρ u³, changes little from world to world, so they
 * slacken as the air gets denser, by ρ^−1/3 (the same rule as `airborneDust`'s, in `makeup.ts`).
 */
export function carriage({ atmosphere, temperature }: SurfaceInput['world']): number {
  const heavy = (MOLES[atmosphere.main] ?? 29) / 29;
  const density = ((atmosphere.pressure ?? 1) * heavy * 288) / temperature;
  return Math.max(0.2, Math.min(1, density ** (-1 / 3)));
}
const MOLES: Readonly<Record<string, number>> = { 'carbon-dioxide': 44, nitrogen: 28, water: 18 };

/** …and how hard it blows there, m/s: least between two belts, where it turns. */
export function beltSpeed(at: number): number {
  const { along } = beltWind(at);
  const belt = SPEEDS[Math.min(2, Math.max(0, Math.round(at - 0.5)))]!;
  return 2.5 + (belt - 2.5) * Math.abs(along);
}

/**
 * The way the wind goes at a place, a unit vector along the ground, on the mean: its belts (`beltWind`) on a world that
 * turns, and on one locked to its star in along the ground to the point under the star, where the air rises. `weather.ts`
 * adds what passes over: eddies and storms.
 */
export function windOf(input: WindInput): (d: Vec3) => Vec3 {
  const { frame } = input;
  const edge = Math.min(Math.PI / 2, beltEdge(input));
  const spin = spinOf(input);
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
      const { along, poleward } = beltWind(Math.abs(latitude) / edge);
      const east = spin * along;
      const north = poleward * Math.sign(z || 1);
      [u, v, w] = [(-y * east - x * z * north) / c, (x * east - y * z * north) / c, c * north];
    }
    const length = Math.hypot(u, v, w) || 1;
    return { x: u / length, y: v / length, z: w / length };
  };
}
