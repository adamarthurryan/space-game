/**
 * The features of a surface, placed first, as a list, and drawn second (S16d-20 in
 * planning/sprint-16d.md). Cheap (no pixels): what tests, the developer view and later surveys read.
 * Knows no colour (S16d-9).
 *
 * Only the types are here so far: `surfaceFeatures` throws until sprint 16d's step 3.
 */

import type { SurfaceInput } from './input';
import { notBuilt } from './notBuilt';

export type FeatureKind =
  | 'basin'
  | 'lava-plain'
  | 'sea'
  | 'dry-sea'
  | 'salt-flat'
  | 'ice-cap'
  | 'highland'
  | 'volcano'
  | 'rift'
  | 'ice-scar'
  | 'dark-side'
  | 'stained'
  | 'hot-pole';

export interface Feature {
  /** Stable within a body: its kind and number, as `basin-2`. */
  id: string;
  kind: FeatureKind;
  /** Rad. */
  latitude: number;
  /** Rad, east. */
  longitude: number;
  /** km across; absent for one with no single size. */
  diameter?: number;
  /** Years since it formed, where known. */
  age?: number;
  /**
   * The fact it was drawn from, for tests and the developer view: `cratering.dated[0]`,
   * `trait:two-faced`…
   */
  from: string;
}

/** Where a deposit is (S16d-4): worked out, never stored. */
export interface DepositSite {
  /** Its index in `Body.deposits`. */
  deposit: number;
  /** The `Feature.id` that holds it; null for whole-body settings. */
  feature: string | null;
  /** Rad. */
  latitude: number;
  /** Rad, east. */
  longitude: number;
}

export interface SurfaceFeatures {
  features: Feature[];
  /** One per deposit, in `Body.deposits` order (S16d-4). `feature` is null for whole-body settings. */
  sites: DepositSite[];
}

export function surfaceFeatures(input: SurfaceInput): SurfaceFeatures {
  return notBuilt('surfaceFeatures', 3, input);
}
