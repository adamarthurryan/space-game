import { describe, expect, it } from 'vitest';
import { brent } from '../math/roots';
import { AU_KM, SECONDS_PER_DAY, SECONDS_PER_HOUR } from '../math/units';
import {
  bandsOverlap,
  closestApproaches,
  separationIntervals,
  type Approach,
  type RelativeStateFn,
} from './approach';
import { stateFromElements, type StateVector } from './elements';
import { propagateInto } from './propagate';

const MU_SUN = 1.327_124_400_18e11;
const MU_EARTH = 398_600.435;

/** Straight-line relative motion r = r0 + v·(t − tRef). */
function line(r0: [number, number, number], v: [number, number, number], tRef = 0) {
  const fn: RelativeStateFn = (t, out) => {
    const dt = t - tRef;
    out.r.x = r0[0] + v[0] * dt;
    out.r.y = r0[1] + v[1] * dt;
    out.r.z = r0[2] + v[2] * dt;
    out.v.x = v[0];
    out.v.y = v[1];
    out.v.z = v[2];
    return out;
  };
  const vv = v[0] ** 2 + v[1] ** 2 + v[2] ** 2;
  const tMin = tRef - (r0[0] * v[0] + r0[1] * v[1] + r0[2] * v[2]) / vv;
  const p = r0.map((c, k) => c + v[k]! * (tMin - tRef));
  return { fn, tMin, dMin: Math.hypot(p[0]!, p[1]!, p[2]!), speed: Math.sqrt(vv) };
}

describe('closestApproaches: straight lines (test 1)', () => {
  it('finds the minimum of a straight-line pass exactly', () => {
    const l = line([-3, 1.2, 0.4], [0.001, -0.0002, 0.00005]);
    const found = closestApproaches(l.fn, { t0: 0, t1: 10_000, step: 60, xtol: 1e-12 });
    expect(found).toHaveLength(1);
    expect(Math.abs(found[0]!.t - l.tMin)).toBeLessThan(1e-9);
    expect(Math.abs(found[0]!.distance - l.dMin)).toBeLessThan(1e-9);
    expect(found[0]!.speed).toBeCloseTo(l.speed, 15);
  });

  it('finds two passes of a piecewise straight motion, and none at the window ends', () => {
    const a = line([-50, 2, -1], [0.02, 0, 0.0001], 0);
    const b = line([30, -0.5, 0.7], [-0.01, 0.0001, 0], 5000);
    const fn: RelativeStateFn = (t, out) => (t < 4000 ? a.fn(t, out) : b.fn(t, out));
    const found = closestApproaches(fn, { t0: 0, t1: 12_000, step: 100, xtol: 1e-12 });
    expect(found).toHaveLength(2);
    expect(Math.abs(found[0]!.t - a.tMin)).toBeLessThan(1e-9);
    expect(Math.abs(found[0]!.distance - a.dMin)).toBeLessThan(1e-9);
    expect(Math.abs(found[1]!.t - b.tMin)).toBeLessThan(1e-9);
    expect(Math.abs(found[1]!.distance - b.dMin)).toBeLessThan(1e-9);
    // A window that starts after the first minimum and ends before the second has none.
    expect(closestApproaches(fn, { t0: 2600, t1: 7900, step: 100 })).toHaveLength(0);
  });

  it('applies the cutoff to the sampled distance less |v|·step', () => {
    const near = line([-3, 0.1, 0], [0.001, 0, 0]);
    const far = line([-3, 40, 0], [0.001, 0, 0]);
    const s = { t0: 0, t1: 6000, step: 600, cutoff: 0.5 };
    expect(closestApproaches(near.fn, s)).toHaveLength(1);
    expect(closestApproaches(far.fn, s)).toHaveLength(0);
    expect(closestApproaches(far.fn, { ...s, cutoff: Infinity })).toHaveLength(1);
  });

  it('gives no minima, and no NaNs, for identical paths (S9-13)', () => {
    const zero: RelativeStateFn = (_t, out) => {
      out.r.x = out.r.y = out.r.z = 0;
      out.v.x = out.v.y = out.v.z = 0;
      return out;
    };
    expect(closestApproaches(zero, { t0: 0, t1: 1e6, step: 100 })).toEqual([]);
    const iv = separationIntervals(zero, [], {
      t0: 5,
      t1: 1e6,
      range: 0.5,
      speed: 0.002,
      surface: 0,
    });
    expect(iv).toEqual([{ tStart: 5, tEnd: 1e6, startsInside: true }]);
  });
});

// ---- Hill–Clohessy–Wiltshire references -------------------------------------------------------

interface Hcw {
  x0: number;
  y0: number;
  z0: number;
  vx0: number;
  vy0: number;
  vz0: number;
}

/** The HCW solution: x radial, y along-track, z cross-track (km, km/s), at t after the start. */
function hcwAt(c: Hcw, n: number, t: number) {
  const s = Math.sin(n * t);
  const co = Math.cos(n * t);
  const { x0, y0, z0, vx0, vy0, vz0 } = c;
  return {
    x: 4 * x0 + (2 * vy0) / n + (vx0 / n) * s - (3 * x0 + (2 * vy0) / n) * co,
    y:
      y0 -
      (2 * vx0) / n +
      ((2 * vx0) / n) * co +
      (6 * x0 + (4 * vy0) / n) * s -
      (6 * n * x0 + 3 * vy0) * t,
    z: z0 * co + (vz0 / n) * s,
    vx: vx0 * co + (3 * n * x0 + 2 * vy0) * s,
    vy: -2 * vx0 * s + (6 * n * x0 + 4 * vy0) * co - (6 * n * x0 + 3 * vy0),
    vz: -z0 * n * s + vz0 * co,
  };
}

/**
 * HCW in curvilinear coordinates: x is the radius less R, y the arc along the target's orbit and
 * z the arc across it. This is the form whose linearisation error is second order in the radial
 * and cross-track offsets only: the Cartesian form's straight along-track offset of 2 km sits
 * ρ²/2R above the orbit (0.3 m in LEO), which makes it drift by metres per orbit.
 *
 * Returns the chaser's position relative to the target in the target's rotating frame (radial,
 * along-track, normal), and the inertial relative velocity in those axes. Written to avoid
 * subtracting R from R + x at 1 AU.
 */
function curvilinearRel(c: Hcw, n: number, R: number, t: number, out: StateVector): StateVector {
  const h = hcwAt(c, n, t);
  const rho = R + h.x;
  const g = h.y / R;
  const b = h.z / R;
  const gDot = h.vy / R;
  const bDot = h.vz / R;
  const cb = Math.cos(b);
  const sb = Math.sin(b);
  const cg = Math.cos(g);
  const sg = Math.sin(g);
  // cos b cos g − 1 without cancellation.
  const cbcgM1 = -2 * Math.sin(b / 2) ** 2 * cg - 2 * Math.sin(g / 2) ** 2;
  const A = h.x * cb * cg + R * cbcgM1;
  const B = rho * cb * sg;
  const C = rho * sb;
  const aDot = h.vx * cb * cg - rho * (sb * bDot * cg + cb * sg * gDot);
  const bDotR = h.vx * cb * sg + rho * (-sb * bDot * sg + cb * cg * gDot);
  const cDot = h.vx * sb + rho * cb * bDot;
  out.r.x = A;
  out.r.y = B;
  out.r.z = C;
  out.v.x = aDot - n * B;
  out.v.y = bDotR + n * A;
  out.v.z = cDot;
  return out;
}

/** Target on a circular, inclined orbit of radius R, and the chaser from the HCW start. */
function hcwPair(mu: number, R: number, c: Hcw) {
  const n = Math.sqrt(mu / (R * R * R));
  const inc = 0.4;
  const lan = 1.1;
  const theta0 = 0.7;
  const target = stateFromElements(mu, { p: R, e: 0, i: inc, lan, argp: 0, nu: theta0 });
  // Perifocal basis at θ0: radial, along-track, normal.
  const ur = scaleV(target.r, 1 / R);
  const ut = scaleV(target.v, 1 / Math.hypot(target.v.x, target.v.y, target.v.z));
  const w = crossV(ur, ut);
  // The chaser's inertial state from the curvilinear start.
  const h = hcwAt(c, n, 0);
  const rho = R + h.x;
  const g = h.y / R;
  const b = h.z / R;
  const u = addV(scaleV(ur, Math.cos(g)), scaleV(ut, Math.sin(g)));
  const uPerp = addV(scaleV(ur, -Math.sin(g)), scaleV(ut, Math.cos(g)));
  const dir = addV(scaleV(u, Math.cos(b)), scaleV(w, Math.sin(b)));
  const gDot = n + h.vy / R;
  const bDot = h.vz / R;
  const chaser: StateVector = {
    r: scaleV(dir, rho),
    v: addV(
      scaleV(dir, h.vx),
      addV(
        scaleV(uPerp, rho * Math.cos(b) * gDot),
        scaleV(addV(scaleV(u, -Math.sin(b)), scaleV(w, Math.cos(b))), rho * bDot),
      ),
    ),
  };
  const a: StateVector = { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
  const bb: StateVector = { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
  /** Both propagated by universal variables, subtracted in the parent's frame. */
  const truth: RelativeStateFn = (t, out) => {
    propagateInto(a, mu, target, t);
    propagateInto(bb, mu, chaser, t);
    out.r.x = bb.r.x - a.r.x;
    out.r.y = bb.r.y - a.r.y;
    out.r.z = bb.r.z - a.r.z;
    out.v.x = bb.v.x - a.v.x;
    out.v.y = bb.v.y - a.v.y;
    out.v.z = bb.v.z - a.v.z;
    return out;
  };
  const reference: RelativeStateFn = (t, out) => curvilinearRel(c, n, R, t, out);
  return { n, period: (2 * Math.PI) / n, truth, reference };
}

function scaleV(a: { x: number; y: number; z: number }, s: number) {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}
function addV(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}
function crossV(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

/** 2 km behind and 50 m below, with a small cross-track motion. */
function chaser(vy0: number, vz0: number): Hcw {
  return { x0: -0.05, y0: -2, z0: 0.02, vx0: 0, vy0, vz0 };
}

/**
 * Around a planet: the chaser's along-track rate keeps it on a 50 m by 100 m ellipse around a
 * point 2 km behind (ẏ0 = −2n·x0), less a third of `drift`, the secular rate at which that point
 * then moves forward. The separation then has a minimum on each orbit.
 */
function footballChaser(n: number, drift: number): Hcw {
  return chaser(2 * n * 0.05 - drift / 3, 0.03 * n);
}

function compare(found: Approach[], ref: Approach[], dTol: number, tTol: number) {
  expect(found.length).toBe(ref.length);
  expect(found.length).toBeGreaterThan(0);
  let worstD = 0;
  let worstT = 0;
  for (let k = 0; k < ref.length; k++) {
    worstD = Math.max(worstD, Math.abs(found[k]!.distance - ref[k]!.distance));
    worstT = Math.max(worstT, Math.abs(found[k]!.t - ref[k]!.t));
    expect(found[k]!.speed).toBeCloseTo(ref[k]!.speed, 6);
  }
  expect(worstD).toBeLessThanOrEqual(dTol);
  expect(worstT).toBeLessThanOrEqual(tTol);
  return { worstD, worstT };
}

describe('closestApproaches against HCW (tests 2 and 3)', () => {
  for (const au of [1, 5]) {
    it(`matches HCW to 1 m and 1 s over 20 days at ${au} AU`, () => {
      const R = au * AU_KM;
      const span = 20 * SECONDS_PER_DAY;
      // Over 20 days (a small part of the orbit) the motion is almost a straight line: the
      // chaser closes at 2.3 mm/s and passes the target at about day 10.
      const pair = hcwPair(MU_SUN, R, chaser(2 / (10 * SECONDS_PER_DAY), 0.01 / SECONDS_PER_DAY));
      const s = { t0: 0, t1: span, step: SECONDS_PER_HOUR, xtol: 1e-6 };
      const found = closestApproaches(pair.truth, s);
      const ref = closestApproaches(pair.reference, { ...s, step: 600, xtol: 1e-9 });
      compare(found, ref, 0.001, 1);
      // The separation matches along the whole span too.
      const a: StateVector = { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
      const b: StateVector = { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
      for (let t = 0; t <= span; t += span / 50) {
        const dT = Math.hypot(pair.truth(t, a).r.x, a.r.y, a.r.z);
        const dR = Math.hypot(pair.reference(t, b).r.x, b.r.y, b.r.z);
        expect(Math.abs(dT - dR)).toBeLessThan(0.001);
      }
    });
  }

  it('matches HCW to 0.1 m on each orbit in LEO', () => {
    const R = 6778;
    const n = Math.sqrt(MU_EARTH / R ** 3);
    const period = (2 * Math.PI) / n;
    // Closes by 50 m per orbit, with a minimum on each orbit.
    const pair = hcwPair(MU_EARTH, R, footballChaser(n, 0.05 / period));
    const s = { t0: 0, t1: 5 * period, step: period / 36, xtol: 1e-6 };
    const found = closestApproaches(pair.truth, s);
    const ref = closestApproaches(pair.reference, { ...s, step: period / 360, xtol: 1e-9 });
    expect(found.length).toBeGreaterThanOrEqual(4);
    compare(found, ref, 1e-4, 1);
  });
});

describe('separationIntervals (test 4)', () => {
  it('gives the entry and exit of an HCW pass', () => {
    const R = 6778;
    const n = Math.sqrt(MU_EARTH / R ** 3);
    const period = (2 * Math.PI) / n;
    // Closes by 600 m per orbit from 2 km, so it passes inside 500 m.
    const pair = hcwPair(MU_EARTH, R, footballChaser(n, 0.6 / period));
    const s = { t0: 0, t1: 8 * period, step: period / 36 };
    const minima = closestApproaches(pair.truth, s);
    const range = 0.5;
    const iv = separationIntervals(pair.truth, minima, { ...s, range, speed: 0.002, surface: 0 });
    // The reference crossings of |r| = range on the HCW reference: sampled, then Brent.
    const out: StateVector = { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
    const dRef = (t: number) => Math.hypot(pair.reference(t, out).r.x, out.r.y, out.r.z) - range;
    const dTruth = (t: number) => Math.hypot(pair.truth(t, out).r.x, out.r.y, out.r.z) - range;
    const crossings: number[] = [];
    for (let t = 0; t < s.t1; t += 10) {
      const t2 = Math.min(t + 10, s.t1);
      if (Math.sign(dRef(t)) !== Math.sign(dRef(t2))) crossings.push(brent(dRef, t, t2).x);
    }
    expect(crossings.length).toBeGreaterThanOrEqual(2);
    expect(iv.flatMap((x) => [x.tStart, x.tEnd])).toHaveLength(crossings.length);
    for (let k = 0; k < iv.length; k++) {
      expect(iv[k]!.startsInside).toBe(false);
      for (const [t, tRef] of [
        [iv[k]!.tStart, crossings[2 * k]!],
        [iv[k]!.tEnd, crossings[2 * k + 1]!],
      ] as const) {
        // Exactly on the range on the propagated paths.
        expect(Math.abs(dTruth(t))).toBeLessThan(1e-9);
        // Against HCW: the slow crossing (about 8 cm/s) turns its linearisation error in the
        // distance (under 0.1 m, test 3) into up to a second or so. Check the distance instead.
        const rate = Math.abs(dRef(tRef + 0.5) - dRef(tRef - 0.5));
        expect(Math.abs(t - tRef) * rate).toBeLessThan(1e-4);
      }
    }
  });

  const pass = line([-1, 0.1, 0], [0.001, 0, 0], 0); // inside 0.5 km from t ≈ 510 to 1490
  const enterT = 1000 - Math.sqrt(0.25 - 0.01) / 0.001;
  const exitT = 1000 + Math.sqrt(0.25 - 0.01) / 0.001;

  it('opens an interval at t0 when the window starts inside', () => {
    const minima = closestApproaches(pass.fn, { t0: 700, t1: 3000, step: 50 });
    const iv = separationIntervals(pass.fn, minima, {
      t0: 700,
      t1: 3000,
      range: 0.5,
      speed: 0.002,
      surface: 0,
    });
    expect(iv).toHaveLength(1);
    expect(iv[0]!.tStart).toBe(700);
    expect(iv[0]!.startsInside).toBe(true);
    expect(Math.abs(iv[0]!.tEnd - exitT)).toBeLessThan(1e-5);
  });

  it('measures from the surface, clamped at 0, for a path through the body', () => {
    const minima = closestApproaches(pass.fn, { t0: 0, t1: 3000, step: 50 });
    // A body of radius 0.3 km: the pass goes through it, and is inside 0.5 km of its surface.
    const iv = separationIntervals(pass.fn, minima, {
      t0: 0,
      t1: 3000,
      range: 0.5,
      speed: 0.002,
      surface: 0.3,
    });
    const half = Math.sqrt(0.64 - 0.01) / 0.001;
    expect(iv).toHaveLength(1);
    expect(Math.abs(iv[0]!.tStart - (1000 - half))).toBeLessThan(1e-5);
    expect(Math.abs(iv[0]!.tEnd - (1000 + half))).toBeLessThan(1e-5);
    // Without the surface, the plain range.
    const plain = separationIntervals(pass.fn, minima, {
      t0: 0,
      t1: 3000,
      range: 0.5,
      speed: 0.002,
      surface: 0,
    });
    expect(Math.abs(plain[0]!.tStart - enterT)).toBeLessThan(1e-5);
    expect(Math.abs(plain[0]!.tEnd - exitT)).toBeLessThan(1e-5);
  });

  it('gives no interval for a pass inside the range but too fast', () => {
    const fast = line([-30, 0.1, 0], [0.01, 0, 0], 0);
    const s = { t0: 0, t1: 6000, step: 50 };
    const minima = closestApproaches(fast.fn, s);
    expect(minima).toHaveLength(1);
    expect(
      separationIntervals(fast.fn, minima, { ...s, range: 0.5, speed: 0.002, surface: 0 }),
    ).toEqual([]);
  });

  it('starts where the speed drops below the limit inside the range', () => {
    // Decelerating along x: v = 0.004 − 2e-6·t, so |v| = 0.002 at t = 1000, where x = 0.
    const acc = 2e-6;
    const fn: RelativeStateFn = (t, out) => {
      const vx = 0.004 - acc * t;
      out.r.x = -3 + 0.004 * t - 0.5 * acc * t * t;
      out.r.y = 0.1;
      out.r.z = 0;
      out.v.x = vx;
      out.v.y = 0;
      out.v.z = 0;
      return out;
    };
    // It enters |r| ≤ 0.5 at t ≈ 714 at 2.6 m/s, and would stop at x = 1 at t = 2000.
    const s = { t0: 0, t1: 1900, step: 20 };
    const minima = closestApproaches(fn, s);
    const iv = separationIntervals(fn, minima, { ...s, range: 0.5, speed: 0.002, surface: 0 });
    expect(iv).toHaveLength(1);
    expect(Math.abs(iv[0]!.tStart - 1000)).toBeLessThan(1e-5);
    expect(iv[0]!.startsInside).toBe(false);
    // It ends when the separation leaves the range: x = sqrt(0.25 − 0.01), before the stop.
    const xExit = Math.sqrt(0.24);
    const tExit = (0.004 - Math.sqrt(0.004 ** 2 - 2 * acc * (xExit + 3))) / acc;
    expect(Math.abs(iv[0]!.tEnd - tExit)).toBeLessThan(1e-5);
  });
});

describe('bandsOverlap and the sieve (test 5)', () => {
  it('tests the gap between two bands against the margin', () => {
    expect(bandsOverlap([6700, 6800], [6750, 7000], 0)).toBe(true);
    expect(bandsOverlap([6700, 6800], [6800.4, 7000], 0.5)).toBe(true);
    expect(bandsOverlap([6700, 6800], [6800.6, 7000], 0.5)).toBe(false);
    expect(bandsOverlap([6900, 7000], [6000, 6899.6], 0.5)).toBe(true);
    expect(bandsOverlap([6900, 7000], [6000, 6899], 0.5)).toBe(false);
    expect(bandsOverlap([6000, 9000], [7000, 7001], 0)).toBe(true);
  });

  it('misses no minimum at 36 samples per orbit on an eccentric orbit (e = 0.7)', () => {
    const mu = MU_EARTH;
    const rp = 7000;
    const e = 0.7;
    const p = rp * (1 + e);
    const a0 = stateFromElements(mu, { p, e, i: 0.3, lan: 0.5, argp: 1, nu: 2.5 });
    // A neighbour with slightly different elements, so the separation varies on each orbit.
    const b0 = stateFromElements(mu, {
      p: p * 1.000_01,
      e: 0.700_02,
      i: 0.3001,
      lan: 0.5,
      argp: 1.0002,
      nu: 2.5004,
    });
    const sa: StateVector = { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
    const sb: StateVector = { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
    const fn: RelativeStateFn = (t, out) => {
      propagateInto(sa, mu, a0, t);
      propagateInto(sb, mu, b0, t);
      out.r.x = sb.r.x - sa.r.x;
      out.r.y = sb.r.y - sa.r.y;
      out.r.z = sb.r.z - sa.r.z;
      out.v.x = sb.v.x - sa.v.x;
      out.v.y = sb.v.y - sa.v.y;
      out.v.z = sb.v.z - sa.v.z;
      return out;
    };
    const P = 2 * Math.PI * Math.sqrt((p / (1 - e * e)) ** 3 / mu);
    const coarse = closestApproaches(fn, { t0: 0, t1: 10 * P, step: P / 36 });
    const fine = closestApproaches(fn, { t0: 0, t1: 10 * P, step: P / 3600 });
    expect(fine.length).toBeGreaterThanOrEqual(10);
    expect(coarse.length).toBe(fine.length);
    for (let k = 0; k < fine.length; k++) {
      expect(Math.abs(coarse[k]!.t - fine[k]!.t)).toBeLessThan(1e-4);
      expect(Math.abs(coarse[k]!.distance - fine[k]!.distance)).toBeLessThan(1e-9);
    }
  });
});
