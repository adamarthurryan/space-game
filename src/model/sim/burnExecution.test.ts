/**
 * Burn execution (sprint 11, S11-5, S11-6, S11-14, S11-15; plan tests 11, 12 and 14's sim part):
 * the burn-start and burn-end events, an SOI change inside a burn, Stop burn, and the burning
 * state of a stack.
 */
import { describe, expect, it } from 'vitest';
import { vec3 } from '../../foundation/math/vec3';
import { alarmWorld, leo, node } from './alarmTestKit';
import { registerAlarmHandlers } from './alarms';
import {
  createEventRegistry,
  on,
  registerProximityHandlers,
  registerShipHandlers,
  type EventRegistry,
} from './events';
import { propellantAt, stopBurn } from './burn';
import { setWarpIndex } from './clock';
import { planBudget } from './maneuver';
import { stackPropulsion, isBurning, stackExtraMass, burnEndAt } from './stack';
import type { OrbitState } from './ship';
import { MU_MOON } from '../system/testSystem';
import {
  burnSegment,
  segmentStart,
  segmentStateAt,
  transitionState,
  type Segment,
  type ThrustSegment,
} from './trajectory';
import { advanceWorld, refreshShip, type World } from './world';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);
const thrusts = (segs: readonly Segment[]) =>
  segs.filter((s): s is ThrustSegment => s.kind === 'thrust');

/** The sim's handlers, then a log of the burn events handled: type and time. */
function loggingRegistry(log: [string, number][]): EventRegistry {
  const r = createEventRegistry();
  registerShipHandlers(r);
  registerProximityHandlers(r);
  registerAlarmHandlers(r);
  on(r, 'burn-start', (w) => void log.push(['burn-start', w.clock.t]));
  on(r, 'burn-end', (w) => void log.push(['burn-end', w.clock.t]));
  return r;
}

/** Runs ×10⁷ frames until `until` or a drop to ×1; returns the burn events handled. */
function fly(w: World, until: number, warpIndex = 7): [string, number][] {
  const log: [string, number][] = [];
  const r = loggingRegistry(log);
  setWarpIndex(w.clock, warpIndex);
  for (let i = 0; i < 1e5 && w.clock.t < until; i++) {
    if (advanceWorld(w, 1 / 60, r).dropped) break;
  }
  return log;
}

describe('burn execution (S11-15, test 11)', () => {
  it('ignites and ends at the predicted times, on the predicted states, with the budget’s propellant', () => {
    const w = alarmWorld([
      { orbit: leo, plan: [node('node-1', 2000, 0.5), node('node-2', 9000, 0.1)] },
    ]);
    w.clock.dropOn.node = false;
    const ship = w.ships['ship-1']!;
    const before = w.derived.trajectories['ship-1']!.segments;
    const budget = planBudget(ship, w.derived.trajectories['ship-1']!);
    const burn = burnSegment(before, 'node-1')!;
    const after = before[before.indexOf(burn) + 1]!;
    const stock = { ...ship.propellant };
    const log = fly(w, burn.burnEnd + 1, 3);
    expect(log).toEqual([
      ['burn-start', burn.burnStart],
      ['burn-end', burn.burnEnd],
    ]);
    expect(ship.burn).toBeNull();
    expect(ship.plan.map((n) => n.id)).toEqual(['node-2']);
    // The orbit is the predicted conic's start, number for number (decision 118).
    if (after.kind !== 'conic') throw new Error('expected a conic after the burn');
    expect(ship.orbit).toEqual({ parentId: 'planet', t: burn.burnEnd, r: after.r0, v: after.v0 });
    for (const [r, kg] of Object.entries(budget.nodes[0]!.propellantUsed)) {
      const k = r as keyof typeof stock;
      expect(rel(stock[k]! - ship.propellant[k]!, kg)).toBeLessThan(1e-9);
    }
  });

  it('flies a later burn as predicted, number for number, its mass re-summed (S11-55)', () => {
    const w = alarmWorld([
      { orbit: leo, plan: [node('node-1', 2000, 0.5), node('node-2', 9000, 0.1)] },
    ]);
    w.clock.dropOn.node = false;
    const ship = w.ships['ship-1']!;
    const from = (segs: readonly Segment[]) => {
      const i = segs.findIndex((s) => s.kind === 'conic' && s.endNodeId === 'node-2');
      // From burn 2 on, without the horizon (it moves with the trajectory's start).
      return segs.slice(i + 1).map((s) => (s.endEvent === 'horizon' ? { ...s, tEnd: 0 } : s));
    };
    const predicted = from(w.derived.trajectories['ship-1']!.segments);
    const burn1 = burnSegment(w.derived.trajectories['ship-1']!.segments, 'node-1')!;
    fly(w, burn1.burnStart, 3);
    expect(ship.burn).not.toBeNull();
    expect(from(w.derived.trajectories['ship-1']!.segments)).toEqual(predicted);
    fly(w, burn1.burnEnd + 1, 3);
    expect(ship.burn).toBeNull();
    expect(from(w.derived.trajectories['ship-1']!.segments)).toEqual(predicted);
    const burn2 = predicted[0] as ThrustSegment;
    expect(burn2.m0).toBe(stackPropulsion(w, 'ship-1').mass);
  });

  it('freezes the burn at ignition, and the trajectory goes on with it', () => {
    const w = alarmWorld([{ orbit: leo, plan: [node('node-1', 2000, 0.5)] }]);
    const ship = w.ships['ship-1']!;
    const burn = burnSegment(w.derived.trajectories['ship-1']!.segments, 'node-1')!;
    expect(isBurning(w, 'ship-1')).toBe(false);
    fly(w, burn.burnStart); // Drop to ×1 on node: stops at the start.
    expect(w.clock.t).toBe(burn.burnStart);
    expect(isBurning(w, 'ship-1')).toBe(true);
    expect(ship.burn).toMatchObject({
      nodeId: 'node-1',
      tStart: burn.burnStart,
      tEnd: burn.burnEnd,
      dir: burn.dir,
      thrust: burn.thrust,
      mdot: burn.mdot,
      m0: burn.m0,
      dvApplied: burn.dvApplied,
      propellant0: ship.propellant,
    });
    expect(ship.orbit.t).toBe(burn.burnStart);
    expect(ship.plan.map((n) => n.id)).toEqual(['node-1']);
    // The node's edits can't reach the running burn: the plan's numbers aren't read any more.
    ship.plan[0]!.dv.prograde = 2;
    refreshShip(w, 'ship-1');
    const segs = w.derived.trajectories['ship-1']!.segments;
    expect(segs[0]!.kind).toBe('thrust');
    expect(thrusts(segs)).toHaveLength(1);
    expect(segs[0]!.tEnd).toBe(burn.burnEnd);
    // The budget spends what is left of the running burn: all of it at ignition.
    const b = planBudget(ship, w.derived.trajectories['ship-1']!).nodes[0]!;
    expect(b.running).toBe(true);
    expect(b.overBudget).toBe(false);
    expect(rel(b.dvApplied, burn.dvApplied)).toBeLessThan(1e-9);
    expect(rel(b.burnDuration, burn.burnEnd - burn.burnStart)).toBeLessThan(1e-9);
  });

  it('carries a burn across an SOI change, with the stock at that time', () => {
    // A circular orbit 20 km inside the moon's SOI, and a 1 km/s burn radially out: about 100 s
    // at 9 m/s², leaving the SOI mid-burn.
    const r = 66_182.9 - 20;
    const near: OrbitState = {
      parentId: 'moon',
      t: 0,
      r: vec3(r, 0, 0),
      v: vec3(0, Math.sqrt(MU_MOON / r), 0),
    };
    const w = alarmWorld([
      {
        orbit: near,
        plan: [{ id: 'esc', t: 600, enabled: true, dv: { prograde: 0, normal: 0, radial: 1 } }],
      },
    ]);
    w.clock.dropOn.node = false;
    w.clock.dropOn['soi-change'] = true;
    const ship = w.ships['ship-1']!;
    const predicted = w.derived.trajectories['ship-1']!.segments;
    const [a, b] = thrusts(predicted) as [ThrustSegment, ThrustSegment];
    expect([a.endEvent, b.endEvent]).toEqual(['soi-exit', 'thrust-end']);

    fly(w, a.tEnd);
    expect(w.clock.t).toBe(a.tEnd);
    expect(ship.burn).not.toBeNull();
    // Re-based in the planet's frame on the predicted next segment's start, the stock then.
    expect(ship.orbit).toEqual({ ...transitionState(w.system, a)!, t: a.tEnd });
    expect(segmentStart(b)).toEqual({ r: ship.orbit.r, v: ship.orbit.v });
    expect(ship.propellant).toEqual(propellantAt(ship.burn!, a.tEnd));
    // The burn continues as predicted.
    const now = w.derived.trajectories['ship-1']!.segments[0]!;
    if (now.kind !== 'thrust') throw new Error('expected the burn');
    expect(now.samples).toEqual(b.samples);

    const after = predicted[predicted.indexOf(b) + 1]!;
    fly(w, b.tEnd + 1);
    expect(ship.burn).toBeNull();
    expect(ship.plan).toEqual([]);
    if (after.kind !== 'conic') throw new Error('expected a conic after the burn');
    expect(ship.orbit).toEqual({ parentId: 'planet', t: b.tEnd, r: after.r0, v: after.v0 });
  });
});

describe('Stop burn (S11-14, test 12)', () => {
  it('ends the burn now: the state then, the stock less ṁ·(now − tStart), and coasting on', () => {
    const w = alarmWorld([{ orbit: leo, plan: [node('node-1', 2000, 0.5)] }]);
    const ship = w.ships['ship-1']!;
    const burn = burnSegment(w.derived.trajectories['ship-1']!.segments, 'node-1')!;
    fly(w, burn.burnStart);
    const active = ship.burn!;
    const stock = { ...ship.propellant };
    const dt = (burn.burnEnd - burn.burnStart) / 2;
    const t = burn.burnStart + dt;
    w.clock.t = t;
    const seg = w.derived.trajectories['ship-1']!.segments[0]!;
    const s = segmentStateAt(w.system, seg, t);
    stopBurn(w, 'ship-1', t);
    expect(ship.burn).toBeNull();
    expect(ship.orbit).toEqual({ parentId: 'planet', t, r: s.r, v: s.v });
    const used = active.mdot * dt;
    for (const [r, f] of Object.entries(active.mixture)) {
      const k = r as keyof typeof stock;
      expect(ship.propellant[k]).toBeCloseTo(stock[k]! - used * f, 6);
    }
    // The sim leaves the node to the caller (the action removes it).
    expect(ship.plan.map((n) => n.id)).toEqual(['node-1']);
  });

  it('does nothing to a ship that isn’t burning', () => {
    const w = alarmWorld([{ orbit: leo, plan: [node('node-1', 2000, 0.5)] }]);
    const before = structuredClone(w.ships['ship-1']!);
    stopBurn(w, 'ship-1', 100);
    expect(w.ships['ship-1']).toEqual(before);
  });
});

describe('a stack’s burn (S11-5, test 14)', () => {
  it('the stack burns at its total mass, and every member reads as burning', () => {
    const w = alarmWorld([{ orbit: leo, plan: [node('node-1', 2000, 0.3)] }, { orbit: leo }]);
    const m = w.ships['ship-2']!;
    m.status = 'docked';
    m.dockedTo = 'ship-1';
    m.dockOrder = 1;
    refreshShip(w, 'ship-2');
    refreshShip(w, 'ship-1');
    const burn = burnSegment(w.derived.trajectories['ship-1']!.segments, 'node-1')!;
    expect(burn.m0).toBe(stackPropulsion(w, 'ship-1').mass);
    expect(burnEndAt(w, 'ship-2', burn.burnStart)).toBe(burn.burnEnd);
    expect(burnEndAt(w, 'ship-2', burn.burnEnd)).toBeNull();
    fly(w, burn.burnStart);
    expect(isBurning(w, 'ship-1')).toBe(true);
    expect(isBurning(w, 'ship-2')).toBe(true);
    expect(w.ships['ship-2']!.burn).toBeNull();
    expect(w.ships['ship-1']!.burn!.m0).toBe(stackPropulsion(w, 'ship-1').mass);
    expect(stackExtraMass(w, 'ship-1')).toBeGreaterThan(0);
  });
});
