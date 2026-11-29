/**
 * Closest approach between two objects (decisions S9-3, S9-4 and S9-13 in
 * planning/sprint-9.md), over a callback that gives B's state relative to A in one frame local
 * to the pair. The caller subtracts the two states in their common parent's frame, so nothing
 * here ever subtracts heliocentric magnitudes (decision 64).
 *
 * The minima of the separation are the sign changes of g = r·v (= ½ d|r|²/dt) from − to +,
 * found on a coarse sieve and refined by Brent. Rendezvous intervals then follow from the
 * minima: the separation is monotonic between a minimum and the neighbouring maximum, so each
 * crossing of the range is bracketed by one such piece.
 */

import { brent } from '../math/roots';
import type { StateVector } from './elements';

/** Relative state of B with respect to A at t, in one frame local to the pair. */
export type RelativeStateFn = (t: number, out: StateVector) => StateVector;

export interface Approach {
  t: number;
  /** km, centre to centre. */
  distance: number;
  /** km/s. */
  speed: number;
}

export interface ApproachSearch {
  t0: number;
  t1: number;
  /** Sieve step, s. */
  step: number;
  /** Refine only minima whose sampled distance minus |v_rel|·step is below this; Infinity = all. */
  cutoff?: number;
  /** Brent tolerance on t, s (default 1e-6). */
  xtol?: number;
}

export interface SeparationInterval {
  tStart: number;
  tEnd: number;
  /** The interval was already open at t0 (no crossing found there). */
  startsInside: boolean;
}

const DEFAULT_XTOL = 1e-6;

/**
 * Samples of |v_rel| on each monotonic piece of the separation inside the range, to find where
 * the speed test changes. A piece runs from a minimum to a maximum, so about half an orbit at
 * most; 16 samples there follow the relative speed's variation on an orbit.
 */
const SPEED_SAMPLES_PER_PIECE = 16;

/** Golden-section iterations for the maximum between two minima (the bracket shrinks to 1e-10). */
const GOLDEN_ITERATIONS = 48;
const INV_PHI = (Math.sqrt(5) - 1) / 2;

function newState(): StateVector {
  return { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
}

function rDotV(s: StateVector): number {
  return s.r.x * s.v.x + s.r.y * s.v.y + s.r.z * s.v.z;
}

function rNorm(s: StateVector): number {
  return Math.hypot(s.r.x, s.r.y, s.r.z);
}

function vNorm(s: StateVector): number {
  return Math.hypot(s.v.x, s.v.y, s.v.z);
}

/**
 * Local minima of |r_rel| on [t0, t1]: sign changes of r·v from − to +, refined by Brent.
 *
 * A bracket runs from the last sample with r·v < 0 to the next with r·v > 0, so exact zeros in
 * between (or a path that touches r·v = 0 without crossing) give no duplicate. Identical paths
 * (r_rel ≡ 0, S9-13) have r·v ≡ 0 and so no minima. A minimum at t0 or t1 itself, where the
 * separation is still falling or already rising, is not a local minimum and is not listed.
 */
export function closestApproaches(rel: RelativeStateFn, s: ApproachSearch): Approach[] {
  const { t0, t1, step } = s;
  if (!(step > 0) || !Number.isFinite(step)) {
    throw new RangeError(`step must be positive and finite, got ${step}`);
  }
  const cutoff = s.cutoff ?? Infinity;
  const xtol = s.xtol ?? DEFAULT_XTOL;
  const out: Approach[] = [];
  if (!(t1 > t0)) return out;

  const scratch = newState();
  const g = (t: number) => rDotV(rel(t, scratch));
  const steps = Math.max(1, Math.ceil((t1 - t0) / step - 1e-9));

  // The last sample with g < 0 since the last bracket, and its sieve value for the cutoff.
  let negT = NaN;
  let negSieve = Infinity;
  for (let i = 0; i <= steps; i++) {
    const t = i === steps ? t1 : t0 + i * step;
    rel(t, scratch);
    const gt = rDotV(scratch);
    if (!Number.isFinite(gt)) {
      negT = NaN;
      continue;
    }
    const sieve = rNorm(scratch) - vNorm(scratch) * step;
    if (gt < 0) {
      negT = t;
      negSieve = sieve;
    } else if (gt > 0 && !Number.isNaN(negT)) {
      if (Math.min(negSieve, sieve) < cutoff) {
        const root = brent(g, negT, t, { xtol });
        rel(root.x, scratch);
        out.push({ t: root.x, distance: rNorm(scratch), speed: vNorm(scratch) });
      }
      negT = NaN;
    }
  }
  return out;
}

/** The maximum of f on [a, b] by golden section; f is assumed unimodal there (or monotonic). */
function goldenMax(f: (t: number) => number, a: number, b: number): number {
  let lo = a;
  let hi = b;
  let x1 = hi - INV_PHI * (hi - lo);
  let x2 = lo + INV_PHI * (hi - lo);
  let f1 = f(x1);
  let f2 = f(x2);
  for (let i = 0; i < GOLDEN_ITERATIONS; i++) {
    if (f1 < f2) {
      lo = x1;
      x1 = x2;
      f1 = f2;
      x2 = lo + INV_PHI * (hi - lo);
      f2 = f(x2);
    } else {
      hi = x2;
      x2 = x1;
      f2 = f1;
      x1 = hi - INV_PHI * (hi - lo);
      f1 = f(x1);
    }
  }
  // Prefer an end if it is higher: on a monotonic piece the maximum is there.
  let best = f1 >= f2 ? x1 : x2;
  let fBest = Math.max(f1, f2);
  if (f(a) > fBest) {
    best = a;
    fBest = f(a);
  }
  if (f(b) > fBest) best = b;
  return best;
}

/** Brent on f over [a, b], where f(a) and f(b) have opposite signs (or one is zero). */
function crossing(f: (t: number) => number, a: number, b: number, xtol: number): number {
  return brent(f, a, b, { xtol }).x;
}

/**
 * The intervals within [t0, t1] where (|r_rel| − surface) ≤ range and |v_rel| ≤ speed, given the
 * minima already found: the crossings on each side by Brent, intersected with the speed test.
 * An interval open at t0 starts at t0.
 *
 * The separation from the surface is clamped at 0 (no impacts with minor bodies, S9-3), which
 * doesn't change the test for range ≥ 0. Between consecutive minima (and t0, t1) the maximum is
 * found by golden section, so the separation is monotonic on each piece between an extremum and
 * the next, and each piece holds at most one crossing of the range. The speed test is sampled on
 * each piece inside the range (`SPEED_SAMPLES_PER_PIECE`) and its crossings refined by Brent.
 *
 * Identical paths (S9-13) have a constant separation of 0 and speed 0, so the whole window is one
 * interval with startsInside true.
 */
export function separationIntervals(
  rel: RelativeStateFn,
  minima: readonly Approach[],
  s: { t0: number; t1: number; range: number; speed: number; surface: number },
): SeparationInterval[] {
  const { t0, t1 } = s;
  const out: SeparationInterval[] = [];
  if (!(t1 >= t0)) return out;

  const scratch = newState();
  const limit = s.surface + s.range;
  const dist = (t: number) => rNorm(rel(t, scratch)) - limit;
  const sep = (t: number) => rNorm(rel(t, scratch));
  const spd = (t: number) => vNorm(rel(t, scratch)) - s.speed;
  const xtol = DEFAULT_XTOL;

  // The extrema in order: t0, then a maximum and a minimum in turn, then a maximum and t1.
  const mins = minima
    .map((m) => m.t)
    .filter((t) => t > t0 && t < t1)
    .sort((a, b) => a - b);
  const nodes = [t0, ...mins, t1];
  const points: number[] = [t0];
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1]!;
    const b = nodes[i]!;
    if (b > a) {
      const x = goldenMax(sep, a, b);
      if (x > points[points.length - 1]! && x < b) points.push(x);
      points.push(b);
    }
  }

  // Walk the monotonic pieces, collecting the intervals inside the range.
  const inRange: [number, number][] = [];
  let open: number | null = dist(t0) <= 0 ? t0 : null;
  let dPrev = dist(t0);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const dB = dist(b);
    if (open === null && dB <= 0) {
      open = dPrev > 0 ? crossing(dist, a, b, xtol) : a;
    } else if (open !== null && dB > 0) {
      const tx = dPrev <= 0 ? crossing(dist, a, b, xtol) : a;
      inRange.push([open, tx]);
      open = null;
    }
    dPrev = dB;
  }
  if (open !== null) inRange.push([open, t1]);

  // Intersect each with the speed test, sampled on the pieces inside it.
  for (const [lo, hi] of inRange) {
    const cuts = [lo, ...points.filter((t) => t > lo && t < hi), hi];
    let start: number | null = spd(lo) <= 0 ? lo : null;
    let sPrev = spd(lo);
    let tPrev = lo;
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1]!;
      const b = cuts[i]!;
      for (let k = 1; k <= SPEED_SAMPLES_PER_PIECE; k++) {
        const t = k === SPEED_SAMPLES_PER_PIECE ? b : a + ((b - a) * k) / SPEED_SAMPLES_PER_PIECE;
        const sT = spd(t);
        if (start === null && sT <= 0) {
          start = sPrev > 0 ? crossing(spd, tPrev, t, xtol) : tPrev;
        } else if (start !== null && sT > 0) {
          const tx = sPrev <= 0 ? crossing(spd, tPrev, t, xtol) : tPrev;
          out.push({ tStart: start, tEnd: tx, startsInside: start === t0 });
          start = null;
        }
        sPrev = sT;
        tPrev = t;
      }
    }
    if (start !== null) out.push({ tStart: start, tEnd: hi, startsInside: start === t0 });
  }
  return out;
}

/** Whether two radial bands [lo, hi] come within `margin` of each other. */
export function bandsOverlap(a: [number, number], b: [number, number], margin: number): boolean {
  return a[0] - margin <= b[1] && b[0] - margin <= a[1];
}
