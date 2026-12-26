/**
 * Stage 6's rules for life (S15-27 in planning/sprint-15.md), by the deposit rules' table
 * (planning/notes/deposit-rules.md). Each step's chance is rolled once, when its condition is first
 * met. The odds (sprint 16's checkpoint): life is taken to be near-inevitable where the conditions
 * the model tracks are met (an ocean that lasts, or one under ice on rock), so each roll is an even
 * chance, the half standing for the conditions it doesn't track (chemistry, energy sources,
 * stability over the ages). Over seed-1 to seed-1000 that gives surface life ever in about 27% of
 * systems and life under ice in about 36%. Life under ice is hidden: it is kept in the state for the summary's
 * `hidden`, never put on a `Body`.
 */

import { hasSurface } from '../processes';
import { reachedThisStep, type Rule } from '../rule';
import { isGiant, type BodyFixed } from '../state';

/** Simple life: a surface ocean that has lasted this many years… */
export const SIMPLE_LIFE_YEARS = 1e9;
/** …gives it this one chance. */
export const SIMPLE_LIFE_CHANCE = 0.5;
/** Life under ice: an ocean under ice that has lasted this many years… */
export const UNDER_ICE_YEARS = 1e9;
/** …gives it this one chance (hidden: no effect on the air or the deposits). */
export const UNDER_ICE_CHANCE = 0.5;
/** Oxygen-making life: simple life, and a surface ocean lasting this many years more… */
export const OXYGEN_LIFE_YEARS = 2e9;
/** …gives it this one chance. */
export const OXYGEN_LIFE_CHANCE = 0.5;

/**
 * Life under ice needs its ocean on rock (the deposit rules: "touching a rocky core"): under more
 * water than this weighs, Pa, high-pressure ices (ice V and VI, from ~0.35 GPa near 0 °C) lie
 * between the ocean and the rock, as in Ganymede, Titan and Callisto but not Europa or Enceladus
 * (Vance et al. 2018, "Geophysical investigations of habitability in ice-covered ocean worlds").
 */
export const ROCK_FLOOR_PRESSURE = 3.5e8;
const EARTH_G = 9.80665;
const KG_PER_EARTH_MASS = 5.9722e24;
const M_PER_EARTH_RADIUS = 6.371e6;

/** Whether an icy body's water is shallow enough for an ocean under its ice to touch its rock. */
export function oceanOnRock(f: BodyFixed): boolean {
  const weight = f.ingredients.water * KG_PER_EARTH_MASS * f.gravity * EARTH_G;
  const area = 4 * Math.PI * (f.radius * M_PER_EARTH_RADIUS) ** 2;
  return area > 0 && weight / area < ROCK_FLOOR_PRESSURE;
}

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
    applies: (f) => solid(f) && f.icy && oceanOnRock(f),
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
