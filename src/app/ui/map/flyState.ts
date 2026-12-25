import type { ShipStatus } from '../../../model/sim/ship';
import { isAlive } from '../../../model/sim/stack';
import { resolveActiveShip, shipOf } from '../../store/useView';

/** What the Fly button shows (S5b-7). */
export type FlyState =
  | { kind: 'fly'; shipId: string; name: string }
  | { kind: 'active'; shipId: string; name: string }
  | { kind: 'idle'; shipId: string | null; name: string | null };

/**
 * The Fly button's state (S5b-7 in planning/archive/sprint-5b.md): "Fly Kestrel (A)" with a ship
 * that isn't destroyed (a docked one too, S9-22 in planning/archive/sprint-9.md) selected that isn't active; "★ Kestrel", pressed, with the active ship (or its node) selected;
 * otherwise the active ship's name, or "No active ship", disabled.
 */
export function flyState(
  world: { ships: Record<string, { name: string; status: ShipStatus }> },
  selected: Parameters<typeof shipOf>[0],
  activeShipId: string | null,
): FlyState {
  const active = resolveActiveShip(world, activeShipId);
  const sel = shipOf(selected);
  const ship = sel !== null ? world.ships[sel] : undefined;
  if (sel !== null && ship !== undefined && isAlive(ship)) {
    return sel === active
      ? { kind: 'active', shipId: sel, name: ship.name }
      : { kind: 'fly', shipId: sel, name: ship.name };
  }
  const name = active !== null ? (world.ships[active]?.name ?? null) : null;
  return { kind: 'idle', shipId: name !== null ? active : null, name };
}

/**
 * What a click on the ★ button does (S12-13 in planning/archive/sprint-12.md): selects the active ship,
 * or focuses it when it (the ship itself, not one of its nodes) is already selected; nothing with
 * no active ship.
 */
export function starClick(
  selected: Parameters<typeof shipOf>[0],
  activeShipId: string | null,
): 'select' | 'focus' | null {
  if (activeShipId === null) return null;
  return selected?.kind === 'ship' && selected.id === activeShipId ? 'focus' : 'select';
}
