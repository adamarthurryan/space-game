import type { World } from '../../../model/sim/world';
import {
  effectiveInspectorTab,
  resolveActiveShip,
  type InspectorTab,
  type SelectionRef,
} from '../../store/useView';

/** One tab of the right sidebar (S12-1 in planning/archive/sprint-12.md). */
export interface TabLabel {
  label: string;
  /** Why the tab can't be chosen, or null. */
  disabled: string | null;
}

export interface TabLabels {
  active: TabLabel;
  selection: TabLabel;
}

/** The id of a tab's button, which labels the tab panel. */
export const inspectorTabId = (tab: InspectorTab) => `inspector-tab-${tab}`;

/** The line in the Selection tab for the active ship, which switches to the ★ tab (S12-3). */
export const ACTIVE_POINTER_TEXT = 'Plan and Target are on the ★ tab';

/**
 * The name of the selected object (S12-1): "Moon", "Haulers", "Tern · node 2" (its number in the
 * plan), or null with nothing (or something that no longer exists) selected.
 */
export function selectionName(world: World, ref: SelectionRef | null): string | null {
  if (ref === null) return null;
  switch (ref.kind) {
    case 'body':
      return world.system.bodies[ref.id]?.name ?? null;
    case 'fleet':
      return world.fleets[ref.id]?.name ?? null;
    case 'ship':
      return world.ships[ref.id]?.name ?? null;
    case 'node': {
      const ship = world.ships[ref.shipId];
      if (!ship) return null;
      const i = ship.plan.findIndex((n) => n.id === ref.id);
      return i < 0 ? ship.name : `${ship.name} · node ${i + 1}`;
    }
  }
}

/**
 * The tabs' labels (S12-1): "★ Kestrel" (the active ship), or "No active ship" and disabled; and
 * the selection's name, or "Selection" with nothing selected.
 */
export function tabLabels(
  world: World,
  view: { activeShipId: string | null; selected: SelectionRef | null },
): TabLabels {
  const activeId = resolveActiveShip(world, view.activeShipId);
  const ship = activeId === null ? undefined : world.ships[activeId];
  return {
    active: ship
      ? { label: `★ ${ship.name}`, disabled: null }
      : { label: 'No active ship', disabled: 'Select a ship and press A to fly it' },
    selection: { label: selectionName(world, view.selected) ?? 'Selection', disabled: null },
  };
}

/** The tab shown (S12-1): the Selection tab when there is no active ship. */
export function shownTab(
  world: World,
  view: { inspectorTab: InspectorTab; activeShipId: string | null },
): InspectorTab {
  return effectiveInspectorTab(view, world);
}

/**
 * Whether the Selection tab shows the active ship (or one of its nodes), whose Plan and Target are
 * on the ★ tab instead (S12-3).
 */
export function selectionIsActiveShip(
  world: World,
  view: { activeShipId: string | null; selected: SelectionRef | null },
): boolean {
  const activeId = resolveActiveShip(world, view.activeShipId);
  const sel = view.selected;
  if (activeId === null || sel === null) return false;
  return (
    (sel.kind === 'ship' && sel.id === activeId) || (sel.kind === 'node' && sel.shipId === activeId)
  );
}
