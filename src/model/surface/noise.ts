/**
 * Seeded gradient noise in three dimensions (Perlin 1985 and 2002, with 256 gradients spread evenly
 * over the sphere in place of his twelve). Sampled at a place's unit vector, it has no seam and no
 * pinching at the poles (S16d-19 in planning/sprint-16d.md).
 */

import { next, shuffle, type Rng } from '../../foundation/math/rng';
import { evenPoints } from './sphere';

export interface Noise {
  /** 0 to 255 shuffled, twice over, so that a sum of an entry and an index needs no wrap. */
  perm: Uint8Array;
  /** Each field its own place in the lattice, as the lattice's points are zeros of the noise. */
  offset: readonly [number, number, number];
}

const GRADIENTS = evenPoints(256);
const GX = Float64Array.from(GRADIENTS, (g) => g.x);
const GY = Float64Array.from(GRADIENTS, (g) => g.y);
const GZ = Float64Array.from(GRADIENTS, (g) => g.z);

export function createNoise(rng: Rng): Noise {
  const order = shuffle(
    rng,
    Array.from({ length: 256 }, (_, k) => k),
  );
  return {
    perm: Uint8Array.from([...order, ...order]),
    offset: [next(rng) * 256, next(rng) * 256, next(rng) * 256],
  };
}

/** The noise at a point: mean 0, within about ±0.9, mostly within ±0.4. Features are about 1 wide. */
export function noiseAt(noise: Noise, x: number, y: number, z: number): number {
  const p = noise.perm;
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  const fz = Math.floor(z);
  const i = fx & 255;
  const j = fy & 255;
  const k = fz & 255;
  const x0 = x - fx;
  const y0 = y - fy;
  const z0 = z - fz;
  const x1 = x0 - 1;
  const y1 = y0 - 1;
  const z1 = z0 - 1;
  const u = x0 * x0 * x0 * (x0 * (x0 * 6 - 15) + 10);
  const v = y0 * y0 * y0 * (y0 * (y0 * 6 - 15) + 10);
  const w = z0 * z0 * z0 * (z0 * (z0 * 6 - 15) + 10);
  const a = p[i]!;
  const b = p[i + 1]!;
  const aa = p[a + j]!;
  const ab = p[a + j + 1]!;
  const ba = p[b + j]!;
  const bb = p[b + j + 1]!;
  const g0 = p[aa + k]!;
  const g1 = p[ba + k]!;
  const g2 = p[ab + k]!;
  const g3 = p[bb + k]!;
  const g4 = p[aa + k + 1]!;
  const g5 = p[ba + k + 1]!;
  const g6 = p[ab + k + 1]!;
  const g7 = p[bb + k + 1]!;
  const n0 = GX[g0]! * x0 + GY[g0]! * y0 + GZ[g0]! * z0;
  const n1 = GX[g1]! * x1 + GY[g1]! * y0 + GZ[g1]! * z0;
  const n2 = GX[g2]! * x0 + GY[g2]! * y1 + GZ[g2]! * z0;
  const n3 = GX[g3]! * x1 + GY[g3]! * y1 + GZ[g3]! * z0;
  const n4 = GX[g4]! * x0 + GY[g4]! * y0 + GZ[g4]! * z1;
  const n5 = GX[g5]! * x1 + GY[g5]! * y0 + GZ[g5]! * z1;
  const n6 = GX[g6]! * x0 + GY[g6]! * y1 + GZ[g6]! * z1;
  const n7 = GX[g7]! * x1 + GY[g7]! * y1 + GZ[g7]! * z1;
  const m0 = n0 + u * (n1 - n0);
  const m1 = n2 + u * (n3 - n2);
  const m2 = n4 + u * (n5 - n4);
  const m3 = n6 + u * (n7 - n6);
  const q0 = m0 + v * (m1 - m0);
  const q1 = m2 + v * (m3 - m2);
  return q0 + w * (q1 - q0);
}

/**
 * Three noises at one point, each by itself like `noiseAt`, times `much` added to a place: for bending one field by others
 * at about half the cost of three. They share the lattice, but at each of its points have gradients of their own.
 */
export function bendBy(noise: Noise, frequency: number, much: number, place: Float64Array): void {
  const p = noise.perm;
  const x = place[0]! * frequency + noise.offset[0];
  const y = place[1]! * frequency + noise.offset[1];
  const z = place[2]! * frequency + noise.offset[2];
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  const fz = Math.floor(z);
  const i = fx & 255;
  const j = fy & 255;
  const k = fz & 255;
  const x0 = x - fx;
  const y0 = y - fy;
  const z0 = z - fz;
  const u = x0 * x0 * x0 * (x0 * (x0 * 6 - 15) + 10);
  const v = y0 * y0 * y0 * (y0 * (y0 * 6 - 15) + 10);
  const w = z0 * z0 * z0 * (z0 * (z0 * 6 - 15) + 10);
  let a = 0;
  let b = 0;
  let c = 0;
  for (let n = 0; n < 8; n++) {
    const sx = n & 1;
    const sy = (n >> 1) & 1;
    const sz = n >> 2;
    const g = p[p[p[i + sx]! + j + sy]! + k + sz]!;
    const dx = x0 - sx;
    const dy = y0 - sy;
    const dz = z0 - sz;
    const weight = (sx ? u : 1 - u) * (sy ? v : 1 - v) * (sz ? w : 1 - w);
    const g2 = p[g + 71]!;
    const g3 = p[g + 149]!;
    a += weight * (GX[g]! * dx + GY[g]! * dy + GZ[g]! * dz);
    b += weight * (GX[g2]! * dx + GY[g2]! * dy + GZ[g2]! * dz);
    c += weight * (GX[g3]! * dx + GY[g3]! * dy + GZ[g3]! * dz);
  }
  place[0]! += much * a;
  place[1]! += much * b;
  place[2]! += much * c;
}

/** A field over the sphere, by a body-fixed direction. */
export type Field = (x: number, y: number, z: number) => number;

/** Numbers an octave keeps for the lattice cell it was last in (`octavesOf`). */
const KEPT = 15;

/**
 * Octaves of noise added up from `frequency` (features across a radius), each twice as fine and `gain`
 * as strong as the one before.
 *
 * Made ready once and then asked place by place, as a map asks some twenty million times. Along a row
 * of a map z doesn't change and a place is mostly in the lattice cell of the one before, so each octave
 * keeps what doesn't change with x and y: at each of the cell's four upright edges, the two gradients'
 * planes already mixed by height, as three numbers. What is kept depends on the cell and on z alone, so
 * the value at a place is the same whatever was asked before it.
 */
export function octavesOf(noise: Noise, frequency: number, octaves: number, gain = 0.5): Field {
  const p = noise.perm;
  const ox = noise.offset[0];
  const oy = noise.offset[1];
  const oz = noise.offset[2];
  // By octave: the cell's x and y, z, then a constant, an x part and a y part for each edge.
  const kept = new Float64Array(KEPT * octaves).fill(NaN);

  const enter = (at: number, fx: number, fy: number, z: number): void => {
    kept[at] = fx;
    kept[at + 1] = fy;
    kept[at + 2] = z;
    const fz = Math.floor(z);
    const i = fx & 255;
    const j = fy & 255;
    const k = fz & 255;
    const z0 = z - fz;
    const w = z0 * z0 * z0 * (z0 * (z0 * 6 - 15) + 10);
    // The lower gradient's share of the mix, the upper one's, and each with its height above it.
    const l = 1 - w;
    const lz = l * z0;
    const wz = w * (z0 - 1);
    const a = p[i]! + j;
    const b = p[i + 1]! + j;
    const c0 = p[a]! + k;
    const c1 = p[b]! + k;
    const c2 = p[a + 1]! + k;
    const c3 = p[b + 1]! + k;
    let low = p[c0]!;
    let high = p[c0 + 1]!;
    kept[at + 3] = lz * GZ[low]! + wz * GZ[high]!;
    kept[at + 4] = l * GX[low]! + w * GX[high]!;
    kept[at + 5] = l * GY[low]! + w * GY[high]!;
    low = p[c1]!;
    high = p[c1 + 1]!;
    let gx = l * GX[low]! + w * GX[high]!;
    let gy = l * GY[low]! + w * GY[high]!;
    kept[at + 6] = lz * GZ[low]! + wz * GZ[high]! - gx;
    kept[at + 7] = gx;
    kept[at + 8] = gy;
    low = p[c2]!;
    high = p[c2 + 1]!;
    gx = l * GX[low]! + w * GX[high]!;
    gy = l * GY[low]! + w * GY[high]!;
    kept[at + 9] = lz * GZ[low]! + wz * GZ[high]! - gy;
    kept[at + 10] = gx;
    kept[at + 11] = gy;
    low = p[c3]!;
    high = p[c3 + 1]!;
    gx = l * GX[low]! + w * GX[high]!;
    gy = l * GY[low]! + w * GY[high]!;
    kept[at + 12] = lz * GZ[low]! + wz * GZ[high]! - gx - gy;
    kept[at + 13] = gx;
    kept[at + 14] = gy;
  };

  return (x, y, z) => {
    let sum = 0;
    let f = frequency;
    let strength = 1;
    for (let at = 0; at < kept.length; at += KEPT) {
      const px = x * f + ox;
      const py = y * f + oy;
      const pz = z * f + oz;
      const fx = Math.floor(px);
      const fy = Math.floor(py);
      if (kept[at + 2] !== pz || kept[at] !== fx || kept[at + 1] !== fy) enter(at, fx, fy, pz);
      const x0 = px - fx;
      const y0 = py - fy;
      const u = x0 * x0 * x0 * (x0 * (x0 * 6 - 15) + 10);
      const v = y0 * y0 * y0 * (y0 * (y0 * 6 - 15) + 10);
      const n0 = kept[at + 3]! + kept[at + 4]! * x0 + kept[at + 5]! * y0;
      const n1 = kept[at + 6]! + kept[at + 7]! * x0 + kept[at + 8]! * y0;
      const n2 = kept[at + 9]! + kept[at + 10]! * x0 + kept[at + 11]! * y0;
      const n3 = kept[at + 12]! + kept[at + 13]! * x0 + kept[at + 14]! * y0;
      const m0 = n0 + u * (n1 - n0);
      const m1 = n2 + u * (n3 - n2);
      sum += strength * (m0 + v * (m1 - m0));
      f *= 2;
      strength *= gain;
    }
    return sum;
  };
}

/** The same octaves at one place, for fields asked at places in no order (or bent, whose z changes). */
export function fbm(
  noise: Noise,
  x: number,
  y: number,
  z: number,
  frequency: number,
  octaves: number,
  gain = 0.5,
): number {
  const { offset } = noise;
  let sum = 0;
  let f = frequency;
  let strength = 1;
  for (let o = 0; o < octaves; o++) {
    sum += strength * noiseAt(noise, x * f + offset[0], y * f + offset[1], z * f + offset[2]);
    f *= 2;
    strength *= gain;
  }
  return sum;
}

/** Pixels a noise feature must span to be drawn: finer ones would only speckle. */
const PIXELS_PER_FEATURE = 2;

/**
 * How many octaves from `frequency` a map this wide can hold. A smaller map has the same coarse
 * octaves as a larger one, so it is the larger one blurred.
 */
export function octavesFor(frequency: number, width: number): number {
  const finest = width / (2 * Math.PI * PIXELS_PER_FEATURE);
  return Math.max(1, 1 + Math.floor(Math.log2(Math.max(1, finest / frequency))));
}
