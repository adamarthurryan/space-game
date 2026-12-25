import { describe, expect, it } from 'vitest';
import { fitMenu, MENU_MARGIN_PX } from './menuFit';

describe('fitMenu (S12-23)', () => {
  it('opens below when it fits, capped at the room below', () => {
    expect(fitMenu(100, 120, 0, 900, 300)).toEqual({ side: 'below', maxHeight: 900 - 120 - 8 });
  });

  it('flips above when below is short and above has more room', () => {
    expect(fitMenu(700, 720, 0, 900, 400)).toEqual({ side: 'above', maxHeight: 700 - 8 });
  });

  it('stays below when it is short there but above has less room', () => {
    expect(fitMenu(300, 320, 0, 900, 800)).toEqual({ side: 'below', maxHeight: 900 - 320 - 8 });
  });

  it('fits a point anchor inside narrowed bounds', () => {
    expect(fitMenu(500, 500, 200, 600, 250, MENU_MARGIN_PX)).toEqual({
      side: 'above',
      maxHeight: 292,
    });
  });

  it('never gives a negative height', () => {
    expect(fitMenu(-50, -40, 0, 900, 100).maxHeight).toBeGreaterThanOrEqual(0);
  });
});
