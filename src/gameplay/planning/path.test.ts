import { describe, expect, it } from 'vitest';
import { vec3 } from '../../foundation/math/vec3';
import { addTestShip, alarmWorld, escape, leo, node } from '../../model/sim/alarmTestKit';
import { refreshShip } from '../../model/sim/world';
import { MU_PLANET } from '../../model/system/testSystem';
import { burnSegment } from '../../model/sim/trajectory';
import { burnTime, CIRCULAR_ORBIT, planStart, stateOnPath } from './path';

const R = 7000;
const ellipse = {
  parentId: 'planet',
  t: 0,
  r: vec3(R, 0, 0),
  v: vec3(0, Math.sqrt(MU_PLANET / R) * 1.1, 0),
};
const inclined = {
  ...leo,
  v: vec3(0, Math.sqrt(MU_PLANET / R) * Math.cos(0.3), Math.sqrt(MU_PLANET / R) * Math.sin(0.3)),
};

describe('planStart and burnTime (S7-12)', () => {
  it('starts after the last enabled, reached node, or now', () => {
    const w = alarmWorld([{ orbit: ellipse }]);
    expect(planStart(w, 'ship-1').tFrom).toBe(0);
    w.ships['ship-1']!.plan = [
      node('a', 1000, 0.01),
      node('b', 2000, 0.01),
      node('c', 3000, 0.01, false),
    ];
    refreshShip(w, 'ship-1');
    // After the last burn's end (sprint 11).
    const segs = w.derived.trajectories['ship-1']!.segments;
    expect(planStart(w, 'ship-1').tFrom).toBe(burnSegment(segs, 'b')!.burnEnd);
  });

  it('finds the next Pe and Ap after the plan start', () => {
    const w = alarmWorld([{ orbit: ellipse }]);
    const start = planStart(w, 'ship-1');
    const ap = burnTime(w, start, 'next-ap') as { t: number };
    const pe = burnTime(w, start, 'next-pe') as { t: number };
    expect(pe.t).toBeCloseTo(2 * ap.t, 3); // the orbit starts at Pe
    const s = stateOnPath(w, start.segments, ap.t)!;
    expect(Math.hypot(s.state.r.x, s.state.r.y)).toBeGreaterThan(R * 1.4);
  });

  it('refuses an apsis on a circular orbit and nodes on an equatorial one', () => {
    const w = alarmWorld([{ orbit: leo }]);
    const start = planStart(w, 'ship-1');
    expect(burnTime(w, start, 'next-ap')).toEqual({ error: CIRCULAR_ORBIT });
    expect(burnTime(w, start, 'soonest-node')).toEqual({
      error: 'The orbit has no nodes: it lies in the plane',
    });
    expect(burnTime(w, start, { after: 60 })).toEqual({ t: 60 });
    expect(burnTime(w, start, { after: 0 })).toEqual({ error: 'The burn must be in the future' });
    expect(burnTime(w, start, { after: 1e12 })).toEqual({
      error: 'That is past the end of the prediction',
    });
  });

  it('soonest-node is the earlier of AN and DN', () => {
    const w = alarmWorld([{ orbit: inclined }]);
    const start = planStart(w, 'ship-1');
    const an = burnTime(w, start, 'next-an') as { t: number };
    const dn = burnTime(w, start, 'next-dn') as { t: number };
    expect((burnTime(w, start, 'soonest-node') as { t: number }).t).toBe(Math.min(an.t, dn.t));
  });

  it('a time after an SOI change is resolved in the new parent', () => {
    const w = alarmWorld([]);
    addTestShip(w, escape);
    const start = planStart(w, 'ship-1');
    const exit = start.segments[0]!.tEnd;
    const b = burnTime(w, start, { after: exit + 3600 }) as { t: number };
    expect(stateOnPath(w, start.segments, b.t)!.parentId).toBe('star');
  });
});
