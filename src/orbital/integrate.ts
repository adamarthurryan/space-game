/**
 * Numerical integration for finite burns (sprint 11, decisions S11-8 and S11-10).
 *
 * `dormandPrince` is the Dormand–Prince 5(4) pair with FSAL (the last stage of a step is the
 * first of the next) and the 4th-order dense output of Hairer, Nørsett and Wanner's DOPRI5.
 * Events are sign changes of g between accepted steps, refined with Brent on the dense output;
 * the step is then re-taken exactly to the event's time, so the state returned there carries the
 * 5th-order step's accuracy, not the dense output's.
 *
 * Deterministic: no wall clock, no randomness, and the same sequence of operations for the same
 * inputs. `hermite5` interpolates stored samples between steps (quintic Hermite from r, v, a).
 */

import { brent } from '../math/roots';
import type { Vec3 } from '../math/vec3';
import type { StateVector } from './elements';

/** y' = f(t, y); y has `n` components. Writes into `dy`, allocates nothing. */
export type Derivative = (t: number, y: Float64Array, dy: Float64Array) => void;

/** Relative tolerance of every burn integration (S11-8). */
export const BURN_RTOL = 1e-11;
/** Absolute tolerances of a [r, v] state: 1e-6 km and 1e-9 km/s (S11-8). */
export const BURN_ATOL: Readonly<Float64Array> = Float64Array.of(
  1e-6,
  1e-6,
  1e-6,
  1e-9,
  1e-9,
  1e-9,
);
/** Default cap on accepted steps. */
export const MAX_STEPS = 100_000;

export interface IntegrateOptions {
  /** Default `BURN_RTOL`. */
  rtol?: number;
  /** Per component, or one value for all. Default `BURN_ATOL` (a 6-component state only). */
  atol?: number | Readonly<Float64Array>;
  /** Bounds the step at the current state (the SOI-entry bound, duration/16). */
  maxStep: (t: number, y: Float64Array) => number;
  /** Hard cap on accepted steps; exceeding it throws (a bug, not a game state). Default 100 000. */
  maxSteps?: number;
}

/** Sign change of g between steps ⇒ an event, refined with Brent on the dense output. */
export interface IntegrateEvent {
  id: string;
  g: (t: number, y: Float64Array) => number;
  /** +1: only rising crossings (outbound), −1: falling, 0: both. */
  direction: 1 | -1 | 0;
  /** Ignore crossings before this time (MIN_SEGMENT_S after a boundary start). */
  notBefore?: number;
}

/** One accepted step's end: the state and its derivative (FSAL: free). Own arrays, not shared. */
export interface IntegrateStep {
  t: number;
  y: Float64Array;
  dy: Float64Array;
}

export interface IntegrateResult {
  /** Accepted step ends, including t0 and the stop time. */
  steps: IntegrateStep[];
  tEnd: number;
  /** The event that stopped it, or null at t1. Ties: the order of `events`. */
  event: string | null;
  /** Derivative evaluations and rejected steps, for tests and the performance notes. */
  evaluations: number;
  rejected: number;
}

// ---- Dormand–Prince 5(4) coefficients --------------------------------------------------------

const C2 = 1 / 5;
const C3 = 3 / 10;
const C4 = 4 / 5;
const C5 = 8 / 9;

const A21 = 1 / 5;
const A31 = 3 / 40;
const A32 = 9 / 40;
const A41 = 44 / 45;
const A42 = -56 / 15;
const A43 = 32 / 9;
const A51 = 19372 / 6561;
const A52 = -25360 / 2187;
const A53 = 64448 / 6561;
const A54 = -212 / 729;
const A61 = 9017 / 3168;
const A62 = -355 / 33;
const A63 = 46732 / 5247;
const A64 = 49 / 176;
const A65 = -5103 / 18656;
// The 5th-order weights (row 7 of the tableau: FSAL).
const A71 = 35 / 384;
const A73 = 500 / 1113;
const A74 = 125 / 192;
const A75 = -2187 / 6784;
const A76 = 11 / 84;

// 5th − 4th order weights: the error estimate.
const E1 = 71 / 57600;
const E3 = -71 / 16695;
const E4 = 71 / 1920;
const E5 = -17253 / 339200;
const E6 = 22 / 525;
const E7 = -1 / 40;

// Dense output (Hairer's DOPRI5 `contd5`).
const D1 = -12715105075 / 11282082432;
const D3 = 87487479700 / 32700410799;
const D4 = -10690763975 / 1880347072;
const D5 = 701980252875 / 199316789632;
const D6 = -1453857185 / 822651844;
const D7 = 69997945 / 29380423;

const SAFETY = 0.9;
const MIN_FACTOR = 0.2;
const MAX_FACTOR = 5;
/** Brent's tolerance on an event's time, s. */
const EVENT_XTOL = 1e-9;

/**
 * Integrates y' = f(t, y) from t0 to t1 (t1 ≥ t0), stopping early at the first event. Throws on
 * more than `maxSteps` accepted steps or a step that underflows (both bugs, not game states).
 */
export function dormandPrince(
  f: Derivative,
  t0: number,
  y0: Float64Array,
  t1: number,
  events: readonly IntegrateEvent[],
  opts: IntegrateOptions,
): IntegrateResult {
  const n = y0.length;
  if (!(t1 >= t0)) throw new RangeError(`t1 must be ≥ t0: ${t0} → ${t1}`);
  const rtol = opts.rtol ?? BURN_RTOL;
  const atol = atolArray(opts.atol, n);
  const maxSteps = opts.maxSteps ?? MAX_STEPS;

  // Scratch, allocated once per call.
  const k1 = new Float64Array(n);
  const k2 = new Float64Array(n);
  const k3 = new Float64Array(n);
  const k4 = new Float64Array(n);
  const k5 = new Float64Array(n);
  const k6 = new Float64Array(n);
  const k7 = new Float64Array(n);
  const yStage = new Float64Array(n);
  const yNew = new Float64Array(n);
  const dense: Dense = [
    new Float64Array(n),
    new Float64Array(n),
    new Float64Array(n),
    new Float64Array(n),
  ];
  const yDense = new Float64Array(n);

  let t = t0;
  const y = Float64Array.from(y0);
  f(t, y, k1);
  let evaluations = 1;
  let rejected = 0;
  const steps: IntegrateStep[] = [{ t, y: Float64Array.from(y), dy: Float64Array.from(k1) }];
  if (t1 === t0) return { steps, tEnd: t, event: null, evaluations, rejected };

  // g at the last accepted step; NaN until the event's window (`notBefore`) opens.
  const gPrev = events.map((ev) =>
    ev.notBefore !== undefined && ev.notBefore > t ? NaN : ev.g(t, y),
  );

  /** One Dormand–Prince step of size h from (t, y, k1): yNew, k7 and the error norm. */
  const step = (h: number): number => {
    for (let i = 0; i < n; i++) yStage[i] = y[i]! + h * A21 * k1[i]!;
    f(t + C2 * h, yStage, k2);
    for (let i = 0; i < n; i++) yStage[i] = y[i]! + h * (A31 * k1[i]! + A32 * k2[i]!);
    f(t + C3 * h, yStage, k3);
    for (let i = 0; i < n; i++) {
      yStage[i] = y[i]! + h * (A41 * k1[i]! + A42 * k2[i]! + A43 * k3[i]!);
    }
    f(t + C4 * h, yStage, k4);
    for (let i = 0; i < n; i++) {
      yStage[i] = y[i]! + h * (A51 * k1[i]! + A52 * k2[i]! + A53 * k3[i]! + A54 * k4[i]!);
    }
    f(t + C5 * h, yStage, k5);
    for (let i = 0; i < n; i++) {
      yStage[i] =
        y[i]! + h * (A61 * k1[i]! + A62 * k2[i]! + A63 * k3[i]! + A64 * k4[i]! + A65 * k5[i]!);
    }
    f(t + h, yStage, k6);
    for (let i = 0; i < n; i++) {
      yNew[i] =
        y[i]! + h * (A71 * k1[i]! + A73 * k3[i]! + A74 * k4[i]! + A75 * k5[i]! + A76 * k6[i]!);
    }
    f(t + h, yNew, k7);
    evaluations += 6;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const e =
        h * (E1 * k1[i]! + E3 * k3[i]! + E4 * k4[i]! + E5 * k5[i]! + E6 * k6[i]! + E7 * k7[i]!);
      const sc = atol[i]! + rtol * Math.max(Math.abs(y[i]!), Math.abs(yNew[i]!));
      sum += (e / sc) * (e / sc);
    }
    return Math.sqrt(sum / n);
  };

  let h = Math.min(initialStep(f, t, y, k1, atol, rtol, yStage, k2), t1 - t);
  evaluations += 1;
  let lastRejected = false;

  for (let accepted = 0; ;) {
    h = Math.min(h, opts.maxStep(t, y), t1 - t);
    if (h === t1 - t && t + h === t && steps.length > 1) {
      // Steps capped at a fraction of the span can sum to just short of t1, by less than t's
      // resolution: that last step is t1 itself.
      steps[steps.length - 1]!.t = t1;
      return { steps, tEnd: t1, event: null, evaluations, rejected };
    }
    if (!(h > 0) || t + h === t) {
      throw new RangeError(`Step size underflow at t = ${t} (h = ${h})`);
    }
    const err = step(h);
    if (!(err <= 1)) {
      rejected++;
      const factor = Number.isFinite(err) ? SAFETY * Math.pow(err, -0.2) : MIN_FACTOR;
      h *= Math.max(MIN_FACTOR, Math.min(1, factor));
      lastRejected = true;
      continue;
    }
    if (++accepted > maxSteps) {
      throw new RangeError(`More than ${maxSteps} accepted steps between t = ${t0} and ${t}`);
    }
    const tNew = h === t1 - t ? t1 : t + h;

    // Events: the earliest crossing in this step, ties in the order of `events`.
    let hit = -1;
    let tHit = Infinity;
    let denseReady = false;
    for (let j = 0; j < events.length; j++) {
      const ev = events[j]!;
      if (ev.notBefore !== undefined && ev.notBefore >= tNew) continue;
      const gNew = ev.g(tNew, yNew);
      let lo = t;
      let gLo = gPrev[j]!;
      if (Number.isNaN(gLo)) {
        // The window opened inside this step: start the bracket at `notBefore`.
        if (!denseReady) denseSetUp(dense, y, yNew, k1, k3, k4, k5, k6, k7, h, n);
        denseReady = true;
        lo = ev.notBefore ?? t;
        gLo = ev.g(lo, denseAt(dense, y, (lo - t) / h, yDense, n));
      }
      gPrev[j] = gNew;
      if (!crosses(gLo, gNew, ev.direction)) continue;
      if (!denseReady) denseSetUp(dense, y, yNew, k1, k3, k4, k5, k6, k7, h, n);
      denseReady = true;
      const root =
        gNew === 0
          ? tNew
          : brent((s) => ev.g(s, denseAt(dense, y, (s - t) / h, yDense, n)), lo, tNew, {
              xtol: EVENT_XTOL,
            }).x;
      if (root < tHit) {
        tHit = root;
        hit = j;
      }
    }

    if (hit >= 0) {
      // Re-take the step exactly to the event, for a full-order state there.
      if (tHit > t) {
        step(tHit - t);
        t = tHit;
        y.set(yNew);
        k1.set(k7);
      }
      steps.push({ t, y: Float64Array.from(y), dy: Float64Array.from(k1) });
      return { steps, tEnd: t, event: events[hit]!.id, evaluations, rejected };
    }

    t = tNew;
    y.set(yNew);
    k1.set(k7); // FSAL
    steps.push({ t, y: Float64Array.from(y), dy: Float64Array.from(k1) });
    if (t === t1) return { steps, tEnd: t, event: null, evaluations, rejected };

    const factor = err === 0 ? MAX_FACTOR : SAFETY * Math.pow(err, -0.2);
    h *= Math.max(MIN_FACTOR, Math.min(lastRejected ? 1 : MAX_FACTOR, factor));
    lastRejected = false;
  }
}

/** A crossing from gLo to gHi in the given direction (a start exactly on zero is not one). */
function crosses(gLo: number, gHi: number, direction: 1 | -1 | 0): boolean {
  const rising = gLo < 0 && gHi >= 0;
  const falling = gLo > 0 && gHi <= 0;
  return direction === 1 ? rising : direction === -1 ? falling : rising || falling;
}

function atolArray(atol: number | Readonly<Float64Array> | undefined, n: number): Float64Array {
  if (typeof atol === 'number') return new Float64Array(n).fill(atol);
  const a = atol ?? BURN_ATOL;
  if (a.length !== n) {
    throw new RangeError(`atol has ${a.length} components, the state ${n}`);
  }
  return Float64Array.from(a);
}

/** Hairer's starting step (`hinit`): one explicit Euler trial step. Uses one evaluation. */
function initialStep(
  f: Derivative,
  t: number,
  y: Float64Array,
  f0: Float64Array,
  atol: Float64Array,
  rtol: number,
  y1: Float64Array,
  f1: Float64Array,
): number {
  const n = y.length;
  let d0 = 0;
  let d1 = 0;
  for (let i = 0; i < n; i++) {
    const sc = atol[i]! + rtol * Math.abs(y[i]!);
    d0 += (y[i]! / sc) ** 2;
    d1 += (f0[i]! / sc) ** 2;
  }
  d0 = Math.sqrt(d0 / n);
  d1 = Math.sqrt(d1 / n);
  const h0 = d0 < 1e-5 || d1 < 1e-5 ? 1e-6 : 0.01 * (d0 / d1);
  for (let i = 0; i < n; i++) y1[i] = y[i]! + h0 * f0[i]!;
  f(t + h0, y1, f1);
  let d2 = 0;
  for (let i = 0; i < n; i++) {
    const sc = atol[i]! + rtol * Math.abs(y[i]!);
    d2 += ((f1[i]! - f0[i]!) / sc) ** 2;
  }
  d2 = Math.sqrt(d2 / n) / h0;
  const dMax = Math.max(d1, d2);
  const h1 = dMax <= 1e-15 ? Math.max(1e-6, h0 * 1e-3) : Math.pow(0.01 / dMax, 0.2);
  return Math.min(100 * h0, h1);
}

/** The four dense-output coefficient arrays of a step (y itself is the fifth). */
type Dense = [Float64Array, Float64Array, Float64Array, Float64Array];

/** The dense-output coefficients of the step just taken (y → yNew over h). */
function denseSetUp(
  dense: Dense,
  y: Float64Array,
  yNew: Float64Array,
  k1: Float64Array,
  k3: Float64Array,
  k4: Float64Array,
  k5: Float64Array,
  k6: Float64Array,
  k7: Float64Array,
  h: number,
  n: number,
): void {
  const [r2, r3, r4, r5] = dense;
  for (let i = 0; i < n; i++) {
    const dy = yNew[i]! - y[i]!;
    const bspl = h * k1[i]! - dy;
    r2[i] = dy;
    r3[i] = bspl;
    r4[i] = dy - h * k7[i]! - bspl;
    r5[i] = h * (D1 * k1[i]! + D3 * k3[i]! + D4 * k4[i]! + D5 * k5[i]! + D6 * k6[i]! + D7 * k7[i]!);
  }
}

/** The dense output at θ ∈ [0, 1] of the step, into `out`. */
function denseAt(
  dense: Dense,
  y: Float64Array,
  theta: number,
  out: Float64Array,
  n: number,
): Float64Array {
  const [r2, r3, r4, r5] = dense;
  const theta1 = 1 - theta;
  for (let i = 0; i < n; i++) {
    out[i] = y[i]! + theta * (r2[i]! + theta1 * (r3[i]! + theta * (r4[i]! + theta1 * r5[i]!)));
  }
  return out;
}

// ---- Quintic Hermite ------------------------------------------------------------------------

/**
 * Quintic Hermite on [t0, t1] from position, velocity and acceleration at both ends: the
 * position and its derivative at t, written into `out` (S11-10). t0 = t1 gives the start.
 */
export function hermite5(
  t0: number,
  r0: Vec3,
  v0: Vec3,
  a0: Vec3,
  t1: number,
  r1: Vec3,
  v1: Vec3,
  a1: Vec3,
  t: number,
  out: StateVector,
): StateVector {
  const h = t1 - t0;
  if (h === 0) {
    out.r.x = r0.x;
    out.r.y = r0.y;
    out.r.z = r0.z;
    out.v.x = v0.x;
    out.v.y = v0.y;
    out.v.z = v0.z;
    return out;
  }
  const s = (t - t0) / h;
  const s2 = s * s;
  const s3 = s2 * s;
  const s4 = s3 * s;
  const s5 = s4 * s;
  const hh = h * h;
  // Basis functions (position) and their derivatives in s, each already scaled by h or h².
  const p0 = 1 - 10 * s3 + 15 * s4 - 6 * s5;
  const p1 = (s - 6 * s3 + 8 * s4 - 3 * s5) * h;
  const p2 = (0.5 * s2 - 1.5 * s3 + 1.5 * s4 - 0.5 * s5) * hh;
  const p3 = 10 * s3 - 15 * s4 + 6 * s5;
  const p4 = (-4 * s3 + 7 * s4 - 3 * s5) * h;
  const p5 = (0.5 * s3 - s4 + 0.5 * s5) * hh;
  const q0 = (-30 * s2 + 60 * s3 - 30 * s4) / h;
  const q1 = 1 - 18 * s2 + 32 * s3 - 15 * s4;
  const q2 = (s - 4.5 * s2 + 6 * s3 - 2.5 * s4) * h;
  const q3 = -q0;
  const q4 = -12 * s2 + 28 * s3 - 15 * s4;
  const q5 = (1.5 * s2 - 4 * s3 + 2.5 * s4) * h;
  const rx = p0 * r0.x + p1 * v0.x + p2 * a0.x + p3 * r1.x + p4 * v1.x + p5 * a1.x;
  const ry = p0 * r0.y + p1 * v0.y + p2 * a0.y + p3 * r1.y + p4 * v1.y + p5 * a1.y;
  const rz = p0 * r0.z + p1 * v0.z + p2 * a0.z + p3 * r1.z + p4 * v1.z + p5 * a1.z;
  const vx = q0 * r0.x + q1 * v0.x + q2 * a0.x + q3 * r1.x + q4 * v1.x + q5 * a1.x;
  const vy = q0 * r0.y + q1 * v0.y + q2 * a0.y + q3 * r1.y + q4 * v1.y + q5 * a1.y;
  const vz = q0 * r0.z + q1 * v0.z + q2 * a0.z + q3 * r1.z + q4 * v1.z + q5 * a1.z;
  out.r.x = rx;
  out.r.y = ry;
  out.r.z = rz;
  out.v.x = vx;
  out.v.y = vy;
  out.v.z = vz;
  return out;
}
