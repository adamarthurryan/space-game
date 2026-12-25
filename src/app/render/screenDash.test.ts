import { describe, expect, it } from 'vitest';
import { vec3 } from '../../foundation/math/vec3';
import type { FrameCamera } from './mapFrame';
import {
  DASH_LEVEL_HYSTERESIS,
  dashLevel,
  dashScaleLog2,
  projectScenePoint,
  projectVerticesInto,
  steadyDashDistancesInto,
} from './screenDash';

/** Looking down −z from (0, 0, 10), 90° vertical field of view, 200 × 100 px. */
const cam: FrameCamera = {
  position: vec3(0, 0, 10),
  forward: vec3(0, 0, -1),
  up: vec3(0, 1, 0),
  right: vec3(1, 0, 0),
  fovRad: Math.PI / 2,
  width: 200,
  height: 100,
  pixelRatio: 1,
};

describe('projectScenePoint', () => {
  it('puts the view axis at the centre and scales by depth', () => {
    const p = projectScenePoint(cam, 0, 0, 0, { x: 0, y: 0, depth: 0 });
    expect([p.x, p.y, p.depth]).toEqual([100, 50, 10]);
    // tan(45°) = 1: y = 10 at depth 10 is the top edge.
    expect(projectScenePoint(cam, 0, 10, 0, p).y).toBeCloseTo(0, 9);
    expect(projectScenePoint(cam, 20, 0, 0, p).x).toBeCloseTo(200, 9);
  });

  it('marks points behind the camera', () => {
    const p = projectScenePoint(cam, 0, 0, 20, { x: 0, y: 0, depth: 0 });
    expect(p.depth).toBeLessThan(0);
    expect(p.x).toBeNaN();
  });
});

/** A ring of radius 10 in the xy plane, 64 steps, as scene vertices and their arc lengths. */
function ring(cx: number): { pos: Float32Array; arc: Float64Array; n: number } {
  const n = 65;
  const pos = new Float32Array(3 * n);
  const arc = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const a = (2 * Math.PI * k) / 64;
    pos.set([cx + 10 * Math.cos(a), 10 * Math.sin(a), 0], 3 * k);
    if (k > 0) arc[k] = arc[k - 1]! + 2 * 10 * Math.sin(Math.PI / 64);
  }
  return { pos, arc, n };
}

/** The screen length of each step of projected vertices, px. */
function screenSteps(c: FrameCamera, pos: Float32Array, n: number): number[] {
  const s = new Float32Array(2 * n);
  projectVerticesInto(c, pos, n, s);
  return Array.from({ length: n - 1 }, (_, k) =>
    Math.hypot(s[2 * k + 2]! - s[2 * k]!, s[2 * k + 3]! - s[2 * k + 1]!),
  );
}

describe('steady dashes (S12-37)', () => {
  it('scales px per km at the mean depth of the vertices in front of the camera', () => {
    // Depth 10 everywhere: 100 px for 2 · 10 · tan(45°) = 20 units, so 5 px per unit.
    const pos = new Float32Array([0, 0, 0, 3, 0, 0, 0, 0, 20]);
    expect(dashScaleLog2(cam, pos, 2)).toBeCloseTo(Math.log2(5), 12);
    // The point behind the camera doesn't count; none in front gives NaN.
    expect(dashScaleLog2(cam, pos, 3)).toBeCloseTo(Math.log2(5), 12);
    expect(dashScaleLog2(cam, pos.subarray(6), 1)).toBeNaN();
    // Depths 5 and 20: the geometric mean is 10.
    const two = new Float32Array([0, 0, 5, 0, 0, -10]);
    expect(dashScaleLog2(cam, two, 2)).toBeCloseTo(Math.log2(5), 12);
  });

  it('keeps its level within half an octave and the hysteresis, then takes the nearest', () => {
    expect(dashLevel(2.3, NaN)).toBe(2);
    expect(dashLevel(2.6, NaN)).toBe(3);
    expect(dashLevel(2.6, 2)).toBe(2);
    expect(dashLevel(2 + 0.5 + DASH_LEVEL_HYSTERESIS - 1e-9, 2)).toBe(2);
    expect(dashLevel(2 + 0.5 + DASH_LEVEL_HYSTERESIS + 1e-9, 2)).toBe(3);
    expect(dashLevel(1.4, 2)).toBe(2);
    expect(dashLevel(1.3, 3)).toBe(1);
    expect(dashLevel(NaN, 4)).toBe(4);
  });

  it('lays the dashes along the arc at 2^level px per km', () => {
    const d = new Float32Array(3);
    steadyDashDistancesInto(new Float64Array([0, 1.5, 4]), 3, 3, d);
    expect(Array.from(d)).toEqual([0, 12, 32]);
    steadyDashDistancesInto(new Float64Array([0, 1.5, 4]), 3, NaN, d);
    expect(Array.from(d)).toEqual([0, 0, 0]);
  });

  it("doesn't move the dashes as a tilted camera follows a ship, where screen lengths do", () => {
    // Looking down at 45° from 15 units away; the camera then moves 5 units along x with its
    // ship, as the focus does at warp. The path is fixed in the scene.
    const tilt = (x: number): FrameCamera => ({
      ...cam,
      position: vec3(x, -15 * Math.SQRT1_2, 15 * Math.SQRT1_2),
      forward: vec3(0, Math.SQRT1_2, -Math.SQRT1_2),
      up: vec3(0, Math.SQRT1_2, Math.SQRT1_2),
    });
    const { pos, arc, n } = ring(0);
    const before = screenSteps(tilt(0), pos, n);
    const after = screenSteps(tilt(5), pos, n);
    // Screen-space dashes (S4-11) would slide by the change of the path's screen length:
    // here several px over the loop, a large part of a 14 px dash period.
    const slide = Math.abs(after.reduce((a, b) => a + b) - before.reduce((a, b) => a + b));
    expect(slide).toBeGreaterThan(2);
    // The steady dashes keep their level and their distances.
    const d0 = new Float32Array(n);
    const d1 = new Float32Array(n);
    const l0 = dashLevel(dashScaleLog2(tilt(0), pos, n), NaN);
    const l1 = dashLevel(dashScaleLog2(tilt(5), pos, n), l0);
    expect(l1).toBe(l0);
    steadyDashDistancesInto(arc, n, l0, d0);
    steadyDashDistancesInto(arc, n, l1, d1);
    expect(Array.from(d1)).toEqual(Array.from(d0));
    // At about the period's size on screen: within an octave either way of 1 px per px.
    const perPx = (d0[n - 1]! - d0[0]!) / before.reduce((a, b) => a + b);
    expect(perPx).toBeGreaterThan(0.5);
    expect(perPx).toBeLessThan(2);
  });
});
