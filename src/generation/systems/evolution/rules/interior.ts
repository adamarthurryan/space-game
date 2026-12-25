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
/**
 * Lava plains (S15-29): a rocky body with a full magma ocean whose volcanoes have been active this
 * many years floods its old crust with dark lava (the Moon's maria came some 0.5 to 1 billion years
 * after its magma ocean). Certain, once reached: the deposit rules' ~40% is the chance that such
 * plains hold titanium-rich ore, which sprint 16 rolls. Never on an icy body, whose rock lies under
 * its ice (step 7 of sprint 15).
 */
export const LAVA_PLAINS_AFTER = 3e8;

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
    applies: (f) => !isGiant(f) && !f.icy,
    // Once, when the volcanoes after the magma ocean have lasted `LAVA_PLAINS_AFTER`.
    when: (s, _f, c) =>
      s.melt === 'full' &&
      s.volcanic &&
      s.volcanicStart !== undefined &&
      c.time - s.volcanicStart >= LAVA_PLAINS_AFTER,
    odds: 1,
    once: true,
    effect: () => ({}),
    log: 'Lava flooded the old magma ocean’s crust, leaving dark plains',
  },
];
