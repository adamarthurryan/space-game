import { describe, expect, it } from 'vitest';
import { advanceWorld } from './world';
import { alarmWorld, circular, node, nodeExecTime, reg, runUntilDropped } from './alarmTestKit';
import { burnWindow } from './burn';
import { addAlarm, alarmSchedule } from './alarms';
import { dispatch, type SimEvent } from './events';
import { nextDock, pairOf, PROXIMITY_RANK } from './proximity';
import { shipStats } from './ship';
import { setDockArmed, stackPropulsion, stackStats } from './stack';
import { setTarget } from './target';
import { MU_PLANET } from '../system/testSystem';
import { runningRendezvous, upcomingEvents } from './upcoming';
import { refreshShip, shipPointAt, type World } from './world';

// ship-2 is 0.2 km above ship-1 and θ0 ahead in phase; ship-1 catches it up after ~10 orbits.
const R = 7000;
const N = Math.sqrt(MU_PLANET / R ** 3);
const P = (2 * Math.PI) / N;
const delta = 0.2;
const drift = N - Math.sqrt(MU_PLANET / (R + delta) ** 3);
const theta0 = 10 * P * drift;

/** ship-1 targeting ship-2, armed or not, with a rendezvous ahead. */
function pairWorld(armed: boolean): World {
  const w = alarmWorld([{ orbit: circular(R) }, { orbit: circular(R + delta, theta0) }]);
  w.clock.dropOn = { node: false, 'soi-change': false, impact: false };
  setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' });
  if (armed) setDockArmed(w, 'ship-1', true);
  return w;
}

const rendezvousStart = (w: World) =>
  pairOf(w, { kind: 'ship', id: 'ship-1' }, { kind: 'ship', id: 'ship-2' })!.rendezvous[0]!.tStart;

const dockEvents = (w: World) => w.derived.events.heap.filter((e) => e.value.type === 'dock');

/** Runs ×10⁷ frames until ship-2 is docked or the warp drops to ×1 (S10-2). */
function runUntilDocked(w: World, limit = 1e5): void {
  w.clock.warpIndex = 7;
  for (let i = 0; i < limit && w.ships['ship-2']!.dockedTo === null; i++) {
    if (advanceWorld(w, 1 / 60, reg).dropped) return;
  }
}

describe('armed docking (S9-6, S9-7, test 15)', () => {
  it('queues one dock event at the rendezvous start, listed as upcoming', () => {
    const w = pairWorld(true);
    const t0 = rendezvousStart(w);
    expect(t0 / P).toBeGreaterThan(8);
    expect(t0 / P).toBeLessThan(10);
    const events = dockEvents(w);
    expect(events).toHaveLength(1);
    expect(events[0]!.key).toBe(t0);
    expect(events[0]!.rank).toBe(PROXIMITY_RANK);
    const up = upcomingEvents(w, 'ship-1').events;
    expect(up.find((e) => e.kind === 'dock')?.t).toBe(t0);
    expect(up.find((e) => e.kind === 'rendezvous')?.t).toBe(t0);
    expect(up.find((e) => e.kind === 'rendezvous')?.withName).toBe('S2');
    expect(up.find((e) => e.kind === 'approach')?.t).toBeGreaterThan(t0);
    // ship-2's list has the rendezvous too, not the docking.
    const up2 = upcomingEvents(w, 'ship-2').events;
    expect(up2.map((e) => e.kind)).toContain('rendezvous');
    expect(up2.map((e) => e.kind)).not.toContain('dock');
    // Disarming drops the event.
    setDockArmed(w, 'ship-1', false);
    expect(dockEvents(w)).toHaveLength(0);
    expect(nextDock(w, 'ship-1')).toBeNull();
  });

  it('docks at ×10⁷ exactly at the predicted start, without dropping to ×1 or notifying', () => {
    const w = pairWorld(true);
    const predicted = rendezvousStart(w);
    const m1 = shipStats(w.ships['ship-1']!).wetMass;
    const m2 = shipStats(w.ships['ship-2']!).wetMass;
    const a = shipPointAt(w, 'ship-1', predicted)!.state;
    const b = shipPointAt(w, 'ship-2', predicted)!.state;
    runUntilDocked(w);
    const s1 = w.ships['ship-1']!;
    expect(w.ships['ship-2']!.dockedTo).toBe('ship-1');
    expect(s1.orbit.t).toBe(predicted);
    expect(s1.dockArmed).toBe(false);
    expect(w.clock.warpIndex).toBe(7);
    expect(w.notifications).toEqual([]);
    expect(stackStats(w, 'ship-1').totalMass).toBe(m1 + m2);
    expect(s1.orbit.v.x).toBeCloseTo((m1 * a.v.x + m2 * b.v.x) / (m1 + m2), 12);
    expect(s1.orbit.v.y).toBeCloseTo((m1 * a.v.y + m2 * b.v.y) / (m1 + m2), 12);
  });

  it('without arming nothing docks, drops to ×1 or notifies', () => {
    const w = pairWorld(false);
    const t0 = rendezvousStart(w);
    w.clock.warpIndex = 7;
    for (let i = 0; i < 1e4 && w.clock.t < t0 + 3 * P; i++) advanceWorld(w, 1 / 60, reg);
    expect(w.clock.t).toBeGreaterThan(t0 + 3 * P);
    expect(w.ships['ship-2']!.dockedTo).toBeNull();
    expect(w.clock.warpIndex).toBe(7);
    expect(w.notifications).toEqual([]);
  });

  it('a rendezvous alarm drops to ×1 exactly at the start; the docking follows it', () => {
    const w = pairWorld(true);
    const predicted = rendezvousStart(w);
    addAlarm(w, {
      scope: { kind: 'ship', shipId: 'ship-1' },
      trigger: { kind: 'event-type', type: 'rendezvous', withRef: { kind: 'ship', id: 'ship-2' } },
      leadTime: 0,
      enabled: true,
    });
    runUntilDropped(w);
    expect(w.clock.t).toBe(predicted);
    expect(w.notifications.map((n) => n.text)).toEqual(['S1: Rendezvous with S2 now']);
    // The alarm ranks before the docking at the same time.
    expect(w.ships['ship-2']!.dockedTo).toBeNull();
    runUntilDocked(w, 10);
    expect(w.ships['ship-2']!.dockedTo).toBe('ship-1');
    expect(w.ships['ship-1']!.orbit.t).toBe(predicted);
  });

  it('a rendezvous alarm with a lead time, on a ship not armed', () => {
    const w = pairWorld(false);
    const predicted = rendezvousStart(w);
    addAlarm(w, {
      scope: { kind: 'global' },
      trigger: { kind: 'event-type', type: 'rendezvous' },
      leadTime: 600,
      enabled: true,
    });
    // Both ships of the pair have the occurrence.
    expect(alarmSchedule(w).map((a) => [a.shipId, a.fireT])).toEqual([
      ['ship-1', predicted - 600],
      ['ship-2', predicted - 600],
    ]);
    runUntilDropped(w);
    expect(w.clock.t).toBe(predicted - 600);
    expect(w.notifications.map((n) => n.text)).toEqual(['S1: Rendezvous with S2 in 10 min 00 s']);
  });

  it('approach and dock alarms fire at the closest approach and the docking', () => {
    const w = pairWorld(true);
    const ca = upcomingEvents(w, 'ship-1').events.find((e) => e.kind === 'approach')!;
    const predicted = rendezvousStart(w);
    for (const type of ['approach', 'dock'] as const) {
      addAlarm(w, {
        scope: { kind: 'ship', shipId: 'ship-1' },
        trigger: { kind: 'event-type', type },
        leadTime: 0,
        enabled: true,
      });
    }
    runUntilDropped(w);
    expect(w.clock.t).toBe(predicted);
    expect(w.notifications.at(-1)!.text).toBe('S1: Docking with S2 now');
    runUntilDocked(w, 10);
    expect(w.ships['ship-2']!.dockedTo).toBe('ship-1');
    // Docked: the approach alarm has no occurrence left (ship-1's target is in its stack).
    expect(ca.t).toBeGreaterThan(predicted);
    expect(alarmSchedule(w)).toEqual([]);
  });

  it("re-schedules a ship's rendezvous alarm when the other ship changes its plan (test 9)", () => {
    const w = pairWorld(false);
    addAlarm(w, {
      scope: { kind: 'ship', shipId: 'ship-1' },
      trigger: { kind: 'event-type', type: 'rendezvous' },
      leadTime: 0,
      enabled: true,
    });
    const before = alarmSchedule(w);
    expect(before.map((a) => a.fireT)).toEqual([rendezvousStart(w)]);
    // ship-2 drops 0.1 km at once: the pair meets later.
    w.ships['ship-2']!.plan = [node('node-1', 100, -0.00005)];
    refreshShip(w, 'ship-2');
    const after = alarmSchedule(w);
    expect(after).toHaveLength(1);
    expect(after[0]!.fireT).toBe(rendezvousStart(w));
    expect(after[0]!.fireT).not.toBe(before[0]!.fireT);
  });

  it('a dock event is stale after a plan edit (test 9)', () => {
    const w = pairWorld(true);
    const e = dockEvents(w)[0]!;
    w.ships['ship-1']!.plan = [node('node-1', e.key + 50 * P, 0.001)];
    refreshShip(w, 'ship-1');
    // The new event replaces it, at the same time.
    expect(dockEvents(w)).toHaveLength(1);
    expect(dockEvents(w)[0]!.value).not.toEqual(e.value);
    w.clock.t = e.key;
    dispatch(reg, w, e.value as SimEvent);
    expect(w.ships['ship-2']!.dockedTo).toBeNull();
    // Changing the target clears the arming, and the event.
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    expect(w.ships['ship-1']!.dockArmed).toBe(false);
    expect(dockEvents(w)).toHaveLength(0);
  });

  it('runs after a node at the same time (S9-7, test 9)', () => {
    const w = pairWorld(true);
    const t0 = rendezvousStart(w);
    // A burn ends, and its node leaves the plan, after node.t (S11-15): place the burn so that
    // it ends at t0, where the docking waits for it (S11-43).
    const p = stackPropulsion(w, 'ship-2');
    const win = burnWindow(0, 0.0001, p.mass, p);
    const end = (tNode: number) => tNode - win.lead + win.duration;
    let tNode = t0 - (win.duration - win.lead);
    // Rounding: nudge the node until the end lands on t0 exactly.
    for (let i = 0; i < 4 && end(tNode) !== t0; i++) tNode += t0 - end(tNode);
    w.ships['ship-2']!.plan = [node('node-1', tNode, 0.0001)];
    refreshShip(w, 'ship-2');
    expect(nodeExecTime(w, 'ship-2', 'node-1')).toBe(t0);
    const full = shipStats(w.ships['ship-2']!).propellantMass;
    runUntilDocked(w);
    // The node burnt first, so ship-2 joined on its post-burn state.
    expect(w.ships['ship-2']!.dockedTo).toBe('ship-1');
    expect(shipStats(w.ships['ship-2']!).propellantMass).toBeLessThan(full);
    // The burn moved the rendezvous's start a little (it starts before t0): docked from there.
    expect(w.ships['ship-1']!.orbit.t).toBeGreaterThanOrEqual(t0);
  });
});

describe('a running rendezvous (S12-28 in planning/archive/sprint-12.md)', () => {
  it('is listed by runningRendezvous until its end, and not among the upcoming events', () => {
    const w = pairWorld(false);
    const r = pairOf(w, { kind: 'ship', id: 'ship-1' }, { kind: 'ship', id: 'ship-2' })!
      .rendezvous[0]!;
    expect(runningRendezvous(w, 'ship-1')).toEqual([]);
    w.clock.t = (r.tStart + r.tEnd) / 2;
    expect(runningRendezvous(w, 'ship-1')).toMatchObject([
      { kind: 'rendezvous', t: r.tStart, tEnd: r.tEnd, withName: 'S2' },
    ]);
    expect(upcomingEvents(w, 'ship-1').events.some((x) => x.t <= w.clock.t)).toBe(false);
    w.clock.t = r.tEnd;
    expect(runningRendezvous(w, 'ship-1')).toEqual([]);
  });
});
