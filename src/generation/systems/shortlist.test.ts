import { describe, expect, it } from 'vitest';
import { SHORTLIST, SHORTLIST_GENERATOR_VERSION } from '../../foundation/content/shortlist';
import { normaliseSeed, seedProblem } from './seed';
import { GENERATOR_VERSION } from './types';

/** The parts of the shortlist (`foundation/content/shortlist.ts`) that only the generator can check. */
describe("the system browser's shortlist", () => {
  it('was picked for this version of the generator', () => {
    expect(
      SHORTLIST_GENERATOR_VERSION,
      `GENERATOR_VERSION is now ${GENERATOR_VERSION}, but the shortlist in src/foundation/content/shortlist.ts was ` +
        `picked for ${SHORTLIST_GENERATOR_VERSION}. Its seeds may give other systems: check that each ` +
        'reason is still true (npm run describe -- <seed> --brief), replace those that are not, then ' +
        'set SHORTLIST_GENERATOR_VERSION',
    ).toBe(GENERATOR_VERSION);
  });

  it('holds valid seeds in canonical form', () => {
    for (const { seed } of SHORTLIST) {
      expect(seedProblem(seed), seed).toBeNull();
      expect(normaliseSeed(seed)).toBe(seed);
    }
  });
});
