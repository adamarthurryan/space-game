import { describe, expect, it } from 'vitest';
import { DEG } from '../../foundation/math/units';
import { norm, vec3 } from '../../foundation/math/vec3';
import { segmentStart } from '../../model/sim/trajectory';
import { apoapsis, periapsis } from '../../foundation/orbital/elements';
import { MU_PLANET, PLANET_RADIUS } from '../../model/system/testSystem';
import { changeAp, changeInclination, changeLan, changePe, circularise } from './basic';
import { APSIS_TOL } from './finite';
import { hohmann } from './hohmann';
import { applyResult, circular, dvOf, orbitAfter, planningWorld } from './testKit';

const GEO_ALT = 35_786;
const R1 = PLANET_RADIUS + 300;
const R2 = PLANET_RADIUS + GEO_ALT;
const H = hohmann(MU_PLANET, R1, R2);

describe('Change Ap and Change Pe (S7-17)', () => {
  it('LEO → GEO: Change Ap then Change Pe at Ap match the Hohmann Δvs', () => {
    const w = planningWorld([circular(300)]);
    const up = changeAp(w, 'ship-1', { altitude: GEO_ALT, when: { after: 600 } });
    expect(Math.abs(dvOf(up) - H.dv1)).toBeLessThan(1e-9);
    let segs = applyResult(w, 'ship-1', up);
    expect(Math.abs(apoapsis(orbitAfter(w, segs)) - R2)).toBeLessThan(1e-3);
    // The corrected finite burn meets the Ap too (S11-18).
    const flown = () => w.derived.trajectories['ship-1']!.segments;
    expect(Math.abs(apoapsis(orbitAfter(w, flown())) - R2)).toBeLessThan(APSIS_TOL);
    // Chains: the next Ap is after the first node. The finite GTO burn leaves the Pe a little
    // off the Hohmann one, so the second burn is within 10 mm/s of the ideal (S11-60).
    const circ = changePe(w, 'ship-1', { altitude: GEO_ALT, when: 'next-ap' });
    expect(Math.abs(dvOf(circ) - H.dv2)).toBeLessThan(1e-5);
    segs = applyResult(w, 'ship-1', circ);
    expect(orbitAfter(w, segs, 1).e).toBeLessThan(1e-7);
    expect(Math.abs(periapsis(orbitAfter(w, flown(), 1)) - R2)).toBeLessThan(APSIS_TOL);
  });

  it('Change Pe away from an apsis hits the Pe, and refuses impossible ones', () => {
    const w = planningWorld([{ ...circular(300), v: vec3(0.5, 8.5, 0) }]);
    const r = changePe(w, 'ship-1', { altitude: 150, when: { after: 900 } });
    const segs = applyResult(w, 'ship-1', r);
    expect(Math.abs(periapsis(orbitAfter(w, segs)) - (PLANET_RADIUS + 150))).toBeLessThan(1e-3);
    const w2 = planningWorld([circular(300)]);
    expect(changePe(w2, 'ship-1', { altitude: 900, when: { after: 60 } })).toMatchObject({
      ok: false,
      error: expect.stringMatching(/below the altitude at the burn/),
    });
    expect(changeAp(w2, 'ship-1', { altitude: 100, when: { after: 60 } })).toMatchObject({
      ok: false,
      error: expect.stringMatching(/above the altitude at the burn/),
    });
    expect(changeAp(w2, 'ship-1', { altitude: 1000, when: 'next-pe' })).toEqual({
      ok: false,
      error: 'Circular orbit',
    });
  });

  it('an Ap beyond the SOI is allowed, with a warning', () => {
    const w = planningWorld([circular(300)]);
    const r = changeAp(w, 'ship-1', { altitude: 2e6, when: { after: 60 } });
    expect(r.ok && r.info.warnings[0]).toMatch(/beyond Planet's SOI/);
  });
});

describe('Circularise (S7-17)', () => {
  it('at Ap: Δv = √(μ/ra) − va', () => {
    const rp = PLANET_RADIUS + 300;
    const ra = PLANET_RADIUS + 1000;
    const a = (rp + ra) / 2;
    const vp = Math.sqrt(MU_PLANET * (2 / rp - 1 / a));
    const w = planningWorld([{ parentId: 'planet', t: 0, r: vec3(rp, 0, 0), v: vec3(0, vp, 0) }]);
    const r = circularise(w, 'ship-1', { when: 'next-ap' });
    const va = Math.sqrt(MU_PLANET * (2 / ra - 1 / a));
    expect(Math.abs(dvOf(r) - (Math.sqrt(MU_PLANET / ra) - va))).toBeLessThan(1e-9);
  });

  it('after a time on an eccentric orbit: circular at the burn radius', () => {
    const w = planningWorld([{ ...circular(300), v: vec3(0.5, 8.5, 0) }]);
    const segs = applyResult(w, 'ship-1', circularise(w, 'ship-1', { when: { after: 1234 } }));
    const el = orbitAfter(w, segs);
    expect(el.e).toBeLessThan(1e-9);
    const burnSeg = segs[0]!;
    const rBurn = norm(segmentStart(segs[2]!).r);
    expect(Math.abs(el.p - rBurn)).toBeLessThan(1e-6);
    expect(burnSeg.tEnd).toBe(1234);
  });
});

describe('Change inclination and LAN (S7-17)', () => {
  it('28.5° → 0° at the next node: Δv = 2v sin(Δi/2)', () => {
    const w = planningWorld([circular(300, 28.5 * DEG)]);
    const r = changeInclination(w, 'ship-1', { inclination: 0, when: 'soonest-node' });
    const v = Math.sqrt(MU_PLANET / R1);
    expect(Math.abs(dvOf(r) - 2 * v * Math.sin((28.5 * DEG) / 2))).toBeLessThan(1e-9);
    const el = orbitAfter(w, applyResult(w, 'ship-1', r));
    expect(el.i).toBeLessThan(1e-9);
    expect(el.e).toBeLessThan(1e-9);
  });

  it('an equatorial orbit: only after a time, and the burn point becomes the AN', () => {
    const w = planningWorld([circular(300)]);
    expect(changeInclination(w, 'ship-1', { inclination: 0.5, when: 'soonest-node' }).ok).toBe(
      false,
    );
    const r = changeInclination(w, 'ship-1', { inclination: 0.5, when: { after: 500 } });
    const el = orbitAfter(w, applyResult(w, 'ship-1', r));
    expect(el.i).toBeCloseTo(0.5, 9);
    const w2 = planningWorld([circular(300, 0.3)]);
    expect(changeInclination(w2, 'ship-1', { inclination: 0.5, when: { after: 500 } }).ok).toBe(
      false,
    );
  });

  it('LAN +30° at i = 45°: keeps i, Δv = 2v sin(θ/2)', () => {
    const i = 45 * DEG;
    const w = planningWorld([circular(300, i)]);
    const r = changeLan(w, 'ship-1', { lan: 30 * DEG });
    const el = orbitAfter(w, applyResult(w, 'ship-1', r));
    expect(el.i).toBeCloseTo(i, 9);
    expect(el.lan).toBeCloseTo(30 * DEG, 9);
    // The angle between the planes: cos θ = cos²i + sin²i cos ΔΩ.
    const theta = Math.acos(Math.cos(i) ** 2 + Math.sin(i) ** 2 * Math.cos(30 * DEG));
    const v = Math.sqrt(MU_PLANET / R1);
    expect(Math.abs(dvOf(r) - 2 * v * Math.sin(theta / 2))).toBeLessThan(1e-9);
    expect(changeLan(planningWorld([circular(300)]), 'ship-1', { lan: 1 })).toEqual({
      ok: false,
      error: 'An orbit in the equator plane has no LAN',
    });
  });
});
