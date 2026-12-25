/**
 * Docking from the UI (decisions S9-20 and S9-21 in planning/archive/sprint-9.md, narrowed by S10-30 in
 * planning/archive/sprint-10.md): the Target section, the context menus, the inspectors and the D key
 * share these rules. Docking needs the active ship (as targets do, decision 226), the object to
 * be its target, and a rendezvous with it in progress now.
 */

import { notFlyingReason } from '../../model/sim/stack';
import {
  isTargetObject,
  rendezvousAt,
  rendezvousTarget,
  type ProxRef,
} from '../../model/sim/proximity';
import type { ShipId } from '../../model/sim/ship';
import type { World } from '../../model/sim/world';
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
 * "Dock with ★ Kestrel" for an object (S9-21, S10-30): offered while the object is the active
 * ship's target and its stack is in rendezvous with it now. Null otherwise, and for the active
 * ship's own stack.
 */
export function dockChoice(
  world: World,
  activeShipId: ShipId | null,
  ref: ProxRef,
): DockChoice | null {
  const active = resolveActiveShip(world, activeShipId);
  if (active === null) return null;
  const now = world.clock.t;
  if (!isTargetObject(world, active, ref)) return null;
  if (!rendezvousAt(world, { kind: 'ship', id: active }, ref, now)) return null;
  const ship = world.ships[active]!;
  const choice: DockChoice = { label: `Dock with ★ ${ship.name}`, shipId: active, with: ref };
  const reason = notFlyingReason(world, ship);
  if (reason) choice.disabled = reason.replace(/: undock to plan$/, ': undock first');
  return choice;
}

/**
 * What D docks with (S9-21, S10-30): the active ship's target, while they are in rendezvous now.
 * Null otherwise.
 */
export function dockKeyChoice(world: World, activeShipId: ShipId | null): DockChoice | null {
  const active = resolveActiveShip(world, activeShipId);
  if (active === null) return null;
  const target = rendezvousTarget(world, active, world.clock.t);
  return target ? dockChoice(world, active, target) : null;
}
