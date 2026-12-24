import { describe, expect, it } from 'vitest';
import { SMOKE_TLI } from '../../generation/scenarios/lunarMission';
import { presetOrbit } from '../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { add } from '../../foundation/math/vec3';
import { bodyWorldState } from '../../model/system/body';
import { WARP_TO_NODE_LEAD } from '../../model/sim/clock';
import { createEventRegistry, registerShipHandlers } from '../../model/sim/events';
import { burnSegment, trajectoryStateAt } from '../../model/sim/trajectory';
import { upcomingEvents } from '../../model/sim/upcoming';
import { advanceWorld, type World } from '../../model/sim/world';
import {
  addNode,
  cancelWarpTo,
  editNode,
  setWarpIndex,
  spawnShip,
  toggleX1,
  warpToNextEvent,
  warpToNode,
  warpToTime,
} from './actions';

const reg = createEventRegistry();
registerShipHandlers(reg);

/** A sandbox world with a "LEO (lunar plane)" ship carrying the smoke test's TLI node. */
function lunarWorld(): { w: World; id: string; nodeId: string } {
  const w = createSandboxWorld();
  const r = spawnShip(w, {
    designId: 'starship',
    orbit: presetOrbit(w.system, 'leo-lunar-plane', 0),
  });
  const id = r.ok ? r.value : '';
  const n = addNode(w, id, {
    t: SMOKE_TLI.dt,
    dv: { prograde: SMOKE_TLI.dv, normal: 0, radial: 0 },
  });
  return { w, id, nodeId: n.ok ? n.value : '' };
}

/** The node's burn: it starts (and the warp drops, S11-16) before the node, and ends after. */
const burnOf = (w: World, id: string, nodeId: string) => {
  const seg = burnSegment(w.derived.trajectories[id]!.segments, nodeId)!;
  return { tStart: seg.burnStart, tEnd: seg.burnEnd };
};

/** Runs frames until the warp drops to ×1 (S10-2); returns why. */
function runToDrop(w: World) {
  for (let i = 0; i < 1e5; i++) {
    const r = advanceWorld(w, 1 / 60, reg);
    if (r.dropped) return r.dropped;
  }
  return null;
}

/** The world without its derived data, as JSON. */
const without = (w: World) => JSON.parse(JSON.stringify({ ...w, derived: null })) as unknown;

describe('warpToNode (S5-4)', () => {
  it('stops a minute before the burn’s start, at ×1, and leaves the node to be edited', () => {
    const { w, id, nodeId } = lunarWorld();
    const { tStart } = burnOf(w, id, nodeId);
    expect(tStart).toBeLessThan(SMOKE_TLI.dt - 60);
    expect(warpToNode(w, id, nodeId).ok).toBe(true);
    expect(w.clock.warpTo).toMatchObject({
      t: tStart - WARP_TO_NODE_LEAD,
      kind: 'node',
      label: 'Burn start · node 1',
    });
    expect(runToDrop(w)).toBe('arrival');
    expect(w.clock.t).toBe(tStart - WARP_TO_NODE_LEAD);
    expect(w.clock.warpIndex).toBe(0);
    expect(w.ships[id]!.plan).toHaveLength(1);
    expect(editNode(w, id, nodeId, { dv: { prograde: SMOKE_TLI.dv + 1e-6 } }).ok).toBe(true);
  });

  it('refuses a disabled, unreached, near or unknown node, changing nothing', () => {
    const { w, id, nodeId } = lunarWorld();
    const { tStart, tEnd } = burnOf(w, id, nodeId);
    for (const f of [() => warpToNode(w, id, 'node-99'), () => warpToNode(w, 'ship-99', nodeId)]) {
      const before = without(w);
      expect(f().ok).toBe(false);
      expect(without(w)).toEqual(before);
    }
    // A node the trajectory doesn't reach: one placed past the end of a later, shorter path.
    const ship = w.ships[id]!;
    ship.plan.push({ ...ship.plan[0]!, id: 'node-unreached', t: 1e12 });
    expect(warpToNode(w, id, 'node-unreached')).toEqual({
      ok: false,
      error: 'The node is not reached',
    });
    ship.plan.pop();
    expect(editNode(w, id, nodeId, { enabled: false }).ok).toBe(true);
    const before = without(w);
    expect(warpToNode(w, id, nodeId)).toEqual({ ok: false, error: 'The node is disabled' });
    expect(without(w)).toEqual(before);
    // A burn starting 30 s from now.
    expect(editNode(w, id, nodeId, { enabled: true, t: 30 + (tEnd - tStart) / 2 }).ok).toBe(true);
    expect(warpToNode(w, id, nodeId)).toEqual({
      ok: false,
      error: 'The burn starts in less than a minute',
    });
  });

  it('warps to a running burn’s end', () => {
    const { w, id, nodeId } = lunarWorld();
    const { tStart, tEnd } = burnOf(w, id, nodeId);
    setWarpIndex(w, 4);
    expect(runToDrop(w)).toBe('event');
    expect(w.clock.t).toBe(tStart);
    expect(warpToNode(w, id, nodeId).ok).toBe(true);
    expect(w.clock.warpTo).toMatchObject({ t: tEnd, label: 'Burn end · node 1' });
  });
});

describe('warpToNextEvent (S5-5)', () => {
  it('steps through a TLI: before the node, then exactly at the Moon SOI entry', () => {
    const { w, id, nodeId } = lunarWorld();
    const { tStart, tEnd } = burnOf(w, id, nodeId);
    const first = warpToNextEvent(w, id);
    expect(first.ok && first.value.kind).toBe('burn-start');
    expect(runToDrop(w)).toBe('arrival');
    expect(w.clock.t).toBe(tStart - WARP_TO_NODE_LEAD);
    // Run on to the burn's start (Drop to ×1 on stops there), then warp to its end.
    toggleX1(w);
    expect(runToDrop(w)).toBe('event');
    expect(w.clock.t).toBe(tStart);
    const end = warpToNextEvent(w, id);
    expect(end.ok && end.value.kind).toBe('burn-end');
    expect(runToDrop(w)).toBe('arrival');
    expect(w.clock.t).toBe(tEnd);
    expect(w.ships[id]!.plan).toEqual([]);

    // Done when: the arrival positions are the ones predicted before the warp.
    const entry = upcomingEvents(w, id).events.find((e) => e.kind === 'soi-enter')!;
    expect(entry.bodyId).toBe('moon');
    const p = trajectoryStateAt(w.system, w.derived.trajectories[id]!.segments, entry.t)!;
    const predictedShip = add(bodyWorldState(w.system, p.parentId, entry.t).r, p.state.r);
    const predictedMoon = bodyWorldState(w.system, 'moon', entry.t).r;

    const next = warpToNextEvent(w, id);
    expect(next.ok && next.value.kind).toBe('soi-enter');
    expect(w.clock.warpTo!.label).toBe('Moon SOI entry');
    expect(runToDrop(w)).toBe('arrival');
    expect(w.clock.t).toBe(entry.t);
    const ship = w.ships[id]!;
    expect(ship.orbit.parentId).toBe('moon');
    const shipPos = add(bodyWorldState(w.system, 'moon', w.clock.t).r, ship.orbit.r);
    for (const k of ['x', 'y', 'z'] as const) {
      expect(Math.abs(shipPos[k] - predictedShip[k])).toBeLessThan(1e-9 * 4e5);
    }
    expect(bodyWorldState(w.system, 'moon', w.clock.t).r).toEqual(predictedMoon);
  });

  it('with no ship, picks the earliest event of any ship; refuses when nothing is left', () => {
    const { w } = lunarWorld();
    const r = warpToNextEvent(w, null);
    expect(r.ok).toBe(true);
    const stops = Object.keys(w.ships).flatMap((id) => upcomingEvents(w, id).events);
    expect(stops.length).toBeGreaterThan(0);
    const empty = createSandboxWorld();
    for (const id of Object.keys(empty.ships)) delete empty.ships[id];
    expect(warpToNextEvent(empty, null)).toEqual({ ok: false, error: 'No upcoming events' });
  });

  it('cancelWarpTo ends it, and refuses when none runs', () => {
    const { w, id } = lunarWorld();
    expect(cancelWarpTo(w).ok).toBe(false);
    warpToNextEvent(w, id);
    expect(cancelWarpTo(w).ok).toBe(true);
    expect(w.clock.warpTo).toBeNull();
  });
});

describe('warpToTime (S8b-15)', () => {
  it('stops at ×1 at the time, labelled with the date to the minute', () => {
    const { w } = lunarWorld();
    w.clock.dropOn = { node: false, 'soi-change': false, impact: false };
    const t = w.clock.t + 3 * 86400 + 1234.5;
    expect(warpToTime(w, t)).toEqual({ ok: true, value: undefined });
    expect(w.clock.warpTo).toMatchObject({ t, kind: 'time', shipId: null });
    expect(w.clock.warpTo!.label).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d$/);
    expect(runToDrop(w)).toBe('arrival');
    expect(w.clock.t).toBe(t);
    expect(w.clock.warpTo).toBeNull();
    expect(w.clock.warpIndex).toBe(0);
  });

  it('is refused for a time already passed, and replaces a warp-to in progress', () => {
    const { w } = lunarWorld();
    expect(warpToTime(w, w.clock.t)).toEqual({ ok: false, error: 'That time has passed' });
    expect(warpToNextEvent(w, null).ok).toBe(true);
    const t = w.clock.t + 10 * 86400;
    expect(warpToTime(w, t).ok).toBe(true);
    expect(w.clock.warpTo).toMatchObject({ t, kind: 'time' });
  });

  it('is stopped by a Drop to ×1 on event on the way', () => {
    const { w, id, nodeId } = lunarWorld();
    const tExec = burnOf(w, id, nodeId).tStart;
    const t = SMOKE_TLI.dt + 86400;
    expect(warpToTime(w, t).ok).toBe(true);
    expect(runToDrop(w)).toBe('event');
    expect(w.clock.warpTo).toBeNull();
    // Drop to ×1 on node is on by default: the TLI burn's start stops it first.
    expect(w.clock.t).toBe(tExec);
  });
});
