/** From counts to what the screen shows: the histogram, the stretch (S16e-18) and the balance of colours (S16e-23). */

import type { Sensor } from '../../foundation/content/telescopes';
import type { StarInfo } from '../system/body';
import type { Bands } from './light';
import { notBuilt } from './notBuilt';

/** How many of a picture's pixels hold how many electrons. */
export interface Histogram {
  /** Pixels in each of equal steps from 0 to `fullWell`, where saturated ones fall in the last. */
  counts: readonly number[];
  /** Electrons. */
  fullWell: number;
}

/** The counts shown as black and as white, electrons, and the curve between them. */
export interface Stretch {
  black: number;
  white: number;
  curve: 'linear' | 'log';
}

/** How three bands become a colour picture (S16e-23): to the star's light, as counted, or each band on its own. */
export type Balance = 'star' | 'counted' | 'each';

/** The factor on each band: for `star`, what makes a white surface in this star's light white. */
export const balanceOf: (
  balance: Balance,
  star: StarInfo,
  sensor: Sensor,
  histograms: readonly Histogram[],
) => Bands = notBuilt('balanceOf');

export const autoStretch: (histogram: Histogram) => Stretch = notBuilt('autoStretch');

/** A count as the screen shows it, 0 to 1. */
export const shown: (value: number, stretch: Stretch) => number = notBuilt('shown');

export const histogramOf: (values: ArrayLike<number>, fullWell: number) => Histogram =
  notBuilt('histogramOf');
