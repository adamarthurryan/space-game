import { describe, expect, it } from 'vitest';
import { glowShown } from './glowMaterial';

describe("a world's glow by night and by day (sprint 16d, steps 7 and 12)", () => {
  const look = { byDay: 0.1, night: 1 };

  it('shows in full at night, and never makes a place darker by day than that', () => {
    expect(glowShown(0.3, 0, -1, look)).toBeCloseTo(1);
    for (const sunlit of [0.01, 0.1, 0.3, 1]) {
      const shown = 0.3 * glowShown(0.3, sunlit, 1, look);
      expect(shown + sunlit).toBeGreaterThanOrEqual(0.3);
      expect(shown).toBeLessThan(0.3);
    }
  });

  it('keeps a share of itself where sunlight outshines it', () => {
    expect(glowShown(0.01, 1, 1, look)).toBe(look.byDay);
    // Ground far hotter than any at night counts for no more by day than the night has.
    expect(glowShown(0.3, 0, 1, { byDay: 0.1, night: 0.4 })).toBeCloseTo(0.4);
  });
});
