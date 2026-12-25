/**
 * Ship targets (decisions S7-1, S7-2 and S7-5 in planning/archive/sprint-7.md): a ship's target is a body
 * or another ship, sim state on the ship (decision 161). Relative values are computed in the frame
 * of the common ancestor of the two parents, never from heliocentric magnitudes.
 */

import { cross, dot, norm, type Vec3 } from '../../foundation/math/vec3';
import type { StateVector } from '../../foundation/orbital/elements';
import { changeFrame, commonAncestor, getBody, type BodyId } from '../system/body';
import { refreshApproaches } from './proximity';
import type { ShipId } from './ship';
import { isAlive } from './stack';
import { shipPointAt, type World } from './world';

export type TargetRef = { kind: 'body'; id: BodyId } | { kind: 'ship'; id: ShipId };

export const sameTarget = (a: TargetRef | null, b: TargetRef | null): boolean =>
  a === b || (a !== null && b !== null && a.kind === b.kind && a.id === b.id);

/**
 * Why the ship can't target ref, or null (S7-2): itself, unknown, a destroyed ship. A docked or
 * anchored ship can target and be targeted (S9-15 in planning/archive/sprint-9.md); its point is its root's.
 */
export function targetRefusal(world: World, shipId: ShipId, ref: TargetRef): string | null {
  const ship = world.ships[shipId];
  if (!ship) return `Unknown ship: ${shipId}`;
  if (!isAlive(ship)) return `${ship.name} is destroyed`;
  switch (ref.kind) {
    case 'body':
      return world.system.bodies[ref.id] ? null : `Unknown body: ${ref.id}`;
    case 'ship': {
      const t = world.ships[ref.id];
      if (!t) return `Unknown ship: ${ref.id}`;
      if (ref.id === shipId) return 'A ship cannot target itself';
      if (!isAlive(t)) return `${t.name} is destroyed`;
      return null;
    }
    default: {
      const never: never = ref;
      return never;
    }
  }
}

/**
 * Sets or clears the ship's target, and updates its approach list (S9-9 in planning/archive/sprint-9.md).
 * A new target (or none) clears the ship's arming (S9-6). Assumes a valid ref (game/actions.ts
 * checks).
 */
export function setTarget(world: World, shipId: ShipId, ref: TargetRef | null): void {
  const ship = world.ships[shipId];
  if (!ship) return;
  if (!sameTarget(ship.target, ref)) ship.dockArmed = false;
  ship.target = ref ? { ...ref } : null;
  refreshApproaches(world, shipId);
}

/**
 * Clears every ship's target that names the ship (on its destruction, S7-2), and their arming
 * (S9-6).
 */
export function clearTargetsOf(world: World, shipId: ShipId): void {
  let changed: ShipId | null = null;
  for (const s of Object.values(world.ships)) {
    if (s.target?.kind === 'ship' && s.target.id === shipId) {
      s.target = null;
      s.dockArmed = false;
      changed = s.id;
    }
  }
  if (changed !== null) refreshApproaches(world, changed);
}

/** The target's name, or null. */
export function targetName(world: World, ref: TargetRef): string | null {
  return ref.kind === 'body'
    ? (world.system.bodies[ref.id]?.name ?? null)
    : (world.ships[ref.id]?.name ?? null);
}

/** The parent a target is around at t, and its state there; null for a ship past its path. */
export function targetPoint(
  world: World,
  ref: TargetRef,
  t: number,
): { parentId: BodyId; state: StateVector } | null {
  switch (ref.kind) {
    case 'body': {
      const b = world.system.bodies[ref.id];
      if (!b) return null;
      if (b.parentId === null) {
        return { parentId: b.id, state: { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } } };
      }
      return {
        parentId: b.parentId,
        state: changeFrame(world.system, zero(), b.id, b.parentId, t),
      };
    }
    case 'ship': {
      const p = shipPointAt(world, ref.id, t);
      return p ? { parentId: p.parentId, state: p.state } : null;
    }
    default: {
      const never: never = ref;
      return never;
    }
  }
}

const zero = (): StateVector => ({ r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } });

/** The target's state at t in frame `frameId`, or null (a ship past its trajectory). */
export function targetStateIn(
  world: World,
  ref: TargetRef,
  frameId: BodyId,
  t: number,
): StateVector | null {
  const p = targetPoint(world, ref, t);
  return p ? changeFrame(world.system, p.state, p.parentId, frameId, t) : null;
}

export interface TargetRelative {
  /** The common ancestor of the two parents. */
  frameId: BodyId;
  /** Target − ship, km. */
  relPos: Vec3;
  /** km/s */
  relVel: Vec3;
  distance: number;
  /** distance − radius, for a body target. */
  altitude?: number;
  relSpeed: number;
  /** d|r|/dt, km/s; > 0 when separating. */
  rangeRate: number;
}

/** S7-5: the ship's target relative to it at t; null without a target, or past either path. */
export function targetRelative(world: World, shipId: ShipId, t: number): TargetRelative | null {
  const ref = world.ships[shipId]?.target;
  if (!ref) return null;
  const ship = shipPointAt(world, shipId, t);
  const target = targetPoint(world, ref, t);
  if (!ship || !target) return null;
  const sys = world.system;
  const frameId = commonAncestor(sys, ship.parentId, target.parentId);
  const s = changeFrame(sys, ship.state, ship.parentId, frameId, t);
  const g = changeFrame(sys, target.state, target.parentId, frameId, t);
  const relPos = { x: g.r.x - s.r.x, y: g.r.y - s.r.y, z: g.r.z - s.r.z };
  const relVel = { x: g.v.x - s.v.x, y: g.v.y - s.v.y, z: g.v.z - s.v.z };
  const distance = norm(relPos);
  const out: TargetRelative = {
    frameId,
    relPos,
    relVel,
    distance,
    relSpeed: norm(relVel),
    rangeRate: distance > 0 ? dot(relPos, relVel) / distance : 0,
  };
  if (ref.kind === 'body') out.altitude = distance - getBody(sys, ref.id).radius;
  return out;
}

/** Angle from `from` to `target` about the unit normal h, in (−π, π] (S7-14). */
export function phaseAngle(from: Vec3, target: Vec3, h: Vec3): number {
  const c = cross(from, target);
  return Math.atan2(dot(c, h), dot(from, target));
}

/**
 * The target's phase angle ahead of the ship, about the ship's orbit normal (S7-6, S7-14): only
 * for a target orbiting the same body as the ship at t; null otherwise.
 */
export function targetPhase(world: World, shipId: ShipId, t: number): number | null {
  const ref = world.ships[shipId]?.target;
  if (!ref) return null;
  const ship = shipPointAt(world, shipId, t);
  const target = targetPoint(world, ref, t);
  if (!ship || !target || ship.parentId !== target.parentId) return null;
  const h = cross(ship.state.r, ship.state.v);
  const n = norm(h);
  if (!(n > 0)) return null;
  return phaseAngle(ship.state.r, target.state.r, { x: h.x / n, y: h.y / n, z: h.z / n });
}
