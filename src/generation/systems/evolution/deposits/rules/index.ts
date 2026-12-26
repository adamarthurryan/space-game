/**
 * The deposit rules' tables (S16-11 in planning/sprint-16.md), in the order they are tried: one
 * file per table, odds and bands as named constants at the top. A rule that reads another's
 * deposits (`reads`) comes after it.
 */

import type { DepositRule } from '../rule';
import { HISTORY_RULES } from './history';
import { ICE_RULES } from './ices';
import { ROCK_RULES } from './rock';

/** Every deposit rule, in table order: ices and gases, rock and metal, then concentrated. */
export const DEPOSIT_RULES: readonly DepositRule[] = [
  ...ICE_RULES,
  ...ROCK_RULES,
  ...HISTORY_RULES,
];
