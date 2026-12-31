/**
 * The pixel grid of a surface map and directions on the sphere (S16d-19 in planning/sprint-16d.md).
 *
 * A map is equirectangular: rows from the north pole, east longitudes from −180° at its left edge, so 0° is
 * at the centre. Body-fixed directions have z on the north pole and x on the prime meridian.
 */

import type { Vec3 } from '../../foundation/math/vec3';

/** Rad, the latitude of a row's pixel centres. */
export const rowLatitude = (row: number, height: number): number =>
  Math.PI / 2 - ((row + 0.5) * Math.PI) / height;

/** Rad, the east longitude of a column's pixel centres. */
export const columnLongitude = (column: number, width: number): number =>
  ((column + 0.5) * 2 * Math.PI) / width - Math.PI;

export function directionOf(latitude: number, longitude: number): Vec3 {
  const c = Math.cos(latitude);
  return { x: c * Math.cos(longitude), y: c * Math.sin(longitude), z: Math.sin(latitude) };
}

export const latitudeOf = (d: Vec3): number => Math.asin(Math.max(-1, Math.min(1, d.z)));
export const longitudeOfDirection = (d: Vec3): number => Math.atan2(d.y, d.x);

/** The straight line between two points of the unit sphere this angle (rad) apart. */
export const chordOf = (angle: number): number => 2 * Math.sin(Math.min(angle, Math.PI) / 2);

/** Rad: how far apart two points are that this straight line joins; half round for a longer one than any. */
export const angleOf = (chord: number): number => 2 * Math.asin(Math.min(1, chord / 2));

/** Nearly evenly spread points on the sphere (a Fibonacci lattice), each standing for as much ground. */
export function evenPoints(count: number): Vec3[] {
  const turn = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, k) => {
    const z = 1 - (2 * k + 1) / count;
    const c = Math.sqrt(1 - z * z);
    return { x: c * Math.cos(k * turn), y: c * Math.sin(k * turn), z };
  });
}

/** 0 at `a` and under, 1 at `b` and over, smooth between. */
export function smoothstep(a: number, b: number, x: number): number {
  const t = (x - a) / (b - a);
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
}
