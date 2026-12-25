/**
 * The sim clock (decisions S2-2 and S2-3 in planning/archive/sprint-2.md).
 *
 * Plain data, mutated in place once per frame by `advanceClock`. Warp steps are powers of ten,
 * ×1 … ×10⁷. Wall time per frame is clamped to `MAX_FRAME_DT`, so a frame after a stall jumps at
 * most `MAX_FRAME_DT × warp`. Clamping at sim events is `advanceWorld`'s (sim/world.ts), which
 * aims for `clockTarget` and stops at each event on the way. A warp-to (S5-3 in
 * planning/archive/sprint-5.md) overrides the rate, easing into its stop.
 *
 * There is no pause in the sim (S10-1 in planning/archive/sprint-10.md): the clock always runs at a warp
 * step. Automatic stops drop the warp to ×1 (`dropToX1`, S10-2), and Space switches between ×1
 * and the last warp (`toggleX1`, S10-4). The only true pause is the game menu, which is app state
 * outside the sim: the clock stage doesn't run while it is open.
 */

export const WARP_STEPS = [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7] as const;
/** Seconds of wall time per frame, at most (S2-3). */
export const MAX_FRAME_DT = 0.25;

/**
 * Events that can drop the warp to ×1 when handled (S4-7, S10-2 in planning/archive/sprint-10.md):
 * 'node' is a burn's start (S11-16 in planning/archive/sprint-11.md).
 */
export type DroppableEvent = 'node' | 'soi-change' | 'impact';
export const DROPPABLE_EVENTS: readonly DroppableEvent[] = ['node', 'soi-change', 'impact'];

/** By default the warp drops to ×1 at a burn's start only (S4-7, S11-16). */
export const DEFAULT_DROP_ON: Readonly<Record<DroppableEvent, boolean>> = Object.freeze({
  node: true,
  'soi-change': false,
  impact: false,
});

/** What a warp-to is heading for (S5-3). */
/** A node, another event, or a time chosen on the strip (S8b-15). */
export type WarpToKind = 'node' | 'event' | 'time';

/** A warp-to in progress (decision S5-3 in planning/archive/sprint-5.md). */
export interface WarpTo {
  /** Where the warp-to ends, dropping the clock to ×1 exactly there (S10-2). */
  t: number;
  kind: WarpToKind;
  shipId: string | null;
  /** What it is heading for, for the timeline readout: "Moon SOI entry", "Node". */
  label: string;
}

/** Wall seconds over which a warp-to eases into its stop (S5-3). */
export const WARP_TO_EASE = 0.1;
/** The slowest a warp-to gets while easing in (S5-3). */
export const WARP_TO_MIN_RATE = 100;
/** Warp to node stops this long before the burn's start, s (S5-4, S11-16). */
export const WARP_TO_NODE_LEAD = 60;

/** Plain data. */
export interface Clock {
  /** Sim seconds from the epoch. */
  t: number;
  /** Index into WARP_STEPS; 0 is ×1. */
  warpIndex: number;
  /** The warp Space returns to from ×1 (S10-4). */
  resumeWarpIndex: number;
  /** Which events drop the warp to ×1 when they are handled (S4-7, S10-2). */
  dropOn: Record<DroppableEvent, boolean>;
  /** A warp-to in progress, or null (S5-3). */
  warpTo: WarpTo | null;
}

/** A running clock at ×1. */
export function createClock(t = 0): Clock {
  return { t, warpIndex: 0, resumeWarpIndex: 0, dropOn: { ...DEFAULT_DROP_ON }, warpTo: null };
}

/** The current warp step. */
export function warpStep(c: Clock): number {
  return WARP_STEPS[c.warpIndex] ?? 1;
}

/** The fastest warp step. */
export const MAX_WARP: number = WARP_STEPS[WARP_STEPS.length - 1]!;

/** The eased warp-to rate for the sim time left (S5-3): remaining / WARP_TO_EASE, clamped. */
export function warpToRate(remaining: number): number {
  return Math.min(Math.max(remaining / WARP_TO_EASE, WARP_TO_MIN_RATE), MAX_WARP);
}

/** Sim seconds per wall second: the eased rate during a warp-to, else the step. */
export function warpRate(c: Clock): number {
  return c.warpTo ? warpToRate(c.warpTo.t - c.t) : warpStep(c);
}

/**
 * The time this frame aims for: t + min(dtWall, MAX_FRAME_DT) × rate (S2-3), never past a
 * warp-to's stop (S5-3).
 */
export function clockTarget(c: Clock, dtWall: number): number {
  const target = c.t + Math.min(Math.max(dtWall, 0), MAX_FRAME_DT) * warpRate(c);
  return c.warpTo ? Math.min(target, Math.max(c.warpTo.t, c.t)) : target;
}

/** `t += min(dtWall, MAX_FRAME_DT) × warp`. Mutates c. Returns the sim time advanced. */
export function advanceClock(c: Clock, dtWall: number): number {
  const target = clockTarget(c, dtWall);
  const dt = target - c.t;
  c.t = target;
  return dt;
}

/** Starts a warp-to (S5-3). Its arrival drops to ×1 (S10-2). */
export function startWarpTo(c: Clock, w: WarpTo): void {
  c.warpTo = { ...w };
}

/** Ends a warp-to, if any, leaving the clock running at its warp step. */
export function cancelWarpTo(c: Clock): void {
  c.warpTo = null;
}

/** Sets the warp step, clamped to the valid indices. Cancels a warp-to (S5-3). */
export function setWarpIndex(c: Clock, i: number): void {
  c.warpTo = null;
  c.warpIndex = Math.min(Math.max(Math.round(i), 0), WARP_STEPS.length - 1);
}

/** One step faster; stops at ×10⁷. */
export function warpUp(c: Clock): void {
  setWarpIndex(c, c.warpIndex + 1);
}

/** One step slower; stops at ×1. */
export function warpDown(c: Clock): void {
  setWarpIndex(c, c.warpIndex - 1);
}

/** The warp ×1 toggles back to when nothing was stored (S10-4): ×10. */
export const DEFAULT_RESUME_WARP_INDEX = 1;

/**
 * Drops to ×1 (S10-2), remembering the warp it came from if above ×1 (S10-4). Cancels a
 * warp-to.
 */
export function dropToX1(c: Clock): void {
  if (c.warpIndex > 0) c.resumeWarpIndex = c.warpIndex;
  c.warpTo = null;
  c.warpIndex = 0;
}

/**
 * Space and the ×1 button (S10-4): above ×1, drops to ×1 storing the warp; at ×1, back to
 * `resumeWarpIndex`, or ×10 if that is 0. During a warp-to it drops to ×1, ending the warp-to
 * where it is (as the old pause did, S5-3).
 */
export function toggleX1(c: Clock): void {
  if (c.warpIndex > 0 || c.warpTo) dropToX1(c);
  else setWarpIndex(c, c.resumeWarpIndex > 0 ? c.resumeWarpIndex : DEFAULT_RESUME_WARP_INDEX);
}
