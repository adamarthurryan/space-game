/**
 * The draft path's pieces (decision S7-23 in planning/archive/sprint-7.md): the parts of a draft
 * trajectory after its first draft node's burn start and after the view time. Pure.
 */

import { burnSegment, type Segment } from '../../model/sim/trajectory';

/** Draft dashes: shorter than the planned path's (decision 124), px on and off. */
export const DRAFT_DASH_PX = 5;
export const DRAFT_GAP_PX = 4;
/** The draft colour: the ship's, lightened this far towards white. */
export const DRAFT_LIGHTEN = 0.55;

export interface DraftPiece {
  index: number;
  tFrom: number;
  tTo: number;
}

/**
 * Where a draft is drawn from (S11-23 in planning/archive/sprint-11.md): its first node's burn start, as
 * the draft is a finite path; the node's time if its burn isn't flown.
 */
export function draftStart(segments: readonly Segment[], first: { id: string; t: number }): number {
  const b = burnSegment(segments, first.id);
  return b ? Math.min(b.burnStart, first.t) : first.t;
}

/** For each segment drawn: its index and the time span to draw, from max(start, t) on. */
export function draftPieces(segments: readonly Segment[], start: number, t: number): DraftPiece[] {
  const from = Math.max(start, t);
  const out: DraftPiece[] = [];
  segments.forEach((seg, index) => {
    if (seg.tEnd <= from) return;
    out.push({ index, tFrom: Math.max(from, seg.tStart), tTo: seg.tEnd });
  });
  return out;
}
