/**
 * Stage 6's rules for life (S15-27 in planning/sprint-15.md), by the deposit rules' table
 * (planning/notes/deposit-rules.md). The odds are placeholders: tuning them to about 1 system in 20
 * with surface life is sprint 16's (decision 620). Each step's chance is rolled once, when its
 * condition is first met. Life under ice is hidden: it is kept in the state for the summary's
 * `hidden`, never put on a `Body`.
 */

import { hasSurface } from '../processes';
import { reachedThisStep, type Rule } from '../rule';
import { isGiant } from '../state';

/** Simple life: a surface ocean that has lasted this many years… */
export const SIMPLE_LIFE_YEARS = 1e9;
/** …gives it this one chance. */
export const SIMPLE_LIFE_CHANCE = 0.2;
/** Life under ice: an ocean under ice that has lasted this many years… */
export const UNDER_ICE_YEARS = 1e9;
/** …gives it this one chance (hidden: no effect on the air or the deposits). */
export const UNDER_ICE_CHANCE = 0.05;
/** Oxygen-making life: simple life, and a surface ocean lasting this many years more… */
export const OXYGEN_LIFE_YEARS = 2e9;
/** …gives it this one chance. */
export const OXYGEN_LIFE_CHANCE = 0.5;

const solid: Rule['applies'] = (f) => !isGiant(f);

export const LIFE_RULES: readonly Rule[] = [
  {
    id: 'life-ended',
    applies: solid,
    when: (s, f) => s.life !== 'none' && (s.waterState !== 'liquid' || !hasSurface(s, f)),
    odds: 1,
    effect: (_s, _f, c) => ({ life: 'none', lifeEnded: c.time }),
    log: 'Life on the surface died out with its seas',
  },
  {
    id: 'life-under-ice-ended',
    applies: (f) => solid(f) && f.icy,
    when: (s) => s.lifeUnderIce && !s.subsurfaceOcean,
    odds: 1,
    effect: () => ({ lifeUnderIce: false }),
    log: 'Life under the ice died out as its ocean froze',
  },
  {
    id: 'simple-life',
    applies: solid,
    when: (s, f, c) =>
      s.life === 'none' &&
      hasSurface(s, f) &&
      s.waterState === 'liquid' &&
      reachedThisStep(s.wetYears, c.dt, SIMPLE_LIFE_YEARS),
    odds: SIMPLE_LIFE_CHANCE,
    once: true,
    effect: () => ({ life: 'simple' }),
    log: 'Simple life began in the seas',
  },
  {
    id: 'oxygen-life',
    applies: solid,
    when: (s, f, c) =>
      s.life === 'simple' &&
      hasSurface(s, f) &&
      s.waterState === 'liquid' &&
      reachedThisStep(s.wetYears, c.dt, SIMPLE_LIFE_YEARS + OXYGEN_LIFE_YEARS),
    odds: OXYGEN_LIFE_CHANCE,
    once: true,
    effect: () => ({ life: 'oxygen-making' }),
    log: 'Life began to make oxygen',
  },
  {
    id: 'life-under-ice',
    applies: (f) => solid(f) && f.icy,
    when: (s, _f, c) =>
      !s.lifeUnderIce &&
      s.subsurfaceOcean &&
      s.oceanSince !== undefined &&
      reachedThisStep(c.time - s.oceanSince, c.dt, UNDER_ICE_YEARS),
    odds: UNDER_ICE_CHANCE,
    once: true,
    effect: () => ({ lifeUnderIce: true }),
    log: 'Life began in the ocean under the ice',
  },
];
