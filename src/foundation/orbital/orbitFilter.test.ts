import { describe, expect, it } from 'vitest';
import { createRng, range } from '../math/rng';
import { arcMayReachBelt, beltOf, orbitEllipse, orbitHyperbolaArc } from './approach';
import { stateFromElements, type StateVector } from './elements';
import { propagateInto } from './propagate';

const MU = 398_600.4418;
const LIMIT = 0.5;

function ellipseAt(r: number, e: number, i: number, lan: number, argp: number, nu = 0) {
  const s = stateFromElements(MU, { p: r * (1 + e), e, i, lan, argp, nu });
  return { s, o: orbitEllipse(MU, s)! };
}

describe('the conic arcs of the belt filter (S10-20 in planning/archive/sprint-10.md)', () => {
  it('has the shape of the orbit: periapsis and apoapsis distances', () => {
    const { o } = ellipseAt(7000, 0.2, 0.3, 1, 2);
    expect(o.a).toBeCloseTo(7000 / 0.8, 6);
    expect(o.e).toBeCloseTo(0.2, 12);
    expect(orbitEllipse(MU, { r: { x: 7000, y: 0, z: 0 }, v: { x: 0, y: 20, z: 0 } })).toBeNull();
  });

  it('handles a hyperbola arc: a belt through a point it flies by is reached, one beyond it not', () => {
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
      // A circular belt through a point flown through, in another plane.
      const p = propagateInto(tmp(), MU, start, range(rng, 0, tEnd)).r;
      const rMag = Math.hypot(p.x, p.y, p.z);
      const axis = { x: range(rng, -1, 1), y: range(rng, -1, 1), z: range(rng, -1, 1) };
      const an = Math.hypot(axis.x, axis.y, axis.z);
      const normal = { x: axis.x / an, y: axis.y / an, z: axis.z / an };
      const h = Math.abs(p.x * normal.x + p.y * normal.y + p.z * normal.z);
      const belt = { rMin: rMag, rMax: rMag, normal, halfHeight: h };
      expect(arcMayReachBelt(arc, belt, LIMIT), `case ${k}`).toBe(true);
      // Beyond the end of the arc.
      const rEnd = Math.hypot(end.r.x, end.r.y, end.r.z);
      expect(arcMayReachBelt(arc, beltOf(rEnd + 100, 0, Math.PI / 2, normal), LIMIT)).toBe(false);
    }
  });
});
