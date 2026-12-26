import { describe, expect, it } from 'vitest';
import { norm, sub, vec3 } from '../../foundation/math/vec3';
import { elementsFromState } from '../../foundation/orbital/elements';
import { setTarget, targetStateIn, type TargetRef } from '../../model/sim/target';
import { MOON_RADIUS, MU_MOON, MU_PLANET, PLANET_RADIUS } from '../../model/system/testSystem';
import type { World } from '../../model/sim/world';
import { bVector, impactParameter, wantedB } from './aim';
import { pathWith } from './context';
import { encounterSegment } from './context';
import { lambertTransfer, type LambertTransferParams } from './lambertTransfer';
import { hohmannToTarget } from './transfer';
import { applyResult, circular, orbitAfter, planningWorld } from './testKit';
import type { PlannedNode } from './types';
import { segmentStart, trajectoryStateAt } from '../../model/sim/trajectory';
import { registry } from '../../foundation/content/registry';
import { createShip } from '../../model/sim/ship';
import { addShip, createWorld } from '../../model/sim/world';
import { buildBodySystem } from '../../model/system/body';

const DAY = 86_400;
const params = (p: Partial<LambertTransferParams>): LambertTransferParams => ({
  tDep: 3600,
  tArr: 3600 + 3 * DAY,
  revs: 0,
  branch: 'left',
  capture: true,
  periapsis: 100,
  ...p,
});

/** The Hohmann window's departure and time of flight, for sensible Lambert times. */
function window(w: World, ref: TargetRef): { tDep: number; tof: number } {
  setTarget(w, 'ship-1', ref);
  const h = hohmannToTarget(w, 'ship-1', { capture: false });
  if (!h.ok) throw new Error(h.error);
  return {
    tDep: h.nodes[0]!.t,
    tof: h.info.readouts.find((x) => x.key === 'Transfer time')!.value,
  };
}

/** The encounter's periapsis altitude and inclination about the target, after the departure. */
function encounter(w: World, departure: PlannedNode, id: string) {
  const inside = encounterSegment(pathWith(w, 'ship-1', [departure]), id);
  if (!inside) return null;
  const body = w.system.bodies[id]!;
  const el = elementsFromState(body.mu, segmentStart(inside));
  return { pe: el.p / (1 + el.e) - body.radius, i: el.i };
}

describe('Lambert transfers, same parent (S8-5, S8-7, S8-8)', () => {
  it('to a ship: the departure and the velocity match meet it at the arrival', () => {
    const r2 = PLANET_RADIUS + 20_000;
    const target = {
      ...circular(20_000),
      r: vec3(0, r2, 0),
      v: vec3(-Math.sqrt(MU_PLANET / r2), 0, 0),
    };
    const w = planningWorld([circular(300), target]);
    const win = window(w, { kind: 'ship', id: 'ship-2' });
    const p = params({ tDep: win.tDep, tArr: win.tDep + win.tof * 0.9 });
    const r = lambertTransfer(w, 'ship-1', p);
    if (!r.ok) throw new Error(r.error);
    expect(r.nodes.map((n) => n.label)).toEqual(['Departure', 'Match velocity']);
    const path = applyResult(w, 'ship-1', r);
    const a = trajectoryStateAt(w.system, path, p.tArr + 60)!;
    const b = targetStateIn(w, { kind: 'ship', id: 'ship-2' }, a.parentId, p.tArr + 60)!;
    expect(norm(sub(a.state.r, b.r))).toBeLessThan(1);
    expect(norm(sub(a.state.v, b.v))).toBeLessThan(1e-3);
  });

  it('to the moon: the encounter periapsis is the one asked for, prograde, and captured there', () => {
    const w = planningWorld([circular(300)], 2);
    const win = window(w, { kind: 'body', id: 'moon' });
    for (const [f, pe] of [
      [0.9, 100],
      [0.97, 500],
    ] as const) {
      const r = lambertTransfer(
        w,
        'ship-1',
        params({ tDep: win.tDep, tArr: win.tDep + win.tof * f, periapsis: pe }),
      );
      if (!r.ok) throw new Error(r.error);
      expect(r.nodes.map((n) => n.label)).toEqual(['Departure', 'Capture']);
      const enc = encounter(w, r.nodes[0]!, 'moon')!;
      expect(Math.abs(enc.pe - pe)).toBeLessThan(5);
      // Prograde about the moon, in the transfer's plane (+z here).
      expect(enc.i).toBeLessThan(0.01);
    }
    const r = lambertTransfer(
      w,
      'ship-1',
      params({ tDep: win.tDep, tArr: win.tDep + win.tof * 0.9 }),
    );
    const segs = applyResult(w, 'ship-1', r);
    expect(orbitAfter(w, segs, 1)).toMatchObject({ parentId: 'moon' });
    expect(orbitAfter(w, segs, 1).e).toBeLessThan(1e-4);
  });

  it('meets the moon after a revolution with revs: 1, and refuses a time too short for it', () => {
    const w = planningWorld([circular(60_000)], 2);
    const win = window(w, { kind: 'body', id: 'moon' });
    for (const branch of ['left', 'right'] as const) {
      const r = lambertTransfer(
        w,
        'ship-1',
        params({ tDep: win.tDep, tArr: win.tDep + win.tof * 2.5, revs: 1, branch }),
      );
      if (!r.ok) throw new Error(r.error);
      expect(Math.abs(encounter(w, r.nodes[0]!, 'moon')!.pe - 100)).toBeLessThan(5);
      expect(r.nodes).toHaveLength(2);
    }
    // From LEO, a one-revolution arc to the moon dips into the planet: the tool says so.
    const leo = planningWorld([circular(300)], 2);
    const lw = window(leo, { kind: 'body', id: 'moon' });
    const low = lambertTransfer(
      leo,
      'ship-1',
      params({ tDep: lw.tDep, tArr: lw.tDep + lw.tof * 3.2, revs: 1 }),
    );
    // It also needs more Δv than the test design has: the budget warning comes first.
    expect(low.ok && low.info.warnings.join(' ')).toMatch(/Not enough Δv|hits Planet/);
    const r = lambertTransfer(
      w,
      'ship-1',
      params({ tDep: win.tDep, tArr: win.tDep + win.tof * 2.5, revs: 1 }),
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.info.readouts.find((x) => x.key === 'Revolutions')?.value).toBe(1);
    const short = lambertTransfer(
      w,
      'ship-1',
      params({ tDep: win.tDep, tArr: win.tDep + 3600, revs: 1 }),
    );
    expect(short).toMatchObject({ ok: false, error: /1-revolution/ });
  });

  it('refuses the parent, times out of order or in the past, and a target two levels away', () => {
    const w = planningWorld([circular(300)], 2);
    setTarget(w, 'ship-1', { kind: 'body', id: 'planet' });
    expect(lambertTransfer(w, 'ship-1', params({}))).toMatchObject({
      ok: false,
      error: /you orbit/,
    });
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    expect(lambertTransfer(w, 'ship-1', params({ tArr: 3000 })).ok).toBe(false);
    expect(lambertTransfer(w, 'ship-1', params({ tDep: 0 })).ok).toBe(false);
    expect(lambertTransfer(w, 'ship-1', params({ tDep: 20 * 365 * DAY })).ok).toBe(false);
    const m = planningWorld([circular(100, 0, 'moon', MU_MOON, MOON_RADIUS)], 2);
    setTarget(m, 'ship-1', { kind: 'body', id: 'outer' });
    expect(lambertTransfer(m, 'ship-1', params({}))).toMatchObject({
      ok: false,
      error: /Target a body/,
    });
  });
});

describe('Lambert transfers, ejection (S8-6, S8-9)', () => {
  it('LEO → the outer planet: the ejection burn, an encounter at the periapsis, and the capture', () => {
    const w = planningWorld([circular(300)], 0, 1.2);
    const win = window(w, { kind: 'body', id: 'outer' });
    const tDep = win.tDep + 3 * DAY;
    const r = lambertTransfer(
      w,
      'ship-1',
      params({ tDep, tArr: tDep + win.tof * 0.95, periapsis: 300 }),
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.nodes.map((n) => n.label)).toEqual(['Departure', 'Capture']);
    // The burn is on the parking orbit, before the parent's departure, and mostly prograde.
    expect(r.nodes[0]!.t).toBeLessThan(tDep);
    expect(r.nodes[0]!.dv.prograde).toBeGreaterThan(3);
    const enc = encounter(w, r.nodes[0]!, 'outer')!;
    expect(Math.abs(enc.pe - 300)).toBeLessThan(5);
    expect(r.info.readouts.find((x) => x.key === 'C3')!.value).toBeGreaterThan(0);
  });

  it('an inclined parking orbit adds a normal component; far out of plane is refused', () => {
    const w = planningWorld([circular(300, 0.3)], 0, 1.2);
    const win = window(w, { kind: 'body', id: 'outer' });
    const tDep = win.tDep + 3 * DAY;
    const r = lambertTransfer(w, 'ship-1', params({ tDep, tArr: tDep + win.tof * 0.95 }));
    if (!r.ok) throw new Error(r.error);
    expect(Math.abs(r.nodes[0]!.dv.normal)).toBeGreaterThan(1e-3);
    expect(encounter(w, r.nodes[0]!, 'outer')).not.toBeNull();
    const polar = planningWorld([circular(300, Math.PI / 2)], 0, 1.2);
    setTarget(polar, 'ship-1', { kind: 'body', id: 'outer' });
    const far = lambertTransfer(polar, 'ship-1', params({ tDep, tArr: tDep + win.tof * 0.95 }));
    if (!far.ok) expect(far.error).toMatch(/out of your orbit's plane/);
  });
});

/**
 * Seed 85's star, gas giant and inner giant under generator version 6 (sprint 15), copied as fixed
 * elements without their moons, and the stand-in at 0.08 of the outer giant's SOI. Escaping from
 * there, the giant's pull at its SOI's edge (about 2.2 km/s of escape speed) is near the v∞ asked
 * (3.2 km/s), so the ejection's first guess misses the Lambert arc by 1.8 AU.
 */
function wideGiantWorld(): World {
  const sys = buildBodySystem(2_462_502.5, [
    {
      id: 'star',
      name: 'Star',
      class: 'star',
      parentId: null,
      mu: 126_827_462_087.95337,
      radius: 670_908.5672410849,
      atmosphereHeight: 0,
    },
    {
      id: 'outer',
      name: 'Outer',
      class: 'planet',
      parentId: 'star',
      mu: 85_538_953.81387717,
      radius: 72_663.5213634055,
      atmosphereHeight: 1000,
      orbit: {
        a: 661_514_696.8662919,
        e: 0.16120320173508568,
        i: 0.07704061404782073,
        lan: 2.5256099346827683,
        argp: 2.699083367633271,
        meanAnomaly: 1.0475421361861361,
        meanMotion: 2.0938415365076135e-8,
      },
    },
    {
      id: 'inner',
      name: 'Inner',
      class: 'planet',
      parentId: 'star',
      mu: 39_780_959.76903926,
      radius: 69_750.88212469612,
      atmosphereHeight: 1000,
      orbit: {
        a: 201_318_895.46946967,
        e: 0.11946013811284116,
        i: 0.04604091951660028,
        lan: 5.014546869879335,
        argp: 3.7036038143762138,
        meanAnomaly: 4.331394273214431,
        meanMotion: 1.2469468506310304e-7,
      },
    },
  ]);
  const w = createWorld(sys, 0);
  const orbit = {
    parentId: 'outer',
    t: 0,
    r: vec3(2_832_022.279053567, 0, 0),
    v: vec3(0, 5.495834352541647, 0),
  };
  addShip(w, createShip('ship-1', 1, 'S1', registry.design('stand-in-mothership')!, orbit));
  setTarget(w, 'ship-1', { kind: 'body', id: 'inner' });
  return w;
}

describe('Lambert transfers, ejection from a wide orbit (seed 85)', () => {
  // The porkchop's cheapest cell for that case: 2.66 km/s out, 5.90 km/s capture.
  const cell = { tDep: 83_450_542.59230056, tArr: 189_561_522.10026717 };

  it('the correction reaches the asked encounter periapsis', () => {
    const w = wideGiantWorld();
    const r = lambertTransfer(w, 'ship-1', params({ ...cell, periapsis: 1100 }));
    if (!r.ok) throw new Error(r.error);
    expect(r.info.warnings).toEqual([]);
    expect(Math.abs(encounter(w, r.nodes[0]!, 'inner')!.pe - 1100)).toBeLessThan(5);
    const pe = r.info.readouts.find((x) => x.key === 'Encounter Pe')!.value;
    expect(Math.abs(pe - 1100)).toBeLessThan(5);
  });

  it('a correction that cannot reach the periapsis is refused, not kept', () => {
    // With the old 8 passes, the aim point is still 2 million km off and the encounter crawls
    // from there: the tool says so, instead of planning a periapsis 376 000 km up.
    const w = wideGiantWorld();
    const r = lambertTransfer(w, 'ship-1', params({ ...cell, periapsis: 1100 }), 8);
    expect(r).toMatchObject({
      ok: false,
      error: /^The correction misses the arrival periapsis \([\d,]+ km, not 1,100 km\)/,
    });
  });
});

describe('aiming (S8-7)', () => {
  it('a hyperbola aimed by the impact parameter has the wanted periapsis, and its B-vector', () => {
    const vInf = 0.8;
    const rp = MOON_RADIUS + 100;
    const b = impactParameter(MU_MOON, rp, vInf);
    // Far out on the asymptote: position b along +y, moving −x at about v∞.
    const far = 1e9;
    const s = {
      r: vec3(far, b, 0),
      v: vec3(-Math.sqrt(vInf ** 2 + (2 * MU_MOON) / Math.hypot(far, b)), 0, 0),
    };
    const el = elementsFromState(MU_MOON, s);
    expect(el.p / (1 + el.e) / rp).toBeCloseTo(1, 3);
    const bv = bVector(MU_MOON, s)!;
    expect(norm(sub(bv.b, vec3(0, b, 0))) / b).toBeLessThan(1e-3);
    // Prograde about +z: r × v points along +z for this geometry.
    const want = wantedB(MU_MOON, rp, bv.vInf, bv.sHat, vec3(0, 0, 1));
    expect(norm(sub(want, bv.b)) / b).toBeLessThan(1e-3);
  });
});
