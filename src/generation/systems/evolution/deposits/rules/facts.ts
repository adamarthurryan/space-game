/**
 * What the deposit tables read about a body, shared by `ices.ts`, `rock.ts` and `history.ts`
 * (S16-11 in planning/sprint-16.md). Pure; draws nothing.
 */

import { DEPOSIT_BANDS, type RawMaterialId } from '../../../../../foundation/content/materials';
import type { AtmosphereGas, SurfaceType } from '../../../../../model/system/body';
import type { Chemistry } from '../../../types';
import type { DepositInput } from '../rule';
import type { Range } from '../size';

/** A small body or a small moon: no stage 6 state, the whole body within reach (S16-14). */
export const isSmall = (input: DepositInput): boolean =>
  input.role === 'small-body' || input.role === 'small-moon';

/** Earth masses of solids: all but the gas. */
export function solidsOf(input: DepositInput): number {
  const i = input.fixed.ingredients;
  return i.iron + i.rock + i.water + i.ices;
}

/** A share of the solids, 0 if there are none. */
function ofSolids(input: DepositInput, mass: number): number {
  const solids = solidsOf(input);
  return solids > 0 ? mass / solids : 0;
}

/** The share of the solids that is rock (silicates). */
export const rockShare = (input: DepositInput): number =>
  ofSolids(input, input.fixed.ingredients.rock);

/** The share of the solids that is rock and metal: all but the ice. */
export const stonyShare = (input: DepositInput): number =>
  ofSolids(input, input.fixed.ingredients.rock + input.fixed.ingredients.iron);

/** The share of the solids that is ice (the `water` and `ices` ingredients). */
export const iceTotalShare = (input: DepositInput): number =>
  ofSolids(input, input.fixed.ingredients.water + input.fixed.ingredients.ices);

/**
 * The share of the solids that is one ice. The body's ice is its `water` and `ices` ingredients
 * together; its chemistry splits it (S16-5), so the five ices add up to the ice's share.
 */
export function iceShare(input: DepositInput, ice: keyof Chemistry['ices']): number {
  const i = input.fixed.ingredients;
  return ofSolids(input, (i.water + i.ices) * input.chemistry.ices[ice]);
}

/** Where in the star's disk its ices are found, AU: a moon's `iceFrom` (S16c-43), or where it formed. */
export const iceOrigin = (input: DepositInput): number =>
  input.fixed.iceFrom ?? input.fixed.formedAt;

/** The body holds some of the ice: it formed beyond the water line, or caught some of the next. */
export const hasIce = (input: DepositInput, ice: keyof Chemistry['ices']): boolean =>
  iceShare(input, ice) > 0;

/** bar at the surface, all gases together: 0 without stage 6 values. */
export function pressureOf(input: DepositInput): number {
  let p = 0;
  for (const v of Object.values(input.values?.air ?? {})) p += v ?? 0;
  return p;
}

/** One gas's share of the air, 0 if there is none. */
export function gasShare(input: DepositInput, gas: Exclude<AtmosphereGas, 'none'>): number {
  const p = pressureOf(input);
  return p > 0 ? (input.values?.air[gas] ?? 0) / p : 0;
}

/** Keeps air: stage 6 says it isn't airless. */
export const keepsAir = (input: DepositInput): boolean =>
  input.values !== undefined && !input.values.airless;

/** Surfaces of bare rock within reach: not molten, not under a global ocean or ice. */
const ROCKY_SURFACES: ReadonlySet<SurfaceType> = new Set([
  'volcanic',
  'cratered',
  'desert',
  'continental',
]);

/** A stepped body of rock whose rock is within reach (S16-14). */
export const rockySurface = (input: DepositInput): boolean =>
  input.world !== undefined && !input.fixed.icy && ROCKY_SURFACES.has(input.world.surface);

/**
 * A stepped icy body whose rock and ice never separated (S16c-13), its frozen surface dirty ice:
 * rock within reach, for the bulk rock rules (`silicate-rock`, `carbonaceous-rock`), as Callisto's
 * dark, rock-laden surface is.
 */
export const dirtyIce = (input: DepositInput): boolean =>
  input.world !== undefined &&
  input.fixed.icy &&
  input.values?.layering === 'mixed' &&
  (input.world.surface === 'icy' || input.world.surface === 'cratered-ice');

/**
 * A single value for a bulk material's hidden number (S16-12: a bulk material keeps its share of
 * the body or the air), clamped to its bulk band. Draws nothing.
 */
export function shareBand(material: RawMaterialId, share: number): Range {
  const [lo, hi] = DEPOSIT_BANDS[material].bulk ?? [0, 1];
  const v = Math.min(hi, Math.max(lo, share));
  return [v, v];
}
