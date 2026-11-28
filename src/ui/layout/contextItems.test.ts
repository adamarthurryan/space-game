import { beforeEach, describe, expect, it } from 'vitest';
import { presetOrbit } from '../../gen/sandboxShips';
import { upcomingEvents } from '../../sim/upcoming';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { resetStores } from '../panels/testStores';
import { contextItems, eventTrigger, type ContextItem } from './contextItems';
import type { ContextTarget } from '../../store/useView';

beforeEach(resetStores);

const items = (target: ContextTarget) =>
  contextItems(target, {
    world: useWorld.getState().world,
    view: useView.getState(),
    acts: useWorld.getState(),
    x: 10,
    y: 20,
  });
const labels = (xs: ContextItem[]) => xs.map((x) => x.label);
const find = (xs: ContextItem[], label: string) => xs.find((x) => x.label === label)!;

function lunarShip(): string {
  const s = useWorld.getState();
  const r = s.spawnShip({
    designId: 'starship',
    orbit: presetOrbit(s.world.system, 'to-the-moon', 0),
  });
  return r.ok ? r.value : '';
}

describe('context menu items (S6-19)', () => {
  it('an event offers Set alarm ▸ leads, Preview and Warp to', () => {
    const id = lunarShip();
    const e = upcomingEvents(useWorld.getState().world, id).events.find(
      (x) => x.kind === 'soi-enter',
    )!;
    const xs = items({ kind: 'event', event: e });
    expect(labels(xs)).toEqual(['Set alarm', 'Preview', 'Warp to']);
    expect(labels(find(xs, 'Set alarm').submenu!)).toEqual([
      'At the event',
      '1 min before',
      '10 min before',
      '1 h before',
      'Custom…',
    ]);
    find(xs, 'Set alarm').submenu![2]!.run!();
    const alarm = Object.values(useWorld.getState().world.alarms).at(-1)!;
    expect(alarm).toMatchObject({
      leadTime: 600,
      trigger: { kind: 'event-type', type: 'soi-enter', targetId: 'moon', once: true },
    });
    find(xs, 'Preview').run!();
    expect(useView.getState().preview).toEqual({ t: e.t, sticky: true });
    find(find(xs, 'Set alarm').submenu!, 'Custom…').run!();
    expect(useView.getState().alarmForm).toMatchObject({
      x: 10,
      y: 20,
      scope: { kind: 'ship', shipId: id },
      trigger: eventTrigger(e),
    });
  });

  it('a node offers Warp to node, disabled within a minute', () => {
    const s = useWorld.getState();
    s.addNode('ship-1', { t: 30 });
    const nodeId = s.world.ships['ship-1']!.plan[0]!.id;
    const xs = items({ kind: 'node', shipId: 'ship-1', id: nodeId });
    expect(labels(xs)).toEqual(['Set alarm', 'Preview', 'Warp to node']);
    expect(find(xs, 'Warp to node').disabled).toBe('The node is less than a minute away');
  });

  it('a ship offers Fly, Focus, Set as target, Add alarm… and Move to ▸', () => {
    useWorld.getState().createFleet('Survey');
    const xs = items({ kind: 'ship', id: 'ship-2' });
    expect(labels(xs)).toEqual(['Fly', 'Focus', 'Set as target', 'Add alarm…', 'Move to']);
    const move = find(xs, 'Move to').submenu!;
    expect(labels(move)).toEqual(['Unassigned', 'Survey']);
    expect(move[0]!.disabled).toBe('Already here');
    move[1]!.run!();
    expect(useWorld.getState().world.ships['ship-2']!.fleetId).toBe('fleet-1');
    find(xs, 'Fly').run!();
    expect(useView.getState().activeShipId).toBe('ship-2');
    expect(find(items({ kind: 'ship', id: 'ship-2' }), 'Fly').disabled).toBe(
      'Already the active ship',
    );
  });

  it('a fleet offers Add alarm…, Rename, Show on timeline and Delete…', () => {
    useWorld.getState().createFleet('Survey');
    const xs = items({ kind: 'fleet', id: 'fleet-1' });
    expect(labels(xs)).toEqual(['Add alarm…', 'Rename', 'Show on timeline', 'Delete…']);
    find(xs, 'Delete…').run!();
    expect(useView.getState()).toMatchObject({
      selected: { kind: 'fleet', id: 'fleet-1' },
      fleetEdit: { id: 'fleet-1', mode: 'delete' },
    });
    find(xs, 'Add alarm…').run!();
    expect(useView.getState().alarmForm?.scope).toEqual({ kind: 'fleet', fleetId: 'fleet-1' });
  });

  it('a body offers Focus and Set as target', () => {
    expect(labels(items({ kind: 'body', id: 'moon' }))).toEqual(['Focus', 'Set as target']);
  });

  it('Set as target needs an active ship, and becomes Clear target (S7-4)', () => {
    const moon = () => find(items({ kind: 'body', id: 'moon' }), 'Set as target');
    expect(moon().disabled).toMatch(/No active ship/);
    useView.getState().activate('ship-1');
    moon().run!();
    expect(useWorld.getState().world.ships['ship-1']!.target).toEqual({ kind: 'body', id: 'moon' });
    const clear = find(items({ kind: 'body', id: 'moon' }), 'Clear target');
    clear.run!();
    expect(useWorld.getState().world.ships['ship-1']!.target).toBeNull();
    expect(labels(items({ kind: 'ship', id: 'ship-1' }))).not.toContain('Set as target');
    find(items({ kind: 'ship', id: 'ship-2' }), 'Set as target').run!();
    expect(useWorld.getState().world.ships['ship-1']!.target).toEqual({
      kind: 'ship',
      id: 'ship-2',
    });
  });
});
