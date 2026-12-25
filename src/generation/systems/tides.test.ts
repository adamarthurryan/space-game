import { describe, expect, it } from 'vitest';
import { starFor } from './cloud';
import { isLocked, lockingTime } from './tides';
import type { WorkingBody } from './types';

const sun = starFor('G', 1, 4.6e9, 1, 1);
const redDwarf = starFor('M', 0.3, 5e9, 1, 1);

const body = (kind: WorkingBody['kind'], a: number, solids: number, gas = 0): WorkingBody => ({
  id: 'gen-p1',
  kind,
  mass: { iron: solids * 0.3, rock: solids * 0.7, water: 0, ices: 0, gas },
  a,
  e: 0.02,
  i: 0.01,
  formedAt: a,
  formedTime: 1e5,
});

describe('tidal locking (S13-23)', () => {
  it('locks planets close to the star', () => {
    expect(isLocked(body('rocky', 1, 1), sun)).toBe(false);
    expect(isLocked(body('rocky', 0.1, 1), sun)).toBe(true);
    expect(isLocked(body('gas-giant', 0.05, 10, 300), sun)).toBe(true); // a hot Jupiter
    expect(isLocked(body('gas-giant', 5, 10, 300), sun)).toBe(false);
    // Round a red dwarf, its temperate zone is locked.
    expect(isLocked(body('rocky', 0.1, 1), redDwarf)).toBe(true);
  });

  it('the time grows as the sixth power of the distance', () => {
    const earth = body('rocky', 1, 1);
    expect(lockingTime(earth, 2, 1, 1) / lockingTime(earth, 1, 1, 1)).toBeCloseTo(64, 9);
  });
});
