/** Stage 6's rules for water (planning/sprint-15.md): oxidising water (S15-26). */

import { hasSeas, hasSurface } from '../processes';
import { reachedThisStep, type Rule } from '../rule';
import { isGiant } from '../state';

/**
 * Without oxygen-making life, a body whose surface has been wet this many years has one chance of
 * `OXIDISING_CHANCE` that its water became oxidising (S15-26, the deposit rules' uranium line).
 */
export const OXIDISING_WET_YEARS = 1e9;
export const OXIDISING_CHANCE = 0.1;

export const WATER_RULES: readonly Rule[] = [
  {
    id: 'oxidising-by-life',
    applies: (f) => !isGiant(f),
    when: (s) => s.life === 'oxygen-making' && !s.oxidising,
    odds: 1,
    once: true,
    effect: () => ({ oxidising: true }),
    log: 'Oxygen from life made the water oxidising',
  },
  {
    id: 'oxidising-water',
    applies: (f) => !isGiant(f),
    when: (s, f, c) =>
      !s.oxidising &&
      hasSurface(s, f) &&
      hasSeas(s, c.time) &&
      reachedThisStep(s.wetYears, c.dt, OXIDISING_WET_YEARS),
    odds: OXIDISING_CHANCE,
    once: true,
    effect: () => ({ oxidising: true }),
    log: 'The long-lived seas became oxidising',
  },
];
