import { describe, expect, it } from 'vitest';
import { SMOKE_TLI } from '../../generation/scenarios/lunarMission';
import { presetOrbit } from '../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { addNode, spawnShip } from '../../gameplay/game/actions';
import { vec3 } from '../../foundation/math/vec3';
import type { FrameCamera } from './mapFrame';
import { projectVerticesInto } from './screenDash';
import {
  createRibbonBuffers,
  createRibbonMaterial,
  dashDrawn,
  decimateOnScreen,
  RIBBON_MIN_STEP_PX,
  RIBBON_CORE_PX,
  RIBBON_WIDTH_PX,
  writeRibbonVertices,
} from './thrustRibbon';
import {
  conicGeometry,
  createPolyline,
  firstNodeSegment,
  MAX_VERTICES,
  samplePieceInto,
  writeTrajectoryVertices,
} from './trajectoryGeometry';
import { DASH_PX, GAP_PX } from './trajectoryMaterial';

const pts = new Float32Array([0, 0, 0, 10, 0, 0, 10, 5, 0]);
const vertex = (a: Float32Array, i: number) => [a[3 * i], a[3 * i + 1], a[3 * i + 2]];

describe('writeRibbonVertices (S11-23)', () => {
  it('writes two vertices per point, with the point, its neighbours and a side each', () => {
    const buf = createRibbonBuffers(8);
    const indices = writeRibbonVertices(buf, pts, new Float32Array([0, 10, 15]), 3);
    expect(indices).toBe(12);
    for (let k = 0; k < 3; k++) {
      const p = vertex(pts, k);
      const prev = vertex(pts, Math.max(0, k - 1));
      const next = vertex(pts, Math.min(2, k + 1));
      for (const s of [0, 1]) {
        const v = 2 * k + s;
        expect(vertex(buf.position, v)).toEqual(p);
        expect(vertex(buf.prev, v)).toEqual(prev);
        expect(vertex(buf.next, v)).toEqual(next);
        expect(buf.side[v]).toBe(s === 0 ? -1 : 1);
        // Both sides of a point share its distance: a dash's gap crosses the whole width.
        expect(buf.lineDistance[v]).toBe([0, 10, 15][k]);
      }
    }
  });

  it('indexes two triangles per step, all within the points written', () => {
    const buf = createRibbonBuffers(4);
    expect(Array.from(buf.index.subarray(0, 12))).toEqual([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]);
    expect(buf.index.length).toBe(18);
    expect(Math.max(...buf.index)).toBe(7);
  });

  it('draws nothing for fewer than two points, and caps at its size', () => {
    const buf = createRibbonBuffers(2);
    expect(writeRibbonVertices(buf, pts, null, 1)).toBe(0);
    expect(writeRibbonVertices(buf, pts, null, 3)).toBe(6);
    // The last point written is its own next.
    expect(vertex(buf.next, 3)).toEqual(vertex(pts, 1));
    // Solid: no distances.
    expect(Array.from(buf.lineDistance)).toEqual([0, 0, 0, 0]);
  });

  it('dashes as the trajectory lines: 8 px on, 6 px off (decision 124)', () => {
    const m = createRibbonMaterial();
    expect(m.uniforms.dashSize.value).toBe(DASH_PX);
    expect(m.uniforms.totalSize.value).toBe(DASH_PX + GAP_PX);
    expect([0, 4, 8, 9, 13, 14, 22, 23].map((d) => dashDrawn(d))).toEqual([
      true,
      true,
      true,
      false,
      false,
      true,
      true,
      false,
    ]);
    // A 3 px core inside the glow.
    expect(m.uniforms.halfWidth.value).toBe(RIBBON_WIDTH_PX / 2);
    expect(m.uniforms.core.value).toBeCloseTo(RIBBON_CORE_PX / RIBBON_WIDTH_PX, 12);
    m.dispose();
  });

  it('a planned burn is dashed, a running one solid (decision 124)', () => {
    const w = createSandboxWorld();
    const r = spawnShip(w, {
      designId: 'starship',
      orbit: presetOrbit(w.system, 'leo-lunar-plane', 0),
    });
    if (!r.ok) throw new Error(r.error);
    addNode(w, r.value, {
      t: SMOKE_TLI.dt,
      dv: { prograde: SMOKE_TLI.dv, normal: 0, radial: 0 },
    });
    const segs = w.derived.trajectories[r.value]!.segments;
    expect(segs[1]!.kind).toBe('thrust');
    // The layer dashes segments after firstNodeSegment: before the burn, the burn is dashed.
    expect(1 > firstNodeSegment(segs, 0)).toBe(true);
    // Once it has started it is the path flown: solid.
    const mid = (segs[1]!.tStart + segs[1]!.tEnd) / 2;
    expect(firstNodeSegment(segs, mid)).toBe(Infinity);
  });
});

describe('decimateOnScreen (S12-37)', () => {
  it('merges points closer than the step to the last kept, keeping both ends', () => {
    // x on screen: 0, 1, 2, 3.5, 4, 8, 8.5; y = 0.
    const xs = [0, 1, 2, 3.5, 4, 8, 8.5];
    const n = xs.length;
    const screen = new Float32Array(xs.flatMap((x) => [x, 0]));
    const positions = new Float32Array(xs.flatMap((x) => [x, 10 * x, 0]));
    const times = new Float64Array(xs.map((x) => 100 + x));
    const arc = new Float64Array(xs.map((x) => 2 * x));
    const m = decimateOnScreen(n, 3, screen, positions, times, arc);
    // 0 kept; 3.5 is the first 3 px on; 8 is; 8.5, the last, replaces 8.
    expect(m).toBe(3);
    expect(Array.from(screen.subarray(0, 2 * m))).toEqual([0, 0, 3.5, 0, 8.5, 0]);
    expect(Array.from(positions.subarray(0, 3 * m))).toEqual([0, 0, 0, 3.5, 35, 0, 8.5, 85, 0]);
    expect(Array.from(times.subarray(0, m))).toEqual([100, 103.5, 108.5]);
    expect(Array.from(arc.subarray(0, m))).toEqual([0, 7, 17]);
  });

  it('keeps the first and last of a path shorter than a step, and never merges across NaN', () => {
    const screen = new Float32Array([0, 0, 0.5, 0, 1, 0]);
    expect(decimateOnScreen(3, 3, screen, new Float32Array(9), null, null)).toBe(2);
    expect(Array.from(screen.subarray(0, 4))).toEqual([0, 0, 1, 0]);
    const behind = new Float32Array([0, 0, NaN, NaN, 0.5, 0, 1, 0]);
    expect(decimateOnScreen(4, 3, behind, new Float32Array(12), null, null)).toBe(3);
    expect(Array.from(behind.subarray(4, 6))).toEqual([1, 0]);
    expect(decimateOnScreen(2, 3, screen, new Float32Array(6), null, null)).toBe(2);
  });

  it("gives a Heavy Tanker's long burn a clean polyline at every zoom", () => {
    const w = createSandboxWorld();
    const r = spawnShip(w, {
      designId: 'heavy-tanker',
      orbit: presetOrbit(w.system, 'leo-lunar-plane', 0),
    });
    if (!r.ok) throw new Error(r.error);
    addNode(w, r.value, { t: 900, dv: { prograde: 2.4, normal: 0, radial: 0 } });
    const seg = w.derived.trajectories[r.value]!.segments[1]!;
    expect(seg.kind).toBe('thrust');
    expect(seg.tEnd - seg.tStart).toBeGreaterThan(18 * 60);
    const poly = createPolyline();
    samplePieceInto(
      w.system,
      seg,
      conicGeometry(w.system, seg),
      'earth',
      seg.tStart,
      seg.tEnd,
      poly,
    );
    // Seen from above, centred on the burn's start as a ship focus is (the scene origin).
    const start = vec3(poly.points[0]!, poly.points[1]!, poly.points[2]!);
    const zero = vec3(0, 0, 0);
    for (const distance of [2e4, 3e5, 1e6, 3e7]) {
      const cam: FrameCamera = {
        position: vec3(0, 0, distance),
        forward: vec3(0, 0, -1),
        up: vec3(0, 1, 0),
        right: vec3(1, 0, 0),
        fovRad: (50 * Math.PI) / 180,
        width: 1400,
        height: 800,
        pixelRatio: 1,
      };
      const positions = new Float32Array(3 * MAX_VERTICES);
      const screen = new Float32Array(2 * MAX_VERTICES);
      const n = writeTrajectoryVertices(positions, poly, -Infinity, null, zero, start);
      projectVerticesInto(cam, positions, n, screen);
      const steps = (count: number) =>
        Array.from({ length: count - 1 }, (_, k) => [
          screen[2 * k + 2]! - screen[2 * k]!,
          screen[2 * k + 3]! - screen[2 * k + 1]!,
        ]);
      // The integrator's first steps are far below a pixel at any zoom: their directions on
      // screen are float32 noise in the vertex shader, and their joins fold the ribbon (F-005).
      expect(Math.min(...steps(n).map(([x, y]) => Math.hypot(x!, y!)))).toBeLessThan(0.01);
      const m = decimateOnScreen(n, RIBBON_MIN_STEP_PX, screen, positions, null, null);
      const kept = steps(m);
      // Every step but the last at least the minimum, and no step turning back.
      for (const [x, y] of kept.slice(0, -1)) {
        expect(Math.hypot(x!, y!)).toBeGreaterThanOrEqual(RIBBON_MIN_STEP_PX);
      }
      for (let k = 1; k < kept.length; k++) {
        const [ax, ay] = kept[k - 1]!;
        const [bx, by] = kept[k]!;
        expect(ax! * bx! + ay! * by!).toBeGreaterThan(0);
      }
      expect(m).toBeGreaterThanOrEqual(2);
    }
  });
});
