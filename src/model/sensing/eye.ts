/** An eye at the eyepiece: what it is used to, and what it then sees (S16e-16, S16e-23). */

import type { Bands } from './light';
import { notBuilt } from './notBuilt';

/** Real seconds: how long the eye takes to get used to a brighter view, and to a darker one. */
export const BRIGHTEN = 1.5;
export const DARKEN = 12;
/** Metres: a wide-open pupil. A beam any wider than this is partly lost, which sets the least magnification. */
export const PUPIL = 7e-3;

export interface EyeState {
  /** The light it is used to, cd/m². */
  adapted: number;
  /** What it takes for white, as a factor on each band. */
  white: Bands;
}

/** One step of adaptation, in real seconds: fast to brighter (`BRIGHTEN`), slow to darker (`DARKEN`). */
export const adapt: (state: EyeState, seen: number, seconds: number) => EyeState =
  notBuilt('adapt');

/**
 * One step of its colour balance: `white` moves towards what would make the view's average grey, and stops part
 * of the way, as `eyeWhite` in `surface/paint.ts` does.
 */
export const adaptWhite: (state: EyeState, mean: Bands, seconds: number) => EyeState =
  notBuilt('adaptWhite');

/** What it shows of a light, cd/m², as 0 to 1: burnt out far above what it is used to, black far below. */
export const response: (luminance: number, state: EyeState) => number = notBuilt('response');

/** How much colour is left in dim light, 0 to 1. */
export const colourLeft: (luminance: number) => number = notBuilt('colourLeft');

/** How much sharpness is left in dim light, 0 to 1. */
export const sharpnessLeft: (luminance: number) => number = notBuilt('sharpnessLeft');

/** How an eyepiece's magnification dims an object with a disc: a factor, 1 at the least magnification. */
export const eyepieceBrightness: (aperture: number, magnification: number) => number =
  notBuilt('eyepieceBrightness');
