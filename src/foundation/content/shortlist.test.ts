import { describe, expect, it } from 'vitest';
import { REASON_MAX_LENGTH, SHORTLIST, shortlistReason } from './shortlist';

describe('the shortlist of systems', () => {
  it('names each seed once', () => {
    const seeds = SHORTLIST.map((s) => s.seed);
    expect(seeds.filter((s, i) => seeds.indexOf(s) !== i)).toEqual([]);
  });

  it('gives each a short line saying why', () => {
    expect(SHORTLIST.length).toBeGreaterThan(0);
    for (const { seed, reason } of SHORTLIST) {
      expect(reason.trim(), seed).toBe(reason);
      expect(reason, seed).toMatch(/^[^\n]+[^.\n]$/);
      expect(reason.length, seed).toBeLessThanOrEqual(REASON_MAX_LENGTH);
      expect(shortlistReason(seed)).toBe(reason);
    }
    expect(shortlistReason('not on it')).toBeUndefined();
  });
});
