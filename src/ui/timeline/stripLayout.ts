/**
 * Glyphs on the timeline strip (decision S5-7 in planning/sprint-5.md): one per upcoming event, at
 * its x, in its ship's colour. Glyphs closer than GLYPH_GAP_PX stack into a second row, and past
 * that fold into a "+n".
 */

import type { NodeId } from '../../sim/maneuver';
import type { ShipId } from '../../sim/ship';
import { assertNever } from '../../sim/trajectory';
import type { UpcomingEvent } from '../../sim/upcoming';
import { xOf, type StripScale } from './scale';

export const GLYPH_GAP_PX = 6;
export const GLYPH_ROWS = 2;
/** A glyph's width on the strip, px: the least width of a rendezvous bar (S9-24). */
export const GLYPH_WIDTH_PX = 12;

export type GlyphSymbol = '◆' | '◇' | '▲' | '▼' | '✕' | '◎' | '⊂⊃' | '⊕';

export interface StripGlyph {
  /** Stable across frames. */
  key: string;
  event: UpcomingEvent;
  x: number;
  /** 0 (lower) or 1 (stacked above). */
  row: number;
  glyph: GlyphSymbol;
  color: string;
  selected: boolean;
  /**
   * For a rendezvous (S9-24 in planning/sprint-9.md): the bar from its start to its end (cut at
   * the strip's span), px, at least GLYPH_WIDTH_PX. Its left edge is at `x`.
   */
  barWidth?: number;
}

export interface StripOverflow {
  x: number;
  count: number;
}

export function glyphFor(e: UpcomingEvent): GlyphSymbol {
  switch (e.kind) {
    // A burn is one ◆ at its start until the bars of S11-24 (step 7); its end has no glyph.
    case 'burn-start':
    case 'burn-end':
      return e.enabled ? '◆' : '◇';
    case 'soi-enter':
      return '▲';
    case 'soi-exit':
      return '▼';
    case 'impact':
      return '✕';
    // Sprint 9 (S9-24): the target's closest approach, a rendezvous (a bar), an armed docking.
    case 'approach':
      return '◎';
    case 'rendezvous':
      return '⊂⊃';
    case 'dock':
      return '⊕';
    default:
      return assertNever(e.kind);
  }
}

/** The glyphs of the events within `now + span`, stacked, and what didn't fit. */
export function stripGlyphs(
  events: readonly UpcomingEvent[],
  s: StripScale,
  now: number,
  colorOf: (id: ShipId) => string,
  selectedNodeId: NodeId | null,
): { glyphs: StripGlyph[]; overflow: StripOverflow[] } {
  const glyphs: StripGlyph[] = [];
  const overflow: StripOverflow[] = [];
  const lastX = new Array<number>(GLYPH_ROWS).fill(-Infinity);
  const sorted = [...events].sort((a, b) => a.t - b.t);
  for (const e of sorted) {
    if (e.kind === 'burn-end') continue;
    const dt = e.t - now;
    if (dt < 0 || dt > s.span) continue;
    const x = xOf(s, dt);
    const row = lastX.findIndex((l) => x - l >= GLYPH_GAP_PX);
    if (row < 0) {
      const last = overflow.at(-1);
      if (last && x - last.x < GLYPH_GAP_PX) last.count++;
      else overflow.push({ x, count: 1 });
      continue;
    }
    const g: StripGlyph = {
      key: `${e.shipId}:${e.kind}:${e.nodeId ?? e.t}${e.with ? `:${e.with.id}` : ''}`,
      event: e,
      x,
      row,
      glyph: glyphFor(e),
      color: colorOf(e.shipId),
      selected: e.nodeId !== undefined && e.nodeId === selectedNodeId,
    };
    // A rendezvous is a bar from its start to its end, at least a glyph wide (S9-24); the row is
    // taken to its end.
    if (e.kind === 'rendezvous' && e.tEnd !== undefined) {
      const xEnd = xOf(s, Math.min(e.tEnd - now, s.span));
      g.barWidth = Math.max(GLYPH_WIDTH_PX, xEnd - x);
      lastX[row] = x + g.barWidth - GLYPH_WIDTH_PX / 2;
    } else {
      lastX[row] = x;
    }
    glyphs.push(g);
  }
  return { glyphs, overflow };
}
