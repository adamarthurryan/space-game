/**
 * Exposures that take game time (sprint 16e's step 14d): a stack of subframes, each read out with its own noise and its own full well. A colour picture's
 * filters take turns from one subframe to the next, so that its colours fill in together and it takes three times as long as one filter.
 *
 * All of it goes by how long the exposure has run, in seconds of game time. Each picture drawn adds the light of the time since the one before (`sliceOf`), be that a
 * part of a subframe or thousands of them, which are added as one sum. What is shown is the mean of the subframes so far, in electrons of one of them, so it stays
 * as bright from the first light to the last, and only its grain fades.
 *
 * One subframe follows another at once. The time that reading one out takes (`Camera.readout`) is between one exposure and the next (`pauseAfter`).
 */

import type { Sensor } from '../../foundation/content/telescopes';
import type { Exposure } from './ccd';

export interface Stack {
  /** One subframe. */
  exposure: Exposure;
  /** How many of them each filter gets. */
  subframes: number;
  /** One, or a colour picture's three. */
  filters: number;
}

/** Seconds of light that each filter gets in all. */
export const lightTime = ({ exposure, subframes }: Stack): number => exposure.seconds * subframes;
/** Seconds of game time that all of it takes. */
export const lasts = (stack: Stack): number => lightTime(stack) * stack.filters;

/**
 * Seconds, for all the filters together: the light that there is to show at once, before any time has passed, so that there is never an empty picture, with a clock that
 * stands still either. An exposure no longer than this is done with it, and is as live as the eye's view. A choice.
 */
export const FIRST_LOOK = 1;

/** How much has been gathered through one filter. */
export interface Depth {
  /** Subframes' worth of light: a part of one counts as that. */
  subframes: number;
  /** How many of them have begun: each brings the noise of a reading. */
  reads: number;
}

/** What the first look at an exposure has of it, through each filter: all of it, whole subframes, or a part of one; never less than the camera's shortest. */
export function firstLook(stack: Stack, shortest: number): Depth {
  const { exposure, subframes, filters } = stack;
  const part = Math.max(shortest, FIRST_LOOK / filters) / exposure.seconds;
  const seen = part >= subframes * (1 - 1e-9) ? subframes : part >= 1 ? Math.floor(part) : part;
  return { subframes: seen, reads: Math.ceil(seen) };
}

/** What an exposure has gathered through its filter `k` once it has run for some seconds. */
export function gathered({ exposure, subframes, filters }: Stack, k: number, ran: number): Depth {
  const turns = ran / exposure.seconds;
  // A rounding's difference from a whole turn is none.
  const at = Math.abs(turns - Math.round(turns)) < 1e-7 ? Math.round(turns) : turns;
  const rounds = Math.floor(at / filters);
  const own = Math.min(1, Math.max(0, at - rounds * filters - k));
  const all = Math.min(subframes, rounds + own);
  return { subframes: all, reads: Math.ceil(all) };
}

/** What one picture adds through one filter. Parts of a subframe are shares of its length. */
export interface Slice {
  /** The rest, or a further part, of a subframe that had begun. */
  from: number;
  to: number;
  /** Subframes that begin and end within it. */
  whole: number;
  /** The part of one that begins within it. */
  begun: number;
  /** How many begin within it, that one too. */
  reads: number;
}

/** What comes through filter `k` from one time of an exposure to another, in seconds since it began. */
export function sliceOf(stack: Stack, k: number, from: number, to: number): Slice {
  const [a, b] = [gathered(stack, k, from), gathered(stack, k, to)];
  const open = Math.floor(a.subframes);
  const opened = a.subframes - open;
  const last = Math.floor(b.subframes);
  const reads = b.reads - a.reads;
  if (opened > 0 && last === open)
    return { from: opened, to: b.subframes - open, whole: 0, begun: 0, reads };
  const rest = opened > 0 ? 1 : 0;
  return {
    from: rest * opened,
    to: rest,
    whole: last - open - rest,
    begun: b.subframes - last,
    reads,
  };
}

/** How many subframes' worth of light a slice has. */
export const worthOf = ({ from, to, whole, begun }: Slice): number => to - from + whole + begun;

/**
 * Electrons that a slice adds to a pixel, where a subframe would count `each` if it held any number, and holds `room`: a full one takes no more, until the next begins.
 * `chance` is `grain`'s, and `rest` what is `unwanted` in a whole subframe. The grain is that of all its subframes' sum, so however many they are it is one draw. It is
 * the mean of `many` real pixels, as in `noiseOf`. **Its twin is `STACK` in `app/render/sensor/sensorPasses.ts`.**
 */
export function addedBy(
  each: number,
  slice: Slice,
  { readNoise }: Pick<Sensor, 'readNoise'>,
  { unwanted, room, many = 1 }: { unwanted: number; room: number; many?: number },
  chance: number,
): number {
  const { from, to, whole, begun, reads } = slice;
  const held = (share: number) => Math.min(room, each * share);
  const light = held(to) - held(from) + whole * held(1) + held(begun);
  // A full pixel has no grain: it is at its end.
  const spread =
    each >= room
      ? 0
      : Math.sqrt((Math.max(0, light) + unwanted * worthOf(slice) + reads * readNoise ** 2) / many);
  return light + chance * spread;
}

/** The spread of the mean of some subframes, in electrons of one (one standard deviation): as `noiseOf` is of a single one. */
export const noiseOfMean = (
  electrons: number,
  { readNoise }: Pick<Sensor, 'readNoise'>,
  unwanted: number,
  { subframes, reads }: Depth,
  many = 1,
): number =>
  Math.sqrt(
    (Math.max(0, electrons) + unwanted + (readNoise ** 2 * reads) / subframes) / subframes / many,
  );

/** Whether the first look at an exposure is all of it. */
export const doneAtOnce = (stack: Stack, shortest: number): boolean =>
  firstLook(stack, shortest).subframes >= stack.subframes;

/** Whether a further exposure follows a finished one: as it was set, or else where the first look is all of it, so that a short one shows what is there now. */
export const repeats = (set: boolean | null, stack: Stack, shortest: number): boolean =>
  set ?? doneAtOnce(stack, shortest);

/**
 * Seconds from the end of an exposure to where the next may begin: as long as the camera takes to read one out. Not after one that is done at once: its view is live, and
 * the slowest camera would show a minute and a half ago (a choice).
 */
export const pauseAfter = (
  stack: Stack,
  { shortest, readout }: { shortest: number; readout: number },
): number => (doneAtOnce(stack, shortest) ? 0 : readout);

/** How far along an exposure is: the share of its time, and which subframe of which filter it is at, from 0. */
export function progressOf(
  stack: Stack,
  ran: number,
): { share: number; subframe: number; filter: number } {
  const all = stack.subframes * stack.filters;
  const turn = Math.min(all - 1, Math.max(0, Math.floor(ran / stack.exposure.seconds + 1e-7)));
  return {
    share: Math.min(1, Math.max(0, ran / lasts(stack))),
    subframe: Math.floor(turn / stack.filters),
    filter: turn % stack.filters,
  };
}
