/**
 * Hohmann transfer math (decision S7-15 in planning/archive/sprint-7.md): pure functions of μ and radii,
 * with no world. `transfer.ts` applies them to a ship and its target.
 */

import { TWO_PI } from '../../foundation/math/units';

export interface Hohmann {
  /** Signed, km/s: positive is prograde (raising), negative retrograde (lowering). */
  dv1: number;
  dv2: number;
  /** Half the transfer ellipse's period, s. */
  tof: number;
  aTransfer: number;
}

/** The two-burn transfer between circular coplanar orbits of radii r1 and r2. */
export function hohmann(mu: number, r1: number, r2: number): Hohmann {
  const a = (r1 + r2) / 2;
  const v1 = Math.sqrt(mu / r1);
  const v2 = Math.sqrt(mu / r2);
  const vt1 = Math.sqrt(mu * (2 / r1 - 1 / a));
  const vt2 = Math.sqrt(mu * (2 / r2 - 1 / a));
  return { dv1: vt1 - v1, dv2: v2 - vt2, tof: Math.PI * Math.sqrt((a * a * a) / mu), aTransfer: a };
}

/** The target's lead angle at departure for a Hohmann transfer: π − n2·tof, rad. */
export function hohmannPhase(mu: number, r1: number, r2: number): number {
  const n2 = Math.sqrt(mu / (r2 * r2 * r2));
  return Math.PI - n2 * hohmann(mu, r1, r2).tof;
}

/** The synodic period of circular orbits of radii r1 and r2, s; Infinity if equal. */
export function synodicPeriod(mu: number, r1: number, r2: number): number {
  const n1 = Math.sqrt(mu / (r1 * r1 * r1));
  const n2 = Math.sqrt(mu / (r2 * r2 * r2));
  return TWO_PI / Math.abs(n1 - n2);
}

export interface Ejection {
  /** The hyperbola's eccentricity. */
  e: number;
  /** Speed at periapsis (the burn), km/s. */
  vp: number;
  /** vp − the circular speed at rp, km/s. */
  dv: number;
  /** True anomaly of the outgoing asymptote, acos(−1/e), rad. */
  asymptoteAngle: number;
  /** Time from periapsis to the SOI radius, s. */
  tToSoi: number;
}

/** A hyperbolic ejection from a circular orbit of radius rp to v∞, leaving at soiRadius. */
export function ejection(mu: number, rp: number, vInf: number, soiRadius: number): Ejection {
  const e = 1 + (rp * vInf * vInf) / mu;
  const vp = Math.sqrt(vInf * vInf + (2 * mu) / rp);
  const a = mu / (vInf * vInf); // |a| of the hyperbola
  // r = a(e cosh H − 1) at the SOI; t = √(a³/μ)(e sinh H − H).
  const coshH = (soiRadius / a + 1) / e;
  const H = Math.acosh(Math.max(1, coshH));
  const tToSoi = Math.sqrt((a * a * a) / mu) * (e * Math.sinh(H) - H);
  return { e, vp, dv: vp - Math.sqrt(mu / rp), asymptoteAngle: Math.acos(-1 / e), tToSoi };
}
