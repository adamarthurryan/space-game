/**
 * The "done when" of sprint 11 (planning/archive/sprint-11.md): nodes executed as finite burns give the
 * predicted orbit (test 19, the lunar flight moved from sprint 4's `lunarFlight.test.ts`), a
 * burn stopped mid-way leaves the propellant it used (test 21), and the planning tools' corrected
 * burns meet their goals on the Heavy Tanker (tests 18, 20).
 */

import { describe, expect, it } from 'vitest';
import { SMOKE_TLI } from '../../generation/scenarios/lunarMission';
import { presetOrbit } from '../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { norm, scale } from '../../foundation/math/vec3';
import { APSIS_TOL } from '../planning/finite';
import { apoapsis, elementsFromState, periapsis } from '../../foundation/orbital/elements';
import { setWarpIndex } from '../../model/sim/clock';
import { createEventRegistry, registerShipHandlers } from '../../model/sim/events';
import { planBudget } from '../../model/sim/maneuver';
import { shipStats } from '../../model/sim/ship';
import {
  afterBurnIndex,
  burnSegment,
  segmentStart,
  segmentStateAt,
} from '../../model/sim/trajectory';
import { advanceWorld } from '../../model/sim/world';
import {
  addNode,
  addNodeAt,
  applyTool,
  editNode,
  previewTool,
  setDropOn,
  setTarget,
  spawnShip,
} from './actions';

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

/** A Heavy Tanker on the lunar-plane preset raised to `alt` km, circular. */
function tankerAt(alt: number) {
  const w = createSandboxWorld();
  const o = presetOrbit(w.system, 'leo-lunar-plane', 0);
  const earth = w.system.bodies['earth']!;
  const k = (earth.radius + alt) / norm(o.r);
  const orbit = { ...o, r: scale(o.r, k), v: scale(o.v, 1 / Math.sqrt(k)) };
  const r = spawnShip(w, { designId: 'heavy-tanker', orbit });
  if (!r.ok) throw new Error(r.error);
  return { w, id: r.value };
}

/** Runs the clock until every node of the ship's plan has executed. */
function flyPlan(w: ReturnType<typeof createSandboxWorld>, id: string) {
  const reg = createEventRegistry();
  registerShipHandlers(reg);
  setDropOn(w, 'all', false);
  setWarpIndex(w.clock, 6);
  const end = (w.ships[id]!.plan.at(-1)?.t ?? w.clock.t) + 3600;
  for (let i = 0; i < 400_000 && w.clock.t < end; i++) advanceWorld(w, 1 / 60, reg);
  expect(w.ships[id]!.plan).toEqual([]);
}

describe('the planning tools on the Heavy Tanker (tests 18, 20)', () => {
  it('test 20: Hohmann to the Moon with capture, applied as previewed and flown, ends in lunar orbit', () => {
    // From 2 200 km: the departure burn is about 21 minutes, the capture about 3.
    const { w, id } = tankerAt(2200);
    setTarget(w, id, { kind: 'body', id: 'moon' });
    const params = { tool: 'hohmann', capture: true, periapsis: 300 } as const;
    const preview = previewTool(w, id, params);
    if (!preview.ok) throw new Error(preview.error);
    expect(preview.burns.map((b) => Math.round(b.duration / 60))).toEqual([21, 3]);
    // The correction of the departure is the finite burn's gravity loss: about 110 m/s.
    expect(preview.burns[0]!.correction).toBeGreaterThan(0.05);
    const applied = applyTool(w, id, params);
    if (!applied.ok) throw new Error(applied.error);
    // Apply adds exactly the previewed nodes, as ordinary nodes.
    const plan = w.ships[id]!.plan;
    expect(plan.map((n) => ({ t: n.t, dv: n.dv }))).toEqual(
      preview.nodes.map((n) => ({ t: n.t, dv: n.dv })),
    );
    // The burns are where the panel said, and the path meets the Moon at the Arrival Pe.
    const segs = w.derived.trajectories[id]!.segments;
    plan.forEach((n, i) => {
      const b = burnSegment(segs, n.id)!;
      expect([b.burnStart, b.burnEnd]).toEqual([preview.burns[i]!.tStart, preview.burns[i]!.tEnd]);
    });
    const moon = w.system.bodies['moon']!;
    const enter = segs.findIndex((s) => s.endEvent === 'soi-enter' && s.endTargetId === 'moon');
    const arrival = elementsFromState(moon.mu, segmentStart(segs[enter + 1]!));
    expect(Math.abs(periapsis(arrival) - moon.radius - 300)).toBeLessThan(1);
    flyPlan(w, id);
    const o = w.ships[id]!.orbit;
    expect(o.parentId).toBe('moon');
    const el = elementsFromState(moon.mu, o);
    expect(el.e).toBeLessThan(1e-6);
    expect(Math.abs(periapsis(el) - moon.radius - 300)).toBeLessThan(2);
  }, 60_000);

  it('test 18: Change Ap then Circularise at Ap: each finite burn meets its goal', () => {
    const { w, id } = tankerAt(300);
    const earth = w.system.bodies['earth']!;
    const up = applyTool(w, id, { tool: 'change-ap', altitude: 20_000, when: { after: 600 } });
    if (!up.ok) throw new Error(up.error);
    const circ = previewTool(w, id, { tool: 'circularise', when: 'next-ap' });
    if (!circ.ok) throw new Error(circ.error);
    expect(circ.burns[0]!.duration).toBeGreaterThan(5 * 60);
    expect(applyTool(w, id, { tool: 'circularise', when: 'next-ap' }).ok).toBe(true);
    const segs = w.derived.trajectories[id]!.segments;
    const [n1, n2] = w.ships[id]!.plan;
    const after1 = elementsFromState(earth.mu, segmentStart(segs[afterBurnIndex(segs, n1!.id)]!));
    expect(Math.abs(apoapsis(after1) - earth.radius - 20_000)).toBeLessThan(APSIS_TOL);
    const after2 = elementsFromState(earth.mu, segmentStart(segs[afterBurnIndex(segs, n2!.id)]!));
    expect(after2.e).toBeLessThan(1e-6);
  });

  it('test 18: a 25-minute departure from 200 km is refused as too long to correct', () => {
    const w = createSandboxWorld();
    const r = spawnShip(w, {
      designId: 'heavy-tanker',
      orbit: presetOrbit(w.system, 'leo-lunar-plane', 0),
    });
    if (!r.ok) throw new Error(r.error);
    setTarget(w, r.value, { kind: 'body', id: 'moon' });
    const p = previewTool(w, r.value, { tool: 'hohmann', capture: true, periapsis: 300 });
    expect(p).toMatchObject({
      ok: false,
      error: expect.stringMatching(/^This burn is too long for the tool to correct/),
    });
  });
});
