/**
 * Whose events the timeline shows (decision S6-25 in planning/archive/sprint-6.md), resolved to flying
 * ships (docked members and anchored roots have no events of their own, S9-11 in
 * planning/archive/sprint-9.md): the active ship, the selection (a ship, a node's ship, or a fleet's ships), a fleet, or
 * every ship. A fleet that no longer exists falls back to the active ship.
 */

import { fleetShips } from '../../model/sim/fleet';
import type { ShipId } from '../../model/sim/ship';
import { isFlying } from '../../model/sim/stack';
import type { World } from '../../model/sim/world';
import { resolveActiveShip, type SelectionRef, type ShowRef } from './useView';

export function shownShips(
  world: World,
  show: ShowRef,
  selected: SelectionRef | null,
  activeShipId: ShipId | null,
): ShipId[] {
  const coasting = (ids: ShipId[]) =>
    ids.filter((id) => {
      const ship = world.ships[id];
      return ship !== undefined && isFlying(ship);
    });
  const active = () => {
    const id = resolveActiveShip(world, activeShipId);
    return id ? [id] : [];
  };
  switch (show.kind) {
    case 'active':
      return active();
    case 'all':
      return coasting(Object.keys(world.ships));
    case 'fleet':
      return world.fleets[show.id] ? coasting(fleetShips(world, show.id)) : active();
    case 'selection':
      if (selected?.kind === 'ship') return coasting([selected.id]);
      if (selected?.kind === 'node') return coasting([selected.shipId]);
      if (selected?.kind === 'fleet' && world.fleets[selected.id]) {
        return coasting(fleetShips(world, selected.id));
      }
      return [];
    default: {
      const never: never = show;
      return never;
    }
  }
}

/** The ships ⏭ searches: the shown ships, or every ship when Show is the active ship and none is. */
export function warpSearchShips(
  world: World,
  show: ShowRef,
  selected: SelectionRef | null,
  activeShipId: ShipId | null,
): ShipId[] | null {
  const ids = shownShips(world, show, selected, activeShipId);
  return ids.length === 0 && show.kind === 'active' ? null : ids;
}
