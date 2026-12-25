/**
 * Sprint 9's "done when" (planning/archive/sprint-9.md, tests 20 and 21, and the Bennu acceptance
 * criterion): a rendezvous planned with the three rendezvous tools only, docked at ×10⁷ exactly
 * when predicted; and the proximity search's closest approaches between two ships at 1 AU against
 * the Hill–Clohessy–Wiltshire reference.
 */

import { describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { AU_KM, SECONDS_PER_DAY } from '../../foundation/math/units';
import { norm, scale, sub } from '../../foundation/math/vec3';
import { closestApproaches } from '../../foundation/orbital/approach';
import type { StateVector } from '../../foundation/orbital/elements';
import { chaser, hcwPair } from '../../foundation/orbital/hcwTestKit';
import { propagate } from '../../foundation/orbital/propagate';
import { defaultInterceptTargetParams } from '../planning/rendezvous';
import type { ToolParams } from '../planning/types';
import { registerAlarmHandlers } from '../../model/sim/alarms';
import { bodyLocalState, buildBodySystem, getBody } from '../../model/system/body';
import { setWarpIndex } from '../../model/sim/clock';
import {
  createEventRegistry,
  registerProximityHandlers,
  registerShipHandlers,
} from '../../model/sim/events';
import {
  approachesFor,
  nextDock,
  pairOf,
  rendezvousAt,
  type ProxRef,
} from '../../model/sim/proximity';
import { burnSegment } from '../../model/sim/trajectory';
import type { OrbitState, ShipId } from '../../model/sim/ship';
import { stackStats } from '../../model/sim/stack';
import { advanceWorld, createWorld, shipPointAt, type World } from '../../model/sim/world';
import { applyTool, setDockArmed, setDropOn, setTarget, spawnShip } from './actions';

const reg = createEventRegistry();
registerShipHandlers(reg);
registerProximityHandlers(reg);
registerAlarmHandlers(reg);

const ship = (id: ShipId): ProxRef => ({ kind: 'ship', id });

/** The sandbox with no drops to ×1 or alarms, so nothing but the docking happens in a run. */
function quietSandbox(): World {
  const w = createSandboxWorld();
  setDropOn(w, 'all', false);
  for (const a of Object.values(w.alarms)) a.enabled = false;
  return w;
}

function spawnAt(w: World, name: string, orbit: OrbitState): ShipId {
  const s = spawnShip(w, { designId: 'starship', name, orbit });
  if (!s.ok) throw new Error(s.error);
  return s.value;
}

/** A ship `behind` km behind Kestrel on its orbit (Kestrel's state propagated back). */
function behindKestrel(w: World, behind: number): ShipId {
  const k = w.ships['ship-1']!.orbit;
  const s0 = propagate(getBody(w.system, k.parentId).mu, k, -behind / norm(k.v));
  return spawnAt(w, 'Wren', { parentId: k.parentId, t: w.clock.t, r: s0.r, v: s0.v });
}

function apply(w: World, id: ShipId, p: ToolParams): void {
  const a = applyTool(w, id, p);
  if (!a.ok) throw new Error(`${p.tool}: ${a.error}`);
}

/**
 * The three tools in turn (S9-17 to S9-19), with their opening params: Intercept target (no
 * Capture), a Fine-tune correction to 200 m ten minutes after the departure, and Match velocity
 * at that approach (the next, or the closest when the correction leaves a wide pass before it).
 */
function planWithTools(w: World, id: ShipId, approach: 'next' | 'closest' = 'next'): void {
  apply(w, id, { ...defaultInterceptTargetParams(w, id), capture: false });
  apply(w, id, { tool: 'fine-tune', approach: 'next', distance: 0.2, when: { after: 600 } });
  apply(w, id, { tool: 'match-velocity', approach, lead: 0 });
}

/** Runs ×10⁷ frames until the armed ship has docked (its arming is cleared). */
function warpUntilDocked(w: World, id: ShipId, limit = 200_000): void {
  setWarpIndex(w.clock, 7);
  for (let i = 0; i < limit && w.ships[id]!.dockArmed; i++) advanceWorld(w, 1 / 60, reg);
  expect(w.ships[id]!.dockArmed).toBe(false);
}

describe('a rendezvous from the tools only, docked at ×10⁷ (test 20)', () => {
  it('from 300 km behind Kestrel in LEO: docks at the predicted time, on the mass-weighted state', () => {
    const w = quietSandbox();
    const id = behindKestrel(w, 300);
    const kestrel = ship('ship-1');
    expect(setTarget(w, id, kestrel).ok).toBe(true);
    planWithTools(w, id);
    expect(w.ships[id]!.plan).toHaveLength(3);
    const r = pairOf(w, ship(id), kestrel)!.rendezvous[0]!;
    expect(r.parentId).toBe('earth');
    expect(r.startsInside).toBe(false);
    // The rendezvous starts at the velocity match (the approach at 200 m) and lasts.
    expect(Math.abs(r.tStart - w.ships[id]!.plan.at(-1)!.t)).toBeLessThan(1);
    expect(r.tEnd - r.tStart).toBeGreaterThan(600);

    // Armed before warping: the predicted time, and both states then. The rendezvous starts
    // inside the velocity match's burn, so the docking waits for its end (S11-14).
    expect(setDockArmed(w, id, true).ok).toBe(true);
    const match = burnSegment(w.derived.trajectories[id]!.segments, w.ships[id]!.plan.at(-1)!.id)!;
    expect(match.burnStart).toBeLessThan(r.tStart);
    expect(match.burnEnd).toBeGreaterThan(r.tStart);
    const predicted = match.burnEnd;
    expect(nextDock(w, id)!.t).toBe(predicted);
    const before = {
      wren: shipPointAt(w, id, predicted)!.state,
      kestrel: shipPointAt(w, 'ship-1', predicted)!.state,
    };
    const mKestrel = stackStats(w, 'ship-1').totalMass;
    warpUntilDocked(w, id);
    const wren = w.ships[id]!;
    expect(w.ships['ship-1']!.dockedTo).toBe(id);
    expect(wren.orbit.t).toBe(predicted);
    expect(w.clock.warpIndex).toBe(7);
    expect(w.notifications).toEqual([]);

    // The stack's orbit: the mass-weighted state at the docking. Wren's mass is after its burns.
    const total = stackStats(w, id).totalMass;
    const mWren = total - mKestrel;
    for (const k of ['x', 'y', 'z'] as const) {
      const rk = (mWren * before.wren.r[k] + mKestrel * before.kestrel.r[k]) / total;
      const vk = (mWren * before.wren.v[k] + mKestrel * before.kestrel.v[k]) / total;
      expect(Math.abs(wren.orbit.r[k] - rk)).toBeLessThan(1e-9);
      expect(Math.abs(wren.orbit.v[k] - vk)).toBeLessThan(1e-12);
    }
  }, 60_000);

  it('with Capture, Intercept target alone arrives in rendezvous', () => {
    const w = quietSandbox();
    const id = behindKestrel(w, 300);
    setTarget(w, id, ship('ship-1'));
    apply(w, id, defaultInterceptTargetParams(w, id));
    const tArr = w.ships[id]!.plan.at(-1)!.t;
    expect(rendezvousAt(w, ship(id), ship('ship-1'), tArr + 60)).not.toBeNull();
  });

  it('with Bennu from a nearby heliocentric orbit: the ship anchors at the predicted time', () => {
    const w = quietSandbox();
    const bennu: ProxRef = { kind: 'body', id: 'bennu' };
    // 20 000 km behind Bennu and 2 m/s slower.
    const b = bodyLocalState(w.system, 'bennu', 0);
    const s0 = propagate(getBody(w.system, 'sun').mu, b, -20_000 / norm(b.v));
    const v = sub(s0.v, scale(s0.v, 0.002 / norm(s0.v)));
    const id = spawnAt(w, 'Wren', { parentId: 'sun', t: 0, r: s0.r, v });
    setTarget(w, id, bennu);
    // The 14-month transfer's correction leaves a 6 000 km pass half-way: match at the closest.
    planWithTools(w, id, 'closest');
    const r = pairOf(w, ship(id), bennu)!.rendezvous[0]!;
    expect(r.parentId).toBe('sun');
    expect(setDockArmed(w, id, true).ok).toBe(true);
    warpUntilDocked(w, id);
    const wren = w.ships[id]!;
    expect(wren.status).toBe('anchored');
    expect(wren.anchoredTo).toBe('bennu');
    expect(wren.orbit.t).toBe(r.tStart);
    // On Bennu's rails afterwards.
    const later = r.tStart + 86_400;
    const p = shipPointAt(w, id, later)!;
    expect(norm(sub(p.state.r, bodyLocalState(w.system, 'bennu', later).r))).toBeLessThan(1e-9);
  }, 60_000);
});

describe('closest approaches through sim/proximity at 1 AU (test 21)', () => {
  it('match the HCW reference to 1 m and 1 s over 20 days', () => {
    const mu = 1.327_124_400_18e11;
    const sys = buildBodySystem(2_451_545, [
      {
        id: 'sun',
        name: 'Sun',
        class: 'star',
        parentId: null,
        mu,
        radius: 695_700,
        atmosphereHeight: 0,
      },
    ]);
    const w = createWorld(sys, 0);
    // As test 2: 2 km behind and 50 m below, closing at 2.3 mm/s, passing at about day 10.
    const span = 20 * SECONDS_PER_DAY;
    const pair = hcwPair(mu, AU_KM, chaser(2 / (10 * SECONDS_PER_DAY), 0.01 / SECONDS_PER_DAY));
    const at = (s: StateVector): OrbitState => ({ parentId: 'sun', t: 0, r: s.r, v: s.v });
    const target = spawnAt(w, 'Target', at(pair.target));
    const id = spawnAt(w, 'Chaser', at(pair.chaser));
    setTarget(w, id, ship(target));
    // The chaser's approach list, from both ships' trajectories (S9-9).
    const found = approachesFor(w, id, 0).filter((a) => a.t <= span);
    const ref = closestApproaches(pair.reference, { t0: 0, t1: span, step: 600, xtol: 1e-9 });
    expect(ref).toHaveLength(1);
    expect(found).toHaveLength(1);
    expect(found[0]!.parentId).toBe('sun');
    expect(Math.abs(found[0]!.distance - ref[0]!.distance)).toBeLessThanOrEqual(0.001);
    expect(Math.abs(found[0]!.t - ref[0]!.t)).toBeLessThanOrEqual(1);
    expect(found[0]!.speed).toBeCloseTo(ref[0]!.speed, 6);
    // 310 m at 2.4 mm/s: inside the rendezvous criteria, and the pair's interval covers it.
    expect(found[0]!.rendezvous).toBe(true);
    expect(rendezvousAt(w, ship(id), ship(target), found[0]!.t)).not.toBeNull();
  });
});
