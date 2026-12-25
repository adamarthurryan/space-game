import { describe, expect, it } from 'vitest';
import { createRng, range } from '../math/rng';
import { stateFromElements, type StateVector } from './elements';
import { ellipticPropagator, propagateInto } from './propagate';

const MU = 398_600.4418;
const blank = (): StateVector => ({ r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } });

describe('ellipticPropagator (S10-20 in planning/archive/sprint-10.md)', () => {
  it('agrees with propagateInto to rounding, for any e < 1 and dt of either sign', () => {
    const rng = createRng('stepper');
    for (let k = 0; k < 300; k++) {
      const e = k % 3 === 0 ? range(rng, 0, 1e-6) : range(rng, 0, 0.99);
      const rp = range(rng, 6600, 50_000);
      const s0 = stateFromElements(MU, {
        p: rp * (1 + e),
        e,
        i: range(rng, 0, Math.PI),
        lan: range(rng, 0, 2 * Math.PI),
        argp: range(rng, 0, 2 * Math.PI),
        nu: range(rng, -Math.PI, Math.PI),
      });
      const f = ellipticPropagator(MU, s0)!;
      const a = rp / (1 - e);
      const period = 2 * Math.PI * Math.sqrt(a ** 3 / MU);
      for (const dt of [0, 1, -50, period / 3, -period * 2.7, period * 1234.56]) {
        const x = propagateInto(blank(), MU, s0, dt);
        const y = f(dt, blank());
        const scale = Math.hypot(x.r.x, x.r.y, x.r.z);
        const vs = Math.hypot(x.v.x, x.v.y, x.v.z);
        expect(Math.hypot(x.r.x - y.r.x, x.r.y - y.r.y, x.r.z - y.r.z) / scale).toBeLessThan(1e-11);
        expect(Math.hypot(x.v.x - y.v.x, x.v.y - y.v.y, x.v.z - y.v.z) / vs).toBeLessThan(1e-10);
      }
    }
  });

  it('is a pure function of dt, and null for an open orbit', () => {
    const s0 = stateFromElements(MU, { p: 9000, e: 0.3, i: 0.4, lan: 1, argp: 2, nu: 0.5 });
    const f = ellipticPropagator(MU, s0)!;
    const a = f(1234.5, blank());
    f(-99_999, blank());
    expect(f(1234.5, blank())).toEqual(a);
    const hyper = stateFromElements(MU, { p: 20_000, e: 1.5, i: 0, lan: 0, argp: 0, nu: 0 });
    expect(ellipticPropagator(MU, hyper)).toBeNull();
  });
});
