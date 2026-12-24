import { describe, expect, it } from 'vitest';
import { add, dot, norm, scale, vec3 } from '../../foundation/math/vec3';
import { propagate } from '../../foundation/orbital/propagate';
import { MU_PLANET, PLANET_RADIUS } from '../../model/system/testSystem';
import { unit } from './burn';
import { ejectionBurn, ejectionCost, maxDeclination } from './ejection';
import { planStart } from './path';
import { circular, planningWorld } from './testKit';

const RP = PLANET_RADIUS + 300;

describe('ejection burns (S8-6)', () => {
  it('in plane: a tangential burn whose hyperbola leaves along v∞', () => {
    const w = planningWorld([circular(300)]);
    const start = planStart(w, 'ship-1');
    const vInf = vec3(0, 3, 0);
    const b = ejectionBurn(w, start.segments, 'planet', vInf, 20 * 86_400, 1);
    if ('error' in b) throw new Error(b.error);
    expect(Math.abs(b.declination)).toBeLessThan(1e-12);
    // Tangential: no radial part, and no normal part.
    const post = add(b.pre.v, b.dv);
    expect(Math.abs(dot(unit(post), unit(b.pre.r)))).toBeLessThan(1e-6);
    expect(Math.abs(b.dv.z)).toBeLessThan(1e-12);
    expect(norm(post)).toBeCloseTo(Math.sqrt(9 + (2 * MU_PLANET) / RP), 9);
    // Far out, the velocity points along v∞.
    const far = propagate(MU_PLANET, { r: b.pre.r, v: post }, 30 * 86_400);
    expect(dot(unit(far.v), unit(vInf))).toBeGreaterThan(0.9999);
    expect(norm(far.v)).toBeCloseTo(3, 1);
  });

  it('out of plane within the limit is reached; beyond it is refused', () => {
    const w = planningWorld([circular(300)]);
    const segs = planStart(w, 'ship-1').segments;
    const lim = maxDeclination(MU_PLANET, RP, 3);
    expect(lim / (Math.PI / 180)).toBeGreaterThan(25);
    expect(lim / (Math.PI / 180)).toBeLessThan(35);
    const tilt = (d: number) => scale(vec3(0, Math.cos(d), Math.sin(d)), 3);
    const ok = ejectionBurn(w, segs, 'planet', tilt(lim * 0.8), 20 * 86_400, 1);
    if ('error' in ok) throw new Error(ok.error);
    const far = propagate(MU_PLANET, { r: ok.pre.r, v: add(ok.pre.v, ok.dv) }, 30 * 86_400);
    expect(dot(unit(far.v), unit(tilt(lim * 0.8)))).toBeGreaterThan(0.9999);
    const no = ejectionBurn(w, segs, 'planet', tilt(lim * 1.2), 20 * 86_400, 1);
    expect(no).toMatchObject({ error: /out of your orbit's plane/ });
  });

  it('refuses a departure sooner than the escape takes', () => {
    const w = planningWorld([circular(300)]);
    const segs = planStart(w, 'ship-1').segments;
    expect(ejectionBurn(w, segs, 'planet', vec3(0, 3, 0), 3600, 1)).toMatchObject({
      error: /Too soon/,
    });
  });

  it('ejectionCost: tangential in plane, dearer out of it, none beyond the limit', () => {
    const vp = Math.sqrt(MU_PLANET / RP);
    const n = vec3(0, 0, 1);
    const inPlane = ejectionCost(MU_PLANET, RP, vp, n, vec3(0, 3, 0))!;
    expect(inPlane).toBeCloseTo(Math.sqrt(9 + (2 * MU_PLANET) / RP) - vp, 9);
    const lim = maxDeclination(MU_PLANET, RP, 3);
    const tilted = (d: number) => vec3(0, 3 * Math.cos(d), 3 * Math.sin(d));
    let last = inPlane;
    for (const f of [0.25, 0.5, 0.75, 0.95]) {
      const c = ejectionCost(MU_PLANET, RP, vp, n, tilted(lim * f))!;
      expect(c).toBeGreaterThan(last);
      last = c;
    }
    expect(ejectionCost(MU_PLANET, RP, vp, n, tilted(lim * 1.05))).toBeNull();
    // It agrees with the burn ejectionBurn finds on the path.
    const w = planningWorld([circular(300)]);
    const b = ejectionBurn(
      w,
      planStart(w, 'ship-1').segments,
      'planet',
      tilted(lim * 0.5),
      20 * 86_400,
      1,
    );
    if ('error' in b) throw new Error(b.error);
    expect(norm(b.dv)).toBeCloseTo(ejectionCost(MU_PLANET, RP, vp, n, tilted(lim * 0.5))!, 6);
  });
});
