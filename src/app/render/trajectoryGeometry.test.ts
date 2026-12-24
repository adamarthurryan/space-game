import { describe, expect, it } from 'vitest';
import { norm, sub, vec3, type Vec3 } from '../../foundation/math/vec3';
import { bodyStateIn } from '../../model/system/body';
import { MU_PLANET, syntheticSystem } from '../../model/system/testSystem';
import {
  computeTrajectory,
  segmentStateAt,
  type ConicEnd,
  type Segment,
  type ThrustSegment,
} from '../../model/sim/trajectory';
import { SAMPLE_STRIDE } from '../../model/sim/burn';
import { SMOKE_TLI } from '../../generation/scenarios/lunarMission';
import { presetOrbit } from '../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { addNode, spawnShip } from '../../gameplay/game/actions';
import {
  conicGeometry,
  createPolyline,
  lastRevolutionWindow,
  MAX_VERTICES,
  SEGMENT_POINTS,
  samplePieceInto,
  sampleSegmentInto,
  writeTrajectoryVertices,
  type SegmentPolyline,
  currentOrbitRestWindow,
  firstNodeSegment,
  elapsedWindow,
} from './trajectoryGeometry';

const sys = syntheticSystem(0.3);
const point = (l: SegmentPolyline, k: number) =>
  vec3(l.points[3 * k]!, l.points[3 * k + 1]!, l.points[3 * k + 2]!);

/** An ellipse around the planet from t = 1000, ending at `end` after `revs` periods. */
function ellipse(revs: number, end: ConicEnd): Segment {
  const rp = 7000;
  const ra = 20_000;
  const a = (rp + ra) / 2;
  const P = 2 * Math.PI * Math.sqrt(a ** 3 / MU_PLANET);
  return {
    kind: 'conic',
    parentId: 'planet',
    r0: vec3(0, rp, 0),
    v0: vec3(-Math.sqrt(MU_PLANET * (2 / rp - 1 / a)), 0, 0.3),
    tStart: 1000,
    tEnd: 1000 + revs * P,
    endEvent: end,
    ...(end === 'soi-enter' ? { endTargetId: 'moon' } : {}),
  };
}

describe('sampleSegmentInto', () => {
  it('puts every point on the conic, at its own time', () => {
    const seg = ellipse(3, 'horizon');
    const line = sampleSegmentInto(sys, seg, 'planet', 5000, createPolyline());
    expect(line.count).toBe(SEGMENT_POINTS + 1);
    for (let k = 0; k < line.count; k++) {
      const want = segmentStateAt(sys, seg, line.times[k]!).r;
      expect(norm(sub(point(line, k), want)) / norm(want)).toBeLessThan(1e-9);
    }
  });

  it('in the parent frame, starts at the ship and closes the loop after one revolution', () => {
    const seg = ellipse(3, 'horizon');
    const t = 5000;
    const line = sampleSegmentInto(sys, seg, 'planet', t, createPolyline());
    expect(line.closedLoop).toBe(true);
    const ship = segmentStateAt(sys, seg, t).r;
    const out = new Float32Array(3 * MAX_VERTICES);
    const origin = vec3(0, 0, 0);
    const n = writeTrajectoryVertices(out, line, t, ship, origin, origin);
    expect(n).toBe(SEGMENT_POINTS + 1);
    const first = vec3(out[0]!, out[1]!, out[2]!);
    const last = vec3(out[3 * (n - 1)]!, out[3 * (n - 1) + 1]!, out[3 * (n - 1) + 2]!);
    expect(norm(sub(first, ship))).toBeLessThan(1e-2);
    expect(norm(sub(last, ship))).toBeLessThan(1e-2);
  });

  it('draws a lunar segment in the planet frame as the real path, point by point', () => {
    // A hyperbola around the moon.
    const seg: Segment = {
      kind: 'conic',
      parentId: 'moon',
      r0: vec3(-60_000, 5000, 0),
      v0: vec3(1.0, 0, 0.1),
      tStart: 2e5,
      tEnd: 2e5 + 1.2e5,
      endEvent: 'soi-exit',
      endTargetId: 'planet',
    };
    const line = sampleSegmentInto(sys, seg, 'planet', seg.tStart, createPolyline());
    expect(line.closedLoop).toBe(false);
    for (let k = 0; k < line.count; k++) {
      const t = line.times[k]!;
      const want = vec3(0, 0, 0);
      const s = segmentStateAt(sys, seg, t).r;
      const m = bodyStateIn(sys, 'moon', 'planet', t).r;
      want.x = s.x + m.x;
      want.y = s.y + m.y;
      want.z = s.z + m.z;
      expect(norm(sub(point(line, k), want))).toBeLessThan(1e-6);
    }
  });

  it('samples a hyperbola in H, denser at periapsis', () => {
    const rp = 6700;
    const v = 1.3 * Math.sqrt((2 * MU_PLANET) / rp);
    const seg = computeTrajectory(sys, {
      parentId: 'planet',
      t: 0,
      r: vec3(rp, 0, 0),
      v: vec3(0, 0, v),
    })[0]!;
    // From before periapsis: start a little back along the conic.
    const back = {
      ...seg,
      tStart: -3 * 3600,
      ...(() => {
        const s = segmentStateAt(sys, seg, -3 * 3600);
        return { r0: s.r, v0: s.v };
      })(),
    };
    const line = sampleSegmentInto(sys, back, 'planet', back.tStart, createPolyline());
    const gaps: number[] = [];
    for (let k = 1; k < line.count; k++) gaps.push(norm(sub(point(line, k), point(line, k - 1))));
    const nearPe = Math.min(...gaps);
    expect(nearPe).toBeLessThan(gaps[gaps.length - 1]! / 5);
    const g = conicGeometry(sys, back);
    expect(g.kind).toBe('hyperbolic');
  });
});

describe('writeTrajectoryVertices', () => {
  it('drops exactly the points with t_k ≤ t, and offsets by frame body − origin in float64', () => {
    const seg = ellipse(3, 'horizon');
    const line = sampleSegmentInto(sys, seg, 'moon', seg.tStart, createPolyline());
    const t = line.times[40]!;
    const out = new Float32Array(3 * MAX_VERTICES);
    const fb = vec3(1.5e8, 2e3, -7);
    const origin = vec3(1.5e8 + 10, 2e3, -7);
    const n = writeTrajectoryVertices(out, line, t, null, fb, origin);
    expect(n).toBe(line.count - 41);
    const p = point(line, 41);
    expect(out[0]).toBe(Math.fround(-10 + p.x));
    expect(out[1]).toBe(Math.fround(p.y));
  });

  it("writes each vertex's arc length from the polyline's first point (S12-37)", () => {
    const seg = ellipse(3, 'horizon');
    const line = sampleSegmentInto(sys, seg, 'planet', seg.tStart, createPolyline());
    // The polyline's arc: cumulative chord lengths, from 0.
    expect(line.arc[0]).toBe(0);
    for (let k = 1; k < line.count; k++) {
      const step = norm(sub(point(line, k), point(line, k - 1)));
      expect(line.arc[k]! - line.arc[k - 1]!).toBeCloseTo(step, 6);
    }
    const out = new Float32Array(3 * MAX_VERTICES);
    const origin = vec3(0, 0, 0);
    // A later t drops the first points; each vertex keeps the arc of its own sample, so a
    // dash pattern laid out from it doesn't move as the first drawn point does.
    for (const k0 of [0, 10, 57]) {
      const arc = new Float64Array(MAX_VERTICES);
      const t = k0 === 0 ? -Infinity : line.times[k0 - 1]!;
      const n = writeTrajectoryVertices(out, line, t, null, origin, origin, undefined, arc);
      expect(n).toBe(line.count - k0);
      for (let j = 0; j < n; j++) expect(arc[j]).toBe(line.arc[k0 + j]);
    }
    // The ship's point, before the next sample: that sample's arc less the distance to it.
    const t = (line.times[10]! + line.times[11]!) / 2;
    const ship = segmentStateAt(sys, seg, t).r;
    const arc = new Float64Array(MAX_VERTICES);
    writeTrajectoryVertices(out, line, t, ship, origin, origin, undefined, arc);
    expect(arc[1]).toBe(line.arc[11]);
    expect(arc[0]).toBeCloseTo(line.arc[11]! - norm(sub(point(line, 11), ship)), 6);
    expect(arc[0]).toBeGreaterThan(line.arc[10]!);
  });
});

describe('last revolution', () => {
  it('a closed segment ending at an encounter on its fifth revolution, in another frame', () => {
    const seg = ellipse(4.5, 'soi-enter');
    const g = conicGeometry(sys, seg);
    const t = seg.tStart;
    const first = sampleSegmentInto(sys, seg, 'moon', t, createPolyline(), g);
    expect(first.times[first.count - 1]! - t).toBeCloseTo(g.period, 3);
    const win = lastRevolutionWindow(seg, g, 'moon', t)!;
    expect(win[1]).toBe(seg.tEnd);
    expect(win[0]).toBeCloseTo(seg.tEnd - g.period, 6);
    const last = samplePieceInto(sys, seg, g, 'moon', win[0], win[1], createPolyline());
    const end = segmentStateAt(sys, seg, seg.tEnd).r;
    const off = bodyStateIn(sys, 'planet', 'moon', seg.tEnd).r;
    const want: Vec3 = vec3(end.x + off.x, end.y + off.y, end.z + off.z);
    expect(norm(sub(point(last, last.count - 1), want))).toBeLessThan(1e-6);
  });

  it('in the parent frame, runs from the ship anomaly to the event', () => {
    const seg = ellipse(4.5, 'soi-enter');
    const g = conicGeometry(sys, seg);
    const win = lastRevolutionWindow(seg, g, 'planet', seg.tStart)!;
    expect(win[1] - win[0]).toBeCloseTo((seg.tEnd - seg.tStart) % g.period, 6);
    expect(win[1] - win[0]).toBeLessThan(g.period);
  });

  it('a segment ending at the horizon has none', () => {
    const seg = ellipse(4.5, 'horizon');
    expect(lastRevolutionWindow(seg, conicGeometry(sys, seg), 'moon', seg.tStart)).toBeNull();
  });
});

describe('planned path and the current orbit after a node (S4-11)', () => {
  it('finds the first node segment after t', () => {
    const seg = (endEvent: 'thrust-start' | 'horizon', tEnd: number) =>
      ({ endEvent, tEnd }) as Parameters<typeof firstNodeSegment>[0][number];
    const segs = [seg('thrust-start', 100), seg('thrust-start', 200), seg('horizon', 300)];
    expect(firstNodeSegment(segs, 0)).toBe(0);
    expect(firstNodeSegment(segs, 150)).toBe(1);
    expect(firstNodeSegment(segs, 250)).toBe(Infinity);
  });

  it('gives the rest of a closed orbit after a node on it', () => {
    const g = { kind: 'elliptic', period: 1000 } as Parameters<typeof currentOrbitRestWindow>[1];
    const seg = (endEvent: 'thrust-start' | 'horizon', tEnd: number) =>
      ({ endEvent, tEnd, tStart: 0 }) as Parameters<typeof currentOrbitRestWindow>[0];
    expect(currentOrbitRestWindow(seg('thrust-start', 300), g, 100)).toEqual([300, 1100]);
    expect(currentOrbitRestWindow(seg('thrust-start', 3000), g, 100)).toBeNull();
    expect(currentOrbitRestWindow(seg('horizon', 300), g, 100)).toBeNull();
    const open = { kind: 'hyperbolic', period: Infinity } as Parameters<
      typeof currentOrbitRestWindow
    >[1];
    expect(currentOrbitRestWindow(seg('thrust-start', 300), open, 100)).toBeNull();
  });
});

describe('a burn’s piece (S11-23)', () => {
  function tli() {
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
    const burn = w.derived.trajectories[r.value]!.segments[1] as ThrustSegment;
    expect(burn.kind).toBe('thrust');
    return { w, burn };
  }
  const sampleTimes = (s: ThrustSegment) =>
    Array.from(
      { length: s.samples.length / SAMPLE_STRIDE },
      (_, i) => s.samples[i * SAMPLE_STRIDE]!,
    );

  it('goes through every integrator sample, the points between on the Hermite', () => {
    const { w, burn } = tli();
    const line = sampleSegmentInto(w.system, burn, 'earth', 0, createPolyline());
    expect(line.count).toBeLessThanOrEqual(SEGMENT_POINTS + 1);
    expect(line.count).toBeGreaterThan(SEGMENT_POINTS / 2);
    expect(line.closedLoop).toBe(false);
    const times = Array.from(line.times.subarray(0, line.count));
    for (const t of sampleTimes(burn)) expect(times).toContain(t);
    expect(times[0]).toBe(burn.tStart);
    expect(times[line.count - 1]).toBe(burn.tEnd);
    for (let k = 0; k < line.count; k++) {
      if (k > 0) expect(times[k]).toBeGreaterThan(times[k - 1]!);
      const want = segmentStateAt(w.system, burn, times[k]!).r;
      expect(norm(sub(point(line, k), want))).toBe(0);
    }
  });

  it('from inside the burn, starts there; in another frame, offsets each point at its time', () => {
    const { w, burn } = tli();
    const mid = (burn.tStart + burn.tEnd) / 2;
    const line = sampleSegmentInto(w.system, burn, 'moon', mid, createPolyline());
    expect(line.times[0]).toBe(mid);
    for (const k of [0, Math.floor(line.count / 2), line.count - 1]) {
      const t = line.times[k]!;
      const r = segmentStateAt(w.system, burn, t).r;
      const off = bodyStateIn(w.system, 'earth', 'moon', t).r;
      const want = vec3(r.x + off.x, r.y + off.y, r.z + off.z);
      expect(norm(sub(point(line, k), want)) / norm(want)).toBeLessThan(1e-12);
    }
  });

  it('has no last revolution, rest or elapsed revolution window of its osculating conic', () => {
    const { w, burn } = tli();
    const g = conicGeometry(w.system, burn);
    expect(lastRevolutionWindow(burn, g, 'earth', 0)).toBeNull();
    expect(currentOrbitRestWindow(burn, g, 0)).toBeNull();
    expect(elapsedWindow(burn, g, 0, burn.tEnd + 10)).toEqual([burn.tStart, burn.tEnd]);
  });
});
