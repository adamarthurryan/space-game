/**
 * Stage 6's rules for a body's interior (planning/sprint-15.md): plate tectonics starting and
 * stopping (S15-25), and lava plains after a magma ocean (S15-29).
 */

import { hasSurface } from '../processes';
import { chancePerGyr, type Rule } from '../rule';
import { isGiant } from '../state';

/** Plate tectonics may start on a rocky planet of this many Earth masses (solids)… (S15-25) */
export const PLATES_MASS = [0.5, 5] as const;
/** …with liquid surface water and at least this heat (relative to Earth's today); it stops below. */
export const PLATES_HEAT = 0.5;
/**
 * The chance per billion years that plates start, per unit of heat: ~30% a Gyr at Earth's heat
 * today, more on a young, hot planet (S15-25's "~30% per billion years", scaled by heat so that an
 * Earth-like start usually gets plates before its carbon dioxide builds up; step 7 tunes it).
 */
export const PLATES_PER_GYR_PER_HEAT = 0.3;
/** …but never more than this per billion years. */
export const PLATES_MAX_PER_GYR = 0.9;
/** A body with a full magma ocean whose volcanoes become active gets later lava plains (S15-29). */
export const LAVA_PLAINS_CHANCE = 0.4;

const platesAllowed: Rule['applies'] = (f) =>
  f.role === 'planet' &&
  !isGiant(f) &&
  !f.icy &&
  f.solidMass >= PLATES_MASS[0] &&
  f.solidMass <= PLATES_MASS[1];

export const INTERIOR_RULES: readonly Rule[] = [
  {
    id: 'plates-stopped',
    applies: platesAllowed,
    when: (s) => s.tectonics === 'plate' && (s.waterState !== 'liquid' || s.heat < PLATES_HEAT),
    odds: 1,
    effect: () => ({ tectonics: 'stagnant' }),
    log: 'Plate tectonics stopped',
  },
  {
    id: 'plates-began',
    applies: platesAllowed,
    when: (s, f) =>
      s.tectonics === 'stagnant' &&
      hasSurface(s, f) &&
      s.waterState === 'liquid' &&
      s.heat >= PLATES_HEAT,
    odds: (s, _f, c) =>
      chancePerGyr(Math.min(PLATES_MAX_PER_GYR, PLATES_PER_GYR_PER_HEAT * s.heat), c.dt),
    effect: () => ({ tectonics: 'plate' }),
    log: 'Plate tectonics began',
  },
  {
    id: 'lava-plains',
    applies: (f) => !isGiant(f),
    // One roll, when the volcanoes become active after the magma ocean.
    when: (s, _f, c) => s.melt === 'full' && s.volcanic && s.volcanicStart === c.time,
    odds: LAVA_PLAINS_CHANCE,
    once: true,
    effect: () => ({}),
    log: 'Lava flooded the old magma ocean’s crust, leaving dark plains',
  },
];
