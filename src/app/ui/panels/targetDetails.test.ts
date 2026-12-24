import { beforeEach, describe, expect, it } from 'vitest';
import { useWorld } from '../../store/useWorld';
import { resetStores } from './testStores';
import { rangeDirection, targetDetails } from './targetDetails';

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

describe('rangeDirection (playtest F-001)', () => {
  it('has no word for a circular orbit about the target (range rate ~0 at orbital speed)', () => {
    expect(rangeDirection(1e-4, 7.7)).toBeNull();
    expect(rangeDirection(-1e-4, 7.7)).toBeNull();
  });
  it('reads at docking speeds', () => {
    // 0.5 m/s straight in, and 3 cm/s mostly closing.
    expect(rangeDirection(-0.0005, 0.0005)).toBe('closing');
    expect(rangeDirection(0.00003, 0.00004)).toBe('separating');
  });
  it('has no word below 1 mm/s or for mostly sideways motion', () => {
    expect(rangeDirection(-5e-7, 5e-7)).toBeNull();
    expect(rangeDirection(-0.01, 1)).toBeNull();
    expect(rangeDirection(-0.1, 1)).toBe('closing');
  });
});
