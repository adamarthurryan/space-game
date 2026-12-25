import { beforeEach, describe, expect, it } from 'vitest';
import { useWorld } from '../../store/useWorld';
import { resetStores, runUntilBurning, spawnPartner } from '../panels/testStores';
import { createFleet, addNode, assignShip, spawnShip } from '../../../gameplay/game/actions';
import { presetOrbit } from '../../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../../generation/scenarios/scenario';
import { upcomingEvents } from '../../../model/sim/upcoming';
import { fleetGroups, nextText, shipRow } from './shipRows';

describe('shipRows (S6-4, S6-5)', () => {
  it('describes a ship: engine, SOI, countdown, Δv', () => {
    const w = createSandboxWorld();
    addNode(w, 'ship-1', { t: 3 * 86_400 + 4 * 3600 });
    const row = shipRow(w, w.ships['ship-1']!, 0, 'ship-1');
    expect(row).toMatchObject({
      name: 'Kestrel',
      engine: 'chemical',
      soi: 'Earth',
      next: 'Burn in 3 d 04 h',
      active: true,
      destroyed: null,
    });
    expect(row.dv).toMatch(/km\/s$/);
  });

  it('shows 🔥 and "Burning" while a burn runs (S11-25)', () => {
    const w = createSandboxWorld();
    addNode(w, 'ship-1', { t: 3600, dv: { prograde: 0.5, normal: 0, radial: 0 } });
    expect(shipRow(w, w.ships['ship-1']!, 0, null).icons.map((i) => i.glyph)).not.toContain('🔥');
    runUntilBurning('ship-1', w);
    const row = shipRow(w, w.ships['ship-1']!, w.clock.t, null);
    expect(row.icons[0]).toEqual({ glyph: '🔥', title: 'Burning' });
    expect(row.next).toMatch(/^Burning, ends in \d+ s$/);
  });

  it('names SOI entries and exits for the countdown', () => {
    const w = createSandboxWorld();
    const r = spawnShip(w, {
      designId: 'starship',
      orbit: presetOrbit(w.system, 'to-the-moon', 0),
    });
    const id = r.ok ? r.value : '';
    const entry = upcomingEvents(w, id).events.find((e) => e.kind === 'soi-enter')!;
    expect(nextText(w, entry, 0)).toMatch(/^Moon SOI in \d+ d \d+ h$/);
    const s = spawnShip(w, {
      designId: 'starship',
      orbit: presetOrbit(w.system, 'earth-escape', 0),
    });
    const exit = upcomingEvents(w, s.ok ? s.value : '').events[0]!;
    expect(nextText(w, exit, 0)).toMatch(/^Earth SOI exit in /);
  });

  it('groups fleets in order, then Unassigned, which is left out when empty', () => {
    const w = createSandboxWorld();
    createFleet(w, 'B');
    createFleet(w, 'A');
    assignShip(w, 'ship-3', 'fleet-1');
    assignShip(w, 'ship-1', 'fleet-2');
    const g = fleetGroups(w, 0, null, 'all');
    expect(g.map((x) => [x.name, x.rows.map((r) => r.name)])).toEqual([
      ['B', ['Heron']],
      ['A', ['Kestrel']],
      ['Unassigned', ['Tern']],
    ]);
    assignShip(w, 'ship-2', 'fleet-2');
    expect(fleetGroups(w, 0, null, 'all').map((x) => x.name)).toEqual(['B', 'A']);
  });

  it('filters by status and visibility, leaving out empty groups', () => {
    const w = createSandboxWorld();
    createFleet(w, 'Busy');
    assignShip(w, 'ship-1', 'fleet-1');
    addNode(w, 'ship-1', { t: 5000 });
    expect(fleetGroups(w, 0, null, 'idle').map((x) => x.name)).toEqual(['Unassigned']);
    const visible = new Set(['ship-1']);
    const g = fleetGroups(w, 0, null, 'all', visible);
    expect(g.map((x) => [x.name, x.count, x.rows.length])).toEqual([['Busy', 1, 1]]);
  });
});

describe('stacks in the Fleets tab (S9-23)', () => {
  beforeEach(resetStores);

  it('members nested under their root with 🔗, and the Docked filter', () => {
    const id = spawnPartner('Wren');
    const s = useWorld.getState();
    s.createFleet('Tugs');
    s.assignShip(id, 'fleet-1');
    expect(s.dockWith('ship-1', { kind: 'ship', id }).ok).toBe(true);
    const w = s.world;
    const g = fleetGroups(w, 0, null, 'all');
    // Wren stays in Tugs, but is listed under Kestrel.
    expect(g.map((x) => [x.name, x.rows.map((r) => [r.name, r.depth])])).toEqual([
      ['Tugs', []],
      [
        'Unassigned',
        [
          ['Kestrel', 0],
          ['Wren', 1],
          ['Tern', 0],
          ['Heron', 0],
        ],
      ],
    ]);
    const wren = g[1]!.rows[1]!;
    expect(wren.icons.map((i) => i.glyph)).toContain('🔗');
    expect(wren.dv).toBe('');
    const docked = fleetGroups(w, 0, null, 'docked');
    expect(docked.flatMap((x) => x.rows.map((r) => r.name))).toEqual(['Kestrel', 'Wren']);
  });
});
