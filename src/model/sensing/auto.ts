/**
 * The automatic exposure (sprint 16e's step 14c): all of its rules, in the order in which they hold.
 *
 * 1. **What it goes by** (`goesBy`): the brightest of the picture, or of the part of it that was marked. Stars, and lava in heat, are left to burn out beside
 *    anything else: they count only where the star is the target or was marked by itself, where they are most of what is looked at, or where there is nothing else to see.
 * 2. Its light is just to fill its pixels (`AUTO_FILL`). Where nothing would stand out from the noise however long it took, it is `NOTHING`.
 * 3. **It stops at a pixel of smear** (`STEADY`) over all of its time, every filter's turns together, and leaves more grain.
 * 4. **The camera's shortest:** never less, smear or not; and where the pixels would be full sooner, dark filters go in, as few as will do.
 * 5. **The longest** (`LONGEST`), for each filter.
 *
 * That is how long each filter gathers light in all. **A subframe** (step 14d) is just short enough that the brightest part doesn't burn out, and `LONGEST_SUBFRAME`
 * at the most (`inSubframes`): so bright things take one for each filter, and faint ones, or what a telescope's own warmth drowns, a stack. Either may be set by hand,
 * apart from the other.
 */

import type { Filter, Sensor, Telescope } from '../../foundation/content/telescopes';
import {
  AUTO_FILL,
  electrons,
  LONGEST,
  MOST_DARK_FILTERS,
  ownWarmth,
  passedBy,
  SMEAR_FROM,
  unwanted,
  type Exposure,
} from './ccd';
import { cameraOf } from './framing';
import { COUNTED_FROM } from './heatScale';
import { noiseOfMean } from './stack';

/**
 * Pixels: the farthest that what is looked at may go in an automatic exposure (the user's, at look 2). Of the picture's, or the camera's own where
 * those are wider: what matters is what is seen, and smear within a pixel of the picture isn't.
 */
export const STEADY = 1;
/** Seconds: the automatic exposure where there is nothing to see. A choice: long enough to show that, and cheap to draw. */
export const NOTHING = 1;
/**
 * Seconds: the longest automatic subframe. A choice: it lets a colour picture's three fill in together, and costs the faintest light some grain, as each
 * is read out. (Real ones are split too, mostly against cosmic rays, which there are none of here.)
 */
export const LONGEST_SUBFRAME = 60;
/** The share that stars or lava must cover to be what is looked at: a choice. */
const MOSTLY = 0.5;

/** The brightest of something in the picture, W/m²/sr through each filter. */
export interface Brightest {
  /** Of the camera's own pixels. */
  real: readonly number[];
  /** Of the picture's, each the mean of those in it. */
  shown: readonly number[];
}

/** What there is in the part of the picture that counts. */
export interface InView {
  /** All of it. */
  all: Brightest;
  /** All but the stars and, in heat, the lava. */
  rest: Brightest;
  /** The share of it that stars cover, and that of its worlds that lava does. */
  stars: number;
  lava: number;
  /** Whether a star is what was asked for: the target, or marked with no world's disc beside it. */
  forStar: boolean;
}

/** Which of them the exposure goes by. `seen` says whether something would stand out from the noise in the longest exposure. */
export function goesBy(
  { all, rest, stars, lava, forStar }: InView,
  seen: (light: Brightest) => boolean,
): Brightest {
  return forStar || stars > MOSTLY || lava > MOSTLY || !seen(rest) ? all : rest;
}

/** What ended an automatic exposure: full pixels, smear, the camera's shortest (and so past a pixel of smear), its longest; or that there was nothing to see. */
export type AutoEnd = 'full' | 'smear' | 'shortest' | 'longest' | 'nothing';
/** How light is gathered through each filter: one subframe's exposure, and how many of them there are. */
export interface Subframes {
  exposure: Exposure;
  subframes: number;
}
export interface AutoExposure extends Subframes {
  end: AutoEnd;
}

/** What the automatic exposure is for: a telescope's sensor, through each of the filters. */
export interface Taking {
  telescope: Telescope;
  sensor: Sensor;
  filters: readonly Filter[];
  /** How many of the camera's pixels one of the picture's shows the mean of (`pixelsIn`). */
  many?: number;
}

/** Electrons a second in a pixel by light and, if `warm`, the telescope's warmth, through the filter that is the fastest to fill, which sets the time for all. */
function rateOf(
  real: readonly number[],
  { telescope, sensor, filters }: Taking,
  warm = true,
): number {
  const { pixel } = cameraOf(telescope, sensor)!;
  const warmth = warm ? ownWarmth(telescope, sensor) : 0;
  const each = (light: number, k: number) =>
    electrons(Math.max(0, light) + warmth, telescope, sensor, pixel, { seconds: 1 }, filters[k]!);
  return Math.max(...real.map(each));
}
/** Seconds until the brightest pixel is as full as it should be, by light and all that is unwanted. */
const timeToFill = (real: readonly number[], taking: Taking, darkFilters = 0): number =>
  (AUTO_FILL * taking.sensor.fullWell) /
  (rateOf(real, taking) * passedBy({ darkFilters }) + taking.sensor.dark);
/** …and until its light alone would be as much: longer where a telescope's own warmth fills it, which a stack gets round. */
const timeForLight = (real: readonly number[], taking: Taking): number =>
  (AUTO_FILL * taking.sensor.fullWell) / rateOf(real, taking, false);

/** Whether a light stands out from the grain in the longest exposure that there may be of it, smeared or not. */
export function standsOut({ real, shown }: Brightest, taking: Taking): boolean {
  const { telescope, sensor, filters, many = 1 } = taking;
  const camera = cameraOf(telescope, sensor)!;
  const { exposure, subframes } = inSubframes(
    { seconds: Math.min(LONGEST, timeForLight(real, taking)) },
    real,
    taking,
  );
  return shown.some((light, k) => {
    const filter = filters[k]!;
    const lost = unwanted(telescope, sensor, exposure, filter);
    const noise = noiseOfMean(0, sensor, lost, { subframes, reads: subframes }, many);
    return (
      electrons(light, telescope, sensor, camera.pixel, exposure, filter) > COUNTED_FROM * noise
    );
  });
}

/**
 * The light of one filter in all, as subframes: as long as they can be without the brightest pixel burning out, but no longer than `LONGEST_SUBFRAME`; or `set`
 * seconds long, and no longer than all of it. Never under the camera's shortest.
 */
export function inSubframes(
  { seconds, darkFilters = 0 }: Exposure,
  real: readonly number[],
  taking: Taking,
  set: 'auto' | number = 'auto',
): Subframes {
  const { shortest } = cameraOf(taking.telescope, taking.sensor)!;
  const of = (one: number, subframes: number): Subframes => ({
    exposure: { seconds: one, ...(darkFilters > 0 ? { darkFilters } : {}) },
    subframes,
  });
  if (set !== 'auto') {
    const one = Math.max(shortest, Math.min(set, seconds));
    return of(one, Math.max(1, Math.floor(seconds / one + 1e-6)));
  }
  const longest = Math.min(LONGEST_SUBFRAME, timeToFill(real, taking, darkFilters));
  // So little over a whole number of them is no reason for one more: they have that much room.
  const wanted = Math.ceil(seconds / longest - 0.1);
  const subframes = Math.max(1, Math.min(wanted, Math.floor(seconds / shortest + 1e-6)));
  return of(seconds / subframes, subframes);
}

/**
 * The longest time up to `seconds` in which something goes no farther than about `STEADY`: `moves` says how many pixels it goes in the time that ends now. Tried
 * a few times over, as a way isn't always even: a ship goes by, a moon goes round.
 */
export function steadyTime(seconds: number, moves: (seconds: number) => number): number {
  let time = seconds;
  for (let tries = 0; tries < 6; tries++) {
    const pixels = moves(time);
    if (pixels <= 1.02 * STEADY && (time === seconds || pixels > 0.9 * STEADY)) break;
    // So little isn't told apart from none (`SMEAR_FROM`).
    time = Math.min(seconds, (time * STEADY) / Math.max(SMEAR_FROM, pixels));
  }
  return time;
}

/**
 * The exposure for the brightest of what it goes by (`goesBy`), by the rules above from the second on. `moves` is as in `steadyTime`. `subframe`: the length of
 * each, if it is set by hand: there is then one of them at the least.
 */
export function autoExposure(
  light: Brightest,
  taking: Taking,
  moves: (seconds: number) => number = () => 0,
  subframe: 'auto' | number = 'auto',
): AutoExposure {
  const { telescope, sensor, filters } = taking;
  const { shortest } = cameraOf(telescope, sensor)!;
  const taken = (exposure: Exposure, end: AutoEnd): AutoExposure => {
    const seconds = subframe === 'auto' ? exposure.seconds : Math.max(exposure.seconds, subframe);
    return { ...inSubframes({ ...exposure, seconds }, light.real, taking, subframe), end };
  };
  const full = timeToFill(light.real, taking);
  if (full < shortest) {
    const needed = Math.ceil(Math.log10(shortest / full) - 1e-9);
    const darkFilters = Math.min(MOST_DARK_FILTERS, needed);
    const seconds = Math.max(shortest, timeToFill(light.real, taking, darkFilters));
    return taken({ seconds, darkFilters }, 'full');
  }
  if (!standsOut(light, taking))
    return taken({ seconds: Math.max(shortest, Math.min(NOTHING, full)) }, 'nothing');
  const wanted = timeForLight(light.real, taking);
  const asked = Math.min(LONGEST, wanted);
  const steady = steadyTime(asked * filters.length, moves) / filters.length;
  if (steady < shortest) return taken({ seconds: shortest }, 'shortest');
  const end = steady < asked * (1 - 1e-9) ? 'smear' : wanted > LONGEST ? 'longest' : 'full';
  return taken({ seconds: steady }, end);
}
