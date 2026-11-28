/**
 * The draft path's pieces (decision S7-23 in planning/sprint-7.md): the parts of a draft
 * trajectory after its first draft node and after the view time. Pure.
 */

import type { Segment } from '../sim/trajectory';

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

/** For each segment drawn: its index and the time span to draw, from max(firstNode, t) on. */
export function draftPieces(
  segments: readonly Segment[],
  firstNodeT: number,
  t: number,
): DraftPiece[] {
  const from = Math.max(firstNodeT, t);
  const out: DraftPiece[] = [];
  segments.forEach((seg, index) => {
    if (seg.tEnd <= from) return;
    out.push({ index, tFrom: Math.max(from, seg.tStart), tTo: seg.tEnd });
  });
  return out;
}
