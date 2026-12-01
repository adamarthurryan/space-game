import { describe, expect, it } from 'vitest';
import { createRng, range } from '../math/rng';
import { orbitEllipse, orbitHyperbolaArc, orbitsMayMeet } from './approach';
import { stateFromElements, type StateVector } from './elements';
import { propagateInto } from './propagate';

const MU = 398_600.4418;
const LIMIT = 0.5;

function ellipseAt(r: number, e: number, i: number, lan: number, argp: number, nu = 0) {
  const s = stateFromElements(MU, { p: r * (1 + e), e, i, lan, argp, nu });
  return { s, o: orbitEllipse(MU, s)! };
}

/** The closest of `n` samples of each orbit (an upper bound on the true minimum). */
function sampledMin(s1: StateVector, s2: StateVector, n = 1500): number {
  const pts = (s: StateVector) => {
    const a =
      1 / (2 / Math.hypot(s.r.x, s.r.y, s.r.z) - (s.v.x ** 2 + s.v.y ** 2 + s.v.z ** 2) / MU);
    const period = 2 * Math.PI * Math.sqrt(a ** 3 / MU);
    const out: number[] = [];
    const tmp: StateVector = { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
    for (let k = 0; k < n; k++) {
      propagateInto(tmp, MU, s, (k * period) / n);
      out.push(tmp.r.x, tmp.r.y, tmp.r.z);
    }
    return out;
  };
  const a = pts(s1);
  const b = pts(s2);
  let best = Infinity;
  for (let i = 0; i < a.length; i += 3) {
    for (let j = 0; j < b.length; j += 3) {
      const d = Math.hypot(a[i]! - b[j]!, a[i + 1]! - b[j + 1]!, a[i + 2]! - b[j + 2]!);
      if (d < best) best = d;
    }
  }
  return best;
}

describe('the orbit filter (S10-20 in planning/sprint-10.md)', () => {
  it('has the shape of the orbit: periapsis and apoapsis distances', () => {
    const { o } = ellipseAt(7000, 0.2, 0.3, 1, 2);
    expect(o.a).toBeCloseTo(7000 / 0.8, 6);
    expect(o.e).toBeCloseTo(0.2, 12);
    expect(orbitEllipse(MU, { r: { x: 7000, y: 0, z: 0 }, v: { x: 0, y: 20, z: 0 } })).toBeNull();
  });

  it('lets through the same orbit, and orbits that cross or pass within the limit', () => {
    const rng = createRng('orbit-filter');
    for (let k = 0; k < 200; k++) {
      // Two orbits through one point p, with different velocities there; the second moved off
      // by up to the limit.
      const base = ellipseAt(
        range(rng, 6800, 45_000),
        range(rng, 0, 0.7),
        range(rng, 0, Math.PI),
        range(rng, 0, 2 * Math.PI),
        range(rng, 0, 2 * Math.PI),
        range(rng, 0, 2 * Math.PI),
      );
      const p = base.s.r;
      const vc = Math.sqrt(MU / Math.hypot(p.x, p.y, p.z));
      const v = {
        x: base.s.v.x + range(rng, -0.3, 0.3) * vc,
        y: base.s.v.y + range(rng, -0.3, 0.3) * vc,
        z: base.s.v.z + range(rng, -0.3, 0.3) * vc,
      };
      const off = range(rng, 0, LIMIT * 0.99);
      const other = orbitEllipse(MU, { r: { x: p.x + off, y: p.y, z: p.z }, v });
      if (!other) continue;
      expect(orbitsMayMeet(base.o, base.o, LIMIT)).toBe(true);
      expect(orbitsMayMeet(base.o, other, LIMIT), `case ${k}`).toBe(true);
      expect(orbitsMayMeet(other, base.o, LIMIT), `case ${k}`).toBe(true);
    }
  });

  it('cuts coplanar circles 10 km apart, not 0.3 km apart', () => {
    const a = ellipseAt(7000, 0, 0.5, 1, 0).o;
    const b = ellipseAt(7010, 0, 0.5, 1, 0).o;
    const c = ellipseAt(7000.3, 0, 0.5, 1, 0).o;
    expect(orbitsMayMeet(a, b, LIMIT)).toBe(false);
    expect(orbitsMayMeet(a, c, LIMIT)).toBe(true);
  });

  it('never cuts a pair whose sampled distance is within the limit, and cuts most random LEO–GEO pairs', () => {
    const rng = createRng('orbit-filter-random');
    let cut = 0;
    const n = 60;
    for (let k = 0; k < n; k++) {
      const make = () =>
        ellipseAt(
          6378 + Math.exp(range(rng, Math.log(300), Math.log(35_786))),
          range(rng, 0, 0.05),
          range(rng, 0, 1.7),
          range(rng, 0, 2 * Math.PI),
          range(rng, 0, 2 * Math.PI),
        );
      const x = make();
      const y = make();
      const meet = orbitsMayMeet(x.o, y.o, LIMIT);
      if (!meet) {
        cut++;
        expect(sampledMin(x.s, y.s, 400)).toBeGreaterThan(LIMIT);
      }
    }
    expect(cut / n).toBeGreaterThan(0.9);
  });

  it('handles a hyperbola arc: a circle through a point it flies by meets it, one beyond it not', () => {
    const rng = createRng('orbit-filter-hyperbola');
    const tmp = (): StateVector => ({ r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } });
    for (let k = 0; k < 100; k++) {
      const rp = range(rng, 6600, 8000);
      const e = range(rng, 1.05, 3);
      const start = stateFromElements(MU, {
        p: rp * (1 + e),
        e,
        i: range(rng, 0, Math.PI),
        lan: range(rng, 0, 2 * Math.PI),
        argp: range(rng, 0, 2 * Math.PI),
        nu: 0,
      });
      const tEnd = range(rng, 3600, 3 * 86_400);
      const end = propagateInto(tmp(), MU, start, tEnd);
      const arc = orbitHyperbolaArc(MU, start, end)!;
      expect(arc.lo).toBeCloseTo(0, 9);
      // A point flown through, and a circular orbit through it in another plane.
      const p = propagateInto(tmp(), MU, start, range(rng, 0, tEnd)).r;
      const rMag = Math.hypot(p.x, p.y, p.z);
      const axis = { x: range(rng, -1, 1), y: range(rng, -1, 1), z: range(rng, -1, 1) };
      const t = {
        x: axis.y * p.z - axis.z * p.y,
        y: axis.z * p.x - axis.x * p.z,
        z: axis.x * p.y - axis.y * p.x,
      };
      const tn = Math.hypot(t.x, t.y, t.z);
      const vc = Math.sqrt(MU / rMag);
      const circle = orbitEllipse(MU, {
        r: p,
        v: { x: (t.x / tn) * vc, y: (t.y / tn) * vc, z: (t.z / tn) * vc },
      })!;
      expect(orbitsMayMeet(arc, circle, LIMIT), `case ${k}`).toBe(true);
      expect(orbitsMayMeet(circle, arc, LIMIT), `case ${k}`).toBe(true);
      // Beyond the end of the arc.
      const rEnd = Math.hypot(end.r.x, end.r.y, end.r.z);
      const far = ellipseAt(rEnd + 100, 0, range(rng, 0, Math.PI), range(rng, 0, 6), 0).o;
      expect(orbitsMayMeet(arc, far, LIMIT)).toBe(false);
    }
  });
});
