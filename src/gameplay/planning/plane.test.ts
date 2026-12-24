import { describe, expect, it } from 'vitest';
import { DEG } from '../../foundation/math/units';
import { cross, dot, norm, vec3 } from '../../foundation/math/vec3';
import { segmentStart } from '../../model/sim/trajectory';
import { meanOrbitNormal } from '../../foundation/orbital/propagate';
import { setTarget } from '../../model/sim/target';
import { MU_PLANET, PLANET_RADIUS } from '../../model/system/testSystem';
import { matchPlanes, targetPlaneNormal } from './plane';
import { applyResult, circular, dvOf, planningWorld } from './testKit';

const hHatOf = (r: { x: number; y: number; z: number }, v: { x: number; y: number; z: number }) => {
  const h = cross(r, v);
  return vec3(h.x / norm(h), h.y / norm(h), h.z / norm(h));
};

describe('Match planes (S7-18)', () => {
  it('a 28.5° LEO onto the moon’s plane: Δv = 2v sin(Δi/2), then coplanar', () => {
    const w = planningWorld([circular(300, 28.5 * DEG)]);
    expect(matchPlanes(w, 'ship-1', { at: 'soonest' })).toEqual({
      ok: false,
      error: 'Needs a target',
    });
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    const r = matchPlanes(w, 'ship-1', { at: 'soonest' });
    const v = Math.sqrt(MU_PLANET / (PLANET_RADIUS + 300));
    expect(Math.abs(dvOf(r) - 2 * v * Math.sin((28.5 * DEG) / 2))).toBeLessThan(1e-9);
    expect(r.ok && r.info.readouts[0]!.value).toBeCloseTo(28.5 * DEG, 9);
    const segs = applyResult(w, 'ship-1', r);
    const after = segs[2]!;
    const s = segmentStart(after);
    const moonN = meanOrbitNormal(w.system.bodies['moon']!.orbit!, after.tStart);
    expect(Math.acos(Math.min(1, dot(hHatOf(s.r, s.v), moonN)))).toBeLessThan(1e-6);
  });

  // Sprint 11 step 5: until the tools correct their burns for finite thrust (S11-18), the flown
  // burn leaves the planes about 0.1 km/s apart.
  it('is already matched after the applied node', () => {
    const w = planningWorld([circular(300, 28.5 * DEG)]);
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    applyResult(w, 'ship-1', matchPlanes(w, 'ship-1', { at: 'soonest' }));
    expect(matchPlanes(w, 'ship-1', { at: 'soonest' }).ok).toBe(false);
  });

  it('a ship target: its own plane; refused in another SOI or when matched', () => {
    const w = planningWorld([circular(300, 0.2), circular(500, 0.5)]);
    setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' });
    const n = targetPlaneNormal(w, { kind: 'ship', id: 'ship-2' }, 'planet', 0)!;
    expect(n.z).toBeCloseTo(Math.cos(0.5), 12);
    const an = matchPlanes(w, 'ship-1', { at: 'an' });
    const dn = matchPlanes(w, 'ship-1', { at: 'dn' });
    expect(an.ok && dn.ok && an.nodes[0]!.t !== dn.nodes[0]!.t).toBe(true);
    setTarget(w, 'ship-1', { kind: 'body', id: 'outer' });
    expect(matchPlanes(w, 'ship-1', { at: 'soonest' })).toEqual({
      ok: false,
      error: "Outer doesn't orbit Planet",
    });
    const w2 = planningWorld([circular(300), circular(500)]);
    setTarget(w2, 'ship-1', { kind: 'ship', id: 'ship-2' });
    expect(matchPlanes(w2, 'ship-1', { at: 'soonest' })).toEqual({
      ok: false,
      error: "Already in S2's plane",
    });
  });
});
