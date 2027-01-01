/**
 * What an embryo's blow leaves on the planet it struck (S16c-29 in planning/sprint-16c.md), and
 * tilts that wander (S16c-28): stage 5 draws both, stage 6 and the conversion read them. Pure but for
 * the draws.
 */

import { next, range, type Rng } from '../../foundation/math/rng';
import type { BodyId } from '../../model/system/body';
import { purposeRng } from './seed';
import type { GiantImpact, Ingredient, StarFacts } from '../../model/system/record';
import type { WorkingBody, WorkingSystem } from './types';
import { isLocked } from './tides';

/**
 * An impactor at most this share of a rocky planet's mass may leave one hemisphere's crust thinner
 * than the other: the 1 600 to 2 700 km bodies that could have made Mars's lowlands (Marinova,
 * Aharonson & Asphaug 2008, Nature 453, 1216), up to (2 700 / 6 779)³ of Mars at 0.85 of its density.
 * A larger one melts the whole crust, and nothing is left of it.
 */
export const TWO_FACED_MOST = 0.053;
/**
 * …if it strikes at 30° to 60°, as they found: half of all impacts do (their angles go as sin 2θ,
 * Shoemaker 1962). Head-on it melts too much, grazing it too little.
 */
export const TWO_FACED_CHANCE = 0.5;
/**
 * The chance that a larger one tears off the mantle instead of adding to the planet: 5% of planets'
 * last giant impacts were erosive in Stewart & Leinhardt's (2012, ApJ 751, 32) 161 planets.
 */
export const STRIP_CHANCE = 0.05;
/**
 * The share of its rock (and of its water, which lies in and on it) such a blow takes, evenly: up to
 * what made a Mercury (70% iron) of a body with Earth's third, 0.8 of the rock (Benz et al. 2007,
 * Space Sci. Rev. 132, 189; Asphaug & Reufer 2014, Nature Geoscience 7, 564).
 */
export const STRIP_SHARE: readonly [number, number] = [0.3, 0.8];
/**
 * The chance that a planet with no large moon to steady it has a tilt that wanders (Laskar & Robutel
 * 1993, Nature 361, 608: any of the four rocky planets could have been chaotic; Mars still is, and
 * Earth would be without the Moon). It is then as likely to point one way as another. To tune.
 */
export const CHAOTIC_TILT_CHANCE = 0.3;

/**
 * What a blow of this `share` leaves on `b`, from its own stream: a mantle stripped or a crust thinner
 * on one side, both only on a rocky planet, or a tilt that points anywhere, since the last giant
 * impact sets a planet's spin (Agnor, Canup & Levison 1999, Icarus 142, 219; Kokubo & Ida 2007, ApJ
 * 671, 2082).
 */
export function drawOutcome(
  b: Pick<WorkingBody, 'kind'>,
  share: number,
  rng: Rng,
): Pick<GiantImpact, 'outcome' | 'stripped'> {
  const roll = next(rng);
  const stripped = range(rng, ...STRIP_SHARE);
  if (b.kind !== 'rocky') return { outcome: 'knocked-over' };
  if (share <= TWO_FACED_MOST) {
    return { outcome: roll < TWO_FACED_CHANCE ? 'two-faced' : 'knocked-over' };
  }
  return roll < STRIP_CHANCE
    ? { outcome: 'stripped-mantle', stripped }
    : { outcome: 'knocked-over' };
}

/** What a stripped mantle takes with it, M⊕ by ingredient. */
export const strippedOff = (mass: Readonly<Record<Ingredient, number>>, stripped: number) => ({
  rock: mass.rock * stripped,
  water: mass.water * stripped,
});

/**
 * A planet as its giant impact left it: `b` itself unless its mantle was stripped. Stage 5 keeps
 * `ws.bodies` as they are (S14-2) and stage 6 takes the mass off at the blow's date, so whatever
 * comes after the blow and reads the planet's mass before the end of stage 6 (its moons' room and
 * orbits, its own bombardment, its tidal lock) reads this.
 */
export function afterImpact(ws: Pick<WorkingSystem, 'giantImpacts'>, b: WorkingBody): WorkingBody {
  const stripped = ws.giantImpacts[b.id]?.stripped;
  if (stripped === undefined) return b;
  const off = strippedOff(b.mass, stripped);
  const mass = { ...b.mass, rock: b.mass.rock - off.rock, water: b.mass.water - off.water };
  return { ...b, mass };
}

/**
 * Stage 5's step for wandering tilts (S16c-28), after the moons: `<planet>/tilt`, on solid planets
 * that turn freely and have no moon a giant impact threw off. Changes nothing but `chaoticTilt`.
 */
export function unsteadyTilts(ws: WorkingSystem, rng: Rng, star: StarFacts): WorkingSystem {
  const chaoticTilt: Record<BodyId, true> = {};
  for (const b of ws.bodies) {
    if (b.kind === 'gas-giant' || b.kind === 'ice-giant') continue;
    if (isLocked(afterImpact(ws, b), star)) continue;
    if (ws.moons.some((m) => m.planetId === b.id && m.origin === 'impact')) continue;
    if (next(purposeRng(rng, b.id, 'tilt')) < CHAOTIC_TILT_CHANCE) chaoticTilt[b.id] = true;
  }
  return { ...ws, chaoticTilt };
}

/** Whether a planet's tilt may point anywhere: knocked over by its giant impact, or wandering. */
export const tiltIsFree = (
  ws: Pick<WorkingSystem, 'giantImpacts' | 'chaoticTilt'>,
  id: BodyId,
): boolean => ws.giantImpacts[id]?.outcome === 'knocked-over' || ws.chaoticTilt[id] === true;
