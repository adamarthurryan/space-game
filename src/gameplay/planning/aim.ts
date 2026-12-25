/**
 * Aiming an arrival (decision S8-7 in planning/archive/sprint-8.md): a transfer to a body with an SOI is
 * aimed off its centre by the impact parameter that gives the chosen periapsis, on the side that
 * makes the arrival prograde in the transfer's plane. Pure math.
 */

import { add, cross, dot, norm, scale, sub, type Vec3 } from '../../foundation/math/vec3';
import type { StateVector } from '../../foundation/orbital/elements';
import type { Body } from '../../model/system/body';
import { unit } from './burn';

/** The impact parameter b of a hyperbola with periapsis rp and v∞ about μ, km. */
export function impactParameter(mu: number, rp: number, vInf: number): number {
  return rp * Math.sqrt(1 + (2 * mu) / (rp * vInf * vInf));
}

/**
 * The aim point's offset from the target's centre (S8-7), in the transfer's frame: b along
 * v̂∞ × ĥ, so the arrival hyperbola's angular momentum (offset × v∞) is along ĥ (prograde).
 */
export function aimOffset(mu: number, rp: number, vInfArr: Vec3, hTransfer: Vec3): Vec3 {
  const v = norm(vInfArr);
  if (!(v > 0)) return { x: 0, y: 0, z: 0 };
  return scale(unit(cross(vInfArr, hTransfer)), impactParameter(mu, rp, v));
}

/** The default arrival periapsis altitude: 300 km, or 100 km above the atmosphere if higher. */
export function defaultArrivalAltitude(body: Pick<Body, 'atmosphereHeight'>): number {
  return Math.max(300, body.atmosphereHeight + 100);
}

/**
 * The B-vector of an incoming hyperbola from a state inside the target's SOI (S8-7): the miss
 * vector of its incoming asymptote, B = (ŝ × h) / v∞, perpendicular to the asymptote direction ŝ.
 * Null for a closed orbit.
 */
export function bVector(mu: number, s: StateVector): { b: Vec3; sHat: Vec3; vInf: number } | null {
  const h = cross(s.r, s.v);
  const v2 = dot(s.v, s.v);
  const r = norm(s.r);
  const energy = v2 / 2 - mu / r;
  if (!(energy > 0)) return null;
  const vInf = Math.sqrt(2 * energy);
  // e = ((v² − μ/r) r − (r·v) v) / μ
  const eVec = scale(sub(scale(s.r, v2 - mu / r), scale(s.v, dot(s.r, s.v))), 1 / mu);
  const e = norm(eVec);
  const eHat = scale(eVec, 1 / e);
  const pHat = cross(unit(h), eHat);
  // The velocity direction at the incoming asymptote, ν = −acos(−1/e).
  const sHat = unit(add(scale(eHat, Math.sqrt(1 - 1 / (e * e))), scale(pHat, e - 1 / e)));
  return { b: scale(cross(sHat, h), 1 / vInf), sHat, vInf };
}

/** The B-vector that gives periapsis rp, prograde about ĥ, for asymptote ŝ and v∞ (S8-7). */
export function wantedB(mu: number, rp: number, vInf: number, sHat: Vec3, h: Vec3): Vec3 {
  return scale(unit(cross(sHat, h)), impactParameter(mu, rp, vInf));
}
