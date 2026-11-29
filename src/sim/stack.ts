/**
 * Stacks (decisions S9-11 to S9-15 in planning/sprint-9.md). Stacks are flat: a member's
 * `dockedTo` names the stack's root, whose own `dockedTo` is null. The root flies the stack on its
 * own engines and tanks at the stack's total mass; members have status 'docked', no trajectory,
 * no plan and no events, and are placed at the root. An anchored root (status 'anchored') rides
 * a minor body's rails.
 */

import { registry as contentRegistry, type Registry } from '../content/registry';
import { rocketDv, shipStats, type Ship, type ShipId, type ShipStats } from './ship';
import type { World } from './world';

/** Has a trajectory and can plan: coasting, not docked, anchored or destroyed. */
export const isFlying = (s: Pick<Ship, 'status'>): boolean => s.status === 'coasting';
/** Not destroyed: can be shown, selected and targeted. */
export const isAlive = (s: Pick<Ship, 'status'>): boolean => s.status !== 'destroyed';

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
