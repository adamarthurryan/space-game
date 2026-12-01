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

// ---- The orbit filter (S10-20 in planning/sprint-10.md) ---------------------------------------

type V3 = { x: number; y: number; z: number };

/**
 * An arc of a conic, for the orbit filter. An ellipse is parametrised by the eccentric anomaly E,
 * position = a(cos E − e)·P + b sin E·Q; a hyperbola by the hyperbolic anomaly H, position =
 * a(e − cosh H)·P + b sinh H·Q (a = |semi-major axis|, b = a√|1 − e²|). The arc covers anomalies
 * [lo, hi]: the whole ellipse, or the part of a hyperbola flown in a window.
 */
export interface OrbitArc {
  hyperbolic: boolean;
  a: number;
  b: number;
  e: number;
  /** Unit vectors: to the periapsis, and 90° ahead of it in the orbit plane. */
  P: V3;
  Q: V3;
  lo: number;
  hi: number;
}

/** A closed orbit's ellipse: an arc over every eccentric anomaly. */
export type OrbitEllipse = OrbitArc;

interface Conic {
  a: number;
  e: number;
  P: V3;
  Q: V3;
}

function conicOf(mu: number, s: StateVector): Conic | null {
  const { r, v } = s;
  const rMag = Math.hypot(r.x, r.y, r.z);
  const v2 = v.x * v.x + v.y * v.y + v.z * v.z;
  const inv = 2 / rMag - v2 / mu;
  if (!Number.isFinite(inv) || inv === 0) return null;
  const hx = r.y * v.z - r.z * v.y;
  const hy = r.z * v.x - r.x * v.z;
  const hz = r.x * v.y - r.y * v.x;
  const h = Math.hypot(hx, hy, hz);
  if (!(h > 0)) return null;
  // e = (v × h)/μ − r̂.
  const ex = (v.y * hz - v.z * hy) / mu - r.x / rMag;
  const ey = (v.z * hx - v.x * hz) / mu - r.y / rMag;
  const ez = (v.x * hy - v.y * hx) / mu - r.z / rMag;
  const e = Math.hypot(ex, ey, ez);
  // A circle has no periapsis: any in-plane axis will do.
  const P =
    e > 1e-9
      ? { x: ex / e, y: ey / e, z: ez / e }
      : { x: r.x / rMag, y: r.y / rMag, z: r.z / rMag };
  const Q = {
    x: (hy * P.z - hz * P.y) / h,
    y: (hz * P.x - hx * P.z) / h,
    z: (hx * P.y - hy * P.x) / h,
  };
  return { a: Math.abs(1 / inv), e, P, Q };
}

/** The ellipse of a state about a centre of gravitational parameter mu; null if not closed. */
export function orbitEllipse(mu: number, s: StateVector): OrbitEllipse | null {
  const c = conicOf(mu, s);
  if (!c || !(c.e < 1)) return null;
  return { hyperbolic: false, ...c, b: c.a * Math.sqrt(1 - c.e * c.e), lo: 0, hi: 2 * Math.PI };
}

/** The hyperbolic anomaly of a state on the conic c (e > 1). */
function hyperbolicAnomaly(c: Conic, s: StateVector): number {
  const y = s.r.x * c.Q.x + s.r.y * c.Q.y + s.r.z * c.Q.z;
  // y = b sinh H.
  return Math.asinh(y / (c.a * Math.sqrt(c.e * c.e - 1)));
}

/**
 * The arc of an open conic flown between two of its states (in time order), about mu; null if
 * the conic is closed or not a hyperbola (S10-20).
 */
export function orbitHyperbolaArc(mu: number, from: StateVector, to: StateVector): OrbitArc | null {
  const c = conicOf(mu, from);
  if (!c || !(c.e > 1 + 1e-9)) return null;
  const h0 = hyperbolicAnomaly(c, from);
  const h1 = hyperbolicAnomaly(c, to);
  if (!Number.isFinite(h0) || !Number.isFinite(h1)) return null;
  return {
    hyperbolic: true,
    ...c,
    b: c.a * Math.sqrt(c.e * c.e - 1),
    lo: Math.min(h0, h1),
    hi: Math.max(h0, h1),
  };
}

/** Cells looked at before the filter gives up and lets the pair through (it never wrongly cuts). */
const ORBIT_FILTER_MAX_CELLS = 4096;
/** The anomaly arcs each orbit starts cut into. */
const ORBIT_FILTER_ARCS = 8;

/** The range of cos E over [c − w, c + w]. */
function cosRange(c: number, w: number): [number, number] {
  const lo = c - w;
  const hi = c + w;
  const a = Math.cos(lo);
  const b = Math.cos(hi);
  let min = Math.min(a, b);
  let max = Math.max(a, b);
  // The arc holds a multiple of 2π (cos = 1) or an odd multiple of π (cos = −1).
  if (Math.floor(hi / (2 * Math.PI)) > Math.floor(lo / (2 * Math.PI))) max = 1;
  if (Math.floor((hi - Math.PI) / (2 * Math.PI)) > Math.floor((lo - Math.PI) / (2 * Math.PI))) {
    min = -1;
  }
  return [min, max];
}

/**
 * A piece of an arc, anomalies [c − w, c + w]: its ends (the chord), its radius range, and how far
 * it can bow out from its chord, the sagitta ≤ ½·max|r″|·w² (|r″| ≤ a on an ellipse, where
 * r″(E) = −(a cos E·P + b sin E·Q); ≤ √(a²cosh²H + b²sinh²H) on a hyperbola).
 */
interface Piece {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  rMin: number;
  rMax: number;
  sag: number;
}

function newPiece(): Piece {
  return { x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, rMin: 0, rMax: 0, sag: 0 };
}

function pieceOf(o: OrbitArc, c: number, w: number, out: Piece): Piece {
  const lo = c - w;
  const hi = c + w;
  let u0: number;
  let v0: number;
  let u1: number;
  let v1: number;
  if (o.hyperbolic) {
    u0 = o.a * (o.e - Math.cosh(lo));
    v0 = o.b * Math.sinh(lo);
    u1 = o.a * (o.e - Math.cosh(hi));
    v1 = o.b * Math.sinh(hi);
    const hMax = Math.max(Math.abs(lo), Math.abs(hi));
    const hMin = lo <= 0 && hi >= 0 ? 0 : Math.min(Math.abs(lo), Math.abs(hi));
    out.rMin = o.a * (o.e * Math.cosh(hMin) - 1);
    out.rMax = o.a * (o.e * Math.cosh(hMax) - 1);
    const k = Math.hypot(o.a * Math.cosh(hMax), o.b * Math.sinh(hMax));
    out.sag = 0.5 * k * w * w;
  } else {
    u0 = o.a * (Math.cos(lo) - o.e);
    v0 = o.b * Math.sin(lo);
    u1 = o.a * (Math.cos(hi) - o.e);
    v1 = o.b * Math.sin(hi);
    const [cmin, cmax] = cosRange(c, w);
    out.rMin = o.a * (1 - o.e * cmax);
    out.rMax = o.a * (1 - o.e * cmin);
    out.sag = 0.5 * o.a * w * w;
  }
  out.x0 = u0 * o.P.x + v0 * o.Q.x;
  out.y0 = u0 * o.P.y + v0 * o.Q.y;
  out.z0 = u0 * o.P.z + v0 * o.Q.z;
  out.x1 = u1 * o.P.x + v1 * o.Q.x;
  out.y1 = u1 * o.P.y + v1 * o.Q.y;
  out.z1 = u1 * o.P.z + v1 * o.Q.z;
  return out;
}

/** The distance between the chords of two pieces (segment to segment). */
function chordDistance(p: Piece, q: Piece): number {
  const ux = p.x1 - p.x0;
  const uy = p.y1 - p.y0;
  const uz = p.z1 - p.z0;
  const vx = q.x1 - q.x0;
  const vy = q.y1 - q.y0;
  const vz = q.z1 - q.z0;
  const wx = p.x0 - q.x0;
  const wy = p.y0 - q.y0;
  const wz = p.z0 - q.z0;
  const a = ux * ux + uy * uy + uz * uz;
  const b = ux * vx + uy * vy + uz * vz;
  const c = vx * vx + vy * vy + vz * vz;
  const d = ux * wx + uy * wy + uz * wz;
  const e = vx * wx + vy * wy + vz * wz;
  const den = a * c - b * b;
  // The closest points' parameters on each segment, clamped (the usual segment–segment method).
  let s = den > 1e-12 * a * c ? (b * e - c * d) / den : 0;
  s = Math.min(1, Math.max(0, s));
  let t = c > 0 ? (b * s + e) / c : 0;
  if (t < 0) {
    t = 0;
    s = a > 0 ? Math.min(1, Math.max(0, -d / a)) : 0;
  } else if (t > 1) {
    t = 1;
    s = a > 0 ? Math.min(1, Math.max(0, (b - d) / a)) : 0;
  }
  return Math.hypot(wx + s * ux - t * vx, wy + s * uy - t * vy, wz + s * uz - t * vz);
}

/** The distance of a piece's chord from the plane through the centre with unit normal n. */
function planeDistance(p: Piece, n: V3): number {
  const h0 = p.x0 * n.x + p.y0 * n.y + p.z0 * n.z;
  const h1 = p.x1 * n.x + p.y1 * n.y + p.z1 * n.z;
  return h0 > 0 === h1 > 0 ? Math.min(Math.abs(h0), Math.abs(h1)) : 0;
}

/** The unit normal of the arc's plane, P × Q. */
function planeNormal(o: OrbitArc): V3 {
  return {
    x: o.P.y * o.Q.z - o.P.z * o.Q.y,
    y: o.P.z * o.Q.x - o.P.x * o.Q.z,
    z: o.P.x * o.Q.y - o.P.y * o.Q.x,
  };
}

/**
 * Whether two conic arcs about one centre may come within `limit` km of each other anywhere
 * along them: a conservative test of their minimum distance, so false only if they never do
 * (S10-20). Branch and bound over pairs of anomaly pieces, each pair cut when one of three lower
 * bounds on its distance is over the limit: the distance between the pieces' chords less both
 * sagittas; the gap between their radius ranges; and each piece's distance from the other
 * orbit's plane (through the centre). A pair whose chords' ends come within the limit can meet.
 * Undecided pairs are halved, the one with the larger sagitta first; past ORBIT_FILTER_MAX_CELLS
 * cells the answer is true.
 */
export function orbitsMayMeet(o1: OrbitArc, o2: OrbitArc, limit: number): boolean {
  const n1 = planeNormal(o1);
  const n2 = planeNormal(o2);
  // Cells as flat numbers: [centre₁, half-width₁, centre₂, half-width₂] per cell.
  const stack: number[] = [];
  const w1 = (o1.hi - o1.lo) / (2 * ORBIT_FILTER_ARCS);
  const w2 = (o2.hi - o2.lo) / (2 * ORBIT_FILTER_ARCS);
  for (let i = 0; i < ORBIT_FILTER_ARCS; i++) {
    for (let j = 0; j < ORBIT_FILTER_ARCS; j++) {
      stack.push(o1.lo + (2 * i + 1) * w1, w1, o2.lo + (2 * j + 1) * w2, w2);
    }
  }
  const p = newPiece();
  const q = newPiece();
  let cells = 0;
  while (stack.length > 0) {
    const h2 = stack.pop()!;
    const c2 = stack.pop()!;
    const h1 = stack.pop()!;
    const c1 = stack.pop()!;
    if (++cells > ORBIT_FILTER_MAX_CELLS) return true;
    pieceOf(o1, c1, h1, p);
    pieceOf(o2, c2, h2, q);
    if (q.rMin - p.rMax > limit || p.rMin - q.rMax > limit) continue;
    if (planeDistance(q, n1) - q.sag > limit) continue;
    if (planeDistance(p, n2) - p.sag > limit) continue;
    const d = chordDistance(p, q);
    if (d - p.sag - q.sag > limit) continue;
    // Points on both arcs within the limit: the chords' ends.
    if (Math.hypot(p.x0 - q.x0, p.y0 - q.y0, p.z0 - q.z0) <= limit) return true;
    if (p.sag >= q.sag) {
      const w = h1 / 2;
      stack.push(c1 - w, w, c2, h2, c1 + w, w, c2, h2);
    } else {
      const w = h2 / 2;
      stack.push(c1, h1, c2 - w, w, c1, h1, c2 + w, w);
    }
  }
  return false;
}

/**
 * A belt around the centre that an orbit on rails stays in, whatever its precession: radii
 * [rMin, rMax], and within halfHeight of the plane with unit normal `normal` (S10-20).
 */
export interface OrbitBelt {
  rMin: number;
  rMax: number;
  normal: V3;
  halfHeight: number;
}

/** The belt of mean elements whose a, e and i don't change (only Ω and ω may precess). */
export function beltOf(a: number, e: number, i: number, normal: V3): OrbitBelt {
  return { rMin: a * (1 - e), rMax: a * (1 + e), normal, halfHeight: a * (1 + e) * Math.sin(i) };
}

/**
 * Whether the arc may come within `margin` km of the belt: false only if it never does (S10-20).
 * Branch and bound over the arc's pieces, as `orbitsMayMeet`: a piece is cut when its radius
 * range misses the belt's by more than the margin, or its chord is further than halfHeight +
 * margin + its sagitta from the belt's plane; past ORBIT_FILTER_MAX_CELLS pieces, true.
 */
export function arcMayReachBelt(o: OrbitArc, belt: OrbitBelt, margin: number): boolean {
  const stack: number[] = [];
  const w0 = (o.hi - o.lo) / (2 * ORBIT_FILTER_ARCS);
  for (let i = 0; i < ORBIT_FILTER_ARCS; i++) stack.push(o.lo + (2 * i + 1) * w0, w0);
  const p = newPiece();
  let cells = 0;
  while (stack.length > 0) {
    const w = stack.pop()!;
    const c = stack.pop()!;
    if (++cells > ORBIT_FILTER_MAX_CELLS) return true;
    pieceOf(o, c, w, p);
    if (p.rMin - belt.rMax > margin || belt.rMin - p.rMax > margin) continue;
    const h = planeDistance(p, belt.normal);
    if (h - p.sag > belt.halfHeight + margin) continue;
    // A chord end inside the belt (grown by the margin) is a point of the arc there.
    const r0 = Math.hypot(p.x0, p.y0, p.z0);
    const h0 = Math.abs(p.x0 * belt.normal.x + p.y0 * belt.normal.y + p.z0 * belt.normal.z);
    if (r0 >= belt.rMin - margin && r0 <= belt.rMax + margin && h0 <= belt.halfHeight + margin) {
      return true;
    }
    stack.push(c - w / 2, w / 2, c + w / 2, w / 2);
  }
  return false;
}
