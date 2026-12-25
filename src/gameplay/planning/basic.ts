/**
 * The orbit tools (decision S7-17 in planning/archive/sprint-7.md): Change Pe, Change Ap, Circularise,
 * Change inclination and Change LAN. Pure: `(world, shipId, params) → ToolSolution`, from the path
 * after the ship's plan.
 */

import { add, cross, dot, norm, scale, sub, type Vec3 } from '../../foundation/math/vec3';
import { elementsFromState } from '../../foundation/orbital/elements';
import { eclipticToPlane, planeToEcliptic } from '../../foundation/orbital/frames';
import { soiRadiusOf } from '../../model/system/body';
import type { ShipId } from '../../model/sim/ship';
import type { World } from '../../model/sim/world';
import { alongVelocityFor, rotateAbout, toPlannedNode, unit } from './burn';
import { burnContext, contextAt, isError, shipStart, type BurnContext } from './context';
import { apsisGoal, circularGoal, planeGoal } from './finite';
import { passageOnPath, startSegment } from './path';
import {
  emptyInfo,
  toolError,
  type BurnGoal,
  type ToolInfo,
  type ToolSolution,
  type When,
} from './types';

const km = (x: number) => `${Math.round(x)} km`;
const deg = (rad: number) => `${((rad * 180) / Math.PI).toFixed(2)}°`;

/** A one-node result, with what its finite burn must achieve (S11-18). */
export function single(
  world: World,
  c: BurnContext,
  dv: Vec3,
  goal: BurnGoal,
  info: ToolInfo = emptyInfo(),
  label = 'Burn',
): ToolSolution {
  return {
    ok: true,
    nodes: [toPlannedNode(world.system, c.parentId, c.t, c.pre, dv, label)],
    info,
    goals: [goal],
  };
}

/** The plane the impulsive burn dv at c leaves the orbit in, as a goal (S11-18). */
export const planeAfter = (c: BurnContext, dv: Vec3): BurnGoal =>
  planeGoal(unit(cross(c.pre.r, add(c.pre.v, dv))));

/** A burn along the velocity that puts the apsis at altitude (S7-17). */
function changeApsis(
  world: World,
  shipId: ShipId,
  apsis: 'periapsis' | 'apoapsis',
  altitude: number,
  when: When,
): ToolSolution {
  if (!Number.isFinite(altitude)) return toolError('The altitude is not a number');
  const c = burnContext(world, shipId, when);
  if (isError(c)) return toolError(c.error);
  const rTarget = c.parent.radius + altitude;
  const name = apsis === 'periapsis' ? 'Pe' : 'Ap';
  if (!(rTarget > 0)) return toolError(`A ${name} below the centre of ${c.parent.name}`);
  const burnAlt = c.r - c.parent.radius;
  if (apsis === 'periapsis' && rTarget > c.r * (1 + 1e-9)) {
    return toolError(`The new Pe must be below the altitude at the burn (${km(burnAlt)})`);
  }
  if (apsis === 'apoapsis' && rTarget < c.r * (1 - 1e-9)) {
    return toolError(`The new Ap must be above the altitude at the burn (${km(burnAlt)})`);
  }
  const k = alongVelocityFor(c.mu, c.pre, apsis, rTarget);
  if (k === null) return toolError(`A ${name} of ${km(altitude)} can't be reached from this point`);
  const info = emptyInfo();
  const soi = soiRadiusOf(c.parent);
  if (apsis === 'apoapsis' && Number.isFinite(soi) && rTarget > soi) {
    info.warnings.push(`The Ap is beyond ${c.parent.name}'s SOI: the path will leave it`);
  }
  return single(world, c, scale(unit(c.pre.v), k), apsisGoal(world.system, apsis, rTarget), info);
}

export function changePe(
  world: World,
  shipId: ShipId,
  p: { altitude: number; when: When },
): ToolSolution {
  return changeApsis(world, shipId, 'periapsis', p.altitude, p.when);
}

export function changeAp(
  world: World,
  shipId: ShipId,
  p: { altitude: number; when: When },
): ToolSolution {
  return changeApsis(world, shipId, 'apoapsis', p.altitude, p.when);
}

/** Δv = v_circ · (ĥ × r̂) − v: a circular orbit through the burn point (S7-17). */
export function circularise(world: World, shipId: ShipId, p: { when: When }): ToolSolution {
  const c = burnContext(world, shipId, p.when);
  if (isError(c)) return toolError(c.error);
  const dir = unit(cross(c.hHat, c.pre.r));
  const vc = Math.sqrt(c.mu / c.r);
  return single(world, c, sub(scale(dir, vc), c.pre.v), circularGoal(world.system));
}

/**
 * The velocity rotated about r̂ so the plane's normal becomes hNew (S7-17, S7-18). Only normals
 * perpendicular to r̂ can be reached; a target plane that moved slightly since the crossing was
 * found (a body's plane precesses) is projected onto them.
 */
function rotateInto(c: BurnContext, hNew: Vec3): Vec3 | { error: string } {
  const rHat = unit(c.pre.r);
  const off = dot(hNew, rHat);
  if (Math.abs(off) > 1e-3) return { error: 'The burn is not on the line where the planes meet' };
  const h = unit(sub(hNew, scale(rHat, off)));
  // ĥ rotates about r̂ with v: the angle from ĥ to h about r̂.
  const angle = Math.atan2(dot(cross(c.hHat, h), rHat), dot(c.hHat, h));
  return sub(rotateAbout(c.pre.v, rHat, angle), c.pre.v);
}

const inclinationOf = (hHat: Vec3, pole: Vec3) =>
  Math.acos(Math.max(-1, Math.min(1, dot(hHat, pole))));

/**
 * The velocity rotated about r̂ so the inclination becomes `inclination`, keeping speed (S7-17).
 * At a node r̂ is on the node line, so the LAN is kept; on an orbit in the reference plane any
 * point is on the plane, and the burn point becomes the ascending node.
 */
export function changeInclination(
  world: World,
  shipId: ShipId,
  p: { inclination: number; when: When },
): ToolSolution {
  if (!Number.isFinite(p.inclination)) return toolError('The inclination is not a number');
  if (p.inclination < 0 || p.inclination > Math.PI)
    return toolError('The inclination must be 0° to 180°');
  const start = shipStart(world, shipId);
  if (isError(start)) return toolError(start.error);
  const seg = startSegment(start);
  const c0 = seg ? contextAt(world, start, Math.max(start.tFrom, seg.tStart)) : null;
  const inPlane = c0 && !isError(c0) && Math.sin(inclinationOf(c0.hHat, c0.pole)) < 1e-9;
  if (typeof p.when === 'object' && !inPlane) {
    return toolError('Use the next AN or DN: away from a node, a plane change also turns the LAN');
  }
  const c = burnContext(world, shipId, p.when);
  if (isError(c)) return toolError(c.error);
  const rHat = unit(c.pre.r);
  const i0 = inclinationOf(c.hHat, c.pole);
  const di = p.inclination - i0;
  // Try both senses of rotation; keep the one that gives the inclination asked for.
  let best: { dv: Vec3; err: number } | null = null;
  for (const a of [di, -di]) {
    const h = rotateAbout(c.hHat, rHat, a);
    const err = Math.abs(inclinationOf(h, c.pole) - p.inclination);
    if (!best || err < best.err) best = { dv: sub(rotateAbout(c.pre.v, rHat, a), c.pre.v), err };
  }
  if (!best || best.err > 1e-6)
    return toolError('That inclination can’t be reached from this point');
  const info = emptyInfo();
  info.readouts.push({ key: 'Inclination now', value: i0, unit: 'rad' });
  return single(world, c, best.dv, planeAfter(c, best.dv), info);
}

/** The unit normal of a plane with inclination i and LAN Ω in the parent's equator frame. */
function planeNormal(c: BurnContext, i: number, lan: number): Vec3 {
  const n = { x: Math.sin(i) * Math.sin(lan), y: -Math.sin(i) * Math.cos(lan), z: Math.cos(i) };
  const plane = c.parent.rotation?.pole;
  return plane ? planeToEcliptic(plane, n) : n;
}

/** The ship's inclination and LAN in the inspector's frame (S7-14). */
export function orbitAngles(c: BurnContext): { i: number; lan: number } {
  const plane = c.parent.rotation?.pole;
  const s = plane
    ? { r: eclipticToPlane(plane, c.pre.r), v: eclipticToPlane(plane, c.pre.v) }
    : c.pre;
  const el = elementsFromState(c.mu, s);
  return { i: el.i, lan: el.lan };
}

/**
 * Change LAN, keeping the inclination (S7-17): at the next crossing of the old and new planes,
 * the velocity rotated about r̂ into the new plane.
 */
export function changeLan(world: World, shipId: ShipId, p: { lan: number }): ToolSolution {
  if (!Number.isFinite(p.lan)) return toolError('The LAN is not a number');
  const start = shipStart(world, shipId);
  if (isError(start)) return toolError(start.error);
  const seg = startSegment(start);
  if (!seg) return toolError('That is past the end of the prediction');
  const c0 = contextAt(world, start, Math.max(start.tFrom, seg.tStart));
  if (isError(c0)) return toolError(c0.error);
  const { i, lan } = orbitAngles(c0);
  if (Math.sin(i) < 1e-6) return toolError('An orbit in the equator plane has no LAN');
  const hNew = planeNormal(c0, i, p.lan);
  if (norm(cross(hNew, c0.hHat)) < 1e-9) return toolError(`The LAN is already ${deg(lan)}`);
  // The crossings are the ship's nodes against the new plane.
  const poleOf = (parentId: string) => (parentId === c0.parentId ? hNew : null);
  const an = passageOnPath(world, start.segments, 'ascending-node', start.tFrom, poleOf);
  const dn = passageOnPath(world, start.segments, 'descending-node', start.tFrom, poleOf);
  const t = Math.min(an ?? Infinity, dn ?? Infinity);
  if (!Number.isFinite(t)) return toolError('The planes don’t cross ahead on the path');
  const c = contextAt(world, start, t);
  if (isError(c)) return toolError(c.error);
  const dv = rotateInto(c, hNew);
  if (isError(dv)) return toolError(dv.error);
  const info = emptyInfo();
  info.readouts.push({ key: 'LAN now', value: lan, unit: 'rad' });
  return single(world, c, dv, planeAfter(c, dv), info);
}

export { rotateInto, inclinationOf };
