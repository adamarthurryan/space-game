import { beforeEach, describe, expect, it } from 'vitest';
import { stackStats } from '../../../model/sim/stack';
import { useWorld } from '../../store/useWorld';
import { formatSpeed } from '../format';
import { stackDetails } from './stackDetails';
import { resetStores, spawnPartner } from './testStores';

beforeEach(resetStores);

describe('stackDetails (S9-22)', () => {
  it('null for a ship alone', () => {
    expect(stackDetails(useWorld.getState().world, 'ship-1', 'ship-1')).toBeNull();
  });

  it('the root then its members, the totals at the stack mass, Undock for the active ship', () => {
    const a = spawnPartner('Wren');
    const b = spawnPartner('Lark');
    const s = useWorld.getState();
    expect(s.setTarget('ship-1', { kind: 'ship', id: a }).ok).toBe(true);
    expect(s.dockWith('ship-1', { kind: 'ship', id: a }).ok).toBe(true);
    expect(s.setTarget('ship-1', { kind: 'ship', id: b }).ok).toBe(true);
    expect(s.dockWith('ship-1', { kind: 'ship', id: b }).ok).toBe(true);
    const w = s.world;
    const d = stackDetails(w, a, 'ship-1')!;
    expect(d.rows.map((r) => [r.name, r.depth, r.active, r.current])).toEqual([
      ['Kestrel', 0, true, false],
      ['Wren', 1, false, true],
      ['Lark', 1, false, false],
    ]);
    const stats = stackStats(w, 'ship-1');
    expect(d.dv).toBe(formatSpeed(stats.dv));
    expect(d.totalMass).toBe(`${(stats.totalMass / 1000).toFixed(1).replace(/\.0$/, '')} t`);
    expect(d.acceleration).toBe(`${(stats.acceleration * 1000).toFixed(2)} m/s²`);
    expect(d.anchored).toBeNull();
    expect(d.undockRefusal).toBe('Fly Wren to undock');
    expect(stackDetails(w, a, a)!.undockRefusal).toBeNull();
    expect(stackDetails(w, 'ship-1', 'ship-1')!.undockRefusal).toBeNull();
  });
});
