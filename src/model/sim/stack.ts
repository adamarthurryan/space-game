/**
 * Stacks (decisions S9-11 to S9-15 in planning/archive/sprint-9.md). Stacks are flat: a member's
 * `dockedTo` names the stack's root, whose own `dockedTo` is null. The root flies the stack on its
 * own engines and tanks at the stack's total mass; members have status 'docked', no trajectory,
 * no plan and no events, and are placed at the root. An anchored root (status 'anchored') rides
 * a minor body's rails.
 */

import { registry as contentRegistry, type Registry } from '../../foundation/content/registry';
import type { StateVector } from '../../foundation/orbital/elements';
import { deleteNodeAlarms } from './alarms';
import { bodyLocalState, changeFrame, getBody } from '../system/body';
import { refreshShipDerived } from './events';
import { refreshApproaches, refreshDocking, type ProxRef } from './proximity';
import {
  rocketDv,
  shipStats,
  type OrbitState,
  type Ship,
  type ShipId,
  type ShipStats,
} from './ship';
import type { TargetRef } from './target';
import type { Propulsion } from './trajectory';
import { shipPointAt, type World } from './world';

/** Has a trajectory and can plan: coasting, not docked, anchored or destroyed. */
export const isFlying = (s: Pick<Ship, 'status'>): boolean => s.status === 'coasting';
/** Not destroyed: can be shown, selected and targeted. */
export const isAlive = (s: Pick<Ship, 'status'>): boolean => s.status !== 'destroyed';

/**
 * Whether the ship's stack is burning now (S11-5 in planning/archive/sprint-11.md): its root is flying a
 * running burn, so its current segment is a thrust segment.
 */
export function isBurning(world: World, shipId: ShipId): boolean {
  if (!world.ships[shipId]) return false;
  const root = stackRoot(world, shipId);
  return isFlying(root) && !!root.burn;
}

/**
 * The end of the burn the ship's stack is in at t on its predicted path (t from the burn's start
 * up to but not at its end), or null if it isn't burning then. For the armed docks a burn
 * delays (S11-14).
 */
export function burnEndAt(world: World, shipId: ShipId, t: number): number | null {
  if (!world.ships[shipId]) return null;
  const root = stackRoot(world, shipId);
  if (!isFlying(root)) return null;
  for (const seg of world.derived.trajectories[root.id]?.segments ?? []) {
    if (seg.tStart > t) break;
    if (seg.kind === 'thrust' && seg.burnStart <= t && t < seg.burnEnd) return seg.burnEnd;
  }
  return null;
}

/** Whether the ship exists and isn't destroyed. */
export function isAliveId(
  world: { ships: Record<ShipId, Pick<Ship, 'status'>> },
  shipId: ShipId,
): boolean {
  const ship = world.ships[shipId];
  return ship !== undefined && isAlive(ship);
}

/** The root of the ship's stack: the ship itself unless it is docked. */
export function stackRoot(world: World, shipId: ShipId): Ship {
  const ship = world.ships[shipId];
  if (!ship) throw new Error(`Unknown ship: ${shipId}`);
  if (ship.dockedTo === null) return ship;
  return world.ships[ship.dockedTo] ?? ship;
}

/** The root of the ship's stack, then the members in docking order. */
export function stackMembers(world: World, rootId: ShipId): Ship[] {
  const root = stackRoot(world, rootId);
  const members = Object.values(world.ships)
    .filter((s) => s.dockedTo === root.id)
    .sort((a, b) => a.dockOrder - b.dockOrder || a.seq - b.seq);
  return [root, ...members];
}

/** Mass of every member of the ship's stack but the root, kg. */
export function stackExtraMass(
  world: World,
  rootId: ShipId,
  reg: Registry = contentRegistry,
): number {
  let mass = 0;
  for (const s of stackMembers(world, rootId).slice(1)) mass += shipStats(s, reg).wetMass;
  return mass;
}

export interface StackStats extends ShipStats {
  /** Σ wetMass of the root and its members, kg. */
  totalMass: number;
  /** Ships docked to the root (not counting it). */
  members: number;
}

/**
 * The stack's stats (S9-12): the root's engines, Isp, mixture and usable propellant, with Δv and
 * acceleration at the total mass. The other fields (wetMass, dryMass, …) are the root's own. For a
 * ship alone, the same numbers as `shipStats`.
 */
export function stackStats(
  world: World,
  rootId: ShipId,
  reg: Registry = contentRegistry,
): StackStats {
  const ships = stackMembers(world, rootId);
  const stats = shipStats(ships[0]!, reg);
  if (ships.length === 1) return { ...stats, totalMass: stats.wetMass, members: 0 };
  let totalMass = stats.wetMass;
  for (const s of ships.slice(1)) totalMass += shipStats(s, reg).wetMass;
  return {
    ...stats,
    dv: rocketDv(stats.isp, totalMass, stats.usablePropellant),
    // N / kg = m/s²; ÷ 1000 for km/s².
    acceleration: totalMass > 0 ? stats.thrust / totalMass / 1000 : 0,
    totalMass,
    members: ships.length - 1,
  };
}

/**
 * What sets the stack's burn durations (S11-2): its total mass, the root's thrust and Isp, and
 * what the mass is made of, so later burns' masses are re-summed as execution will (S11-55).
 */
export function stackPropulsion(
  world: World,
  rootId: ShipId,
  reg: Registry = contentRegistry,
  stats: StackStats = stackStats(world, rootId, reg),
): Propulsion {
  const ships = stackMembers(world, rootId);
  return {
    mass: stats.totalMass,
    thrust: stats.thrust,
    isp: stats.isp,
    stock: {
      dry: stats.dryMass,
      others: ships.slice(1).map((s) => shipStats(s, reg).wetMass),
      propellant: { ...ships[0]!.propellant },
      mixture: { ...stats.mixture },
    },
  };
}

/** Why the ship can't plan (has no trajectory), or null if it is flying. */
export function notFlyingReason(world: World, ship: Ship): string | null {
  switch (ship.status) {
    case 'coasting':
      return null;
    case 'destroyed':
      return `${ship.name} is destroyed`;
    case 'docked': {
      const root = stackRoot(world, ship.id);
      return `${ship.name} is docked to ${root.name}: undock to plan`;
    }
    case 'anchored': {
      const body = ship.anchoredTo === null ? undefined : world.system.bodies[ship.anchoredTo];
      return `${ship.name} is anchored${body ? ` to ${body.name}` : ''}: undock to plan`;
    }
    default: {
      const never: never = ship.status;
      return never;
    }
  }
}

// ---- Docking and undocking (S9-11, S9-13, S9-14) ----------------------------------------------

/** The stack's state at t in its point's parent frame (an anchored root's is its body's). */
function stackOrbitAt(world: World, rootId: ShipId, t: number): OrbitState {
  const p = shipPointAt(world, rootId, t);
  if (!p) throw new Error(`No state for ${rootId} at ${t}`);
  return { parentId: p.parentId, t, r: { ...p.state.r }, v: { ...p.state.v } };
}

/** Drops the ship's nodes (all, or those at or before `upTo`) and their plan-item alarms. */
function dropNodes(world: World, ship: Ship, upTo = Infinity): void {
  for (const n of ship.plan) if (n.t <= upTo) deleteNodeAlarms(world, ship.id, n.id);
  ship.plan = ship.plan.filter((n) => n.t > upTo);
}

/** Makes the ship a member of `rootId`'s stack at `order`: no plan, no arming (S9-11). */
function makeMember(world: World, ship: Ship, rootId: ShipId, order: number): void {
  ship.status = 'docked';
  ship.dockedTo = rootId;
  ship.dockOrder = order;
  ship.anchoredTo = null;
  ship.dockArmed = false;
  dropNodes(world, ship);
}

/**
 * The ship docks with `withRef` at t (S9-11, S9-14), as the stack's new root; valid input assumed
 * (game/actions.ts checks): the ship is a coasting root, and `withRef` an alive ship of another
 * stack or a minor body.
 *
 * - With a ship: that ship's stack (its root and every member, in their order) joins the ship's
 *   own, after its earlier members. The ship's orbit becomes the mass-weighted state of the two
 *   stacks at t (momentum is conserved), and its nodes after t are kept. If the other stack was
 *   anchored, the ship takes over its anchoring and its plan is dropped.
 * - With a minor body: the ship anchors to it (status 'anchored'), on the body's state, and its
 *   plan is dropped.
 *
 * Members' plans are cleared with their plan-item alarms, and arming is cleared on every ship of
 * the stack. If the ship's target is now in its own stack (a ship that joined, or the body it
 * anchored to), the target is cleared. Then every ship's derived data is refreshed.
 */
export function dock(world: World, shipId: ShipId, withRef: ProxRef, t: number): void {
  const ship = world.ships[shipId];
  if (!ship) throw new Error(`Unknown ship: ${shipId}`);
  const own = stackMembers(world, shipId);
  if (own[0] !== ship) throw new Error(`${ship.name} is not a stack root`);
  let order = Math.max(0, ...own.map((s) => s.dockOrder));
  const joined: Ship[] = [];
  let anchorTo: string | null = null;
  let orbit: OrbitState;
  if (withRef.kind === 'body') {
    anchorTo = withRef.id;
    orbit = bodyOrbitAt(world, withRef.id, t);
  } else {
    const other = stackMembers(world, withRef.id);
    const root = other[0]!;
    if (root.id === ship.id) throw new Error(`${ship.name} is already in that stack`);
    if (root.status === 'anchored' && root.anchoredTo !== null) {
      anchorTo = root.anchoredTo;
      orbit = bodyOrbitAt(world, root.anchoredTo, t);
    } else {
      const a = stackOrbitAt(world, ship.id, t);
      const b = stackOrbitAt(world, root.id, t);
      const bs: StateVector = changeFrame(world.system, b, b.parentId, a.parentId, t);
      const ma = stackStats(world, ship.id).totalMass;
      const mb = stackStats(world, root.id).totalMass;
      const w = (x: number, y: number) => (ma * x + mb * y) / (ma + mb);
      orbit = {
        parentId: a.parentId,
        t,
        r: { x: w(a.r.x, bs.r.x), y: w(a.r.y, bs.r.y), z: w(a.r.z, bs.r.z) },
        v: { x: w(a.v.x, bs.v.x), y: w(a.v.y, bs.v.y), z: w(a.v.z, bs.v.z) },
      };
    }
    for (const s of other) {
      makeMember(world, s, ship.id, ++order);
      joined.push(s);
    }
  }
  ship.orbit = orbit;
  ship.dockArmed = false;
  if (anchorTo !== null) {
    ship.status = 'anchored';
    ship.anchoredTo = anchorTo;
    dropNodes(world, ship);
  } else {
    dropNodes(world, ship, t);
  }
  // The target docked with is now in the ship's own stack: nothing left to approach.
  const target = ship.target;
  const targetJoined =
    target !== null &&
    (target.kind === 'ship'
      ? joined.some((s) => s.id === target.id)
      : withRef.kind === 'body' && target.id === withRef.id);
  if (targetJoined) ship.target = null;
  for (const s of joined) refreshShipDerived(world, s.id);
  refreshShipDerived(world, ship.id);
  if (targetJoined) refreshApproaches(world, ship.id);
  // Arming elsewhere may now point through a new root (S9-6).
  refreshDocking(world, ship.id);
}

/** A minor body's state at t in its parent's frame, as an orbit. */
function bodyOrbitAt(world: World, bodyId: string, t: number): OrbitState {
  // As shipPointAt places an anchored root (S9-14).
  const body = getBody(world.system, bodyId);
  const s = bodyLocalState(world.system, body.id, t);
  return { parentId: body.parentId ?? world.system.rootId, t, r: { ...s.r }, v: { ...s.v } };
}

/** Whether the ship can undock: a member, a root with members, or anchored (S9-13, S9-14). */
export function isDocked(world: World, shipId: ShipId): boolean {
  const ship = world.ships[shipId];
  if (!ship || !isAlive(ship)) return false;
  if (ship.dockedTo !== null || ship.status === 'anchored') return true;
  return Object.values(world.ships).some((s) => s.dockedTo === shipId);
}

/**
 * The ship leaves its stack at t with no impulse (S9-13, S9-14); valid input assumed
 * (`isDocked`). Every ship involved gets the stack's state at t exactly, so they fly the same path
 * and stay in rendezvous until one burns.
 *
 * - A member leaves with an empty plan; the stack keeps its root (and its anchoring).
 * - A coasting root leaves with its plan, and the member that docked first becomes the root of
 *   the rest, with an empty plan.
 * - An anchored root takes the whole stack off its body, coasting on the body's state.
 *
 * The undocking ship's target becomes what it left (S10-30 in planning/archive/sprint-10.md): the root of
 * the stack it left (the new root, when it was the root), or the body it was anchored to. Only
 * target pairs are searched, so this keeps the two in rendezvous, and Dock offered, until one
 * burns. Arming is cleared on both, and every ship's derived data is refreshed.
 */
export function undock(world: World, shipId: ShipId, t: number): void {
  const ship = world.ships[shipId];
  if (!ship) throw new Error(`Unknown ship: ${shipId}`);
  const members = stackMembers(world, shipId);
  const root = members[0]!;
  const orbit = stackOrbitAt(world, root.id, t);
  const place = (s: Ship) => {
    s.orbit = { parentId: orbit.parentId, t, r: { ...orbit.r }, v: { ...orbit.v } };
    s.dockArmed = false;
  };
  const changed: Ship[] = [];
  let left: TargetRef | null;
  if (ship === root && ship.status === 'anchored') {
    left = ship.anchoredTo === null ? null : { kind: 'body', id: ship.anchoredTo };
    ship.status = 'coasting';
    ship.anchoredTo = null;
    place(ship);
    changed.push(ship);
  } else if (ship === root) {
    const [, next, ...rest] = members;
    if (!next) throw new Error(`${ship.name} is not docked`);
    next.status = 'coasting';
    next.dockedTo = null;
    next.dockOrder = 0;
    next.plan = [];
    for (const m of rest) m.dockedTo = next.id;
    left = { kind: 'ship', id: next.id };
    place(ship);
    place(next);
    changed.push(ship, next);
  } else {
    ship.status = 'coasting';
    ship.dockedTo = null;
    ship.dockOrder = 0;
    ship.plan = [];
    left = { kind: 'ship', id: root.id };
    place(ship);
    changed.push(ship);
    // Rebased on the same state, so the two paths are the same to the bit.
    if (root.status === 'coasting') place(root);
    else root.dockArmed = false;
    changed.push(root);
  }
  ship.target = left;
  for (const s of changed) refreshShipDerived(world, s.id);
  refreshApproaches(world, shipId);
}

/** Sets the ship's arming (S9-6) and re-queues the dock events; valid input assumed. */
export function setDockArmed(world: World, shipId: ShipId, armed: boolean): void {
  const ship = world.ships[shipId];
  if (!ship || ship.dockArmed === armed) return;
  ship.dockArmed = armed;
  refreshDocking(world, shipId);
}
