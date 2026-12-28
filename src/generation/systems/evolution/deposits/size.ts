/**
 * A deposit's hidden number and its size (S16-12, S16-13 in planning/sprint-16.md). Each function
 * draws what it needs from the stream it is given: the rule's, so no other rule's draws move.
 * Every number here is a placeholder, to tune at the checkpoint.
 */

import { next, type Rng } from '../../../../foundation/math/rng';
import type { DepositGrade, DepositSetting } from '../../../../model/system/body';
import type { DepositFixed, DepositInput } from './rule';

/** A range, low to high. */
export type Range = readonly [number, number];

/** A number log-uniform in `[lo, hi]` from one draw. */
export function logUniform([lo, hi]: Range, rng: Rng): number {
  if (lo === hi) return lo;
  return lo * (hi / lo) ** next(rng);
}

/**
 * The hidden number (S16-12): log-uniform inside the band, times `scale` (the body's element
 * ratio, where S16-6 says so), clamped to the band. One draw.
 */
export function hiddenNumber(band: Range, scale: number, rng: Rng): number {
  const [lo, hi] = band;
  return Math.min(hi, Math.max(lo, logUniform(band, rng) * scale));
}

/**
 * An ore of a rich rule that starts from `share` of the Sun's rock's element (step 14c of sprint
 * 16c): geology multiplies what the rock starts with, so half the uranium gives ore of half the
 * concentration. Drawn in the `rich` band, times the share: **rich** only if that is still in the
 * band, else **lean** with that concentration. The bands don't touch (uranium's leave 0.01 to 0.1%),
 * and what falls between them is kept at the lean band's top. At a share of 1 or more it is always
 * rich, and over the rich band's top it is kept there. The same single draw as `hiddenNumber`.
 */
export function concentratedOre(
  rich: Range,
  lean: Range,
  share: number,
  rng: Rng,
): { grade: DepositGrade; concentration: number } {
  const x = logUniform(rich, rng) * share;
  return x >= rich[0]
    ? { grade: 'rich', concentration: Math.min(rich[1], x) }
    : { grade: 'lean', concentration: Math.min(lean[1], Math.max(lean[0], x)) };
}

/** A deposit's rarity lies within this factor of its rule's median, either way (S16c-35). */
export const RARITY_SPREAD = 2;
/** …and within these. */
export const RARITY_LIMITS = [0.01, 1] as const;

/**
 * A deposit's hidden rarity (S16c-35): the share of its setting that holds it, so how hard it is to
 * find. Log-uniform round the median its rule gives. One draw.
 */
export function drawRarity(median: number, rng: Rng): number {
  const [lo, hi] = RARITY_LIMITS;
  const share = median * RARITY_SPREAD ** (2 * next(rng) - 1);
  return Math.min(hi, Math.max(lo, share));
}

/** Tonnes of a material that is `share` of a whole small body (a metal asteroid is its own ore). */
export function bodyTonnes(fixed: Pick<DepositFixed, 'massKg'>, share: number): number {
  return (fixed.massKg / 1000) * share;
}

/** How a regional deposit lies: how deep, over what share of the area, and its density. */
export interface SettingShape {
  /** km. */
  depthKm: number;
  /** The share of the body's surface (or of a crater's floor) it covers, log-uniform. */
  area: Range;
  /** t/m³. */
  density: number;
}

/** Rock and ore, t/m³. */
const ROCK = 3;
/** Ice, t/m³. */
const ICE = 0.93;

/**
 * The shape of a deposit by setting (S16-13), for planets and moons. A crater's area share is of
 * its own floor; the rest are of the whole surface. 'body' is a small body's whole mass
 * (`bodyTonnes`) and 'atmosphere' its whole column (`airTonnes`), so neither is here.
 */
export const SETTING_SHAPE: Readonly<
  Record<Exclude<DepositSetting, 'body' | 'atmosphere'>, SettingShape>
> = {
  // Concentrated ores in the crust: 30 m over 1 to 10% of it. Bulk rock is `BULK_CRUST`.
  crust: { depthKm: 0.03, area: [0.01, 0.1], density: ROCK },
  'lava-plains': { depthKm: 0.03, area: [0.01, 0.1], density: ROCK },
  crater: { depthKm: 0.03, area: [0.01, 0.1], density: ROCK },
  polar: { depthKm: 0.005, area: [1e-4, 1e-3], density: ICE },
  subsoil: { depthKm: 0.01, area: [0.1, 0.3], density: ICE },
  basin: { depthKm: 0.01, area: [1e-3, 0.01], density: ROCK },
  'surface-ice': { depthKm: 1, area: [1, 1], density: ICE },
  brine: { depthKm: 10, area: [1, 1], density: 1 },
  // Plankton in the sunlit 100 m, dry: some 35 g/m², as Earth's seas hold (6 Gt of carbon, Bar-On et
  // al. 2018, PNAS 115, 6506).
  ocean: { depthKm: 0.1, area: [1, 1], density: 3.5e-7 },
};

/** Bulk rock in the crust: 1 km over all of it. */
export const BULK_CRUST: SettingShape = { depthKm: 1, area: [1, 1], density: ROCK };

const M3_PER_KM3 = 1e9;

/**
 * Tonnes within reach of a regional deposit on a planet or moon (S16-13): the surface area (or a
 * crater's, for `craterKm`) times a share drawn log-uniformly in the shape's range (one draw where
 * the range is wide; none where it is a single value), times its depth and density.
 */
export function regionalTonnes(
  input: Pick<DepositInput, 'fixed'>,
  shape: SettingShape,
  rng: Rng,
  craterKm?: number,
): number {
  const area = craterKm !== undefined ? Math.PI * (craterKm / 2) ** 2 : input.fixed.areaKm2;
  return area * logUniform(shape.area, rng) * shape.depthKm * M3_PER_KM3 * shape.density;
}

/**
 * Tonnes of a gas that is `share` of the air: the whole column, P × area / g. `pressure` is bar.
 * Draws nothing.
 */
export function airTonnes(
  body: Pick<DepositFixed, 'areaKm2' | 'gravity'>,
  pressure: number,
  share: number,
): number {
  if (!(body.gravity > 0)) return 0;
  const kg = (pressure * 1e5 * body.areaKm2 * 1e6) / body.gravity;
  return (kg / 1000) * share;
}
