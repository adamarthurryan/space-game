import { beforeEach, describe, expect, it } from 'vitest';
import { useWorld } from '../../store/useWorld';
import { resetStores } from './testStores';
import { selectionIsActiveShip, selectionName, shownTab, tabLabels } from './inspectorTabs';

beforeEach(resetStores);

const world = () => useWorld.getState().world;

describe('the inspector tabs (S12-1 in planning/archive/sprint-12.md)', () => {
  it('names the selection: a ship, a node by its number, a body, a fleet, or none', () => {
    const s = useWorld.getState();
    for (const t of [600, 1200])
      s.addNode('ship-1', { t, dv: { prograde: 1, normal: 0, radial: 0 } });
    const w = world();
    const ship = w.ships['ship-1']!;
    expect(ship.plan.length).toBe(2);
    expect(selectionName(w, { kind: 'ship', id: 'ship-1' })).toBe(ship.name);
    const last = ship.plan[ship.plan.length - 1]!;
    expect(selectionName(w, { kind: 'node', shipId: 'ship-1', id: last.id })).toBe(
      `${ship.name} · node ${ship.plan.length}`,
    );
    expect(selectionName(w, { kind: 'body', id: 'moon' })).toBe('Moon');
    useWorld.getState().createFleet('Haulers');
    expect(selectionName(world(), { kind: 'fleet', id: 'fleet-1' })).toBe('Haulers');
    expect(selectionName(w, null)).toBeNull();
    expect(selectionName(w, { kind: 'ship', id: 'gone' })).toBeNull();
  });

  it("labels the ★ tab with the active ship's name, or disables it", () => {
    const w = world();
    const none = tabLabels(w, { activeShipId: null, selected: null });
    expect(none.active.label).toBe('No active ship');
    expect(none.active.disabled).not.toBeNull();
    expect(none.selection).toEqual({ label: 'Selection', disabled: null });
    const l = tabLabels(w, { activeShipId: 'ship-1', selected: { kind: 'body', id: 'moon' } });
    expect(l.active).toEqual({ label: `★ ${w.ships['ship-1']!.name}`, disabled: null });
    expect(l.selection.label).toBe('Moon');
  });

  it('shows the Selection tab without an active ship', () => {
    const w = world();
    expect(shownTab(w, { inspectorTab: 'active', activeShipId: null })).toBe('selection');
    expect(shownTab(w, { inspectorTab: 'active', activeShipId: 'ship-1' })).toBe('active');
    w.ships['ship-1']!.status = 'destroyed';
    expect(shownTab(w, { inspectorTab: 'active', activeShipId: 'ship-1' })).toBe('selection');
  });

  it('knows when the selection is the active ship or one of its nodes', () => {
    const w = world();
    const v = (selected: Parameters<typeof selectionName>[1]) => ({
      activeShipId: 'ship-1',
      selected,
    });
    expect(selectionIsActiveShip(w, v({ kind: 'ship', id: 'ship-1' }))).toBe(true);
    expect(selectionIsActiveShip(w, v({ kind: 'node', shipId: 'ship-1', id: 'x' }))).toBe(true);
    expect(selectionIsActiveShip(w, v({ kind: 'ship', id: 'ship-2' }))).toBe(false);
    expect(
      selectionIsActiveShip(w, { activeShipId: null, selected: { kind: 'ship', id: 'ship-1' } }),
    ).toBe(false);
  });
});
