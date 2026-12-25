/**
 * The shape of stage 6's rule tables (S15-11 in planning/sprint-15.md): typed data, one entry per
 * event that may or may not happen. Private to `generation/systems/`.
 */

import type { Rng } from '../../../foundation/math/rng';
import type { BodyFixed, BodyStateValues, StepContext } from './state';

export interface Rule {
  /** Also the history entry's `event`. */
  id: string;
  /** Who the rule applies to at all, checked once. */
  applies?: (f: BodyFixed) => boolean;
  when: (s: Readonly<BodyStateValues>, f: BodyFixed, c: StepContext) => boolean;
  /** Per step: a chance, or the chance for this step from dt (`perGyr`). 'once' rules stop after firing. */
  odds:
    | number
    | { perGyr: number }
    | ((s: Readonly<BodyStateValues>, f: BodyFixed, c: StepContext) => number);
  once?: boolean;
  effect: (
    s: Readonly<BodyStateValues>,
    f: BodyFixed,
    c: StepContext,
    rng: Rng,
  ) => Partial<BodyStateValues>;
  /** The line the developer view shows, e.g. 'Oceans boiled away in a runaway greenhouse'. */
  log: string;
}
