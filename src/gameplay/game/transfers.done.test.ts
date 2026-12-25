/**
 * Sprint 8's transfer tools on the real system (planning/archive/sprint-8.md, test 31): Intercept at time
 * to the Moon, Bi-elliptic to GEO and Return from moon, applied and flown through, end where the
 * tool said; and their nodes edit, snap and delete like hand-placed ones.
 */

import { describe, expect, it } from 'vitest';
import { presetOrbit } from '../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { vec3 } from '../../foundation/math/vec3';
import { elementsFromState } from '../../foundation/orbital/elements';
import { cheapestTof } from '../planning/lambertTransfer';
import { hohmannWindow } from '../planning/transfer';
import type { ToolParams } from '../planning/types';
import { registerAlarmHandlers } from '../../model/sim/alarms';
import { getBody } from '../../model/system/body';
import { setWarpIndex } from '../../model/sim/clock';
import { createEventRegistry, registerShipHandlers } from '../../model/sim/events';
import { advanceWorld, type World } from '../../model/sim/world';
import {
  applyTool,
  deleteNode,
  editNode,
  previewTool,
  setDropOn,
  setTarget,
  snapNode,
  spawnShip,
} from './actions';

/** A ship on a circular orbit around `parentId` at `alt`, in the ecliptic (or the given plane). */
function shipIn(w: World, parentId: string, alt: number, tilt = 0) {
  const body = getBody(w.system, parentId);
  const r = body.radius + alt;
  const v = Math.sqrt(body.mu / r);
  const s = spawnShip(w, {
    designId: 'starship',
    orbit: {
      parentId,
      t: w.clock.t,
      r: vec3(r, 0, 0),
      v: vec3(0, v * Math.cos(tilt), v * Math.sin(tilt)),
    },
  });
  if (!s.ok) throw new Error(s.error);
  return s.value;
}

/** Intercept at time's opening params (as the panel's): the next window, the cheapest flight. */
function interceptAtWindow(w: World, id: string): ToolParams {
  const win = hohmannWindow(w, id)!;
  const tof = cheapestTof(w, id, win.tDep, win.tof)!;
  return {
    tool: 'intercept',
    tDep: win.tDep,
    tArr: win.tDep + tof,
    revs: 0,
    branch: 'left',
    capture: true,
    periapsis: 300,
  };
}

/** Runs the clock until every node of the ship's plan has executed. */
function flyPlan(w: World, id: string) {
  const reg = createEventRegistry();
  registerShipHandlers(reg);
  registerAlarmHandlers(reg);
  setDropOn(w, 'all', false);
  for (const a of Object.values(w.alarms)) a.enabled = false;
  setWarpIndex(w.clock, 6);
  const end = (w.ships[id]!.plan.at(-1)?.t ?? w.clock.t) + 600;
  for (let i = 0; i < 400_000 && w.clock.t < end; i++) advanceWorld(w, 1 / 60, reg);
  expect(w.ships[id]!.plan).toEqual([]);
}

function orbitOf(w: World, id: string) {
  const o = w.ships[id]!.orbit;
  const body = getBody(w.system, o.parentId);
  const el = elementsFromState(body.mu, o);
  return {
    parentId: o.parentId,
    e: el.e,
    pe: el.p / (1 + el.e) - body.radius,
    ap: el.p / (1 - el.e) - body.radius,
  };
}

describe('the transfer tools, flown (S8 test 31)', () => {
  it('Intercept at time from LEO to the Moon, with capture, ends in lunar orbit at the Arrival Pe', () => {
    const w = createSandboxWorld();
    // In the Moon's plane, roughly: the ecliptic is within 5° of it.
    const id = shipIn(w, 'earth', 300);
    setTarget(w, id, { kind: 'body', id: 'moon' });
    const a = applyTool(w, id, interceptAtWindow(w, id));
    if (!a.ok) throw new Error(a.error);
    expect(a.value).toHaveLength(2);
    flyPlan(w, id);
    const o = orbitOf(w, id);
    expect(o.parentId).toBe('moon');
    expect(o.e).toBeLessThan(0.01);
    expect(Math.abs(o.pe - 300)).toBeLessThan(20);
  }, 60_000);

  it('Intercept at time corrects from start times where the whole B-vector stalled (S11-87)', () => {
    // The smoke test's spawn (LEO, lunar plane) at times whose encounter goal was refused 4 to
    // 20 km off when the finite burn had to match the whole B-vector.
    for (const t of [3, 18, 129, 651]) {
      const w = createSandboxWorld();
      w.clock.t = t;
      const r = spawnShip(w, {
        designId: 'starship',
        orbit: presetOrbit(w.system, 'leo-lunar-plane', t),
      });
      if (!r.ok) throw new Error(r.error);
      setTarget(w, r.value, { kind: 'body', id: 'moon' });
      const p = previewTool(w, r.value, interceptAtWindow(w, r.value));
      expect(p.ok, `t = ${t}: ${p.ok ? '' : p.error}`).toBe(true);
    }
  });

  it('Bi-elliptic from LEO to GEO through 100 000 km ends circular at GEO', () => {
    const w = createSandboxWorld();
    const id = shipIn(w, 'earth', 300);
    const a = applyTool(w, id, {
      tool: 'bi-elliptic',
      altitude: 35_786,
      apoapsis: 100_000,
      when: { after: 600 },
      circularise: true,
    });
    if (!a.ok) throw new Error(a.error);
    expect(a.value).toHaveLength(3);
    flyPlan(w, id);
    const o = orbitOf(w, id);
    expect(o.parentId).toBe('earth');
    expect(o.e).toBeLessThan(1e-4);
    expect(Math.abs(o.pe - 35_786)).toBeLessThan(5);
  }, 60_000);

  it('Return from moon from low lunar orbit reaches a 300 km Earth periapsis and circularises', () => {
    const w = createSandboxWorld();
    const id = shipIn(w, 'moon', 100);
    const a = applyTool(w, id, { tool: 'return-from-moon', periapsis: 300, capture: true });
    if (!a.ok) throw new Error(a.error);
    flyPlan(w, id);
    const o = orbitOf(w, id);
    expect(o.parentId).toBe('earth');
    expect(o.e).toBeLessThan(1e-3);
    expect(Math.abs(o.pe - 300)).toBeLessThan(5);
  }, 60_000);

  it('their nodes are ordinary: edited, snapped and deleted', () => {
    const w = createSandboxWorld();
    const id = shipIn(w, 'earth', 300);
    setTarget(w, id, { kind: 'body', id: 'moon' });
    const a = applyTool(w, id, interceptAtWindow(w, id));
    if (!a.ok) throw new Error(a.error);
    const [dep, cap] = a.value;
    const node = () => w.ships[id]!.plan.find((n) => n.id === dep)!;
    const before = node().dv.prograde;
    expect(editNode(w, id, dep!, { dv: { ...node().dv, prograde: before + 0.01 } }).ok).toBe(true);
    expect(node().dv.prograde).toBeCloseTo(before + 0.01, 12);
    expect(snapNode(w, id, cap!, 'periapsis').ok).toBe(true);
    expect(deleteNode(w, id, cap!).ok).toBe(true);
    expect(w.ships[id]!.plan.map((n) => n.id)).toEqual([dep]);
  });

  it('Hohmann to a minor body (Bennu) ends with a velocity match, not a capture (S8-14)', () => {
    const w = createSandboxWorld();
    const id = shipIn(w, 'earth', 300);
    setTarget(w, id, { kind: 'body', id: 'bennu' });
    const r = previewTool(w, id, { tool: 'hohmann', capture: true, periapsis: 300 });
    if (!r.ok) throw new Error(r.error);
    expect(r.nodes.map((n) => n.label)).toEqual(['Departure', 'Match velocity']);
  });
});
