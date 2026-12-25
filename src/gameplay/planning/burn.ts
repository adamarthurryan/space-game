/**
 * Burn helpers for the planning tools (decision S7-13 in planning/archive/sprint-7.md): a tool computes
 * its Δv as a vector in the pre-burn state's parent frame, and `toPlannedNode` turns it into the
 * node's local orbital frame with the same basis execution uses (decision 115), so the executed
 * burn is the computed one.
 */

import { brent, findFirstBracket } from '../../foundation/math/roots';
import { cross, dot, norm, type Vec3 } from '../../foundation/math/vec3';
import { elementsFromState, type StateVector } from '../../foundation/orbital/elements';
import { vectorToDv } from '../../foundation/orbital/frames';
import type { BodyId, BodySystem } from '../../model/system/body';
import { nodeBasis } from '../../model/sim/maneuver';
import type { PlannedNode } from './types';

/** The node for a Δv vector at a pre-burn state (S7-13). −0 components become 0. */
export function toPlannedNode(
  sys: BodySystem,
  parentId: BodyId,
  t: number,
  pre: StateVector,
  dv: Vec3,
  label: string,
): PlannedNode {
  const local = vectorToDv(nodeBasis(sys, parentId, pre), dv);
  return {
    t,
    dv: { prograde: local.prograde + 0, normal: local.normal + 0, radial: local.radial + 0 },
    label,
  };
}

/** v rotated about the unit axis by angle, right-handed (Rodrigues). */
export function rotateAbout(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const k = cross(axis, v);
  const d = dot(axis, v) * (1 - c);
  return {
    x: v.x * c + k.x * s + axis.x * d,
    y: v.y * c + k.y * s + axis.y * d,
    z: v.z * c + k.z * s + axis.z * d,
  };
}

const unit = (v: Vec3): Vec3 => {
  const n = norm(v);
  return { x: v.x / n, y: v.y / n, z: v.z / n };
};
export { unit };

/** The periapsis or apoapsis radius of a state; Infinity for an apoapsis of an open orbit. */
export function apsisRadius(mu: number, s: StateVector, apsis: 'periapsis' | 'apoapsis'): number {
  const { p, e } = elementsFromState(mu, s);
  if (apsis === 'periapsis') return p / (1 + e);
  return e < 1 ? p / (1 - e) : Infinity;
}

/**
 * The signed speed change along v̂ that makes the resulting apsis equal r (S7-17), solved with
 * Brent on the new speed; null if no speed along v̂ reaches it.
 */
export function alongVelocityFor(
  mu: number,
  pre: StateVector,
  apsis: 'periapsis' | 'apoapsis',
  r: number,
): number | null {
  const v0 = norm(pre.v);
  const vHat = unit(pre.v);
  const rNow = norm(pre.r);
  const vEsc = Math.sqrt((2 * mu) / rNow);
  const at = (speed: number): number => {
    const s = { r: pre.r, v: { x: vHat.x * speed, y: vHat.y * speed, z: vHat.z * speed } };
    const ra = apsisRadius(mu, s, apsis);
    // An open orbit's apoapsis is beyond any finite target.
    return (Number.isFinite(ra) ? ra : 1e30) - r;
  };
  const current = at(v0);
  if (Math.abs(current) <= 1e-9 * r) return 0;
  // An apsis at the burn's own radius: only a circular orbit through the point has one, which
  // needs the velocity to be horizontal already. It is a tangent root, so it is solved directly.
  if (Math.abs(r - rNow) <= 1e-9 * rNow) {
    const radial = Math.abs(dot(vHat, pre.r)) / rNow;
    return radial < 1e-6 ? Math.sqrt(mu / rNow) - v0 : null;
  }
  // Search outwards from the current speed, in the direction that moves the apsis towards r:
  // in the change of speed u, so the scan starts at u = 0 either way. (Scanning slower speeds
  // from the bottom found a false root near zero speed, where e rounds to 1 and the apoapsis
  // reads as open: sprint 13 step 7.)
  const raise = current < 0;
  const hi = apsis === 'apoapsis' ? vEsc * (1 - 1e-12) : 3 * vEsc;
  const span = raise ? Math.max(v0, hi) - v0 : v0 * (1 - 1e-9);
  if (!(span > 0)) return null;
  const sign = raise ? 1 : -1;
  const g = (u: number) => at(v0 + sign * u);
  const bracket = findFirstBracket(g, 0, span, 400);
  if (!bracket) return null;
  const root = brent(g, bracket[0], bracket[1], { xtol: 1e-13 * v0 });
  return sign * root.x;
}
