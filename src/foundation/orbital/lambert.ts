/**
 * Lambert's problem (decisions S8-2 and S8-3 in planning/archive/sprint-8.md): the conic arcs from r1
 * to r2 in a given time of flight about μ, by Izzo's algorithm ("Revisiting Lambert's problem",
 * 2015): Householder iterations on x for the non-dimensional time-of-flight equation, with a
 * left and a right branch for each M ≥ 1 above that M's minimum time of flight (found by
 * Halley iteration on dT/dx = 0).
 *
 * "Prograde" means the transfer's angular momentum is along the reference normal (+z by
 * default). A transfer angle of 0 or π has no defined plane and gives no solution.
 */

import type { Vec3 } from '../math/vec3';

export interface LambertSolution {
  /** km/s, at r1. */
  v1: Vec3;
  /** km/s, at r2. */
  v2: Vec3;
  /** Complete revolutions, M. */
  revs: number;
  branch: 'single' | 'left' | 'right';
}

export interface LambertOptions {
  /** The most revolutions to solve for; default 0. */
  maxRevs?: number;
  /** The reference normal deciding prograde; default +z. */
  normal?: Vec3;
  retrograde?: boolean;
}

const MAX_ITER = 35;
const RTOL = 1e-11;
/** Below this |r̂1 × r̂2| the transfer plane is undefined (S8-2). */
const DEGENERATE = 1e-10;

function hyp2f1b(x: number): number {
  if (x >= 1) return Infinity;
  let res = 1;
  let term = 1;
  for (let i = 0; i < 1000; i++) {
    term = (((term * (3 + i) * (1 + i)) / (2.5 + i)) * x) / (i + 1);
    const old = res;
    res += term;
    if (res === old) return res;
  }
  return res;
}

const yOf = (x: number, ll: number) => Math.sqrt(1 - ll * ll * (1 - x * x));

function psiOf(x: number, y: number, ll: number): number {
  if (x >= -1 && x < 1) return Math.acos(Math.max(-1, Math.min(1, x * y + ll * (1 - x * x))));
  if (x > 1) return Math.asinh((y - x * ll) * Math.sqrt(x * x - 1));
  return 0;
}

/** The non-dimensional time of flight at x, minus T0. */
function tofY(x: number, y: number, T0: number, ll: number, M: number): number {
  let T: number;
  if (M === 0 && x > Math.sqrt(0.6) && x < Math.sqrt(1.4)) {
    const eta = y - ll * x;
    const s1 = (1 - ll - x * eta) * 0.5;
    const q = (4 / 3) * hyp2f1b(s1);
    T = (eta ** 3 * q + 4 * ll * eta) * 0.5;
  } else {
    const psi = psiOf(x, y, ll);
    T = ((psi + M * Math.PI) / Math.sqrt(Math.abs(1 - x * x)) - x + ll * y) / (1 - x * x);
  }
  return T - T0;
}

const tofX = (x: number, T0: number, ll: number, M: number) => tofY(x, yOf(x, ll), T0, ll, M);
const d1 = (x: number, y: number, T: number, ll: number) =>
  (3 * T * x - 2 + (2 * ll ** 3 * x) / y) / (1 - x * x);
const d2 = (x: number, y: number, T: number, dT: number, ll: number) =>
  (3 * T + 5 * x * dT + (2 * (1 - ll * ll) * ll ** 3) / y ** 3) / (1 - x * x);
const d3 = (x: number, y: number, dT: number, ddT: number, ll: number) =>
  (7 * x * ddT + 8 * dT - (6 * (1 - ll * ll) * ll ** 5 * x) / y ** 5) / (1 - x * x);

/** x at the minimum time of flight for M ≥ 1 (Halley on dT/dx = 0), and that time. */
function tMin(ll: number, M: number): { x: number; T: number } | null {
  if (M === 0) return { x: Infinity, T: 0 };
  if (ll === 1) return { x: 0, T: tofX(0, 0, ll, M) };
  let x = 0.1;
  let T = tofX(x, 0, ll, M);
  for (let i = 0; i < MAX_ITER; i++) {
    const y = yOf(x, ll);
    const f1 = d1(x, y, T, ll);
    const f2 = d2(x, y, T, f1, ll);
    if (f2 === 0) return null;
    const f3 = d3(x, y, f1, f2, ll);
    const xn = x - (2 * f1 * f2) / (2 * f2 * f2 - f1 * f3);
    if (!Number.isFinite(xn)) return null;
    if (Math.abs(xn - x) < RTOL) return { x: xn, T: tofX(xn, 0, ll, M) };
    x = xn;
    T = tofX(x, 0, ll, M);
  }
  return null;
}

function initialGuess(T: number, ll: number, M: number, branch: 'left' | 'right'): number {
  if (M === 0) {
    const T0 = Math.acos(ll) + ll * Math.sqrt(1 - ll * ll);
    const T1 = (2 * (1 - ll ** 3)) / 3;
    if (T >= T0) return (T0 / T) ** (2 / 3) - 1;
    if (T < T1) return ((2.5 * T1) / T) * ((T1 - T) / (1 - ll ** 5)) + 1;
    return Math.exp((Math.log(2) * Math.log(T / T0)) / Math.log(T1 / T0)) - 1;
  }
  const a = ((M * Math.PI + Math.PI) / (8 * T)) ** (2 / 3);
  const b = ((8 * T) / (M * Math.PI)) ** (2 / 3);
  return branch === 'left' ? (a - 1) / (a + 1) : (b - 1) / (b + 1);
}

function householder(x0: number, T0: number, ll: number, M: number): number | null {
  let x = x0;
  for (let i = 0; i < MAX_ITER; i++) {
    const y = yOf(x, ll);
    const f = tofY(x, y, T0, ll, M);
    const T = f + T0;
    const f1 = d1(x, y, T, ll);
    const f2 = d2(x, y, T, f1, ll);
    const f3 = d3(x, y, f1, f2, ll);
    const xn = x - f * ((f1 * f1 - (f * f2) / 2) / (f1 * (f1 * f1 - f * f2) + (f3 * f * f) / 6));
    if (!Number.isFinite(xn)) return null;
    if (Math.abs(xn - x) < RTOL) return xn;
    x = xn;
  }
  return null;
}

/** The geometry shared by the solvers: λ, the non-dimensional time, and the tangent units. */
interface Geometry {
  ll: number;
  /** T per second of tof. */
  tScale: number;
  r1n: number;
  r2n: number;
  gamma: number;
  rho: number;
  sigma: number;
  /** Unit r̂1, r̂2, t̂1, t̂2 as flat numbers: [r1x, r1y, r1z, r2x, …, t2z]. */
  u: Float64Array;
}

function geometry(
  mu: number,
  r1: Vec3,
  r2: Vec3,
  normal: Vec3,
  retrograde: boolean,
  out: Geometry,
): boolean {
  const cx = r2.x - r1.x;
  const cy = r2.y - r1.y;
  const cz = r2.z - r1.z;
  const c = Math.hypot(cx, cy, cz);
  const r1n = Math.hypot(r1.x, r1.y, r1.z);
  const r2n = Math.hypot(r2.x, r2.y, r2.z);
  if (!(c > 0) || !(r1n > 0) || !(r2n > 0)) return false;
  const s = (r1n + r2n + c) / 2;
  const a1x = r1.x / r1n;
  const a1y = r1.y / r1n;
  const a1z = r1.z / r1n;
  const a2x = r2.x / r2n;
  const a2y = r2.y / r2n;
  const a2z = r2.z / r2n;
  let hx = a1y * a2z - a1z * a2y;
  let hy = a1z * a2x - a1x * a2z;
  let hz = a1x * a2y - a1y * a2x;
  const hn = Math.hypot(hx, hy, hz);
  if (hn < DEGENERATE) return false;
  hx /= hn;
  hy /= hn;
  hz /= hn;
  let ll = Math.sqrt(1 - Math.min(1, c / s));
  // t̂ = ĥ × r̂, with ĥ along the reference normal for a prograde transfer.
  let sign = hx * normal.x + hy * normal.y + hz * normal.z < 0 ? -1 : 1;
  if (sign < 0) ll = -ll;
  if (retrograde) {
    ll = -ll;
    sign = -sign;
  }
  const gx = hx * sign;
  const gy = hy * sign;
  const gz = hz * sign;
  const u = out.u;
  u[0] = a1x;
  u[1] = a1y;
  u[2] = a1z;
  u[3] = a2x;
  u[4] = a2y;
  u[5] = a2z;
  u[6] = gy * a1z - gz * a1y;
  u[7] = gz * a1x - gx * a1z;
  u[8] = gx * a1y - gy * a1x;
  u[9] = gy * a2z - gz * a2y;
  u[10] = gz * a2x - gx * a2z;
  u[11] = gx * a2y - gy * a2x;
  out.ll = ll;
  out.tScale = Math.sqrt((2 * mu) / s ** 3);
  out.r1n = r1n;
  out.r2n = r2n;
  out.gamma = Math.sqrt((mu * s) / 2);
  out.rho = (r1n - r2n) / c;
  out.sigma = Math.sqrt(Math.max(0, 1 - out.rho * out.rho));
  return true;
}

function reconstruct(g: Geometry, x: number, v1: Vec3, v2: Vec3): void {
  const { ll, gamma, rho, sigma, r1n, r2n, u } = g;
  const y = yOf(x, ll);
  const vr1 = (gamma * (ll * y - x - rho * (ll * y + x))) / r1n;
  const vr2 = (-gamma * (ll * y - x + rho * (ll * y + x))) / r2n;
  const vt1 = (gamma * sigma * (y + ll * x)) / r1n;
  const vt2 = (gamma * sigma * (y + ll * x)) / r2n;
  v1.x = vr1 * u[0]! + vt1 * u[6]!;
  v1.y = vr1 * u[1]! + vt1 * u[7]!;
  v1.z = vr1 * u[2]! + vt1 * u[8]!;
  v2.x = vr2 * u[3]! + vt2 * u[9]!;
  v2.y = vr2 * u[4]! + vt2 * u[10]!;
  v2.z = vr2 * u[5]! + vt2 * u[11]!;
}

const Z: Vec3 = { x: 0, y: 0, z: 1 };
const newGeometry = (): Geometry => ({
  ll: 0,
  tScale: 0,
  r1n: 0,
  r2n: 0,
  gamma: 0,
  rho: 0,
  sigma: 0,
  u: new Float64Array(12),
});
const scratch = newGeometry();

/** Every solution for tof (> 0) between r1 and r2 about μ; [] if none or degenerate (S8-2). */
export function lambert(
  mu: number,
  r1: Vec3,
  r2: Vec3,
  tof: number,
  opts: LambertOptions = {},
): LambertSolution[] {
  const g = newGeometry();
  if (!(tof > 0) || !geometry(mu, r1, r2, opts.normal ?? Z, opts.retrograde ?? false, g)) {
    return [];
  }
  const T = tof * g.tScale;
  const out: LambertSolution[] = [];
  const x0 = householder(initialGuess(T, g.ll, 0, 'left'), T, g.ll, 0);
  if (x0 !== null) {
    const s: LambertSolution = {
      v1: { x: 0, y: 0, z: 0 },
      v2: { x: 0, y: 0, z: 0 },
      revs: 0,
      branch: 'single',
    };
    reconstruct(g, x0, s.v1, s.v2);
    out.push(s);
  }
  const maxRevs = Math.min(opts.maxRevs ?? 0, Math.floor(T / Math.PI));
  for (let M = 1; M <= maxRevs; M++) {
    const m = tMin(g.ll, M);
    if (!m || T < m.T) break;
    for (const branch of ['left', 'right'] as const) {
      const x = householder(initialGuess(T, g.ll, M, branch), T, g.ll, M);
      if (x === null) continue;
      const s: LambertSolution = {
        v1: { x: 0, y: 0, z: 0 },
        v2: { x: 0, y: 0, z: 0 },
        revs: M,
        branch,
      };
      reconstruct(g, x, s.v1, s.v2);
      out.push(s);
    }
  }
  return out;
}

/** M = 0 only, written into v1Out and v2Out; false if no solution. Allocation-free. */
export function lambertInto(
  mu: number,
  r1: Vec3,
  r2: Vec3,
  tof: number,
  normal: Vec3,
  v1Out: Vec3,
  v2Out: Vec3,
): boolean {
  if (!(tof > 0) || !geometry(mu, r1, r2, normal, false, scratch)) return false;
  const T = tof * scratch.tScale;
  const x = householder(initialGuess(T, scratch.ll, 0, 'left'), T, scratch.ll, 0);
  if (x === null) return false;
  reconstruct(scratch, x, v1Out, v2Out);
  return Number.isFinite(v1Out.x + v1Out.y + v1Out.z + v2Out.x + v2Out.y + v2Out.z);
}

/** The minimum time of flight with M revolutions, s (0 for M = 0; Infinity if none). */
export function lambertMinTof(
  mu: number,
  r1: Vec3,
  r2: Vec3,
  revs: number,
  normal: Vec3 = Z,
): number {
  if (revs === 0) return 0;
  const g = newGeometry();
  if (!geometry(mu, r1, r2, normal, false, g)) return Infinity;
  const m = tMin(g.ll, revs);
  return m ? m.T / g.tScale : Infinity;
}
