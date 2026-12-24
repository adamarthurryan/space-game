import { describe, expect, it } from 'vitest';
import { registry } from '../../foundation/content/registry';
import { vec3 } from '../../foundation/math/vec3';
import type { ManeuverNode } from './maneuver';
import { createShip, type OrbitState } from './ship';
import { MU_PLANET, PLANET_RADIUS, syntheticSystem } from '../system/testSystem';
import { nextWarpStop, upcomingEvents, warpStopTime } from './upcoming';
import { addShip, createWorld, refreshShip, type World } from './world';

const sys = syntheticSystem();
const design = registry.designs[0]!;
const R = 7000;
const V = Math.sqrt(MU_PLANET / R);
const leo: OrbitState = { parentId: 'planet', t: 0, r: vec3(R, 0, 0), v: vec3(0, V, 0) };
const escape: OrbitState = { ...leo, v: vec3(0, V * 1.45, 0) };
const suborbital: OrbitState = { ...leo, r: vec3(PLANET_RADIUS + 200, 0, 0), v: vec3(0, 6, 0) };

const node = (id: string, t: number, prograde: number, enabled = true): ManeuverNode => ({
  id,
  t,
  enabled,
  dv: { prograde, normal: 0, radial: 0 },
});

function world(ships: { orbit: OrbitState; plan?: ManeuverNode[] }[], t = 0): World {
  const w = createWorld(sys, t);
  ships.forEach((s, i) => {
    const ship = createShip(`ship-${i + 1}`, i + 1, `S${i + 1}`, design, s.orbit);
    ship.plan = s.plan ?? [];
    addShip(w, ship);
  });
  return w;
}

describe('upcomingEvents (S5-2)', () => {
  it('lists nodes and the SOI exit in time order, with the horizon', () => {
    const w = world([
      { orbit: escape, plan: [node('node-1', 100, 0.01), node('node-2', 200, 0.01)] },
    ]);
    const { events, horizon } = upcomingEvents(w, 'ship-1');
    // Each burn is listed at its start and its end (S11-24), with its node's time and number.
    expect(events.map((e) => e.kind)).toEqual([
      'burn-start',
      'burn-end',
      'burn-start',
      'burn-end',
      'soi-exit',
    ]);
    const segs = w.derived.trajectories['ship-1']!.segments;
    const burn = segs[1]!;
    if (burn.kind !== 'thrust') throw new Error('expected a burn');
    expect(events[0]).toMatchObject({
      nodeId: 'node-1',
      nodeT: 100,
      nodeNumber: 1,
      t: burn.burnStart,
      enabled: true,
      dvApplied: 0.01,
    });
    expect(events[1]).toMatchObject({ nodeId: 'node-1', nodeNumber: 1, t: burn.burnEnd });
    expect(events[0]!.t).toBeLessThan(100);
    expect(events[1]!.t).toBeGreaterThan(100);
    expect(events[2]).toMatchObject({ nodeId: 'node-2', nodeNumber: 2 });
    expect(events[4]!.bodyId).toBe('star');
    expect(horizon).toBe(segs.at(-1)!.tEnd);
    expect(events.map((e) => e.kind)).not.toContain('horizon');
  });

  it('lists a disabled node inside the trajectory, greyed, and not one past it', () => {
    const w = world([
      { orbit: suborbital, plan: [node('on', 100, 0.001, false), node('off', 1e7, 1, false)] },
    ]);
    const { events } = upcomingEvents(w, 'ship-1');
    expect(events.map((e) => [e.kind, e.enabled, e.nodeId])).toEqual([
      ['burn-start', false, 'on'],
      ['impact', true, undefined],
    ]);
    expect(events[1]!.bodyId).toBe('planet');
  });

  it('drops events at or before now, and has none for an unknown ship', () => {
    const w = world([{ orbit: leo, plan: [node('a', 100, 0.01), node('b', 200, 0.01)] }]);
    const a = w.derived.trajectories['ship-1']!.segments[1]!;
    if (a.kind !== 'thrust') throw new Error('expected a burn');
    w.clock.t = a.burnEnd;
    expect(upcomingEvents(w, 'ship-1').events.map((e) => [e.kind, e.nodeId])).toEqual([
      ['burn-start', 'b'],
      ['burn-end', 'b'],
    ]);
    expect(upcomingEvents(w, 'nope')).toEqual({ events: [], horizon: null });
  });
});

describe('nextWarpStop (S5-5)', () => {
  it('stops before a burn’s start by its lead, at its end, and at other events (S11-16)', () => {
    const w = world([{ orbit: escape, plan: [node('a', 500, 0.01)] }]);
    const [start, end, exit] = upcomingEvents(w, 'ship-1').events;
    expect(warpStopTime(start!)).toBe(start!.t - 60);
    expect(start!.t).toBeLessThan(500);
    expect(warpStopTime(end!)).toBe(end!.t);
    expect(warpStopTime(exit!)).toBe(exit!.t);
  });

  it('skips disabled nodes and a node within its lead', () => {
    const w = world([
      { orbit: escape, plan: [node('near', 30, 0.01), node('off', 500, 0.01, false)] },
    ]);
    // The near burn's end is still a stop (a warp-to during a burn stops at its end).
    expect(nextWarpStop(w, 'ship-1')).toMatchObject({ kind: 'burn-end', nodeId: 'near' });
    w.ships['ship-1']!.plan = [w.ships['ship-1']!.plan[1]!];
    refreshShip(w, 'ship-1');
    expect(nextWarpStop(w, 'ship-1')!.kind).toBe('soi-exit');
  });

  it('picks the earliest stop across ships, and null when nothing is left', () => {
    const w = world([
      { orbit: escape, plan: [node('a', 5000, 0.01)] },
      { orbit: leo, plan: [node('b', 3000, 0.01)] },
    ]);
    expect(nextWarpStop(w, null)!.nodeId).toBe('b');
    expect(nextWarpStop(w, 'ship-1')!.nodeId).toBe('a');
    const idle = world([{ orbit: leo }]);
    expect(nextWarpStop(idle, null)).toBeNull();
  });
});
