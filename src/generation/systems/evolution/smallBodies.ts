/**
 * Stage 6's pass over the small bodies (S15-30 in planning/sprint-15.md): one pass, no steps. Each
 * belt body and stray melts by its size and the aluminium-26 left when it formed (the deposit rules'
 * sizes, `meltOf`), an icy one at most partly, as the stepped bodies (step 7b); comets, which formed
 * late and far out, never melt. A belt body that formed an iron core (melted, not icy) may be a broken
 * core (step 7 of sprint 16): its rocky mantle knocked off in a collision, leaving an iron-rich
 * asteroid (the metal asteroids S14-20 left to this sprint). Its make-up changes, so its density and radius do too: the only small-body mass stage 6
 * changes. Small bodies have no large impacts of their own (S14-8 strikes planets and large moons),
 * so belt collisions are the way to a broken core.
 */

import { next, type Rng } from '../../../foundation/math/rng';
import { equilibriumTemperatureAt, smallRadiusKm, totalMass } from '../physical';
import { purposeRng } from '../seed';
import { contextAt, lastHeld } from './processes';
import type {
  HistoryEntry,
  Ingredient,
  SmallBodyGroup,
  StarFacts,
} from '../../../model/system/record';
import type { WorkingSmallBody } from '../types';
import { aluminiumHeat, ICY_SHARE, meltOf, type StepContext } from './state';

/**
 * A belt body that formed an iron core (melted at least partly, and not icy: the deposit rules' iron
 * cores from ~10 km at the Sun's aluminium-26) has this one chance of being a broken core. Step 7 of
 * sprint 16 raised it from 0.2, and let a partly melted body break, so that metal asteroids are a
 * main source of platinum (decision 616): cores outlast the mantles ground off them (the belt's
 * "missing mantle", Burbine et al. 1996).
 */
export const BROKEN_CORE_CHANCE = 0.5;
export const BROKEN_CORE_GROUPS: ReadonlySet<SmallBodyGroup> = new Set([
  'inner-belt',
  'outer-belt',
]);
/** A broken core keeps its iron and enough rock that iron is this share of its mass. */
export const BROKEN_IRON_SHARE = 0.85;
/** Years after collapse: when a broken core's mantle was knocked off, log-uniform. */
export const BROKEN_AT = [1e7, 1e9] as const;

/** The log lines of the small bodies' events, by id (`ruleText`). */
export const SMALL_BODY_TEXT: Readonly<Record<string, string>> = {
  'melted-partly': 'Early radioactive heat melted its interior partly, sinking some iron',
  'melted-through': 'Early radioactive heat melted it through, forming an iron core',
  'broken-core': 'A collision stripped its rocky mantle, leaving the iron core',
  'dried-out': "The red giant's heat drove off most of its ice",
};

/**
 * A comet or icy small body whose equilibrium temperature at periapsis passes this, K, round a star
 * past turnoff, loses most of its ices (S16b-14): water ice sublimates fast above about 180 K, which
 * is why comets become active inside about 3 AU of the Sun.
 */
export const ICE_LOSS_TEMPERATURE = 180;
/** The share of its water and other ices it loses. */
export const ICE_LOSS_SHARE = 0.9;

/**
 * Whether a small body is icy by the stepped bodies' rule (S15-23: solids at least `ICY_SHARE` water
 * and ices), so its rock never melts through below `ICY_FULL_MELT_MASS` (step 7b of sprint 15).
 */
export function isIcy(mass: Readonly<Record<Ingredient, number>>): boolean {
  const solids = totalMass(mass) - mass.gas;
  return solids > 0 && (mass.water + mass.ices) / solids >= ICY_SHARE;
}

/** A broken core's make-up, M⊕: its iron, with rock to `BROKEN_IRON_SHARE`; no ices or gas. */
export function brokenCoreMass(
  mass: Readonly<Record<Ingredient, number>>,
): Record<Ingredient, number> {
  const rock = Math.min(mass.rock, (mass.iron * (1 - BROKEN_IRON_SHARE)) / BROKEN_IRON_SHARE);
  return { iron: mass.iron, rock, water: 0, ices: 0, gas: 0 };
}

/**
 * One small body through stage 6: its melt, and whether it is a broken core, with its log. `rng` is
 * its own stream; two numbers are always drawn, so the odds can change without moving it.
 */
export function evolveSmallBody(
  b: WorkingSmallBody,
  star: Pick<StarFacts, 'earlyHeat' | 'age'>,
  rng: Rng,
): { body: WorkingSmallBody; entries: HistoryEntry[] } {
  const broken = next(rng) < BROKEN_CORE_CHANCE;
  // Within the star's life, for a young one.
  const from = Math.min(BROKEN_AT[0], star.age);
  const to = Math.min(BROKEN_AT[1], star.age);
  const brokenAt = Math.max(b.formedTime, from * (to / from) ** next(rng));
  // Comets formed late and far out, beyond the reach of the early heat: they never melt.
  const icy = isIcy(b.mass);
  const melt =
    b.group === 'comet'
      ? 'none'
      : meltOf(
          totalMass(b.mass),
          smallRadiusKm(b.mass),
          aluminiumHeat(star.earlyHeat, b.formedTime),
          icy,
        );
  const entries: HistoryEntry[] = [];
  if (melt === 'none') return { body: { ...b, melt, brokenCore: false }, entries };
  entries.push({
    stage: 'evolution',
    time: b.formedTime,
    event: melt === 'full' ? 'melted-through' : 'melted-partly',
    changes: { melt },
  });
  if (!(!icy && broken && BROKEN_CORE_GROUPS.has(b.group) && b.mass.iron > 0)) {
    return { body: { ...b, melt, brokenCore: false }, entries };
  }
  const mass = brokenCoreMass(b.mass);
  entries.push({
    stage: 'evolution',
    time: brokenAt,
    event: 'broken-core',
    data: { mass: totalMass(mass) },
  });
  return { body: { ...b, mass, melt, brokenCore: true }, entries };
}

/** Every small body through stage 6 (S15-30), each from `purposeRng(stage, id, 'small-body')`. */
export function evolveSmallBodies(
  smallBodies: readonly WorkingSmallBody[],
  star: Pick<StarFacts, 'earlyHeat' | 'age'>,
  stage: Rng,
): { body: WorkingSmallBody; entries: HistoryEntry[] }[] {
  return smallBodies.map((b) => evolveSmallBody(b, star, purposeRng(stage, b.id, 'small-body')));
}

/**
 * Drying out (S16b-14): a comet or icy small body (`isIcy`) whose equilibrium temperature at
 * periapsis today, at its widened orbit, is over `ICE_LOSS_TEMPERATURE` loses `ICE_LOSS_SHARE` of its
 * water and ices, logged `dried-out` when it was first that hot after `turnoff`; a comet is
 * then an extinct one, an asteroid (`dried`). Deterministic, no draw. Only the late steps are
 * looked at, so on the main sequence it changes nothing (S16b-35).
 */
export function dryOut(
  b: WorkingSmallBody,
  contexts: readonly StepContext[],
  turnoff: number,
): { body: WorkingSmallBody; entries: HistoryEntry[] } {
  const today = contexts.at(-1);
  if (!today || !(today.time > turnoff) || !(b.group === 'comet' || isIcy(b.mass))) {
    return { body: b, entries: [] };
  }
  const periapsis = b.a * (1 - b.e);
  const heat = (c: Pick<StepContext, 'luminosity' | 'orbitScale'>) =>
    equilibriumTemperatureAt(c.luminosity / (periapsis * c.orbitScale) ** 2);
  const temperature = heat(today);
  if (!(temperature > ICE_LOSS_TEMPERATURE)) return { body: b, entries: [] };
  const c = contexts.find((x) => x.time > turnoff && heat(x) > ICE_LOSS_TEMPERATURE) ?? today;
  const cool = (time: number) => !(heat(contextAt(c, time)) > ICE_LOSS_TEMPERATURE);
  const from = c.time - c.dt;
  const time = Math.max(turnoff, cool(from) ? lastHeld(cool, from, c.time) : from);
  const keep = 1 - ICE_LOSS_SHARE;
  return {
    body: {
      ...b,
      mass: { ...b.mass, water: b.mass.water * keep, ices: b.mass.ices * keep },
      dried: true,
    },
    entries: [{ stage: 'evolution', time, event: 'dried-out', data: { temperature } }],
  };
}
