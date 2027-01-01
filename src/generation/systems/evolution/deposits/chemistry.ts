/**
 * A body's chemistry (S16-4, S16-5): the system's element ratios, measured against rock, times the
 * body's own scatter, and the make-up of its ices by where it formed against the ice lines. Pure; the scatter is
 * drawn by the caller from the body's own stream. Read by the deposit rules only: the five
 * ingredients, and so every mass, radius and world, are unchanged.
 */

import { normal, type Rng } from '../../../../foundation/math/rng';
import { ELEMENT_KEYS } from '../../cloud';
import type { ElementMix, IceLines, StarFacts } from '../../../../model/system/record';
import type { Chemistry } from '../../types';

/** σ of a body's own log-normal scatter round the system's ratios (S16-4). Phosphorus is wider:
 *  Mars holds about ten times Earth's. */
export const BODY_SCATTER: Readonly<ElementMix> = {
  phosphorus: 0.5,
  sulfur: 0.25,
  carbonToOxygen: 0.25,
  uranium: 0.25,
};

/** The share of the next ice line out that a body still gets, for mixing (S16-5). */
export const ICE_MIXING = 0.1;
/** Carbon dioxide's share of the ice beyond its line, at the Sun's C/O. */
export const CARBON_DIOXIDE_SHARE = 0.15;
/** Ammonia's share of the ice beyond its line: about 1% (deposit rules, from comets 67P and Halley). */
export const AMMONIA_SHARE = 0.01;
/** Methane's share of the ice beyond the methane line, at the Sun's C/O. */
export const METHANE_SHARE = 0.1;
/** Nitrogen as a share of the ammonia's and methane's: scarce far out (deposit rules). */
export const NITROGEN_SHARE = 0.1;
/** Carbon ices (methane, carbon dioxide) scale as (C/O)^CO_SHIFT, taken from the water. */
export const CO_SHIFT = 2;
/**
 * Water is at least this share of any body's ice: the other ices are scaled down to leave it. In
 * comets it is most of the ice (67P's and Halley's about 80%); without a floor a body whose own C/O
 * scattered high (about 2 times the Sun's, 3σ) had carbon ices filling all of it and no water ice
 * (step 6 of sprint 16: Triton and Pluto lost their water ice in 1 run of 200). Low enough that a
 * system at the C/O limit, with no scatter, is untouched (its other ices are about 0.68).
 */
export const MIN_WATER_ICE = 0.25;

export type IceShares = Chemistry['ices'];

/** A body's scatter: one normal per element, in log terms (S16-4). Draws four numbers. */
export function drawScatter(rng: Rng): ElementMix {
  const out = { phosphorus: 0, sulfur: 0, carbonToOxygen: 0, uranium: 0 };
  for (const key of ELEMENT_KEYS) out[key] = normal(rng, 0, BODY_SCATTER[key]);
  return out;
}

/** How much of an ice a body formed at `formedAt` has: 1 beyond the line, `ICE_MIXING` if the
 *  line is the next one out, else 0. */
function presence(line: number, formedAt: number, nextLine: number): number {
  if (line <= formedAt) return 1;
  return line === nextLine ? ICE_MIXING : 0;
}

/**
 * Shares of the `ices` ingredient by formation distance (S16-5), adding up to 1. Water is the
 * rest. `carbonToOxygen` is the body's ratio against the Sun's.
 */
export function iceMix(iceLines: IceLines, formedAt: number, carbonToOxygen: number): IceShares {
  const lines = [iceLines.water, iceLines.ammonia, iceLines.carbonDioxide, iceLines.methane];
  const nextLine = Math.min(...lines.filter((l) => l > formedAt));
  const shift = carbonToOxygen ** CO_SHIFT;
  const carbonDioxide =
    CARBON_DIOXIDE_SHARE * shift * presence(iceLines.carbonDioxide, formedAt, nextLine);
  const ammonia = AMMONIA_SHARE * presence(iceLines.ammonia, formedAt, nextLine);
  const methane = METHANE_SHARE * shift * presence(iceLines.methane, formedAt, nextLine);
  const nitrogen = NITROGEN_SHARE * (ammonia + methane);
  const others = carbonDioxide + ammonia + methane + nitrogen;
  // With every constant at its value and C/O within its limits the others stay under 0.7; scale
  // them down if a body's scatter pushes them past `1 − MIN_WATER_ICE`.
  const room = 1 - MIN_WATER_ICE;
  const scale = others > room ? room / others : 1;
  return {
    water: 1 - others * scale,
    carbonDioxide: carbonDioxide * scale,
    ammonia: ammonia * scale,
    methane: methane * scale,
    nitrogen: nitrogen * scale,
  };
}

/**
 * A star's mix measured against rock, not hydrogen (step 14c of sprint 16c): its phosphorus, sulfur
 * and uranium divided by its metals. A star with twice the Sun's of everything makes more rock, not
 * richer rock, so what a body's ore starts from is how much of the element comes with its iron and
 * silicon. C/O is a ratio already. The Sun's mix gives 1 throughout.
 */
export function rockMix({
  elements,
  metallicity,
}: Pick<StarFacts, 'elements' | 'metallicity'>): ElementMix {
  return {
    phosphorus: elements.phosphorus / metallicity,
    sulfur: elements.sulfur / metallicity,
    carbonToOxygen: elements.carbonToOxygen,
    uranium: elements.uranium / metallicity,
  };
}

/**
 * A body's chemistry from its system's mix (`rockMix`), the ice lines, where it formed and its
 * scatter (S16-4).
 */
export function chemistryOf(
  elements: ElementMix,
  iceLines: IceLines,
  formedAt: number,
  scatter: ElementMix,
): Chemistry {
  const own = { ...elements };
  for (const key of ELEMENT_KEYS) own[key] = elements[key] * Math.exp(scatter[key]);
  return { elements: own, ices: iceMix(iceLines, formedAt, own.carbonToOxygen) };
}
