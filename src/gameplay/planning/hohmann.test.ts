import { describe, expect, it } from 'vitest';
import { AU_KM, DEG } from '../../foundation/math/units';
import { propagate } from '../../foundation/orbital/propagate';
import { ejection, hohmann, hohmannPhase, synodicPeriod } from './hohmann';

const MU_EARTH = 398_600.4418;
const MU_SUN = 1.327_124_400_18e11;
const DAY = 86_400;

describe('hohmann (S7-15)', () => {
  it('LEO (6678 km) → GEO: 2.43 + 1.47 km/s in 5 h 16 min', () => {
    const h = hohmann(MU_EARTH, 6678, 42_164);
    expect(Math.abs(h.dv1 - 2.426)).toBeLessThan(1e-3);
    expect(Math.abs(h.dv2 - 1.467)).toBeLessThan(1e-3);
    expect(Math.abs(h.tof / 60 - 316.5)).toBeLessThan(0.5);
  });

  it('Earth → Mars: 2.95 + 2.65 km/s, 259 d, Mars 44.4° ahead', () => {
    const h = hohmann(MU_SUN, AU_KM, 1.524 * AU_KM);
    expect(Math.abs(h.dv1 - 2.945)).toBeLessThan(2e-3);
    expect(Math.abs(h.dv2 - 2.649)).toBeLessThan(2e-3);
    expect(Math.abs(h.tof / DAY - 258.9)).toBeLessThan(0.5);
    expect(Math.abs(hohmannPhase(MU_SUN, AU_KM, 1.524 * AU_KM) / DEG - 44.3)).toBeLessThan(0.2);
    expect(Math.abs(synodicPeriod(MU_SUN, AU_KM, 1.5237 * AU_KM) / DAY - 779.9)).toBeLessThan(1);
  });

  it('an inward transfer has the negated Δvs of the outward one, swapped', () => {
    const out = hohmann(MU_SUN, AU_KM, 1.524 * AU_KM);
    const back = hohmann(MU_SUN, 1.524 * AU_KM, AU_KM);
    expect(back.dv1).toBeCloseTo(-out.dv2, 12);
    expect(back.dv2).toBeCloseTo(-out.dv1, 12);
    expect(back.tof).toBeCloseTo(out.tof, 3);
  });
});

describe('ejection (S7-15)', () => {
  it('from 300 km LEO to v∞ = 2.945 km/s costs 3.59 km/s', () => {
    const ej = ejection(MU_EARTH, 6678, 2.945, 924_000);
    expect(Math.abs(ej.dv - 3.59)).toBeLessThan(2e-3);
    expect(ej.e).toBeCloseTo(1 + (6678 * 2.945 ** 2) / MU_EARTH, 12);
  });

  it('the asymptote angle and the time to the SOI match a propagated hyperbola', () => {
    const rp = 6678;
    const soi = 924_000;
    const ej = ejection(MU_EARTH, rp, 2.945, soi);
    const s = { r: { x: rp, y: 0, z: 0 }, v: { x: 0, y: ej.vp, z: 0 } };
    const at = propagate(MU_EARTH, s, ej.tToSoi);
    expect(Math.hypot(at.r.x, at.r.y) / soi - 1).toBeLessThan(1e-9);
    // Far out, the velocity points along the asymptote.
    const far = propagate(MU_EARTH, s, 1e9);
    expect(Math.atan2(far.v.y, far.v.x)).toBeCloseTo(ej.asymptoteAngle, 3);
  });
});
