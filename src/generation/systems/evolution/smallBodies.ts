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
import { smallRadiusKm, totalMass } from '../physical';
import { purposeRng } from '../seed';
import type {
  HistoryEntry,
  Ingredient,
  SmallBodyGroup,
  StarFacts,
  WorkingSmallBody,
} from '../types';
import { aluminiumHeat, ICY_SHARE, meltOf } from './state';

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
};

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
  const [from, to] = BROKEN_AT;
  const brokenAt = Math.min(star.age, Math.max(b.formedTime, from * (to / from) ** next(rng)));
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
