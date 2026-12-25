/**
 * Hill–Clohessy–Wiltshire references for the closest-approach tests (planning/archive/sprint-9.md, tests 2,
 * 3 and 21): the HCW solution, its curvilinear form, and a target–chaser pair propagated by
 * universal variables. Test-only.
 */

import type { RelativeStateFn } from './approach';
import { stateFromElements, type StateVector } from './elements';
import { propagateInto } from './propagate';

export interface Hcw {
  x0: number;
  y0: number;
  z0: number;
  vx0: number;
  vy0: number;
  vz0: number;
}

/** The HCW solution: x radial, y along-track, z cross-track (km, km/s), at t after the start. */
export function hcwAt(c: Hcw, n: number, t: number) {
  const s = Math.sin(n * t);
  const co = Math.cos(n * t);
  const { x0, y0, z0, vx0, vy0, vz0 } = c;
  return {
    x: 4 * x0 + (2 * vy0) / n + (vx0 / n) * s - (3 * x0 + (2 * vy0) / n) * co,
    y:
      y0 -
      (2 * vx0) / n +
      ((2 * vx0) / n) * co +
      (6 * x0 + (4 * vy0) / n) * s -
      (6 * n * x0 + 3 * vy0) * t,
    z: z0 * co + (vz0 / n) * s,
    vx: vx0 * co + (3 * n * x0 + 2 * vy0) * s,
    vy: -2 * vx0 * s + (6 * n * x0 + 4 * vy0) * co - (6 * n * x0 + 3 * vy0),
    vz: -z0 * n * s + vz0 * co,
  };
}

/**
 * HCW in curvilinear coordinates: x is the radius less R, y the arc along the target's orbit and
 * z the arc across it. This is the form whose linearisation error is second order in the radial
 * and cross-track offsets only: the Cartesian form's straight along-track offset of 2 km sits
 * ρ²/2R above the orbit (0.3 m in LEO), which makes it drift by metres per orbit.
 *
 * Returns the chaser's position relative to the target in the target's rotating frame (radial,
 * along-track, normal), and the inertial relative velocity in those axes. Written to avoid
 * subtracting R from R + x at 1 AU.
 */
export function curvilinearRel(
  c: Hcw,
  n: number,
  R: number,
  t: number,
  out: StateVector,
): StateVector {
  const h = hcwAt(c, n, t);
  const rho = R + h.x;
  const g = h.y / R;
  const b = h.z / R;
  const gDot = h.vy / R;
  const bDot = h.vz / R;
  const cb = Math.cos(b);
  const sb = Math.sin(b);
  const cg = Math.cos(g);
  const sg = Math.sin(g);
  // cos b cos g − 1 without cancellation.
  const cbcgM1 = -2 * Math.sin(b / 2) ** 2 * cg - 2 * Math.sin(g / 2) ** 2;
  const A = h.x * cb * cg + R * cbcgM1;
  const B = rho * cb * sg;
  const C = rho * sb;
  const aDot = h.vx * cb * cg - rho * (sb * bDot * cg + cb * sg * gDot);
  const bDotR = h.vx * cb * sg + rho * (-sb * bDot * sg + cb * cg * gDot);
  const cDot = h.vx * sb + rho * cb * bDot;
  out.r.x = A;
  out.r.y = B;
  out.r.z = C;
  out.v.x = aDot - n * B;
  out.v.y = bDotR + n * A;
  out.v.z = cDot;
  return out;
}

/**
 * Target on a circular, inclined orbit of radius R, and the chaser from the HCW start: their
 * states at t = 0, the true relative state and the HCW reference.
 */
export function hcwPair(mu: number, R: number, c: Hcw) {
  const n = Math.sqrt(mu / (R * R * R));
  const inc = 0.4;
  const lan = 1.1;
  const theta0 = 0.7;
  const target = stateFromElements(mu, { p: R, e: 0, i: inc, lan, argp: 0, nu: theta0 });
  // Perifocal basis at θ0: radial, along-track, normal.
  const ur = scaleV(target.r, 1 / R);
  const ut = scaleV(target.v, 1 / Math.hypot(target.v.x, target.v.y, target.v.z));
  const w = crossV(ur, ut);
  // The chaser's inertial state from the curvilinear start.
  const h = hcwAt(c, n, 0);
  const rho = R + h.x;
  const g = h.y / R;
  const b = h.z / R;
  const u = addV(scaleV(ur, Math.cos(g)), scaleV(ut, Math.sin(g)));
  const uPerp = addV(scaleV(ur, -Math.sin(g)), scaleV(ut, Math.cos(g)));
  const dir = addV(scaleV(u, Math.cos(b)), scaleV(w, Math.sin(b)));
  const gDot = n + h.vy / R;
  const bDot = h.vz / R;
  const chaser: StateVector = {
    r: scaleV(dir, rho),
    v: addV(
      scaleV(dir, h.vx),
      addV(
        scaleV(uPerp, rho * Math.cos(b) * gDot),
        scaleV(addV(scaleV(u, -Math.sin(b)), scaleV(w, Math.cos(b))), rho * bDot),
      ),
    ),
  };
  const a: StateVector = { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
  const bb: StateVector = { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
  /** Both propagated by universal variables, subtracted in the parent's frame. */
  const truth: RelativeStateFn = (t, out) => {
    propagateInto(a, mu, target, t);
    propagateInto(bb, mu, chaser, t);
    out.r.x = bb.r.x - a.r.x;
    out.r.y = bb.r.y - a.r.y;
    out.r.z = bb.r.z - a.r.z;
    out.v.x = bb.v.x - a.v.x;
    out.v.y = bb.v.y - a.v.y;
    out.v.z = bb.v.z - a.v.z;
    return out;
  };
  const reference: RelativeStateFn = (t, out) => curvilinearRel(c, n, R, t, out);
  return { n, period: (2 * Math.PI) / n, target, chaser, truth, reference };
}

export function scaleV(a: { x: number; y: number; z: number }, s: number) {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}
export function addV(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}
export function crossV(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

/** 2 km behind and 50 m below, with a small cross-track motion. */
export function chaser(vy0: number, vz0: number): Hcw {
  return { x0: -0.05, y0: -2, z0: 0.02, vx0: 0, vy0, vz0 };
}
