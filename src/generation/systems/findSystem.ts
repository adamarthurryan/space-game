/**
 * Test support: the first generated system with a feature a test needs, so that no test rests on a
 * seed that the next change of the generator takes the feature from (step 15 of sprint 16c). Used by
 * unit tests here and in `app/`, and by the smoke tests through `test/smoke/find.mjs`. Not for a test
 * that records a seed's exact values on purpose.
 */

import { J2000_JD } from '../../foundation/math/time';
import { generateSystem } from './generate';
import { seedsOf } from './stats';
import type { GeneratedSystem } from './types';

/** Seeds looked through before giving up: about 2 s of them. */
export const MOST_SEEDS = 600;

/**
 * The first of seed-1, seed-2… for which `pick` finds something, with what it found (a body's id,
 * say; anything but undefined, null and false). `what` names the feature in the error thrown if none
 * of `most` seeds has it.
 */
export function findSystem<T>(
  what: string,
  pick: (g: GeneratedSystem) => T | undefined | null | false,
  { most = MOST_SEEDS, epochJd = J2000_JD }: { most?: number; epochJd?: number } = {},
): GeneratedSystem & { seed: string; found: T } {
  for (const seed of seedsOf({ prefix: 'seed-', from: 1, count: most })) {
    const g = generateSystem({ seed, epochJd });
    const found = pick(g);
    if (found !== undefined && found !== null && found !== false) return { ...g, seed, found };
  }
  throw new Error(`findSystem: none of seed-1 to seed-${most} has ${what}`);
}
