import { describe, expect, it } from 'vitest';
import { SECONDS_PER_DAY } from '../../foundation/math/units';
import {
  advanceClock,
  createClock,
  DEFAULT_DROP_ON,
  dropToX1,
  MAX_FRAME_DT,
  setWarpIndex,
  startWarpTo,
  toggleX1,
  WARP_STEPS,
  warpDown,
  warpRate,
  warpUp,
} from './clock';

describe('clock', () => {
  it('starts running at ×1', () => {
    const c = createClock();
    expect(c).toEqual({
      t: 0,
      warpIndex: 0,
      resumeWarpIndex: 0,
      dropOn: DEFAULT_DROP_ON,
      warpTo: null,
    });
    expect(warpRate(c)).toBe(1);
    expect(createClock(42).t).toBe(42);
  });

  it('advances by dtWall × warp and returns the sim time advanced', () => {
    const c = createClock(10);
    setWarpIndex(c, 3);
    expect(advanceClock(c, 0.1)).toBeCloseTo(100, 9);
    expect(c.t).toBeCloseTo(110, 9);
  });

  it('clamps dtWall to MAX_FRAME_DT, and ignores negative dt', () => {
    const c = createClock();
    setWarpIndex(c, 2);
    expect(advanceClock(c, 10)).toBe(MAX_FRAME_DT * 100);
    expect(advanceClock(c, -1)).toBe(0);
  });

  it('warps up and down between ×1 and ×10⁷', () => {
    const c = createClock();
    warpDown(c);
    expect(c.warpIndex).toBe(0);
    expect(warpRate(c)).toBe(1);
    for (let i = 0; i < 20; i++) warpUp(c);
    expect(WARP_STEPS[c.warpIndex]).toBe(1e7);
    warpDown(c);
    expect(WARP_STEPS[c.warpIndex]).toBe(1e6);
    setWarpIndex(c, -3);
    expect(c.warpIndex).toBe(0);
    setWarpIndex(c, 99);
    expect(c.warpIndex).toBe(WARP_STEPS.length - 1);
  });

  it('toggles ×10⁶ to ×1 and back (S10-4)', () => {
    const c = createClock();
    setWarpIndex(c, 6);
    toggleX1(c);
    expect(c.warpIndex).toBe(0);
    expect(c.resumeWarpIndex).toBe(6);
    expect(warpRate(c)).toBe(1);
    toggleX1(c);
    expect(c.warpIndex).toBe(6);
    expect(warpRate(c)).toBe(1e6);
  });

  it('toggles from ×1 to ×10 when there is no warp to go back to (S10-4)', () => {
    const c = createClock();
    expect(c.resumeWarpIndex).toBe(0);
    toggleX1(c);
    expect(c.warpIndex).toBe(1);
    expect(warpRate(c)).toBe(10);
  });

  it('drops to ×1 keeping the index it dropped from (S10-2, S10-4)', () => {
    const c = createClock();
    setWarpIndex(c, 5);
    dropToX1(c);
    expect(c.warpIndex).toBe(0);
    expect(c.resumeWarpIndex).toBe(5);
    // A second drop, at ×1, doesn't forget it.
    dropToX1(c);
    expect(c.resumeWarpIndex).toBe(5);
    toggleX1(c);
    expect(c.warpIndex).toBe(5);
  });

  it('cancels a warp-to on a warp change, a drop and a toggle (decision 139, S10-4)', () => {
    const c = createClock();
    const w = { t: 1e6, kind: 'time' as const, shipId: null, label: 'x' };
    startWarpTo(c, w);
    warpUp(c);
    expect(c.warpTo).toBeNull();
    startWarpTo(c, w);
    setWarpIndex(c, 3);
    expect(c.warpTo).toBeNull();
    startWarpTo(c, w);
    dropToX1(c);
    expect(c.warpTo).toBeNull();
    expect(c.warpIndex).toBe(0);
    // Toggling during a warp-to at ×1 stops the warp-to, at ×1.
    startWarpTo(c, w);
    toggleX1(c);
    expect(c.warpTo).toBeNull();
    expect(c.warpIndex).toBe(0);
  });

  it('advances a Julian year in 3.156 s of 1/60 s frames at ×10⁷', () => {
    const c = createClock();
    setWarpIndex(c, 7);
    const year = 365.25 * SECONDS_PER_DAY;
    // 3.15576 s of wall time in frames of about 1/60 s.
    const frames = Math.round((year / 1e7) * 60);
    const dt = year / 1e7 / frames;
    for (let i = 0; i < frames; i++) advanceClock(c, dt);
    expect(Math.abs(c.t - year) / year).toBeLessThan(1e-9);
  });

  it('survives a JSON round trip', () => {
    const c = createClock(123.456);
    setWarpIndex(c, 5);
    dropToX1(c);
    expect(JSON.parse(JSON.stringify(c))).toEqual(c);
  });
});
