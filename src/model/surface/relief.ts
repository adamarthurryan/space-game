/**
 * The ground's own rise and fall, before any crater: broad noise from the world's seed. Features are
 * placed by its coarse part, which every size of map shares.
 */

import { createRng, fork, range } from '../../foundation/math/rng';
import type { Vec3 } from '../../foundation/math/vec3';
import type { SurfaceInput } from './input';
import { createNoise, fbm, noiseAt, octavesFor, octavesOf, type Field } from './noise';

export interface Relief {
  /** The coarse part, about −0.6 to 0.6, the same for every map of the world. */
  coarse: Field;
  /** The rest, to what a map this wide can show, on the same scale. */
  detail(width: number): Field;
  /** The same in two parts, for ground that weather has worked on: its hills, the same on every map… */
  hills: Field;
  /** …and all that is finer. */
  fine(width: number): Field;
}

/** Octaves in the coarse part: features down to about an eighth of a radius. */
const COARSE_OCTAVES = 3;
/** Octaves of the hills. */
const HILL_OCTAVES = 2;
/** How much weaker each finer octave is: rough ground, whose height goes nearly as its width. */
const GAIN = 0.55;

export function baseRelief(input: SurfaceInput): Relief {
  const rng = fork(createRng(input.world.seed), 'relief');
  const broad = createNoise(rng);
  const fine = createNoise(rng);
  // From two or three great swells to a dozen: each world its own.
  const frequency = range(rng, 1, 2.4);
  const warp = range(rng, 0.1, 0.5);
  const [ox, oy, oz] = broad.offset;
  const start = frequency * 2 ** COARSE_OCTAVES;
  const strength = GAIN ** COARSE_OCTAVES;
  const hills = octavesOf(fine, start, HILL_OCTAVES, GAIN);
  const finer = start * 2 ** HILL_OCTAVES;
  return {
    hills: (x, y, z) => strength * hills(x, y, z),
    fine(width) {
      const octaves = octavesOf(fine, finer, octavesFor(finer, width), GAIN);
      return (x, y, z) => strength * GAIN ** HILL_OCTAVES * octaves(x, y, z);
    },
    coarse(x, y, z) {
      // Bent by one broad swell, so that the shapes aren't all round.
      const w = warp * noiseAt(broad, y * 1.7 + oy, z * 1.7 + oz, x * 1.7 + ox);
      return fbm(broad, x + w, y - w, z + w, frequency, COARSE_OCTAVES, GAIN);
    },
    detail(width) {
      const octaves = octavesOf(fine, start, octavesFor(start, width), GAIN);
      return (x, y, z) => strength * octaves(x, y, z);
    },
  };
}

/** The `count` points where `height` is lowest, lowest first, each `apart` (rad) from the others. */
export function lowest(
  points: readonly Vec3[],
  height: (x: number, y: number, z: number) => number,
  count: number,
  apart: number,
): Vec3[] {
  return lowestOf(new Map(points.map((p) => [p, height(p.x, p.y, p.z)])), count, apart);
}

/** The same, from points with their heights. */
export function lowestOf(at: ReadonlyMap<Vec3, number>, count: number, apart: number): Vec3[] {
  const ranked = [...at].map(([p, h]) => ({ p, h })).sort((a, b) => a.h - b.h || a.p.z - b.p.z);
  const near = Math.cos(apart);
  const out: Vec3[] = [];
  for (const { p } of ranked) {
    if (out.length >= count) break;
    if (out.every((q) => p.x * q.x + p.y * q.y + p.z * q.z < near)) out.push(p);
  }
  return out;
}
