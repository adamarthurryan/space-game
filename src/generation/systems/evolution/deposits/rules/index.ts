/**
 * The deposit rules' tables (S16-11 in planning/sprint-16.md), in the order they are tried: one
 * file per table, odds and bands as named constants at the top. The ices and rock tables are
 * built (step 4); the history table comes with step 5.
 */

import type { DepositRule } from '../rule';
import { ICE_RULES } from './ices';
import { ROCK_RULES } from './rock';

/** Every deposit rule, in table order: ices and gases, then rock and metal. */
export const DEPOSIT_RULES: readonly DepositRule[] = [...ICE_RULES, ...ROCK_RULES];
