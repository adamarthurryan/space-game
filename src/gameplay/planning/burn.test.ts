import { describe, expect, it } from 'vitest';
import { vec3 } from '../../foundation/math/vec3';
import { syntheticSystem, MU_PLANET } from '../../model/system/testSystem';
import { applyNode, dvMagnitude } from '../../model/sim/maneuver';
import { alongVelocityFor, apsisRadius, rotateAbout, toPlannedNode } from './burn';

const sys = syntheticSystem();
const pre = { r: vec3(7000, 1000, 300), v: vec3(-1, 7.2, 0.8) };

describe('burn helpers (S7-13)', () => {
  it('toPlannedNode round trips through applyNode', () => {
    const dv = vec3(0.3, -0.2, 0.15);
    const n = toPlannedNode(sys, 'planet', 100, pre, dv, 'Burn');
    const node = { id: 'x', t: 100, enabled: true, dv: n.dv };
    const post = applyNode(sys, 'planet', pre, node, dvMagnitude(n.dv));
    expect(post.v.x - pre.v.x).toBeCloseTo(dv.x, 12);
    expect(post.v.y - pre.v.y).toBeCloseTo(dv.y, 12);
    expect(post.v.z - pre.v.z).toBeCloseTo(dv.z, 12);
  });

  it('rotateAbout is right-handed and keeps the length', () => {
    const r = rotateAbout(vec3(1, 0, 0), vec3(0, 0, 1), Math.PI / 2);
    expect(r.x).toBeCloseTo(0, 15);
    expect(r.y).toBeCloseTo(1, 15);
    const v = rotateAbout(pre.v, vec3(0.6, 0, 0.8), 0.7);
    expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(Math.hypot(pre.v.x, pre.v.y, pre.v.z), 12);
  });

  it('alongVelocityFor reaches the apsis to a metre, or returns null', () => {
    for (const [apsis, r] of [
      ['apoapsis', 20_000],
      ['apoapsis', 7200],
      ['periapsis', 6500],
      ['periapsis', 1000],
    ] as const) {
      const k = alongVelocityFor(MU_PLANET, pre, apsis, r)!;
      const vm = Math.hypot(pre.v.x, pre.v.y, pre.v.z);
      const s = {
        r: pre.r,
        v: vec3((pre.v.x * (vm + k)) / vm, (pre.v.y * (vm + k)) / vm, (pre.v.z * (vm + k)) / vm),
      };
      expect(Math.abs(apsisRadius(MU_PLANET, s, apsis) - r)).toBeLessThan(1e-3);
    }
    // An apoapsis below the current radius can't be reached along v̂.
    expect(alongVelocityFor(MU_PLANET, pre, 'apoapsis', 5000)).toBeNull();
  });

  it('alongVelocityFor lowers an apoapsis from an ellipse or a hyperbola at periapsis', () => {
    const r = 7000;
    const vc = Math.sqrt(MU_PLANET / r);
    for (const f of [1.05, 1.3, 1.5, 2]) {
      const at = { r: vec3(r, 0, 0), v: vec3(0, f * vc, 0) };
      const k = alongVelocityFor(MU_PLANET, at, 'apoapsis', 1.02 * r)!;
      expect(k).toBeCloseTo(vc * Math.sqrt((2 * 1.02) / 2.02) - f * vc, 9);
    }
  });
});
