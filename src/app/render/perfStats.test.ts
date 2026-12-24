import { describe, expect, it } from 'vitest';
import { createPerfStats, quantile, summarise } from './perfStats';

describe('perfStats (S10-18, test 14)', () => {
  it('summarises a partly filled buffer: median, p95 and max', () => {
    const p = createPerfStats(10);
    for (const ms of [3, 1, 2]) {
      p.push('clock', ms);
      p.endFrame();
    }
    expect(p.frames()).toBe(3);
    expect(p.summary()['clock']).toEqual({ median: 2, p95: 3, max: 3 });
  });

  it('keeps only the last `frames` frames of a full buffer', () => {
    const p = createPerfStats(4);
    for (let i = 1; i <= 10; i++) {
      p.push('layers', i);
      p.endFrame();
    }
    expect(p.frames()).toBe(4);
    // 7, 8, 9, 10.
    expect(p.summary()['layers']).toEqual({ median: 8.5, p95: 10, max: 10 });
  });

  it('adds within a frame, and counts a series missing from a frame as 0', () => {
    const p = createPerfStats(5);
    p.count('events', 2);
    p.count('events', 3);
    p.endFrame();
    p.push('clock', 1);
    p.endFrame();
    const s = p.summary();
    expect(s['events']).toEqual({ median: 2.5, p95: 5, max: 5 });
    expect(s['clock']).toEqual({ median: 0.5, p95: 1, max: 1 });
  });

  it('p95 is the nearest rank over 100 frames; reset forgets everything', () => {
    const p = createPerfStats(100);
    for (let i = 1; i <= 100; i++) {
      p.push('frame', i);
      p.endFrame();
    }
    expect(p.summary()['frame']).toEqual({ median: 50.5, p95: 95, max: 100 });
    p.reset();
    expect(p.frames()).toBe(0);
    expect(p.summary()).toEqual({});
  });

  it('quantile and summarise of nothing are 0', () => {
    expect(quantile([], 0.5)).toBe(0);
    expect(summarise([])).toEqual({ median: 0, p95: 0, max: 0 });
  });
});
