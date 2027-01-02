/** From counts to what the screen shows: the histogram, the stretch (S16e-18) and the balance of colours (S16e-23). */

import { FILTERS, type Sensor } from '../../foundation/content/telescopes';
import type { StarInfo } from '../system/body';
import { electronsPerJoule } from './ccd';
import { BAND_RANGES, shareOf, type Bands } from './light';

/** How many of a picture's pixels hold how many electrons. */
export interface Histogram {
  /** Pixels in each of `HISTOGRAM_STEPS` equal steps from 0 to `fullWell`, where saturated ones fall in the last. */
  counts: readonly number[];
  /** Electrons. */
  fullWell: number;
  /** Electrons: the emptiest pixel, the fullest and the mean, exactly, as a dim picture is all in the first step. */
  least: number;
  most: number;
  mean: number;
}
export const HISTOGRAM_STEPS = 256;

/** The counts shown as black and as white, electrons, and the curve between them. */
export interface Stretch {
  black: number;
  white: number;
  curve: 'linear' | 'log';
}

/** How three bands become a colour picture (S16e-23): to the star's light, as counted, or each band on its own. */
export type Balance = 'star' | 'counted' | 'each';

/** What makes three amounts equal, as a factor on each: 1 for the largest. */
function evenOut(amounts: Bands): Bands {
  const [r, g, b] = amounts;
  const most = Math.max(r, g, b);
  return Math.min(r, g, b) > 0 ? [most / r, most / g, most / b] : [1, 1, 1];
}

/**
 * The factor on each band's count, for three exposures of the same length: for `star`, what makes a white surface in
 * this star's light white; for `each`, what makes the picture's mean grey. `histograms` are the red, green and blue pictures'.
 * None is under 1, so that what fills the well in every band is white at a stretch to that count.
 */
export function balanceOf(
  balance: Balance,
  star: StarInfo,
  sensor: Sensor,
  histograms: readonly Histogram[],
): Bands {
  if (balance === 'star') {
    const count = (band: 0 | 1 | 2, filter: 'red' | 'green' | 'blue') =>
      shareOf(star.temperature, BAND_RANGES[band]) * electronsPerJoule(sensor, FILTERS[filter]);
    return evenOut([count(0, 'red'), count(1, 'green'), count(2, 'blue')]);
  }
  const [r, g, b] = histograms;
  return balance === 'each' && r && g && b ? evenOut([r.mean, g.mean, b.mean]) : [1, 1, 1];
}

/** A choice, by the pictures: a pixel at the noise's own height is then a fiftieth of white, and a light ten times over it a fifth, which still shows well. */
export const OVER_NOISE = 50;

/**
 * White at the fullest pixel and black at the emptiest, in a straight line, so that the picture's light is the world's. A
 * thin crescent thus leaves its night side dark: to see that, expose for it, or take the log curve. Black is never over half of
 * white (a choice): an even cloud deck filling the view would else be all grain. And white is at least `OVER_NOISE` times the `noise` of an empty pixel,
 * so that a sky with nothing in it is dark, with a faint grain (sprint 16e's step 14d).
 */
export function autoStretch({ least, most }: Histogram, noise = 0): Stretch {
  const white = Math.max(1, most, OVER_NOISE * noise);
  return { black: Math.min(Math.max(0, least), white / 2), white, curve: 'linear' };
}

/** How steep the log curve is: the default of astropy's `LogStretch`, which is that of DS9. */
const LOG = 1000;

/**
 * A count as the screen shows it, 0 to 1: linear light, which still needs the screen's own encoding (sRGB).
 * **Its twin is `SHOWN` in `app/render/sensor/sensorPasses.ts`.**
 */
export function shown(value: number, { black, white, curve }: Stretch): number {
  const x = Math.min(1, Math.max(0, (value - black) / Math.max(white - black, 1e-6)));
  return curve === 'log' ? Math.log(LOG * x + 1) / Math.log(LOG + 1) : x;
}

/** The stretch of a colour picture: one for its three bands, so that it changes no colour, each balanced first. */
export function autoStretchOf(
  histograms: readonly Histogram[],
  balance: Bands,
  noise = 0,
): Stretch {
  const [first] = histograms;
  if (histograms.length < 3) return autoStretch(first!, noise);
  const of = (end: 'least' | 'most') => histograms.map((h, k) => h[end] * balance[k]!);
  return autoStretch(
    {
      ...first!,
      least: Math.min(...of('least')),
      // Past a full well there is nothing to show.
      most: Math.min(first!.fullWell, Math.max(...of('most'))),
    },
    noise * Math.max(...balance),
  );
}

/** The histogram of a picture's counts. One under 0, which read noise makes, is in the first step, and over the well in the last. */
export function histogramOf(values: ArrayLike<number>, fullWell: number): Histogram {
  const counts = new Array<number>(HISTOGRAM_STEPS).fill(0);
  let [least, most, sum] = [Infinity, -Infinity, 0];
  for (let k = 0; k < values.length; k++) {
    const value = Math.min(fullWell, values[k]!);
    const step = Math.floor((value / fullWell) * HISTOGRAM_STEPS);
    counts[Math.min(HISTOGRAM_STEPS - 1, Math.max(0, step))]!++;
    least = Math.min(least, value);
    most = Math.max(most, value);
    sum += value;
  }
  if (values.length === 0) return { counts, fullWell, least: 0, most: 0, mean: 0 };
  return { counts, fullWell, least, most, mean: sum / values.length };
}
