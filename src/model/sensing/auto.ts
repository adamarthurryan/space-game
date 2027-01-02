/**
 * The automatic exposure (sprint 16e's step 14c): all of its rules, in the order in which they hold.
 *
 * 1. **What it goes by** (`goesBy`): the brightest of the picture, or of the part of it that was marked. Stars, and lava in heat, are left to burn out beside
 *    anything else: they count only where the star is the target or was marked by itself, where they are most of what is looked at, or where there is nothing else to see.
 * 2. That is just to fill its pixels (`AUTO_FILL`). Where nothing would stand out from the noise however long it took, it is `NOTHING`.
 * 3. **It stops at a pixel of smear** (`STEADY`), and leaves more grain.
 * 4. **The camera's shortest:** never less, smear or not; and where the pixels would be full sooner, dark filters go in, as few as will do.
 * 5. **The longest** (`LONGEST`).
 *
 * It is only how long light is gathered, and nothing of how a picture is taken. An exposure set by hand knows none of this.
 */

import type { Filter, Sensor, Telescope } from '../../foundation/content/telescopes';
import {
  AUTO_FILL,
  electrons,
  LONGEST,
  MOST_DARK_FILTERS,
  noiseOf,
  ownWarmth,
  passedBy,
  SMEAR_FROM,
  unwanted,
  type Exposure,
} from './ccd';
import { cameraOf } from './framing';
import { COUNTED_FROM } from './heatScale';

/**
 * Pixels: the farthest that what is looked at may go in an automatic exposure (the user's, at look 2). Of the picture's, or the camera's own where
 * those are wider: what matters is what is seen, and smear within a pixel of the picture isn't.
 */
export const STEADY = 1;
/** Seconds: the automatic exposure where there is nothing to see. A choice: long enough to show that, and cheap to draw. */
export const NOTHING = 1;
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
export interface AutoExposure {
  exposure: Exposure;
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

/** Electrons a second in a pixel by light and the telescope's warmth, through the filter that is the fastest to fill, which sets the time for all. */
function rateOf(real: readonly number[], { telescope, sensor, filters }: Taking): number {
  const { pixel } = cameraOf(telescope, sensor)!;
  const warmth = ownWarmth(telescope, sensor);
  const each = (light: number, k: number) =>
    electrons(Math.max(0, light) + warmth, telescope, sensor, pixel, { seconds: 1 }, filters[k]!);
  return Math.max(...real.map(each));
}
/** Seconds until the brightest pixel is as full as it should be. */
const timeToFill = (real: readonly number[], taking: Taking): number =>
  (AUTO_FILL * taking.sensor.fullWell) / (rateOf(real, taking) + taking.sensor.dark);

/** Whether a light stands out from the grain in the longest exposure that there may be of it, smeared or not. */
export function standsOut({ real, shown }: Brightest, taking: Taking): boolean {
  const { telescope, sensor, filters, many = 1 } = taking;
  const camera = cameraOf(telescope, sensor)!;
  const exposure = { seconds: Math.min(LONGEST, timeToFill(real, taking)) };
  return shown.some((light, k) => {
    const filter = filters[k]!;
    const noise = noiseOf(0, sensor, unwanted(telescope, sensor, exposure, filter), many);
    return (
      electrons(light, telescope, sensor, camera.pixel, exposure, filter) > COUNTED_FROM * noise
    );
  });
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

/** The exposure for the brightest of what it goes by (`goesBy`), by the rules above from the second on. `moves` is as in `steadyTime`. */
export function autoExposure(
  light: Brightest,
  taking: Taking,
  moves: (seconds: number) => number = () => 0,
): AutoExposure {
  const { telescope, sensor } = taking;
  const { shortest } = cameraOf(telescope, sensor)!;
  const full = timeToFill(light.real, taking);
  if (full < shortest) {
    const needed = Math.ceil(Math.log10(shortest / full) - 1e-9);
    const darkFilters = Math.min(MOST_DARK_FILTERS, needed);
    const rate = rateOf(light.real, taking) * passedBy({ darkFilters }) + sensor.dark;
    const seconds = Math.max(shortest, (AUTO_FILL * sensor.fullWell) / rate);
    return { exposure: { seconds, darkFilters }, end: 'full' };
  }
  const asked = Math.min(LONGEST, full);
  if (!standsOut(light, taking))
    return { exposure: { seconds: Math.max(shortest, Math.min(NOTHING, asked)) }, end: 'nothing' };
  const steady = steadyTime(asked, moves);
  if (steady < shortest) return { exposure: { seconds: shortest }, end: 'shortest' };
  const end = steady < asked ? 'smear' : full > LONGEST ? 'longest' : 'full';
  return { exposure: { seconds: steady }, end };
}
