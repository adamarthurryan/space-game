import { describe, expect, it } from 'vitest';
import { SHORTLIST } from '../../foundation/content/shortlist';
import { normaliseSeed, seedProblem } from './seed';

/** The parts of the shortlist (`foundation/content/shortlist.ts`) that only the generator can check. */
describe("the system browser's shortlist", () => {
  it('holds valid seeds in canonical form', () => {
    for (const { seed } of SHORTLIST) {
      expect(seedProblem(seed), seed).toBeNull();
      expect(normaliseSeed(seed)).toBe(seed);
    }
  });
});
