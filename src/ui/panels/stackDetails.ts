/**
 * The Stack section's texts (decision S9-22 in planning/sprint-9.md). Pure, so it's tested in the
 * node environment.
 */

import type { ShipId } from '../../sim/ship';
import { isDocked, stackMembers, stackStats } from '../../sim/stack';
import type { World } from '../../sim/world';
import { formatSpeed } from '../format';

export interface StackRow {
  id: ShipId;
  name: string;
  /** 0 for the root, 1 for its members (stacks are flat, S9-11). */
  depth: 0 | 1;
  /** The active ship: ★. */
  active: boolean;
  /** The ship whose inspector this is. */
  current: boolean;
}

export interface StackDetails {
  rows: StackRow[];
  /** "1320.5 t". */
  totalMass: string;
  /** The stack's Δv on the root's engines at the total mass (S9-12). */
  dv: string;
  /** "3.86 m/s²". */
  acceleration: string;
  /** "Anchored to Bennu", for an anchored stack (S9-14). */
  anchored: string | null;
  /** Undock, for the active ship only (S9-13): why it can't be pressed, or null. */
  undockRefusal: string | null;
}

/** `1320.5 t`, as the ship inspector writes masses. */
const tonnes = (kg: number) =>
  `${(kg / 1000).toLocaleString('en-US', { maximumFractionDigits: 1, useGrouping: false })} t`;

/** The stack the ship is in, as texts; null for a ship that isn't in one (S9-22). */
export function stackDetails(
  world: World,
  shipId: ShipId,
  activeShipId: ShipId | null,
): StackDetails | null {
  const ship = world.ships[shipId];
  if (!ship || !isDocked(world, shipId)) return null;
  const ships = stackMembers(world, shipId);
  const root = ships[0]!;
  const stats = stackStats(world, root.id);
  const body =
    root.status === 'anchored' && root.anchoredTo !== null
      ? world.system.bodies[root.anchoredTo]
      : undefined;
  return {
    rows: ships.map((s, i) => ({
      id: s.id,
      name: s.name,
      depth: i === 0 ? 0 : 1,
      active: s.id === activeShipId,
      current: s.id === shipId,
    })),
    totalMass: tonnes(stats.totalMass),
    dv: formatSpeed(stats.dv),
    acceleration: `${(stats.acceleration * 1000).toFixed(2)} m/s²`,
    anchored: body ? `Anchored to ${body.name}` : null,
    undockRefusal: activeShipId === shipId ? null : `Fly ${ship.name} to undock`,
  };
}
