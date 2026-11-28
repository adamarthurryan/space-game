import { beforeEach, describe, expect, it } from 'vitest';
import { useWorld } from '../../store/useWorld';
import { resetStores } from './testStores';
import { targetDetails } from './targetDetails';

beforeEach(resetStores);

describe('targetDetails (S7-6)', () => {
  it('formats the distance, speed and phase; null without a target', () => {
    const s = useWorld.getState();
    expect(targetDetails(s.world, 'ship-1', 0)).toBeNull();
    s.setTarget('ship-1', { kind: 'body', id: 'moon' });
    const d = targetDetails(s.world, 'ship-1', s.world.clock.t)!;
    expect(d.name).toBe('Moon');
    expect(d.distance).toMatch(/^\d{3} \d{3} km$|^\d{6} km$/);
    expect(d.phase).toMatch(/°$/);
    s.setTarget('ship-1', { kind: 'body', id: 'mars' });
    const m = targetDetails(s.world, 'ship-1', s.world.clock.t)!;
    expect(m.distance).toMatch(/AU$/);
    expect(m.phase).toBeUndefined();
  });
});
