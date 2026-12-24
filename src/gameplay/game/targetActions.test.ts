import { describe, expect, it } from 'vitest';
import { alarmWorld, leo } from '../../model/sim/alarmTestKit';
import { targetRefusal } from '../../model/sim/target';
import { setTarget } from './actions';

describe('setTarget (S7-3)', () => {
  it('sets, refuses as targetRefusal does, and clears', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo }]);
    expect(setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' }).ok).toBe(true);
    expect(w.ships['ship-1']!.target).toEqual({ kind: 'ship', id: 'ship-2' });
    const self = setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-1' });
    expect(self).toEqual({
      ok: false,
      error: targetRefusal(w, 'ship-1', { kind: 'ship', id: 'ship-1' }),
    });
    expect(w.ships['ship-1']!.target).toEqual({ kind: 'ship', id: 'ship-2' });
    expect(setTarget(w, 'ship-1', null).ok).toBe(true);
    expect(w.ships['ship-1']!.target).toBeNull();
    expect(setTarget(w, 'nope', null).ok).toBe(false);
  });
});
