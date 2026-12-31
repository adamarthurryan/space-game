import { describe, expect, it } from 'vitest';
import { meanPositionInto } from '../../foundation/orbital/propagate';
import { G } from '../../foundation/math/units';
import type { Body } from './body';
import { bodyOrientation } from './orientation';
import { heightAt, shapeKept, shapeOf, type BodyShape, type Direction } from './shape';
import { circularSystem } from './testSystem';

const base = circularSystem().bodies['planet']!;
/** An asteroid of this radius, km, and density, kg/m³. */
const rock = (id: string, radius: number, density = 2500): Body => ({
  ...base,
  id,
  class: 'asteroid',
  major: false,
  radius,
  mu: G * density * 1e9 * (4 / 3) * Math.PI * radius ** 3,
  childIds: [],
});
const many = (radius: number, n = 200) =>
  Array.from({ length: n }, (_, k) => shapeOf(rock(`a${k}`, radius))!);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const flatness = ({ axes }: BodyShape) => axes[2] / axes[0];

/** Even bands of latitude and longitude, with the solid angle of each cell. */
const cells: { d: Direction; size: number }[] = [];
for (let i = 0; i < 45; i++)
  for (let j = 0; j < 90; j++) {
    const lat = ((i + 0.5) / 45 - 0.5) * Math.PI;
    const lon = ((j + 0.5) / 90) * 2 * Math.PI;
    const flat = Math.cos(lat);
    cells.push({ d: [flat * Math.cos(lon), Math.sin(lat), flat * Math.sin(lon)], size: flat });
  }

describe('the shapes of minor bodies', () => {
  it('are for minor bodies only', () => {
    const minor = rock('a1', 5);
    for (const kind of ['asteroid', 'comet', 'moon', 'dwarf-planet'] as const)
      expect(shapeOf({ ...minor, class: kind })).not.toBeNull();
    for (const kind of ['planet', 'star'] as const)
      expect(shapeOf({ ...minor, class: kind })).toBeNull();
    // A moon heavy enough to be major, and any world with a surface of its own.
    expect(shapeOf({ ...minor, class: 'moon', major: true })).toBeNull();
    expect(shapeOf({ ...minor, world: {} as never })).toBeNull();
  });

  it('are the same every time, after a save too, and unlike one another', () => {
    const a = rock('a1', 5);
    expect(shapeOf(JSON.parse(JSON.stringify(a)) as Body)).toEqual(shapeOf(a));
    expect(shapeOf(rock('a2', 5))!.axes).not.toEqual(shapeOf(a)!.axes);
    // Another system's body of the same ID.
    expect(shapeOf(rock('a1', 5.1))!.axes).not.toEqual(shapeOf(a)!.axes);
  });

  it('keep the mean radius, and reach as far as they say', () => {
    for (const radius of [1, 30, 250])
      for (const shape of many(radius, 10)) {
        let cubes = 0;
        let solid = 0;
        let farthest = 0;
        for (const { d, size } of cells) {
          const r = heightAt(shape, d);
          cubes += size * r ** 3;
          solid += size;
          farthest = Math.max(farthest, r);
        }
        expect((cubes / solid) ** (1 / 3)).toBeCloseTo(1, 2);
        expect(Math.abs(shape.reach / farthest - 1)).toBeLessThan(0.02);
      }
  });

  it('are broken rocks when small and near round when large', () => {
    // 2 : √2 : 1 on average, as laboratory fragments (Fujiwara et al. 1978).
    const small = many(2);
    expect(mean(small.map(flatness))).toBeGreaterThan(0.47);
    expect(mean(small.map(flatness))).toBeLessThan(0.57);
    expect(Math.min(...many(500).map(flatness))).toBeGreaterThan(0.85);
    for (const s of small) {
      expect(s.axes[0]).toBeGreaterThanOrEqual(s.axes[1]);
      expect(s.axes[1]).toBeGreaterThanOrEqual(s.axes[2]);
    }
    let last = 1;
    for (const radius of [0.1, 1, 10, 50, 100, 200, 300, 500, 1000]) {
      const kept = shapeKept(radius, 2500);
      expect(kept).toBeLessThan(last);
      last = kept;
    }
    // Ice gives way sooner than rock.
    expect(shapeKept(200, 1000)).toBeLessThan(shapeKept(200, 2500));
  });

  it('are about as flat as the large asteroids measured', () => {
    // Vernazza et al. 2021 (A&A 654, A56), table 1: radius (km), density (g/cm³) and shortest over longest axis.
    const measured: [number, number, number][] = [
      [469.7, 2.161, 0.925],
      [255.5, 2.92, 0.79],
      [261.6, 3.453, 0.777],
      [216.5, 2.06, 0.94],
      [166, 1.84, 0.86],
      [159.5, 1.41, 0.67],
      [149, 1.92, 0.7],
      [137, 1.33, 0.53],
      [135, 2.96, 0.67],
      [134, 1.64, 0.86],
      [127, 3.15, 0.78],
      [113.5, 1.67, 0.96],
      [111.5, 3.89, 0.59],
      [109, 2.14, 0.81],
      [107.5, 1.32, 0.72],
      [105.5, 1.8, 0.79],
      [104, 1.31, 0.76],
      [102, 2.86, 0.82],
      [101, 2.13, 0.76],
      [99.5, 1.55, 0.57],
      [99.5, 3.26, 0.58],
      [97.5, 3.18, 0.75],
    ];
    for (const [from, to] of [
      [200, 1000],
      [120, 200],
      [90, 120],
    ] as const) {
      const some = measured.filter(([r]) => r > from && r <= to);
      const ours = some.map(([r, density]) => 0.5 ** shapeKept(r, 1000 * density));
      expect(Math.abs(mean(ours) - mean(some.map((m) => m[2])))).toBeLessThan(0.08);
    }
  });

  it('say which way the ground faces', () => {
    const shape = many(3, 1)[0]!;
    const normal: [number, number, number] = [0, 0, 0];
    const at = (d: Direction): Direction => {
      const length = Math.hypot(...d);
      const u: Direction = [d[0] / length, d[1] / length, d[2] / length];
      const r = heightAt(shape, u);
      return [r * u[0], r * u[1], r * u[2]];
    };
    for (const { d } of cells.filter((_, k) => k % 97 === 0)) {
      const h = 1e-4;
      const p = at(d);
      heightAt(shape, d, normal);
      expect(Math.hypot(...normal)).toBeCloseTo(1, 9);
      expect(normal[0] * d[0] + normal[1] * d[1] + normal[2] * d[2]).toBeGreaterThan(0);
      // Square to every step along the ground.
      for (const step of [
        [h, 0, 0],
        [0, h, 0],
        [0, 0, h],
      ] as const) {
        const q = at([d[0] + step[0], d[1] + step[1], d[2] + step[2]]);
        const along = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const off = along[0]! * normal[0] + along[1]! * normal[1] + along[2]! * normal[2];
        expect(Math.abs(off) / h).toBeLessThan(1e-3);
      }
    }
  });

  it('point a locked moon’s long axis at its planet', () => {
    const moon: Body = {
      ...rock('m1', 8),
      class: 'moon',
      orbit: { a: 1e5, e: 0, i: 0.2, lan: 1, argp: 2, meanAnomaly: 3, meanMotion: 1e-5 },
      rotation: { pole: { poleRa: 4.7, poleDec: 1.2 }, w0: 0.7, wRate: 1e-5 },
    };
    const locked = shapeOf(moon)!;
    expect(locked.longitude).not.toBe(0);
    const free = shapeOf({ ...moon, rotation: { ...moon.rotation!, wRate: 3e-5 } })!;
    expect(free.longitude).toBe(0);
    const { cos, sin } = Math;
    const o = bodyOrientation(moon, 0);
    const r = meanPositionInto(moon.orbit!, 0, { x: 0, y: 0, z: 0 });
    const long = (k: 'x' | 'y' | 'z') =>
      cos(locked.longitude) * o.x[k] - sin(locked.longitude) * o.z[k];
    const middle = (k: 'x' | 'y' | 'z') =>
      sin(locked.longitude) * o.x[k] + cos(locked.longitude) * o.z[k];
    const along = (way: typeof long) => way('x') * r.x + way('y') * r.y + way('z') * r.z;
    expect(along(long)).toBeLessThan(0);
    expect(along(middle) / along(long)).toBeCloseTo(0, 9);
    const bare = { ...locked, lumps: [] };
    expect(heightAt(bare, [cos(locked.longitude), 0, -sin(locked.longitude)])).toBeCloseTo(
      locked.axes[0],
      9,
    );
    expect(heightAt(bare, [0, 1, 0])).toBeCloseTo(locked.axes[2], 9);
  });
});
