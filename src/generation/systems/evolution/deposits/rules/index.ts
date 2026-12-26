/**
 * The deposit rules' tables (S16-11 in planning/sprint-16.md), in the order they are tried: one
 * file per table, odds and bands as named constants at the top. Empty until steps 4 and 5 add the
 * ices, rock and history tables; the engine runs end to end with empty lists meanwhile.
 */

import type { DepositRule } from '../rule';

/** Every deposit rule, in table order. */
export const DEPOSIT_RULES: readonly DepositRule[] = [];
