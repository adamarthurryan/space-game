/**
 * Stage 6's rules for a body's interior (planning/sprint-15.md): plate tectonics starting and
 * stopping (S15-25), and lava plains (S15-29, S16c-39).
 */

import { next } from '../../../../foundation/math/rng';
import { basinsOn, bombardment, floodedShare } from '../craters';
import {
  hasSeas,
  hasSurface,
  heatFallsUnder,
  interiorHeat,
  isOverturning,
  outgassingShare,
  platesAir,
  resurfacing,
  settled,
  SURFACE_VOLCANISM,
  surfaceVolcanic,
  type Process,
  type Step,
} from '../processes';
import { chancePerGyr, type Rule } from '../rule';
import type { BodyStateValues } from '../../../../model/system/record';
import { isGiant, type BodyFixed, type StepContext } from '../state';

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
 * Lava plains: a rocky body's volcanoes flood its low ground with dark lava, never an icy one's, whose
 * rock lies under its ice. They come with the first basin flooded (S16c-39: `floodedShare` of the
 * basins there are makes one), or, on a body that melted through, once its volcanoes have been active
 * this many years over its old crust (S15-29: the Moon's maria came some 0.5 to 1 billion years after
 * its magma ocean). Certain. The deposit rules roll whether such plains hold titanium-rich ore.
 */
export const LAVA_PLAINS_AFTER = 3e8;

const YEARS_PER_GYR = 1e9;
const platesPerGyr = (s: Readonly<BodyStateValues>) =>
  Math.min(PLATES_MAX_PER_GYR, PLATES_PER_GYR_PER_HEAT * s.heat);
/** Since when in the step there have been seas for plates to begin in. */
const seasSince = (c: StepContext, step: Step) =>
  Math.min(c.time, Math.max(step.floor, step.dates.waterState ?? 0));

/** Ground plates stopped remaking is bare, and gathers craters from then. */
const barePlates: Process = (_s, _f, c) => {
  const time = c.time - c.dt;
  const none = { craters: 0, shownCraters: 0, bareCraters: 0 };
  return { set: { renewedAt: time, clearedAt: time, ...none } };
};

const platesAllowed: Rule['applies'] = (f) =>
  f.role === 'planet' &&
  !isGiant(f) &&
  !f.icy &&
  f.solidMass >= PLATES_MASS[0] &&
  f.solidMass <= PLATES_MASS[1];

/** Afterwards: the air plates lock away or no longer do, the ground they remake or no longer do. */
const afterPlates = () => [platesAir, settled, resurfacing, bombardment];

/** The end of the last overturn of this step, if there was one. */
const lidWhole = (step: Step) => step.dates.overturnUntil ?? 0;

/** The basins lava has flooded on a surface. */
const floodedBasins = (
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
  time = c.time,
): number => basinsOn(s, f, time, c.star.age) * floodedShare(s);

/** Until when, in this step, volcanoes the surface shows were active; undefined for none. */
function lavaUntil(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
  step: Step,
): number | undefined {
  if (surfaceVolcanic(s, f)) return c.time;
  const ended = !s.volcanic && hasSurface(s, f) && outgassingShare(s, f) >= SURFACE_VOLCANISM;
  return ended && s.volcanicEnd !== undefined && s.volcanicEnd > step.from
    ? s.volcanicEnd
    : undefined;
}

export const INTERIOR_RULES: readonly Rule[] = [
  {
    id: 'plates-stopped',
    applies: platesAllowed,
    when: (s, _f, c) => s.tectonics === 'plate' && (!hasSeas(s, c.time) || s.heat < PLATES_HEAT),
    odds: 1,
    effect: () => ({ tectonics: 'stagnant' }),
    // With the seas or as the heat fell too low, whichever came first.
    time: (s, f, c, step) => {
      const dry = hasSeas(s, c.time) ? c.time : (step.dried ?? step.cause);
      if (s.heat >= PLATES_HEAT) return dry;
      const heat = (time: number) => interiorHeat(f, time);
      return Math.min(dry, heatFallsUnder(heat, PLATES_HEAT, step.from, c.time));
    },
    then: () => [barePlates, ...afterPlates()],
    log: 'Plate tectonics stopped',
  },
  {
    id: 'plates-began',
    applies: platesAllowed,
    // Not under a crust that is foundering, as an overturn is what comes without plates.
    when: (s, f, c) =>
      s.tectonics === 'stagnant' &&
      hasSurface(s, f) &&
      hasSeas(s, c.time) &&
      s.heat >= PLATES_HEAT &&
      !isOverturning(s, c.time),
    odds: (s, _f, c, step) => chancePerGyr(platesPerGyr(s), c.time - seasSince(c, step)),
    effect: () => ({ tectonics: 'plate' }),
    // At random while it could, by the same odds, and after an overturn in the step.
    time: (s, _f, c, step, rng) => {
      const from = Math.max(seasSince(c, step), lidWhole(step));
      const all = chancePerGyr(platesPerGyr(s), c.time - from);
      const rate = -Math.log(1 - platesPerGyr(s)) / YEARS_PER_GYR;
      return from - Math.log(1 - next(rng!) * all) / rate;
    },
    then: afterPlates,
    log: 'Plate tectonics began',
  },
  {
    id: 'lava-plains',
    applies: (f) => !isGiant(f) && !f.icy,
    when: (s, f, c, step) => {
      const until = lavaUntil(s, f, c, step);
      if (until === undefined) return false;
      const old = s.melt === 'full' && until - (s.volcanicStart ?? until) >= LAVA_PLAINS_AFTER;
      return old || floodedBasins(s, f, c) >= 1;
    },
    odds: 1,
    once: true,
    effect: () => ({}),
    // Once the volcanoes were old enough, or as the first basin filled, as the craters grew over the step.
    time: (s, f, c, step) => {
      const until = lavaUntil(s, f, c, step)!;
      const least = Math.max(step.floor, s.volcanicStart!);
      const old = s.melt === 'full' ? s.volcanicStart! + LAVA_PLAINS_AFTER : Infinity;
      const now = floodedBasins(s, f, c);
      let filled = Infinity;
      if (now >= 1) {
        const { shownCraters, bareCraters, clearedAt } = step;
        const start = { ...s, shownCraters, bareCraters, clearedAt };
        const was = Math.min(1, floodedBasins(start, f, c, step.from));
        filled = now > was ? step.from + (c.dt * (1 - was)) / (now - was) : step.from;
      }
      return Math.min(until, Math.max(least, Math.min(old, filled)));
    },
    log: 'Lava flooded the low ground and old basins, leaving dark plains',
  },
];
