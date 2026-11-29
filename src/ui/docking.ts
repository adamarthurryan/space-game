/**
 * Docking from the UI (decisions S9-20 and S9-21 in planning/sprint-9.md): the Target section,
 * the context menus, the inspectors and the D key share these rules. Docking needs the active
 * ship (as targets do, decision 226) and a rendezvous in progress now.
 */

import { notFlyingReason } from '../sim/stack';
import { rendezvousAt, rendezvousWith, type ProxRef } from '../sim/proximity';
import type { ShipId } from '../sim/ship';
import type { World } from '../sim/world';
import { resolveActiveShip } from '../store/useView';

export interface DockChoice {
  /** "Dock with ★ Kestrel". */
  label: string;
  /** The active ship, which docks. */
  shipId: ShipId;
  with: ProxRef;
  /** Why it can't be chosen now (the active ship is docked itself, say). */
  disabled?: string;
}

/**
 * "Dock with ★ Kestrel" for an object (S9-21): offered while the active ship's stack is in
 * rendezvous with it now. Null otherwise, and for the active ship's own stack.
 */
export function dockChoice(
  world: World,
  activeShipId: ShipId | null,
  ref: ProxRef,
): DockChoice | null {
  const active = resolveActiveShip(world, activeShipId);
  if (active === null) return null;
  const now = world.clock.t;
  if (!rendezvousAt(world, { kind: 'ship', id: active }, ref, now)) return null;
  const ship = world.ships[active]!;
  const choice: DockChoice = { label: `Dock with ★ ${ship.name}`, shipId: active, with: ref };
  const reason = notFlyingReason(world, ship);
  if (reason) choice.disabled = reason.replace(/: undock to plan$/, ': undock first');
  return choice;
}

/**
 * What D docks with (S9-21): the object the active ship is in rendezvous with now, its target
 * first, then the nearest. Null if there is none.
 */
export function dockKeyChoice(world: World, activeShipId: ShipId | null): DockChoice | null {
  const active = resolveActiveShip(world, activeShipId);
  if (active === null) return null;
  const [first] = rendezvousWith(world, active, world.clock.t);
  return first ? dockChoice(world, active, first) : null;
}
