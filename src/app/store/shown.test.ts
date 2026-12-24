import { describe, expect, it } from 'vitest';
import { assignShip, createFleet } from '../../gameplay/game/actions';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { shownShips, warpSearchShips } from './shown';

describe('shownShips (S6-25)', () => {
  const w = createSandboxWorld();
  createFleet(w, 'A');
  assignShip(w, 'ship-1', 'fleet-1');
  assignShip(w, 'ship-3', 'fleet-1');
  w.ships['ship-3']!.status = 'destroyed';

  it('resolves each kind to coasting ships', () => {
    expect(shownShips(w, { kind: 'active' }, null, 'ship-2')).toEqual(['ship-2']);
    expect(shownShips(w, { kind: 'active' }, null, null)).toEqual([]);
    expect(shownShips(w, { kind: 'all' }, null, null)).toEqual(['ship-1', 'ship-2']);
    expect(shownShips(w, { kind: 'fleet', id: 'fleet-1' }, null, null)).toEqual(['ship-1']);
    const sel = { kind: 'selection' } as const;
    expect(shownShips(w, sel, { kind: 'ship', id: 'ship-2' }, null)).toEqual(['ship-2']);
    expect(shownShips(w, sel, { kind: 'node', shipId: 'ship-1', id: 'n' }, null)).toEqual([
      'ship-1',
    ]);
    expect(shownShips(w, sel, { kind: 'fleet', id: 'fleet-1' }, null)).toEqual(['ship-1']);
    expect(shownShips(w, sel, { kind: 'body', id: 'moon' }, null)).toEqual([]);
  });

  it('falls back to the active ship for a deleted fleet', () => {
    expect(shownShips(w, { kind: 'fleet', id: 'fleet-9' }, null, 'ship-2')).toEqual(['ship-2']);
  });

  it('⏭ searches every ship when Show is the active ship and there is none', () => {
    expect(warpSearchShips(w, { kind: 'active' }, null, null)).toBeNull();
    expect(warpSearchShips(w, { kind: 'selection' }, null, null)).toEqual([]);
  });
});
