import { describe, expect, it } from 'vitest';
import { createRng, int, range } from '../math/rng';
import { cross, norm, sub, type Vec3 } from '../math/vec3';
import { lambert, lambertInto, lambertMinTof } from './lambert';
import { propagate } from './propagate';

const MU = 398_600; // Curtis' value
const close = (a: Vec3, b: Vec3, tol: number) => {
  expect(a.x).toBeCloseTo(b.x, tol);
  expect(a.y).toBeCloseTo(b.y, tol);
  expect(a.z).toBeCloseTo(b.z, tol);
};

// The book values were written from memory (as open question 7): self-consistency below doesn't
// depend on them.
describe('textbook cases', () => {
  it('Curtis, Example 5.2', () => {
    const [s] = lambert(MU, { x: 5000, y: 10000, z: 2100 }, { x: -14600, y: 2500, z: 7000 }, 3600);
    close(s!.v1, { x: -5.9925, y: 1.9254, z: 3.2456 }, 3);
    close(s!.v2, { x: -3.3125, y: -4.1966, z: -0.38529 }, 3);
  });

  it('Vallado, Example 7-5 (short way, 76 min)', () => {
    const [s] = lambert(
      398_600.4418,
      { x: 15_945.34, y: 0, z: 0 },
      { x: 12_214.838_99, y: 10_249.467_31, z: 0 },
      76 * 60,
    );
    close(s!.v1, { x: 2.058913, y: 2.915965, z: 0 }, 4);
    close(s!.v2, { x: -3.451565, y: 0.910315, z: 0 }, 4);
  });
});

describe('self-consistency', () => {
  it('propagating v1 for tof reaches r2, for 1000 seeded cases with M = 0 to 2', () => {
    const rng = createRng('lambert');
    let checked = 0;
    for (let k = 0; k < 1000; k++) {
      const r1n = range(rng, 6600, 60_000);
      const r2n = range(rng, 6600, 60_000);
      const theta = range(rng, 5, 355) * (Math.PI / 180);
      const tilt = range(rng, -0.5, 0.5);
      const r1 = { x: r1n, y: 0, z: 0 };
      const r2 = {
        x: r2n * Math.cos(theta),
        y: r2n * Math.sin(theta) * Math.cos(tilt),
        z: r2n * Math.sin(theta) * Math.sin(tilt),
      };
      const P = 2 * Math.PI * Math.sqrt(((r1n + r2n) / 2) ** 3 / MU);
      const tof = range(rng, 0.05, 3.5) * P;
      const sols = lambert(MU, r1, r2, tof, { maxRevs: int(rng, 0, 2) });
      expect(sols.length).toBeGreaterThan(0);
      for (const s of sols) {
        const end = propagate(MU, { r: r1, v: s.v1 }, tof);
        expect(norm(sub(end.r, r2)) / r2n).toBeLessThan(1e-6);
        expect(norm(sub(end.v, s.v2)) / norm(s.v2)).toBeLessThan(1e-6);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it('hyperbolic arcs (a short tof) are solved too', () => {
    const r1 = { x: 7000, y: 0, z: 0 };
    const r2 = { x: 0, y: 200_000, z: 0 };
    const [s] = lambert(MU, r1, r2, 3 * 3600);
    const energy = norm(s!.v1) ** 2 / 2 - MU / 7000;
    expect(energy).toBeGreaterThan(0);
    expect(norm(sub(propagate(MU, { r: r1, v: s!.v1 }, 3 * 3600).r, r2))).toBeLessThan(1e-3);
  });
});

describe('geometry', () => {
  it('a near-Hohmann geometry gives the Hohmann departure speed', () => {
    const r1 = 7000;
    const r2 = 42_000;
    const a = (r1 + r2) / 2;
    const tof = Math.PI * Math.sqrt(a ** 3 / MU);
    const eps = 1e-3;
    const [s] = lambert(
      MU,
      { x: r1, y: 0, z: 0 },
      { x: -r2 * Math.cos(eps), y: r2 * Math.sin(eps), z: 0 },
      tof,
    );
    const vHohmann = Math.sqrt(MU * (2 / r1 - 1 / a));
    expect(norm(s!.v1)).toBeCloseTo(vHohmann, 2);
  });

  it('a transfer angle of exactly 0 or π has no solution', () => {
    expect(lambert(MU, { x: 7000, y: 0, z: 0 }, { x: -9000, y: 0, z: 0 }, 5000)).toEqual([]);
    expect(lambert(MU, { x: 7000, y: 0, z: 0 }, { x: 9000, y: 0, z: 0 }, 5000)).toEqual([]);
    expect(lambert(MU, { x: 7000, y: 0, z: 0 }, { x: 0, y: 9000, z: 0 }, 0)).toEqual([]);
  });

  it('the minimum time of flight for M = 1 and 2 bounds the multi-revolution solutions', () => {
    const r1 = { x: 7000, y: 0, z: 0 };
    const r2 = { x: 0, y: 12_000, z: 0 };
    for (const M of [1, 2]) {
      const tMin = lambertMinTof(MU, r1, r2, M);
      expect(Number.isFinite(tMin)).toBe(true);
      const below = lambert(MU, r1, r2, tMin * 0.98, { maxRevs: M }).filter((s) => s.revs === M);
      expect(below).toEqual([]);
      const above = lambert(MU, r1, r2, tMin * 1.02, { maxRevs: M }).filter((s) => s.revs === M);
      expect(above.map((s) => s.branch).sort()).toEqual(['left', 'right']);
      expect(norm(sub(above[0]!.v1, above[1]!.v1))).toBeGreaterThan(1e-6);
    }
    expect(lambertMinTof(MU, r1, r2, 0)).toBe(0);
  });

  it('prograde follows the reference normal, and retrograde flips it', () => {
    const r1 = { x: 7000, y: 0, z: 0 };
    const r2 = { x: 0, y: 9000, z: 100 };
    const z = { x: 0, y: 0, z: 1 };
    const [pro] = lambert(MU, r1, r2, 4000, { normal: z });
    const [retro] = lambert(MU, r1, r2, 4000, { normal: z, retrograde: true });
    expect(cross(r1, pro!.v1).z).toBeGreaterThan(0);
    expect(cross(r1, retro!.v1).z).toBeLessThan(0);
    const [down] = lambert(MU, r1, r2, 4000, { normal: { x: 0, y: 0, z: -1 } });
    expect(cross(r1, down!.v1).z).toBeLessThan(0);
  });

  it('is deterministic, and lambertInto agrees exactly', () => {
    const r1 = { x: 5000, y: 10000, z: 2100 };
    const r2 = { x: -14600, y: 2500, z: 7000 };
    const a = lambert(MU, r1, r2, 3600);
    const b = lambert(MU, r1, r2, 3600);
    expect(a).toEqual(b);
    const v1 = { x: 0, y: 0, z: 0 };
    const v2 = { x: 0, y: 0, z: 0 };
    expect(lambertInto(MU, r1, r2, 3600, { x: 0, y: 0, z: 1 }, v1, v2)).toBe(true);
    expect(v1).toEqual(a[0]!.v1);
    expect(v2).toEqual(a[0]!.v2);
  });
});
