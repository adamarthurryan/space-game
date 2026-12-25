import { describe, expect, it } from 'vitest';
import { vec3 } from '../../foundation/math/vec3';
import type { FrameCamera } from './mapFrame';
import {
  appendPathPiece,
  createPathScreen,
  projectPathScreen,
  recordPathPiece,
  resetPathScreen,
} from './pathScreen';

const pts = (...xs: number[]) => new Float32Array(xs);

describe('pathScreen (S12-15)', () => {
  it("joins a ship's pieces with a NaN point, and starts a new entry per ship", () => {
    const ps = createPathScreen(1, 2);
    appendPathPiece(ps, 'a', pts(0, 0, 10, 0), 2);
    appendPathPiece(ps, 'a', pts(20, 0, 30, 0, 40, 0), 3);
    appendPathPiece(ps, 'b', pts(5, 5, 6, 6), 2);
    expect(ps.ships).toBe(2);
    expect(ps.shipIds.slice(0, 2)).toEqual(['a', 'b']);
    expect([ps.start[0], ps.count[0], ps.start[1], ps.count[1]]).toEqual([0, 6, 6, 2]);
    expect(Number.isNaN(ps.xy[4]!)).toBe(true);
    expect(Array.from(ps.xy.subarray(10, 12))).toEqual([40, 0]);
    expect(Array.from(ps.xy.subarray(12, 16))).toEqual([5, 5, 6, 6]);
  });

  it('skips pieces under two points', () => {
    const ps = createPathScreen();
    appendPathPiece(ps, 'a', pts(1, 1), 1);
    expect(ps.ships).toBe(0);
  });

  it('keeps its grown buffers on a reset', () => {
    const ps = createPathScreen(1, 2);
    appendPathPiece(ps, 'a', new Float32Array(200), 100);
    const xy = ps.xy;
    expect(xy.length).toBeGreaterThanOrEqual(200);
    resetPathScreen(ps);
    expect([ps.ships, ps.points]).toEqual([0, 0]);
    appendPathPiece(ps, 'b', new Float32Array(20), 10);
    expect(ps.xy).toBe(xy);
  });
});

describe('recorded pieces (S12-15)', () => {
  const cam: FrameCamera = {
    position: vec3(0, 0, 10),
    forward: vec3(0, 0, -1),
    up: vec3(0, 1, 0),
    right: vec3(1, 0, 0),
    fovRad: Math.PI / 2,
    width: 200,
    height: 200,
    pixelRatio: 1,
  };

  it('projects the recorded pieces on demand, once a frame', () => {
    const ps = createPathScreen();
    const pos = new Float32Array([0, 0, 0, 1, 0, 0]);
    recordPathPiece(ps, 'a', pos, 2);
    expect(ps.ships).toBe(0);
    projectPathScreen(ps, cam);
    expect(ps.ships).toBe(1);
    expect(Array.from(ps.xy.subarray(0, 4))).toEqual([100, 100, 110, 100]);
    // Already projected this frame: a changed buffer isn't read again until the next frame.
    pos[3] = 2;
    projectPathScreen(ps, cam);
    expect(ps.xy[2]).toBe(110);
    resetPathScreen(ps);
    recordPathPiece(ps, 'a', pos, 2);
    projectPathScreen(ps, cam);
    expect(ps.xy[2]).toBe(120);
  });
});
