import { describe, expect, it } from 'vitest';
import { MU_PLANET, PLANET_RADIUS } from '../../model/system/testSystem';
import { biElliptic, biEllipticTool } from './biElliptic';
import { hohmann } from './hohmann';
import { applyResult, circular, dvOf, orbitAfter, planningWorld } from './testKit';

const MU = 398_600;

describe('bi-elliptic math (S8-12)', () => {
  // Curtis' Example 6.3 values, from memory (as open question 7): the bi-elliptic transfer saves
  // about 18 m/s, for a much longer flight.
  it('Curtis, Example 6.3: 7000 → 105 000 km through 210 000 km beats Hohmann', () => {
    const b = biElliptic(MU, 7000, 105_000, 210_000);
    const total = Math.abs(b.dv1) + Math.abs(b.dv2) + Math.abs(b.dv3);
    expect(total).toBeCloseTo(4.0285, 3);
    const h = hohmann(MU, 7000, 105_000);
    expect(Math.abs(h.dv1) + Math.abs(h.dv2)).toBeCloseTo(4.0463, 3);
    expect(total).toBeLessThan(Math.abs(h.dv1) + Math.abs(h.dv2));
  });

  it('wins at r2/r1 = 20 with a high apoapsis', () => {
    const b = biElliptic(MU, 7000, 7000 * 20, 7000 * 400);
    const h = hohmann(MU, 7000, 7000 * 20);
    expect(Math.abs(b.dv1) + Math.abs(b.dv2) + Math.abs(b.dv3)).toBeLessThan(
      Math.abs(h.dv1) + Math.abs(h.dv2),
    );
  });

  it('with rb = r2 it is the Hohmann transfer', () => {
    const b = biElliptic(MU, 7000, 42_000, 42_000);
    const h = hohmann(MU, 7000, 42_000);
    expect(b.dv1).toBeCloseTo(h.dv1, 12);
    expect(b.dv2).toBeCloseTo(h.dv2, 12);
    expect(b.dv3).toBeCloseTo(0, 12);
  });
});

describe('the Bi-elliptic tool (S8-12)', () => {
  const alt0 = 7000 - PLANET_RADIUS;
  const params = { altitude: 105_000 - PLANET_RADIUS, apoapsis: 210_000 - PLANET_RADIUS };

  it('three burns matching the math, and a circular orbit at the end', () => {
    const w = planningWorld([circular(alt0)]);
    const r = biEllipticTool(w, 'ship-1', { ...params, when: { after: 600 }, circularise: true });
    if (!r.ok) throw new Error(r.error);
    const b = biElliptic(MU_PLANET, 7000, 105_000, 210_000);
    expect(r.nodes.map((n) => n.label)).toEqual(['Burn 1', 'Burn 2', 'Burn 3']);
    expect(Math.abs(dvOf(r, 0) - Math.abs(b.dv1))).toBeLessThan(1e-6);
    expect(Math.abs(dvOf(r, 1) - Math.abs(b.dv2))).toBeLessThan(1e-6);
    expect(Math.abs(dvOf(r, 2) - Math.abs(b.dv3))).toBeLessThan(1e-6);
    expect(r.info.readouts.find((x) => x.key === 'Hohmann instead')).toBeTruthy();
    const segs = applyResult(w, 'ship-1', r);
    const end = orbitAfter(w, segs, 2);
    expect(end.e).toBeLessThan(1e-6);
    expect(end.p / 105_000).toBeCloseTo(1, 6);
  });

  it('two burns without Circularise; refusals; a warning when Hohmann is cheaper', () => {
    const w = planningWorld([circular(alt0)]);
    const two = biEllipticTool(w, 'ship-1', {
      ...params,
      when: { after: 600 },
      circularise: false,
    });
    expect(two.ok && two.nodes).toHaveLength(2);
    const soi = biEllipticTool(w, 'ship-1', {
      ...params,
      apoapsis: 2e6,
      when: { after: 600 },
      circularise: true,
    });
    expect(soi).toMatchObject({ ok: false, error: /leave Planet's SOI/ });
    const low = biEllipticTool(w, 'ship-1', {
      ...params,
      apoapsis: 50_000,
      when: { after: 600 },
      circularise: true,
    });
    expect(low).toMatchObject({ ok: false, error: /above both/ });
    const ecc = planningWorld([{ ...circular(alt0), v: { x: 0, y: 9, z: 0 } }]);
    expect(
      biEllipticTool(ecc, 'ship-1', { ...params, when: { after: 600 }, circularise: true }).ok,
    ).toBe(false);
    const small = biEllipticTool(w, 'ship-1', {
      altitude: 2000,
      apoapsis: 3000,
      when: { after: 600 },
      circularise: true,
    });
    expect(small.ok && small.info.warnings.join(' ')).toMatch(/Hohmann transfer is cheaper/);
  });
});
