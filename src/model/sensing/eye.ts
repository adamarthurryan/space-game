/** An eye at the eyepiece: what it is used to, and what it then sees (S16e-16, S16e-23). */

import { EFFICACY, luminanceOf, type Bands } from './light';

/**
 * Real seconds: how long the eye takes to get used to a brighter view, and to a darker one, across its whole range (`RANGE`), so
 * these are the longest there are. The user's (S16e-16): a real eye needs some forty minutes for the dark.
 */
export const BRIGHTEN = 1.5;
export const DARKEN = 12;
/** Metres: a wide-open pupil. A beam any wider than this is partly lost, which sets the least magnification. */
export const PUPIL = 7e-3;

/**
 * Factors of ten that an eye used to one light tells apart: 3.7 (Kunkel and Reinhard 2010, APGV; 3.3 in a later
 * measurement, Jiang and Fairchild 2021). How they lie round what it is used to is a choice: 1.5 over and 2.2 under.
 */
const OVER = 10 ** 1.5;
const UNDER = 10 ** -2.2;
/** How bright the light it is used to is shown: middle grey, as in photography (Reinhard et al. 2002). */
const MIDDLE = 0.18;
/** cd/m²: the least light an eye sees after forty minutes in the dark (Kalloniatis and Luu, Webvision, "Light and Dark Adaptation"). */
const LEAST_SEEN = 1e-5;
/** cd/m²: the least it gets used to. So `LEAST_SEEN` is then just black. */
export const DARKEST = LEAST_SEEN / UNDER;
/** From `DARKEST` to over the brightest ground near the Sun, the clouds of Venus (some 6e4 cd/m²). */
const RANGE = 1e8;

export interface EyeState {
  /** The light it is used to, cd/m². */
  adapted: number;
  /** What it takes for white, as a factor on each band. */
  white: Bands;
}

/**
 * One step of adaptation, in real seconds: fast to brighter (`BRIGHTEN`), slow to darker (`DARKEN`). `seen` is the
 * light of what it looks at, cd/m². To darker, what it is used to falls exponentially, a straight line in
 * factors of ten, as a real eye's recovery is (Lamb 1981); to brighter, its sensitivity does. So a short way takes less time.
 */
export function adapt(state: EyeState, seen: number, seconds: number): EyeState {
  const [from, to] = [Math.max(DARKEST, state.adapted), Math.max(DARKEST, seen)];
  const left = (whole: number) => Math.exp((-seconds * Math.log(RANGE)) / whole);
  const adapted =
    to < from
      ? to + (from - to) * left(DARKEN)
      : 1 / (1 / to + (1 / from - 1 / to) * left(BRIGHTEN));
  return { ...state, adapted };
}

/**
 * Real seconds, a time constant: half of it takes about a second and the rest has a half-life of some 30 (Fairchild and Reniff
 * 1995, as given by Rinner and Gegenfurtner 2000, Vision Res. 40, 1813), and one exponential of 10 s is near that
 * when it has run for 10.
 */
export const WHITEN = 10;

/** CIECAM02's degree of adaptation in a dark room, 0 to 1, by the light it is used to, cd/m² (Moroney et al. 2002), as `ADAPTED` in `surface/paint.ts`. */
const degree = (adapted: number): number => 0.8 * (1 - Math.exp(-(adapted + 42) / 92) / 3.6);

/**
 * One step of its colour balance: `white` moves towards what would make the view's average (`mean`, W/m²/sr per band) grey, and stops part
 * of the way, as `eyeWhite` in `surface/paint.ts` does. Grey is an even light in every band, and the star's own
 * colour is in `mean` like any other cast. The average is as bright with it as without.
 */
export function adaptWhite(state: EyeState, mean: Bands, seconds: number): EyeState {
  // A view with nothing in it, or with nothing in some band, says nothing of white.
  if (!(Math.min(...mean) > 0)) return state;
  const light = luminanceOf(mean);
  const grey = light / luminanceOf([1, 1, 1]);
  const [stays, goes] = [Math.exp(-seconds / WHITEN), degree(state.adapted)];
  const part = (band: 0 | 1 | 2) =>
    state.white[band] ** stays * ((grey / mean[band]) ** goes) ** (1 - stays);
  const white: Bands = [part(0), part(1), part(2)];
  const keep = light / white.reduce((sum, w, k) => sum + w * mean[k]! * EFFICACY[k]!, 0);
  return { ...state, white: [white[0] * keep, white[1] * keep, white[2] * keep] };
}

/** `MIDDLE` at the light it is used to, and 1 at `OVER` times that, by the curve in `response`. */
const SCALE = (MIDDLE - OVER ** -2) / (1 - MIDDLE);

/**
 * What it shows of a light, cd/m², as 0 to 1: burnt out far above what it is used to, black far below. Linear light, which still
 * needs the screen's own encoding. By the curve of Reinhard et al. (2002, ACM Trans. Graph. 21, 267), with the light it is used to
 * in place of the picture's mean: in proportion for dim light, as a screen's viewer has eyes too, and 1 from 32 times as bright on.
 * **Will have a twin in a shader** (step 12).
 */
export function response(luminance: number, state: EyeState): number {
  const over = Math.max(0, luminance) / Math.max(DARKEST, state.adapted);
  const x = SCALE * over;
  return Math.min(1, (x * (1 + over / (SCALE * OVER ** 2))) / (1 + x));
}

/**
 * How much colour is left in dim light, cd/m², 0 to 1: none under 0.005, where only the rods see, and all over 5, in
 * proportion to the factors of ten between (the share of daylight sight in CIE 191:2010: 0.767 + 0.3334 log₁₀).
 * **Will have a twin in a shader** (step 12).
 */
export const colourLeft = (luminance: number): number =>
  Math.min(1, Math.max(0, 1 + Math.log10(Math.max(luminance, 1e-9) / 5) / 3));

/**
 * Shlaer's measurements of 1937 by the curve of Ward Larson, Rushmeier and Piatko (1997, IEEE Trans. Vis. Comput. Graph. 3, 291, eq. 15):
 * the finest lines an eye tells apart, cycles per degree, by the light it is used to. Some 2 in starlight and 50 in good light.
 */
const cyclesPerDegree = (luminance: number): number =>
  Math.max(2, 17.25 * Math.atan(1.4 * Math.log10(Math.max(luminance, 1e-9)) + 0.35) + 25.72);
const IN_GOOD_LIGHT = 1000;
/** rad: the finest line, half a cycle, that an eye makes out in good light, as it looks in the eyepiece. */
export const EYE_FINEST = Math.PI / 360 / cyclesPerDegree(IN_GOOD_LIGHT);

/** How much sharpness is left in dim light, 0 to 1: the finest line it makes out is `EYE_FINEST` over this. */
export const sharpnessLeft = (luminance: number): number =>
  Math.min(1, cyclesPerDegree(luminance) / cyclesPerDegree(IN_GOOD_LIGHT));

/**
 * How an eyepiece's magnification dims an object with a disc: a factor, 1 at the least magnification. The beam that leaves it is
 * the aperture over the magnification wide, and what is narrower than the pupil fills less of it. No telescope makes a disc
 * brighter than it is to the naked eye.
 */
export const eyepieceBrightness = (aperture: number, magnification: number): number =>
  Math.min(1, aperture / magnification / PUPIL) ** 2;
