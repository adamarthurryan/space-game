import { beforeEach, describe, expect, it } from 'vitest';
import { presetOrbit } from '../../../generation/scenarios/sandboxShips';
import { upcomingEvents } from '../../../model/sim/upcoming';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { resetStores, runUntilBurning, spawnPartner } from '../panels/testStores';
import { SMOKE_TLI } from '../../../generation/scenarios/lunarMission';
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

  it('a node offers Warp to burn start, disabled within a minute', () => {
    const s = useWorld.getState();
    s.addNode('ship-1', { t: 30 });
    const nodeId = s.world.ships['ship-1']!.plan[0]!.id;
    const xs = items({ kind: 'node', shipId: 'ship-1', id: nodeId });
    expect(labels(xs)).toEqual(['Set alarm', 'Preview', 'Warp to burn start', 'Delete node']);
    expect(find(xs, 'Warp to burn start').disabled).toBe('The burn starts in less than a minute');
  });

  it("a node offers Delete node (Del), the active ship's only (S12-26)", () => {
    const s = useWorld.getState();
    s.addNode('ship-1', { t: 3600 });
    const nodeId = s.world.ships['ship-1']!.plan[0]!.id;
    const target = { kind: 'node', shipId: 'ship-1', id: nodeId } as const;
    expect(find(items(target), 'Delete node').disabled).toBe('Fly this ship to edit its plan (A)');
    useView.getState().activate('ship-1');
    useView.getState().select(target);
    const del = find(items(target), 'Delete node');
    expect(del).toMatchObject({ key: 'Del' });
    expect(del.disabled).toBeUndefined();
    // The strip's burn glyph (an event) offers it too.
    const e = upcomingEvents(s.world, 'ship-1').events.find((x) => x.kind === 'burn-start')!;
    expect(labels(items({ kind: 'event', event: e }))).toContain('Delete node');
    del.run!();
    expect(useWorld.getState().world.ships['ship-1']!.plan).toEqual([]);
    expect(useView.getState().selected).toEqual({ kind: 'ship', id: 'ship-1' });
  });

  it('a running burn offers Stop burn, and Delete node refused with the rule (S12-26)', () => {
    const s = useWorld.getState();
    const r = s.spawnShip({
      designId: 'starship',
      orbit: presetOrbit(s.world.system, 'leo-lunar-plane', 0),
    });
    const shipId = r.ok ? r.value : '';
    const n = s.addNode(shipId, {
      t: SMOKE_TLI.dt,
      dv: { prograde: SMOKE_TLI.dv, normal: 0, radial: 0 },
    });
    const nodeId = n.ok ? n.value : '';
    useView.getState().activate(shipId);
    runUntilBurning(shipId);
    const xs = items({ kind: 'node', shipId, id: nodeId });
    expect(labels(xs)).toContain('Stop burn');
    expect(find(xs, 'Delete node').disabled).toBe('The burn is running: Stop burn ends it');
  });

  it('a ship offers Fly, Focus, Set as target, Add alarm… and Move to ▸', () => {
    useWorld.getState().createFleet('Survey');
    const xs = items({ kind: 'ship', id: 'ship-2' });
    expect(labels(xs)).toEqual([
      'Fly',
      'Focus',
      'Inspect',
      'Set as target',
      'Add alarm…',
      'Move to',
    ]);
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
    expect(labels(xs)).toEqual(['Inspect', 'Add alarm…', 'Rename', 'Show on timeline', 'Delete…']);
    find(xs, 'Delete…').run!();
    expect(useView.getState()).toMatchObject({
      selected: { kind: 'fleet', id: 'fleet-1' },
      fleetEdit: { id: 'fleet-1', mode: 'delete' },
    });
    find(xs, 'Add alarm…').run!();
    expect(useView.getState().alarmForm?.scope).toEqual({ kind: 'fleet', fleetId: 'fleet-1' });
  });

  it('a body offers Focus and Set as target', () => {
    expect(labels(items({ kind: 'body', id: 'moon' }))).toEqual([
      'Focus',
      'Inspect',
      'View through telescope',
      'Set as target',
    ]);
  });

  it('Inspect selects and shows the Selection tab, and the right sidebar (S12-4)', () => {
    useView.getState().activate('ship-1');
    useView.getState().toggleRightPanel();
    expect(useView.getState().inspectorTab).toBe('active');
    find(items({ kind: 'body', id: 'moon' }), 'Inspect').run!();
    expect(useView.getState()).toMatchObject({
      selected: { kind: 'body', id: 'moon' },
      inspectorTab: 'selection',
      rightPanelOpen: true,
    });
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

describe('the strip menu (S8b-14)', () => {
  it('offers one Warp to item for the time, which starts a warp-to there', () => {
    const now = useWorld.getState().world.clock.t;
    const t = now + 2 * 86400 + 3600;
    const xs = items({ kind: 'strip-time', t });
    expect(xs).toHaveLength(1);
    expect(xs[0]!.label).toMatch(/^Warp to \d{4}-\d\d-\d\d \d\d:\d\d \(T\+2 d 01 h\)$/);
    expect(xs[0]!.disabled).toBeUndefined();
    xs[0]!.run!();
    expect(useWorld.getState().world.clock.warpTo).toMatchObject({ t, kind: 'time' });
  });

  it('disables the item for a time already passed', () => {
    const now = useWorld.getState().world.clock.t;
    expect(items({ kind: 'strip-time', t: now })[0]!.disabled).toBe('That time has passed');
  });
});

describe('the ghost menu (S12-19)', () => {
  const setup = () => {
    useView.getState().activate('ship-1');
    const now = useWorld.getState().world.clock.t;
    return { now, t: now + 3 * 3600 };
  };

  it('offers Add node here, Set alarm at this time ▸, Warp to and Preview this time', () => {
    const { t } = setup();
    const xs = items({ kind: 'path-time', shipId: 'ship-1', t });
    expect(labels(xs)).toEqual([
      'Add node here',
      'Set alarm at this time',
      'Warp to this time',
      'Preview this time',
    ]);
    expect(labels(find(xs, 'Set alarm at this time').submenu!)).toEqual([
      'At this time',
      '1 min before',
      '10 min before',
      '1 h before',
      'Custom…',
    ]);
    expect(xs.every((x) => !x.disabled)).toBe(true);
  });

  it('Add node here adds a node at the time and selects it', () => {
    const { t } = setup();
    find(items({ kind: 'path-time', shipId: 'ship-1', t }), 'Add node here').run!();
    const node = useWorld.getState().world.ships['ship-1']!.plan.at(-1)!;
    expect(node.t).toBeCloseTo(t, 6);
    expect(useView.getState().selected).toEqual({ kind: 'node', shipId: 'ship-1', id: node.id });
  });

  it("refuses Add node here on a non-active ship's path", () => {
    const { t } = setup();
    useView.getState().activate('ship-2');
    expect(find(items({ kind: 'path-time', shipId: 'ship-1', t }), 'Add node here').disabled).toBe(
      'Fly this ship to edit its plan (A)',
    );
  });

  it('sets a global time alarm with the lead, and refuses leads that have passed', () => {
    const { now } = setup();
    const t = now + 300;
    const sub = find(
      items({ kind: 'path-time', shipId: 'ship-1', t }),
      'Set alarm at this time',
    ).submenu!;
    expect(find(sub, '10 min before').disabled).toBeDefined();
    expect(find(sub, '1 min before').disabled).toBeUndefined();
    find(sub, '1 min before').run!();
    const alarm = Object.values(useWorld.getState().world.alarms).at(-1)!;
    expect(alarm).toMatchObject({
      scope: { kind: 'global' },
      trigger: { kind: 'time', t },
      leadTime: 60,
    });
  });

  it('Warp to and Preview this time', () => {
    const { t } = setup();
    const xs = items({ kind: 'path-time', shipId: 'ship-1', t });
    find(xs, 'Preview this time').run!();
    expect(useView.getState().preview).toEqual({ t, sticky: true });
    find(xs, 'Warp to this time').run!();
    expect(useWorld.getState().world.clock.warpTo).toMatchObject({ t, kind: 'time' });
  });
});

describe('the ship chooser (S12-14)', () => {
  it('offers Select for each ship, the active one starred', () => {
    useView.getState().activate('ship-1');
    const w = useWorld.getState().world;
    const xs = items({ kind: 'ships', ids: ['ship-1', 'ship-2', 'gone'] });
    expect(labels(xs)).toEqual([
      `Select ★ ${w.ships['ship-1']!.name}`,
      `Select ${w.ships['ship-2']!.name}`,
    ]);
    xs[1]!.run!();
    expect(useView.getState().selected).toEqual({ kind: 'ship', id: 'ship-2' });
  });
});

describe('Dock from the context menus (S9-21)', () => {
  it('a ship in rendezvous with the active ship offers Dock with ★ Kestrel', () => {
    const id = spawnPartner();
    expect(labels(items({ kind: 'ship', id }))).not.toContain('Dock with ★ Kestrel');
    useView.getState().activate('ship-1');
    const xs = items({ kind: 'ship', id });
    const dockItem = find(xs, 'Dock with ★ Kestrel');
    expect(dockItem.key).toBe('D');
    expect(dockItem.disabled).toBeUndefined();
    // Tern is not in rendezvous: no Dock.
    expect(labels(items({ kind: 'ship', id: 'ship-2' }))).not.toContain('Dock with ★ Kestrel');
    expect(dockItem.run!()).toBeUndefined();
    expect(useWorld.getState().world.ships[id]!.dockedTo).toBe('ship-1');
    // Now in Kestrel's stack: nothing to dock with.
    expect(labels(items({ kind: 'ship', id }))).not.toContain('Dock with ★ Kestrel');
  });
});
