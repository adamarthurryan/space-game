/**
 * The "done when" of sprint 11 (planning/sprint-11.md): nodes executed as finite burns give the
 * predicted orbit (test 19, the lunar flight moved from sprint 4's `lunarFlight.test.ts`), and a
 * burn stopped mid-way leaves the propellant it used (test 21).
 */

import { describe, expect, it } from 'vitest';
import { SMOKE_TLI } from '../gen/lunarMission';
import { presetOrbit } from '../gen/sandboxShips';
import { createSandboxWorld } from '../gen/scenario';
import { norm } from '../math/vec3';
import { apoapsis, elementsFromState, periapsis } from '../orbital/elements';
import { setWarpIndex } from '../sim/clock';
import { createEventRegistry, registerShipHandlers } from '../sim/events';
import { planBudget } from '../sim/maneuver';
import { shipStats } from '../sim/ship';
import { afterBurnIndex, burnSegment, segmentStart, segmentStateAt } from '../sim/trajectory';
import { advanceWorld } from '../sim/world';
import { addNode, addNodeAt, editNode, setDropOn, spawnShip } from './actions';

/** The lunar orbit insertion the smoke test types: retrograde, circularising at periapsis. */
function circularisingDv(w: ReturnType<typeof createSandboxWorld>, shipId: string, t: number) {
  const segs = w.derived.trajectories[shipId]!.segments;
  const seg = segs.find((s) => s.parentId === 'moon' && s.tStart <= t && t <= s.tEnd)!;
  const s = segmentStateAt(w.system, seg, t);
  return Math.sqrt(w.system.bodies['moon']!.mu / norm(s.r)) - norm(s.v);
}

describe('a lunar flight by plan, as finite burns (test 19)', () => {
  it('executes a TLI and a lunar orbit insertion as predicted', () => {
    const w = createSandboxWorld();
    const r = spawnShip(w, {
      designId: 'starship',
      orbit: presetOrbit(w.system, 'leo-lunar-plane', 0),
    });
    const id = r.ok ? r.value : '';
    expect(
      addNode(w, id, { t: SMOKE_TLI.dt, dv: { prograde: SMOKE_TLI.dv, normal: 0, radial: 0 } }).ok,
    ).toBe(true);
    const loi = addNodeAt(w, id, 'periapsis');
    expect(loi.ok).toBe(true);
    const loiId = loi.ok ? loi.value : '';
    const ship = w.ships[id]!;
    const tLoi = ship.plan[1]!.t;
    const segsBefore = w.derived.trajectories[id]!.segments;
    expect(burnSegment(segsBefore, loiId)!.parentId).toBe('moon');
    const dvLoi = circularisingDv(w, id, tLoi);
    expect(dvLoi).toBeLessThan(-0.5);
    expect(editNode(w, id, loiId, { dv: { prograde: dvLoi } }).ok).toBe(true);

    // The prediction: a closed orbit around the Moon after the LOI node.
    const traj = w.derived.trajectories[id]!;
    const after = traj.segments[afterBurnIndex(traj.segments, loiId)]!;
    expect(after.parentId).toBe('moon');
    const mu = w.system.bodies['moon']!.mu;
    const predicted = elementsFromState(mu, segmentStart(after));
    expect(predicted.e).toBeLessThan(0.05);
    const budget = planBudget(ship, traj);
    expect(budget.dvLeft).toBeGreaterThan(0);

    // Fly it.
    setDropOn(w, 'all', false);
    setWarpIndex(w.clock, 6);
    const reg = createEventRegistry();
    registerShipHandlers(reg);
    for (let i = 0; i < 10_000 && w.clock.t < tLoi + 1000; i++) advanceWorld(w, 1 / 60, reg);
    expect(ship.plan).toEqual([]);
    expect(ship.orbit.parentId).toBe('moon');
    const el = elementsFromState(mu, ship.orbit);
    expect(Math.abs(periapsis(el) - periapsis(predicted))).toBeLessThan(1);
    expect(Math.abs(apoapsis(el) - apoapsis(predicted))).toBeLessThan(1);
    expect(Math.abs(shipStats(ship).dv - budget.dvLeft)).toBeLessThan(1e-9);
  });
});

describe('a burn stopped mid-way (test 21)', () => {
  it('Disable on the running node stops thrust now, with the propellant used so far', () => {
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
    const nodeId = n.ok ? n.value : '';
    const ship = w.ships[id]!;
    const burn = burnSegment(w.derived.trajectories[id]!.segments, nodeId)!;
    const stock = { ...ship.propellant };
    const mixture = shipStats(ship).mixture;
    const reg = createEventRegistry();
    registerShipHandlers(reg);
    // To the burn's start (Drop to ×1 on stops there), then a minute and a half into it.
    setWarpIndex(w.clock, 4);
    for (let i = 0; i < 1000 && !ship.burn; i++) advanceWorld(w, 1 / 60, reg);
    expect(w.clock.t).toBe(burn.burnStart);
    w.clock.t = burn.burnStart + 90;
    const state = segmentStateAt(w.system, w.derived.trajectories[id]!.segments[0]!, w.clock.t);
    expect(editNode(w, id, nodeId, { enabled: false })).toEqual({ ok: true, value: undefined });

    expect(ship.burn).toBeNull();
    expect(ship.plan).toEqual([]);
    expect(ship.orbit).toEqual({ parentId: 'earth', t: w.clock.t, r: state.r, v: state.v });
    const used = burn.mdot * 90;
    for (const [res, kg] of Object.entries(stock)) {
      const f = mixture[res as keyof typeof mixture] ?? 0;
      expect(ship.propellant[res as keyof typeof stock]).toBeCloseTo(kg - used * f, 6);
    }
    // The ship coasts from now on.
    const segs = w.derived.trajectories[id]!.segments;
    expect(segs[0]).toMatchObject({ kind: 'conic', tStart: w.clock.t });
    expect(segs.some((s) => s.kind === 'thrust')).toBe(false);
  });
});
