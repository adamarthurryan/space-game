import { describe, expect, it } from 'vitest';
import { G0 } from '../math/units';
import { dot, norm, normalize, sub, vec3, type Vec3 } from '../math/vec3';
import { stateFromElements, type ConicElements, type StateVector } from './elements';
import {
  dormandPrince,
  hermite5,
  type Derivative,
  type IntegrateEvent,
  type IntegrateOptions,
  type IntegrateResult,
  type IntegrateStep,
} from './integrate';
import { propagate } from './propagate';
import { timeToRadius } from './soi';

const MU_EARTH = 398_600.4418;
const DEG = Math.PI / 180;

const NO_STEP_CAP: IntegrateOptions = { maxStep: () => Infinity };

function twoBody(mu: number): Derivative {
  return (_t, y, dy) => {
    const r2 = y[0]! * y[0]! + y[1]! * y[1]! + y[2]! * y[2]!;
    const k = -mu / (r2 * Math.sqrt(r2));
    dy[0] = y[3]!;
    dy[1] = y[4]!;
    dy[2] = y[5]!;
    dy[3] = k * y[0]!;
    dy[4] = k * y[1]!;
    dy[5] = k * y[2]!;
  };
}

interface Thrust {
  /** N, kg at t0, kg/s, unit direction. */
  force: number;
  m0: number;
  mdot: number;
  dir: Vec3;
  t0: number;
}

/** Two-body gravity plus constant thrust along a fixed inertial direction, mass falling linearly. */
function thrusting(mu: number, th: Thrust): Derivative {
  return (t, y, dy) => {
    const r2 = y[0]! * y[0]! + y[1]! * y[1]! + y[2]! * y[2]!;
    const k = mu === 0 ? 0 : -mu / (r2 * Math.sqrt(r2));
    const a = th.force / (th.m0 - th.mdot * (t - th.t0)) / 1000; // km/s²
    dy[0] = y[3]!;
    dy[1] = y[4]!;
    dy[2] = y[5]!;
    dy[3] = k * y[0]! + a * th.dir.x;
    dy[4] = k * y[1]! + a * th.dir.y;
    dy[5] = k * y[2]! + a * th.dir.z;
  };
}

const pack = (s: StateVector) => Float64Array.of(s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z);
const posOf = (y: Float64Array, i = 0): Vec3 => vec3(y[i]!, y[i + 1]!, y[i + 2]!);
const velOf = (y: Float64Array): Vec3 => vec3(y[3]!, y[4]!, y[5]!);

/** The stop step. */
const last = (res: IntegrateResult): IntegrateStep => res.steps[res.steps.length - 1]!;

function elements(rp: number, e: number, i: number, nu = 0): ConicElements {
  return { p: rp * (1 + e), e, i: i * DEG, lan: 40 * DEG, argp: 70 * DEG, nu };
}

describe('dormandPrince: two-body coasting', () => {
  const cases: { name: string; el: ConicElements; dt: number; maxError: number }[] = [
    {
      name: 'LEO',
      el: elements(6_778, 0.001, 51.6),
      dt: 2 * Math.PI * Math.sqrt(6_785 ** 3 / MU_EARTH),
      maxError: 1e-4,
    },
    // Molniya: a = 26 600 km, e = 0.74, one period.
    { name: 'Molniya', el: elements(26_600 * 0.26, 0.74, 63.4), dt: 43_082, maxError: 1e-3 },
    // A hyperbola from 1 h before periapsis, for a day.
    { name: 'hyperbola', el: elements(7_000, 1.5, 20, -1.2), dt: 86_400, maxError: 1e-4 },
  ];
  for (const { name, el, dt, maxError } of cases) {
    it(`${name} agrees with propagate`, () => {
      const s0 = stateFromElements(MU_EARTH, el);
      const res = dormandPrince(twoBody(MU_EARTH), 0, pack(s0), dt, [], NO_STEP_CAP);
      expect(res.event).toBeNull();
      expect(res.tEnd).toBe(dt);
      // Every accepted step, not just the last.
      let worst = 0;
      for (const st of res.steps) {
        const ref = propagate(MU_EARTH, s0, st.t);
        worst = Math.max(worst, norm(sub(posOf(st.y), ref.r)));
      }
      // S11-8's tolerances bound the local error (1e-6 km a step), not the global one: measured
      // 1.3e-5 km (LEO), 7.1e-4 km (Molniya) and 4.8e-5 km (hyperbola). See S11-29.
      expect(worst).toBeLessThan(maxError);
    });
  }
});

describe('dormandPrince: thrust in free space', () => {
  it('matches the rocket equation in closed form', () => {
    const isp = 380;
    const ve = isp * G0; // km/s
    const force = 2.7e6;
    const mdot = force / (ve * 1000);
    const m0 = 1.69e6;
    const dir = normalize(vec3(1, 2, -0.5));
    const r0 = vec3(7_000, -3_000, 1_000);
    const v0 = vec3(1, 2, 3);
    const T = 1_800;
    const res = dormandPrince(
      thrusting(0, { force, m0, mdot, dir, t0: 0 }),
      0,
      Float64Array.of(r0.x, r0.y, r0.z, v0.x, v0.y, v0.z),
      T,
      [],
      NO_STEP_CAP,
    );
    const m1 = m0 - mdot * T;
    const dv = ve * Math.log(m0 / m1);
    const ds = ve * (T - (m1 / mdot) * Math.log(m0 / m1));
    const end = last(res).y;
    const vRef = vec3(v0.x + dv * dir.x, v0.y + dv * dir.y, v0.z + dv * dir.z);
    const rRef = vec3(
      r0.x + v0.x * T + ds * dir.x,
      r0.y + v0.y * T + ds * dir.y,
      r0.z + v0.z * T + ds * dir.z,
    );
    expect(norm(sub(velOf(end), vRef)) / norm(vRef)).toBeLessThan(1e-9);
    expect(norm(sub(posOf(end), rRef)) / norm(rRef)).toBeLessThan(1e-9);
  });
});

describe('dormandPrince: events', () => {
  // Molniya from periapsis: crosses r = 20 000 km outbound, then inbound.
  const s0 = stateFromElements(MU_EARTH, elements(26_600 * 0.26, 0.74, 63.4));
  const R = 20_000;
  const tOut = timeToRadius(MU_EARTH, s0, R, 'outbound')!;
  const tIn = timeToRadius(MU_EARTH, s0, R, 'inbound')!;
  const radius = (dir: 1 | -1 | 0, notBefore?: number): IntegrateEvent => ({
    id: 'radius',
    g: (_t, y) => Math.hypot(y[0]!, y[1]!, y[2]!) - R,
    direction: dir,
    ...(notBefore === undefined ? {} : { notBefore }),
  });
  const run = (events: IntegrateEvent[]) =>
    dormandPrince(twoBody(MU_EARTH), 0, pack(s0), 45_000, events, NO_STEP_CAP);

  /** How far the stop time is from the integrated path's own crossing: |g| / |ġ|, s. */
  const offPath = (res: IntegrateResult) => {
    const y = last(res).y;
    const r = norm(posOf(y));
    return Math.abs(r - R) / Math.abs(dot(posOf(y), velOf(y)) / r);
  };

  it('finds a radius crossing to 1e-6 s', () => {
    const res = run([radius(0)]);
    expect(res.event).toBe('radius');
    expect(last(res).t).toBe(res.tEnd);
    expect(offPath(res)).toBeLessThan(1e-6);
    // Against Kepler: the integration error, under 1e-6 s at the first crossing (measured 9e-7).
    expect(Math.abs(res.tEnd - tOut)).toBeLessThan(1e-6);
  });

  it('filters by direction', () => {
    expect(run([radius(1)]).tEnd).toBe(run([radius(0)]).tEnd);
    const falling = run([radius(-1)]);
    expect(falling.event).toBe('radius');
    expect(offPath(falling)).toBeLessThan(1e-6);
    // 8 h of coasting later the integration error is 7e-5 s.
    expect(Math.abs(falling.tEnd - tIn)).toBeLessThan(2e-4);
  });

  it('ignores crossings before notBefore', () => {
    const res = run([radius(0, tOut + 1)]);
    expect(res.tEnd).toBe(run([radius(-1)]).tEnd);
    // A window opening after every crossing: runs to t1.
    expect(run([radius(0, tIn + 1)]).event).toBeNull();
    // A window opening inside the step that crosses: still found.
    const inStep = run([radius(0, tOut - 1e-3)]);
    expect(Math.abs(inStep.tEnd - run([radius(0)]).tEnd)).toBeLessThan(1e-9);
  });

  it('reports ties in the order of the events', () => {
    const res = run([
      { ...radius(0), id: 'first' },
      { ...radius(0), id: 'second' },
    ]);
    expect(res.event).toBe('first');
  });

  it('does not step over a moving sphere grazed at 2% of its radius', () => {
    // Free space: the ship flies straight along x at 5 km/s; a sphere of radius 1 000 km moves
    // along y at 3 km/s and is grazed with its centre 980 km off the ship's line.
    const Rc = 1_000;
    const shipV = vec3(5, 0, 0);
    const centre = (t: number) => vec3(500_000, -300_000 + 3 * t, 980);
    const vRelMax = Math.hypot(5, 3);
    const g = (t: number, y: Float64Array) => norm(sub(posOf(y), centre(t))) - Rc;
    const entry: IntegrateEvent = { id: 'entry', g, direction: -1 };
    const y0 = Float64Array.of(0, 0, 0, shipV.x, shipV.y, shipV.z);
    const free: Derivative = (_t, y, dy) => {
      dy[0] = y[3]!;
      dy[1] = y[4]!;
      dy[2] = y[5]!;
      dy[3] = dy[4] = dy[5] = 0;
    };
    // Unbounded steps grow ×5 each time and jump the sphere.
    expect(dormandPrince(free, 0, y0, 200_000, [entry], NO_STEP_CAP).event).toBeNull();
    // Decision 97's bound with its floor (S11-9).
    const bounded = dormandPrince(free, 0, y0, 200_000, [entry], {
      maxStep: (t, y) => Math.max(g(t, y) / vRelMax, Rc / (100 * vRelMax)),
    });
    expect(bounded.event).toBe('entry');
    // Analytic: |d0 + w t| = Rc with d0 the relative position at 0 and w the relative velocity.
    const d0 = sub(vec3(0, 0, 0), centre(0));
    const w = vec3(5, -3, 0);
    const a = w.x * w.x + w.y * w.y;
    const b = 2 * (d0.x * w.x + d0.y * w.y);
    const c = d0.x * d0.x + d0.y * d0.y + d0.z * d0.z - Rc * Rc;
    const tEntry = (-b - Math.sqrt(b * b - 4 * a * c)) / (2 * a);
    expect(Math.abs(bounded.tEnd - tEntry)).toBeLessThan(1e-6);
  });
});

describe('hermite5', () => {
  it('is exact for a quintic', () => {
    const p = (t: number) => 1 + 2 * t - t ** 2 + 0.5 * t ** 3 - 0.2 * t ** 4 + 0.03 * t ** 5;
    const dp = (t: number) => 2 - 2 * t + 1.5 * t ** 2 - 0.8 * t ** 3 + 0.15 * t ** 4;
    const ddp = (t: number) => -2 + 3 * t - 2.4 * t ** 2 + 0.6 * t ** 3;
    const v = (f: (t: number) => number, t: number) => vec3(f(t), 2 * f(t), -f(t));
    const out: StateVector = { r: vec3(0, 0, 0), v: vec3(0, 0, 0) };
    for (const t of [1.2, 1.9, 2.5, 3.4]) {
      hermite5(
        1.2,
        v(p, 1.2),
        v(dp, 1.2),
        v(ddp, 1.2),
        3.4,
        v(p, 3.4),
        v(dp, 3.4),
        v(ddp, 3.4),
        t,
        out,
      );
      expect(out.r.x).toBeCloseTo(p(t), 12);
      expect(out.r.z).toBeCloseTo(-p(t), 12);
      expect(out.v.y).toBeCloseTo(2 * dp(t), 12);
    }
  });

  it('agrees with re-integration within 1 m on a 30-min tanker burn', () => {
    // A tanker-like burn (S11-26): 2.7 MN, 1 690 t, Isp 380 s, prograde from a 400 km orbit.
    const isp = 380;
    const force = 2.7e6;
    const mdot = force / (isp * G0 * 1000);
    const s0 = stateFromElements(MU_EARTH, elements(6_778, 0, 28.5));
    const dir = normalize(s0.v);
    const f = thrusting(MU_EARTH, { force, m0: 1.69e6, mdot, dir, t0: 0 });
    const T = 1_800;
    const opts: IntegrateOptions = { maxStep: () => T / 16 };
    const res = dormandPrince(f, 0, pack(s0), T, [], opts);
    let worstR = 0;
    let worstV = 0;
    const out: StateVector = { r: vec3(0, 0, 0), v: vec3(0, 0, 0) };
    for (let i = 0; i + 1 < res.steps.length; i++) {
      const a = res.steps[i]!;
      const b = res.steps[i + 1]!;
      for (const frac of [0.25, 0.5, 0.75]) {
        const t = a.t + frac * (b.t - a.t);
        hermite5(
          a.t,
          posOf(a.y),
          posOf(a.y, 3),
          posOf(a.dy, 3),
          b.t,
          posOf(b.y),
          posOf(b.y, 3),
          posOf(b.dy, 3),
          t,
          out,
        );
        const re = dormandPrince(f, 0, pack(s0), t, [], opts);
        const y = last(re).y;
        worstR = Math.max(worstR, norm(sub(out.r, posOf(y))));
        worstV = Math.max(worstV, norm(sub(out.v, velOf(y))));
      }
    }
    // Measured: 51 steps, 1.0e-7 km and 9e-9 km/s at worst.
    expect(worstR).toBeLessThan(1e-3);
    expect(worstV).toBeLessThan(1e-6);
  });
});

describe('dormandPrince: determinism', () => {
  it('gives identical numbers on two runs', () => {
    const s0 = stateFromElements(MU_EARTH, elements(6_778, 0.01, 51.6));
    const f = thrusting(MU_EARTH, {
      force: 2.7e6,
      m0: 1.69e6,
      mdot: 724,
      dir: normalize(s0.v),
      t0: 0,
    });
    const events: IntegrateEvent[] = [
      { id: 'radius', g: (_t, y) => Math.hypot(y[0]!, y[1]!, y[2]!) - 9_000, direction: 1 },
    ];
    const opts: IntegrateOptions = { maxStep: () => 120 };
    const a = dormandPrince(f, 0, pack(s0), 1_800, events, opts);
    const b = dormandPrince(f, 0, pack(s0), 1_800, events, opts);
    expect(a.event).toBe('radius');
    expect(b.steps.length).toBe(a.steps.length);
    a.steps.forEach((sa, i) => {
      const sb = b.steps[i]!;
      expect(Object.is(sa.t, sb.t)).toBe(true);
      for (let j = 0; j < 6; j++) {
        expect(Object.is(sa.y[j], sb.y[j])).toBe(true);
        expect(Object.is(sa.dy[j], sb.dy[j])).toBe(true);
      }
    });
  });
});

describe('dormandPrince: guards', () => {
  const s0 = stateFromElements(MU_EARTH, elements(6_778, 0, 0));
  it('throws past maxSteps', () => {
    expect(() =>
      dormandPrince(twoBody(MU_EARTH), 0, pack(s0), 1_000, [], { maxStep: () => 10, maxSteps: 50 }),
    ).toThrow(RangeError);
  });
  it('returns the start alone for an empty span', () => {
    const res = dormandPrince(twoBody(MU_EARTH), 5, pack(s0), 5, [], NO_STEP_CAP);
    expect(res.steps).toHaveLength(1);
    expect(res.tEnd).toBe(5);
  });
});
