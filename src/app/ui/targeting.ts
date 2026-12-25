/**
 * Setting the active ship's target from the UI (decisions S7-3 and S7-4 in
 * planning/archive/sprint-7.md): context menus, the inspectors' buttons and the T key share these rules.
 */

import { sameTarget, type TargetRef } from '../../model/sim/target';
import type { World } from '../../model/sim/world';
import { resolveActiveShip, type SelectionRef } from '../store/useView';
import { isAliveId } from '../../model/sim/stack';

export const NO_ACTIVE_SHIP = 'No active ship: press A to fly one';

/** The target a selection or hover names: a body, a ship, or a node's ship; else null. */
export function targetRefOf(ref: SelectionRef | null): TargetRef | null {
  if (!ref) return null;
  switch (ref.kind) {
    case 'body':
      return { kind: 'body', id: ref.id };
    case 'ship':
      return { kind: 'ship', id: ref.id };
    case 'node':
      return { kind: 'ship', id: ref.shipId };
    case 'fleet':
      return null;
    default: {
      const never: never = ref;
      return never;
    }
  }
}

export interface TargetChoice {
  label: 'Set as target' | 'Clear target';
  /** Why it can't be chosen. */
  disabled?: string;
  /** The active ship, and what to set its target to. */
  shipId: string | null;
  next: TargetRef | null;
}

/**
 * What "Set as target" offers for ref (S7-4): set, or clear when ref already is the active ship's
 * target; disabled without an active ship. Null when ref is the active ship itself (absent).
 */
export function targetChoice(
  world: World,
  activeShipId: string | null,
  ref: TargetRef,
): TargetChoice | null {
  const active = resolveActiveShip(world, activeShipId);
  if (active === null) {
    return { label: 'Set as target', disabled: NO_ACTIVE_SHIP, shipId: null, next: ref };
  }
  if (ref.kind === 'ship' && ref.id === active) return null;
  const current = world.ships[active]!.target;
  if (sameTarget(current, ref)) return { label: 'Clear target', shipId: active, next: null };
  const choice: TargetChoice = { label: 'Set as target', shipId: active, next: ref };
  if (ref.kind === 'ship' && !isAliveId(world, ref.id)) {
    choice.disabled = 'Destroyed';
  }
  return choice;
}
