/**
 * Ejection burns (decision S8-6 in planning/archive/sprint-8.md): the burn on a parking path that leaves
 * the parent's SOI along a given v∞. The burn is at the departure hyperbola's periapsis: where the
 * ship's radius makes the asymptote angle ν∞ = acos(−1/e) with v̂∞, moving towards v∞. With v̂∞
 * out of the parking plane by δ there are such points only while |δ| ≤ π − ν∞; beyond that the
 * ejection is refused rather than paying for a plane change.
 */

import { brent } from '../../foundation/math/roots';
import { DEG } from '../../foundation/math/units';
import { cross, dot, norm, scale, sub, type Vec3 } from '../../foundation/math/vec3';
import { elementsFromState, type StateVector } from '../../foundation/orbital/elements';
import type { BodyId } from '../../model/system/body';
import type { Segment } from '../../model/sim/trajectory';
import type { World } from '../../model/sim/world';
import { unit } from './burn';
import { ejection } from './hohmann';
import { stateOnPath } from './path';

/** π − ν∞: the largest |δ| of v̂∞ against the parking plane a periapsis burn can reach (S8-6). */
export function maxDeclination(mu: number, rp: number, vInf: number): number {
  const e = 1 + (rp * vInf * vInf) / mu;
  return Math.PI - Math.acos(-1 / e);
}

export interface EjectionBurn {
  t: number;
  /** The burn, in the parent's frame. */
  dv: Vec3;
  /** The state before the burn. */
  pre: StateVector;
  /** v̂∞ against the parking plane, rad. */
  declination: number;
}

/** The periapsis velocity of the hyperbola from r leaving along vInf about μ. */
export function hyperbolaVelocity(mu: number, r: Vec3, vInf: Vec3): Vec3 {
  const rHat = unit(r);
  const vHat = unit(vInf);
  const u = unit(sub(vHat, scale(rHat, dot(vHat, rHat))));
  return scale(u, Math.sqrt(dot(vInf, vInf) + (2 * mu) / norm(r)));
}

/**
 * The ejection burn on `segments` around `parentId` leaving along vInf, timed so the ship reaches
 * the SOI near `tLeave`: the burn point nearest tLeave less the hyperbola's time to the SOI, no
 * earlier than tMin. An error if the parking orbit can't reach v̂∞ (S8-6) or has no such point.
 */
export function ejectionBurn(
  world: World,
  segments: readonly Segment[],
  parentId: BodyId,
  vInf: Vec3,
  tLeave: number,
  tMin: number,
): EjectionBurn | { error: string } {
  const body = world.system.bodies[parentId]!;
  const mu = body.mu;
  const at = (t: number): StateVector | null => {
    const s = stateOnPath(world, segments, t);
    return s && s.parentId === parentId ? s.state : null;
  };
  const s0 = at(tMin);
  if (!s0) return { error: `The path is not around ${body.name} then` };
  const el = elementsFromState(mu, s0);
  if (!(el.e < 1)) return { error: `An ejection needs a closed orbit around ${body.name}` };
  const rp = norm(s0.r);
  const vInfN = norm(vInf);
  const vHat = unit(vInf);
  const hPark = unit(cross(s0.r, s0.v));
  const declination = Math.asin(Math.max(-1, Math.min(1, dot(vHat, hPark))));
  const limit = maxDeclination(mu, rp, vInfN);
  if (Math.abs(declination) > limit) {
    return {
      error: `The departure is ${(Math.abs(declination) / DEG).toFixed(0)}° out of your orbit's plane (at most ${(limit / DEG).toFixed(0)}°): change inclination first, or pick another departure`,
    };
  }
  const ej = ejection(mu, rp, vInfN, body.soiRadius ?? Infinity);
  const want = tLeave - (Number.isFinite(ej.tToSoi) ? ej.tToSoi : 0);
  const period = 2 * Math.PI * Math.sqrt((el.p / (1 - el.e * el.e)) ** 3 / mu);
  // g = 0 where the radius makes the asymptote angle with v̂∞, using the local e.
  const g = (t: number): number => {
    const s = at(t);
    if (!s) return NaN;
    const r = norm(s.r);
    const e = 1 + (r * vInfN * vInfN) / mu;
    return dot(s.r, vHat) / r + 1 / e;
  };
  const lo = Math.max(tMin, want - period);
  const hi = want + period;
  if (hi < lo) {
    return {
      error: `Too soon for an ejection: the escape from ${body.name}'s SOI takes ${Math.round(ej.tToSoi / 3600)} h`,
    };
  }
  const step = period / 72;
  // Each orbit has two burn points; the cheaper kind recurs every orbit. Take the cheapest kind,
  // then the passage nearest the departure.
  const found: EjectionBurn[] = [];
  let tPrev = lo;
  let gPrev = g(lo);
  for (let t = lo + step; t <= hi + 1e-9; t += step) {
    const gCur = g(t);
    if (!Number.isFinite(gCur)) break;
    if (Number.isFinite(gPrev) && (gPrev === 0 || Math.sign(gPrev) !== Math.sign(gCur))) {
      const tb = brent(g, tPrev, t, { xtol: 1e-6 }).x;
      const pre = at(tb)!;
      const vp = hyperbolaVelocity(mu, pre.r, vInf);
      // The branch where the ship already moves towards v∞, not against it.
      if (dot(vp, pre.v) > 0) found.push({ t: tb, dv: sub(vp, pre.v), pre, declination });
    }
    tPrev = t;
    gPrev = gCur;
  }
  const cheapest = Math.min(...found.map((b) => norm(b.dv)));
  let best: EjectionBurn | null = null;
  for (const b of found) {
    if (norm(b.dv) > cheapest * 1.02 + 1e-6) continue;
    if (!best || Math.abs(b.t - want) < Math.abs(best.t - want)) best = b;
  }
  return best ?? { error: `No burn point on the parking orbit before the departure` };
}

/**
 * The ejection's Δv from a circular parking orbit (radius rp, speed vPark, unit normal n) to v∞,
 * in closed form: the cheaper of the two burn points where the radius makes the asymptote angle
 * with v̂∞ (S8-6). Away from the parking plane the departure hyperbola's plane tilts, so the
 * burn turns the velocity as well: the porkchop shows that cost. Null beyond the limit.
 */
export function ejectionCost(
  mu: number,
  rp: number,
  vPark: number,
  n: Vec3,
  vInf: Vec3,
): number | null {
  const vInfN = norm(vInf);
  const vHat = scale(vInf, 1 / vInfN);
  const sd = dot(vHat, n);
  const cd = Math.sqrt(Math.max(0, 1 - sd * sd));
  const e = 1 + (rp * vInfN * vInfN) / mu;
  // r̂ = cos θ â + sin θ b̂ in the plane, â along v̂∞'s projection: r̂·v̂∞ = cos θ cos δ = −1/e.
  const c = -1 / (e * cd);
  if (!(Math.abs(c) <= 1) || !(cd > 0)) return null;
  const a = unit(sub(vHat, scale(n, sd)));
  const b = cross(n, a);
  const vp = Math.sqrt(vInfN * vInfN + (2 * mu) / rp);
  let best: number | null = null;
  for (const sign of [1, -1]) {
    const s = sign * Math.sqrt(1 - c * c);
    const r = { x: c * a.x + s * b.x, y: c * a.y + s * b.y, z: c * a.z + s * b.z };
    const u = unit(sub(vHat, scale(r, dot(vHat, r))));
    const t = cross(n, r);
    if (dot(u, t) <= 0) continue;
    const dv = norm(sub(scale(u, vp), scale(t, vPark)));
    if (best === null || dv < best) best = dv;
  }
  return best;
}
