/** An eye at the eyepiece: what it is used to, and what it then sees (S16e-16, S16e-23). */

import {
  BAND_RANGES,
  EFFICACY,
  luminanceOf,
  nightLuminanceOf,
  thermalRadiance,
  type Bands,
} from './light';

/**
 * Real seconds: how long the eye takes to get used to a brighter view, and to a darker one, across its whole range (`RANGE`), so
 * these are the longest there are. The user's (S16e-16, and the dark in half the time since look 2): a real eye needs some forty minutes for it.
 */
export const BRIGHTEN = 1.5;
export const DARKEN = 6;
/** Metres: a wide-open pupil. A beam any wider than this is partly lost, which sets the least magnification. */
export const PUPIL = 7e-3;

/**
 * Factors of ten that an eye used to one light tells apart: 3.7 (Kunkel and Reinhard 2010, APGV; 3.3 in a later
 * measurement, Jiang and Fairchild 2021). How they lie round what it is used to is a choice: 1.5 over and 2.2 under.
 */
const OVER = 10 ** 1.5;
const UNDER = 10 ** -2.2;
/** cd/m²: the least light an eye sees after forty minutes in the dark (Kalloniatis and Luu, Webvision, "Light and Dark Adaptation"). */
const LEAST_SEEN = 1e-5;
/** cd/m²: the least it gets used to. So `LEAST_SEEN` is then just black. */
export const DARKEST = LEAST_SEEN / UNDER;
/** From `DARKEST` to over the brightest ground near the Sun, the clouds of Venus (some 6e4 cd/m²). */
const RANGE = 1e8;
/** cd/m²: the most it gets used to. A star is some 10,000 times as bright, and burnt out for good. */
export const BRIGHTEST = DARKEST * RANGE;

/**
 * Grey light in the three bands, as even light is in brightness: the white of a screen, which shows it as equal red, green and blue. That is daylight's
 * (D65), near a black body of 6,504 K. Sunlight above the air is a little warmer.
 */
export const GREY: Bands = (() => {
  const light = BAND_RANGES.map((range) => thermalRadiance(6504, range)) as unknown as Bands;
  const even = luminanceOf([1, 1, 1]) / luminanceOf(light);
  return [light[0] * even, light[1] * even, light[2] * even];
})();

export interface EyeState {
  /** The light it is used to, cd/m². */
  adapted: number;
  /** What it makes of each band, as a factor: 1 in all when it is used to white light (`GREY`). */
  white: Bands;
}

/**
 * One step of adaptation, in real seconds: fast to brighter (`BRIGHTEN`), slow to darker (`DARKEN`). `seen` is the
 * light of what it looks at, cd/m² (`seenLuminance`). To darker, what it is used to falls exponentially, a straight line in
 * factors of ten, as a real eye's recovery is (Lamb 1981); to brighter, its sensitivity does. So a short way takes less time.
 */
export function adapt(state: EyeState, seen: number, seconds: number): EyeState {
  const within = (light: number) => Math.min(BRIGHTEST, Math.max(DARKEST, light));
  const [from, to] = [within(state.adapted), within(seen)];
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
 * of the way, as `eyeWhite` in `surface/paint.ts` does. Grey is `GREY`, and the star's own
 * colour is in `mean` like any other cast. The average is as bright with it as without.
 */
export function adaptWhite(state: EyeState, mean: Bands, seconds: number): EyeState {
  // A view with nothing in it, or with nothing in some band, says nothing of white.
  if (!(Math.min(...mean) > 0)) return state;
  const light = luminanceOf(mean);
  const grey = light / luminanceOf([1, 1, 1]);
  // In the dark the cones, which see colour, are blind, and get used to nothing.
  const goes = degree(state.adapted) * colourLeft(state.adapted);
  const stays = Math.exp(-seconds / WHITEN);
  const part = (band: 0 | 1 | 2) =>
    state.white[band] ** stays * (((grey * GREY[band]) / mean[band]) ** goes) ** (1 - stays);
  const white: Bands = [part(0), part(1), part(2)];
  const keep = light / white.reduce((sum, w, k) => sum + w * mean[k]! * EFFICACY[k]!, 0);
  return { ...state, white: [white[0] * keep, white[1] * keep, white[2] * keep] };
}

/**
 * How bright the light it is used to is shown, 0 to 1: a dim view looks dim though the eye is used to it. The curve of
 * Krawczyk, Myszkowski and Seidel, fitted by judgement to views from night to day (Krawczyk 2007, thesis, eq. 4.11): 0.03 in the dark, 0.16 at 1
 * cd/m², 0.36 at 10. Theirs goes on, to 0.68 at 5,000, where three quarters of a bright world's contrast is lost; ours stops at `DAY`, from 15 cd/m² on.
 */
export const shownAt = (adapted: number): number =>
  Math.min(DAY, 1.03 - 2 / (2 + Math.log10(adapted + 1)));
/** A choice, judged from pictures: over half of the contrast is kept, and there is room above for what is brighter. */
const DAY = 0.4;

/** What `response` is for the light it is used to: `shownAt` at that, and 1 at `OVER` times it. **Given to the shader.** */
export function responseScale(state: EyeState): number {
  const middle = shownAt(state.adapted);
  return (middle - OVER ** -2) / (1 - middle);
}
/** `OVER` squared, for the shader. */
export const BURNT_OUT = OVER ** 2;

/**
 * What it shows of a light, cd/m², as 0 to 1: burnt out far above what it is used to, black far below. Linear light, which still
 * needs the screen's own encoding. By the curve of Reinhard et al. (2002, ACM Trans. Graph. 21, 267), with the light it is used to
 * in place of the picture's mean: in proportion for dim light, as a screen's viewer has eyes too, and 1 from 32 times as bright on.
 * **Its twin is `EYE` in `app/render/sensor/sensorPasses.ts`.**
 */
export function response(luminance: number, state: EyeState): number {
  const over = Math.max(0, luminance) / Math.max(DARKEST, state.adapted);
  const scale = responseScale(state);
  const x = scale * over;
  return Math.min(1, (x * (1 + over / (scale * BURNT_OUT))) / (1 + x));
}

/**
 * How much colour is left in dim light, cd/m², 0 to 1: none under 0.005, where only the rods see, and all over 5, in
 * proportion to the factors of ten between. It is the cones' share of sight in CIE 191:2010, 0.767 + 0.3334 log₁₀, with the constants as
 * Gao et al. have mended them (2017, Opt. Express 25, 18365), so that it is 0 and 1 just at those two.
 * **Its twin is in `EYE` too.**
 */
export const colourLeft = (luminance: number): number =>
  Math.min(1, Math.max(0, 1 + Math.log10(Math.max(luminance, 1e-9) / 5) / 3));

/** The rods' own sensitivity at 555 nm, where the two scales of light are made to meet. */
export const RODS_AT_555 = 683 / 1699;
/** Steps of the sum in `brightnessOf`: enough for a thousandth, in the bluest light too. */
export const BLEND_STEPS = 5;
/**
 * How bright a light is to an eye, cd/m², by its cones' measure of it (`luminanceOf`) and its rods' (`nightLuminanceOf`): over 5 the cones' alone, under 0.005 the
 * rods', and between them both, by `colourLeft` of the result (CIE 191:2010, as given by Gao et al. 2017, eqs. 5 to 12). So in the dusk red things go
 * dark before blue ones do: Purkinje's shift. Nothing turns blue by it, as the rods tell no colours apart: what was red and blue is then
 * dark grey and light grey.
 *
 * They find the share by trying it over and over. Each try lands on the other side, so a step is cut short: `BLEND_STEPS` of them then do. **Its twin is in
 * `EYE`.**
 */
export function brightnessOf(cones: number, rods: number): number {
  let share = colourLeft(cones);
  const both = () =>
    (share * cones + (1 - share) * rods * RODS_AT_555) / (share + (1 - share) * RODS_AT_555);
  for (let k = 0; k < BLEND_STEPS; k++) share += (colourLeft(both()) - share) / 1.3;
  return both();
}
/** How bright a light in its three bands is, W/m²/sr as it comes out of the eyepiece. */
export const seenLuminance = (light: Bands): number =>
  brightnessOf(luminanceOf(light), nightLuminanceOf(light));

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
 * …and the blur that leaves no finer one, as a Gaussian's width, rad: black and white lines that are just too fine keep a twentieth of their
 * contrast (e^(−2π²σ²f²), with f the lines' pairs in a radian). That share is a choice, near the least that a screen's viewer sees.
 */
export const dimBlur = (luminance: number): number =>
  (Math.sqrt(2 * Math.log(20)) / Math.PI) * (EYE_FINEST / sharpnessLeft(luminance));

/** What each channel of a screen adds to its light (sRGB, IEC 61966-2-1). */
export const SCREEN: Bands = [0.2126, 0.7152, 0.0722];

/**
 * What an eye sees of a light in its three bands, W/m²/sr as it comes out of the eyepiece: linear red, green and blue for a screen, 0 to 1. Its
 * brightness there is `response`'s, by `brightnessOf`, whatever its colour. What is too bright for its colour turns white, and what is dim grey. The rods
 * have no white to balance. **Its twin is `sees` in `EYE`.**
 */
export function sees(light: Bands, state: EyeState): Bands {
  const own = light.map((l, k) => l * state.white[k]!) as unknown as Bands;
  const luminance = brightnessOf(luminanceOf(own), nightLuminanceOf(light));
  if (!(luminance > 0)) return [0, 0, 0];
  const bright = response(luminance, state);
  const shown = own.map((c, k) => c / GREY[k]!);
  const whole = shown.reduce((sum, c, k) => sum + c * SCREEN[k]!, 0);
  const left = colourLeft(luminance);
  const hue = shown.map((c) => 1 + left * (c / whole - 1));
  const room = (1 - bright) / Math.max(bright * (Math.max(...hue) - 1), 1e-6);
  return hue.map((h) => bright * (1 + (h - 1) * Math.min(1, room))) as unknown as Bands;
}

/** Pixels of the picture, a side: the squares that `gazeOf` is given the light of. 0.4° as it looks in the eyepiece. */
export const GAZE_OF = 8;
/** How much of each square's and its neighbours' light is in one look: a bell curve some 1° wide at half its height, as `GAZE_OF` has it. */
const LOOK = [1 / 16, 4 / 16, 6 / 16, 4 / 16, 1 / 16] as const;

/**
 * What the eye looks at in a view, and so gets used to. Every look takes in about 1°, which the middle of the eye does (Ward Larson et al. 1997), and
 * the mean of them all is weighted by brightness itself (Σ L² ÷ Σ L): it goes where the light is. A plain mean would go by the black
 * sky, and leave a small bright world burnt out for good. What is smaller than a look, such as a moon that is a point, stays brighter than
 * what the eye is used to, and looks bright.
 *
 * `light` is red, green, blue and one more number for each square of a grid `width` wide; the result is in its units.
 */
export function gazeOf(light: ArrayLike<number>, width: number): Bands {
  const height = light.length / 4 / width;
  /** One way of the bell curve; off the grid it is dark. */
  const pooled = (from: ArrayLike<number>, across: boolean) => {
    const out = new Float32Array(from.length);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        for (let k = -2; k <= 2; k++) {
          const [i, j] = across ? [x + k, y] : [x, y + k];
          if (i < 0 || j < 0 || i >= width || j >= height) continue;
          for (let c = 0; c < 3; c++)
            out[4 * (y * width + x) + c]! += LOOK[k + 2]! * from[4 * (j * width + i) + c]!;
        }
    return out;
  };
  const looks = pooled(pooled(light, true), false);
  const sum: [number, number, number] = [0, 0, 0];
  let all = 0;
  for (let i = 0; i < looks.length; i += 4) {
    const look: Bands = [looks[i]!, looks[i + 1]!, looks[i + 2]!];
    const bright = luminanceOf(look);
    all += bright;
    for (const c of [0, 1, 2] as const) sum[c] += bright * look[c];
  }
  return all > 0 ? [sum[0] / all, sum[1] / all, sum[2] / all] : [0, 0, 0];
}

/** An eye fresh from the ship's cabin: lit as a room is, some 100 cd/m² from its walls, by light without a cast. A choice. */
export const FROM_THE_CABIN: EyeState = { adapted: 100, white: [1, 1, 1] };

/** How an eye fares in a view: used to it, or burnt out or blind until it is. */
export type EyeCondition = 'settled' | 'dazzled' | 'blind';
/** By how far what it is used to is from what it sees. Three times is where the one is plainly too bright or dark: a choice. */
export function conditionOf(state: EyeState, seen: number): EyeCondition {
  const over = Math.min(BRIGHTEST, Math.max(DARKEST, seen)) / state.adapted;
  // A star is brighter than any eye gets used to.
  if (over > 3 || seen > 3 * BRIGHTEST) return 'dazzled';
  return over < 1 / 3 ? 'blind' : 'settled';
}

/**
 * How an eyepiece's magnification dims an object with a disc: a factor, 1 at the least magnification. The beam that leaves it is
 * the aperture over the magnification wide, and what is narrower than the pupil fills less of it. No telescope makes a disc
 * brighter than it is to the naked eye.
 */
export const eyepieceBrightness = (aperture: number, magnification: number): number =>
  Math.min(1, aperture / magnification / PUPIL) ** 2;
