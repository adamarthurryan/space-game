import { describe, expect, it } from 'vitest';
import { scrollTargetFor, stuckSide } from './stuck';

/** Sticky section titles (S12-7, S12-8 in planning/archive/sprint-12.md). */

const H = 28;
const pane = { top: 100, bottom: 700 };
const at = (top: number) => ({ top, bottom: top + H });

describe('stuckSide (S12-8)', () => {
  it('reads a header in its top slot, at each index, as stuck to the top', () => {
    for (let i = 0; i < 5; i++) expect(stuckSide(at(100 + i * H), pane, i, 5, H)).toBe('top');
  });

  it('reads a header in its bottom slot, at each index, as stuck to the bottom', () => {
    for (let i = 0; i < 5; i++) {
      expect(stuckSide(at(700 - (5 - i) * H), pane, i, 5, H)).toBe('bottom');
    }
  });

  it('reads a header between its slots as in its place', () => {
    expect(stuckSide(at(300), pane, 0, 5, H)).toBeNull();
    expect(stuckSide(at(300), pane, 4, 5, H)).toBeNull();
    // Just below its top slot, just above its bottom slot.
    expect(stuckSide(at(100 + 2 * H + 3), pane, 2, 5, H)).toBeNull();
    expect(stuckSide(at(700 - 3 * H - 3), pane, 2, 5, H)).toBeNull();
  });

  it('allows a pixel of rounding', () => {
    expect(stuckSide(at(100 + H + 0.6), pane, 1, 3, H)).toBe('top');
    expect(stuckSide(at(700 - H - 0.6), pane, 2, 3, H)).toBe('bottom');
  });
});

describe('scrollTargetFor (S12-8)', () => {
  it('puts the header right under the headers above it', () => {
    // Header 2's place is 900 px down the screen; the pane shows from 100, scrolled 400.
    const top = scrollTargetFor(400, 900, 100, 2, H);
    expect(top).toBe(400 + 900 - (100 + 2 * H));
    // After that scroll its place is its top slot.
    expect(900 - (top - 400)).toBe(100 + 2 * H);
  });

  it('scrolls up to a place above the pane', () => {
    expect(scrollTargetFor(800, -200, 100, 1, H)).toBe(800 - 200 - 100 - H);
  });

  it('is never negative', () => {
    expect(scrollTargetFor(10, 120, 100, 3, H)).toBe(0);
  });
});
