/**
 * Stage 6's rule for a moon's tides (S16c-6 in planning/sprint-16c.md): its resonant chain breaking.
 * The break's date is drawn in stage 5 (`resonance.ts`); from then the tidal heat dies away
 * (`tidalHeatAt`), which the `heat` process reads. The rule only logs it, at its own date.
 */

import type { Rule } from '../rule';
import { tidalHeatAt } from '../state';

export const TIDE_RULES: readonly Rule[] = [
  {
    id: 'resonance-broken',
    applies: (f) => f.chain?.brokenAt !== undefined,
    when: (_s, f, c) => c.time >= f.chain!.brokenAt!,
    odds: 1,
    once: true,
    effect: () => ({}),
    time: (_s, f) => f.chain!.brokenAt!,
    // The tidal heat it had while the chain held.
    data: (_s, f) => ({ tidalHeat: tidalHeatAt(f, f.chain!.brokenAt!) }),
    log: 'Its resonance with its neighbouring moons broke, and the tides that heated it began to die away',
  },
];
