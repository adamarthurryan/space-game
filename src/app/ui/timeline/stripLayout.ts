/**
 * Glyphs on the timeline strip (decision S5-7 in planning/archive/sprint-5.md): one per upcoming event, at
 * its x, in its ship's colour; one per burn (S11-24 in planning/archive/sprint-11.md), a bookended bar
 * when it fits; a rendezvous is a bar, bookended ⊂ ⊃ when it fits (S12-27). Glyphs closer than GLYPH_GAP_PX stack into a second row, and past that fold into
 * a "+n".
 */

import type { NodeId } from '../../../model/sim/maneuver';
import type { ShipId } from '../../../model/sim/ship';
import { assertNever } from '../../../model/sim/trajectory';
import { isBurnEvent, type UpcomingEvent } from '../../../model/sim/upcoming';
import { xOf, type StripScale } from './scale';

export const GLYPH_GAP_PX = 6;
export const GLYPH_ROWS = 2;
/** A glyph's width on the strip, px: the least width of a rendezvous bar (S9-24). */
export const GLYPH_WIDTH_PX = 12;

export type GlyphSymbol = '◆' | '◇' | '▲' | '▼' | '✕' | '◎' | '⊂⊃' | '⊕';

/** A burn drawn to scale (S11-24): px from the strip's left edge. */
export interface StripBurn {
  /** The bar's edges: from the burn's start (now for a running burn) to its end. */
  x0: number;
  x1: number;
  /** The start bookend ▸; false for a running burn, whose bar is clipped at now. */
  startShown: boolean;
  /** The node's ◆ at node.t; null under BURN_NODE_MIN_PX, or once node.t has passed. */
  nodeX: number | null;
}

/** A burn is a bar when both bookends fit without touching (S11-24), px. */
export const BURN_BAR_MIN_PX = 2 * GLYPH_WIDTH_PX + GLYPH_GAP_PX;
/** The bar shows the node's ◆ from three glyphs wide (S11-24), px. */
export const BURN_NODE_MIN_PX = 3 * GLYPH_WIDTH_PX;

export interface StripGlyph {
  /** Stable across frames. */
  key: string;
  /**
   * For a burn, its `burn-start` event, or its `burn-end` once it is running (S11-24): one item
   * per burn.
   */
  event: UpcomingEvent;
  /** The glyph's centre; for a bar, its left edge. */
  x: number;
  /** 0 (lower) or 1 (stacked above). */
  row: number;
  glyph: GlyphSymbol;
  color: string;
  selected: boolean;
  /**
   * For a rendezvous (S9-24 in planning/archive/sprint-9.md): the bar from its start to its end (cut at
   * the strip's span), px, at least GLYPH_WIDTH_PX. Its left edge is at `x`.
   */
  barWidth?: number;
  /** For a burn wide enough to draw to scale (S11-24): the bookended bar. */
  burn?: StripBurn;
  /**
   * For a rendezvous bar wide enough for bookends (S12-27): ⊂ at its start (not while it runs,
   * S12-28) and ⊃ at its end. Without it, the bar shows the single ⊂⊃.
   */
  rendezvous?: { startShown: boolean };
}

export interface StripOverflow {
  x: number;
  count: number;
}

export function glyphFor(e: UpcomingEvent): GlyphSymbol {
  switch (e.kind) {
    // A burn is one item (S11-24): a bar, or the node's ◆; a disabled node is always ◇.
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

/** An item before stacking: where it takes its row from (`from`) and to (`to`). */
interface Placed {
  g: Omit<StripGlyph, 'row'>;
  from: number;
  to: number;
}

const burnKey = (e: UpcomingEvent) => `${e.shipId}:burn:${e.nodeId ?? e.t}`;

/**
 * A burn's item (S11-24): the bookended bar from its start to its end when both bookends fit at
 * the strip's scale there, else the node's ◆ at node.t. Null if it is outside the strip.
 */
function burnItem(
  e: UpcomingEvent,
  s: StripScale,
  now: number,
  base: Omit<StripGlyph, 'row' | 'x'>,
): Placed | null {
  const tStart = e.burnStart ?? e.t;
  const tEnd = e.burnEnd ?? e.t;
  const tNode = e.nodeT ?? e.t;
  if (tEnd < now || tStart - now > s.span) return null;
  const x0 = xOf(s, tStart - now);
  const x1 = xOf(s, tEnd - now);
  if (x1 - x0 >= BURN_BAR_MIN_PX) {
    const nodeX =
      x1 - x0 >= BURN_NODE_MIN_PX && tNode >= now
        ? Math.min(Math.max(xOf(s, tNode - now), x0), x1)
        : null;
    return {
      g: { ...base, x: x0, burn: { x0, x1, startShown: tStart >= now, nodeX } },
      from: x0 + GLYPH_WIDTH_PX / 2,
      to: x1 - GLYPH_WIDTH_PX / 2,
    };
  }
  // Too small to show: the single ◆ at node.t (at now once node.t has passed).
  if (tNode - now > s.span) return null;
  const x = xOf(s, Math.max(tNode - now, 0));
  return { g: { ...base, x }, from: x, to: x };
}

/**
 * The glyphs of the events within `now + span`, stacked, and what didn't fit. A burn's two events
 * fold into one item (S11-24): its `burn-start`, or its `burn-end` once the start has passed.
 */
export function stripGlyphs(
  events: readonly UpcomingEvent[],
  s: StripScale,
  now: number,
  colorOf: (id: ShipId) => string,
  selectedNodeId: NodeId | null,
): { glyphs: StripGlyph[]; overflow: StripOverflow[] } {
  const started = new Set(events.filter((e) => e.kind === 'burn-start' && e.enabled).map(burnKey));
  const placed: Placed[] = [];
  for (const e of events) {
    const base = {
      event: e,
      glyph: glyphFor(e),
      color: colorOf(e.shipId),
      selected: e.nodeId !== undefined && e.nodeId === selectedNodeId,
    };
    if (isBurnEvent(e) && e.enabled) {
      // A burn-end only stands for its burn while it runs (its start has passed).
      if (e.kind === 'burn-end' && started.has(burnKey(e))) continue;
      const item = burnItem(e, s, now, { ...base, key: burnKey(e) });
      if (item) placed.push(item);
      continue;
    }
    // A running rendezvous is laid out from now (S12-28 in planning/archive/sprint-12.md).
    const running = e.kind === 'rendezvous' && e.tEnd !== undefined && e.t < now && e.tEnd > now;
    const dt = running ? 0 : e.t - now;
    if (dt < 0 || dt > s.span) continue;
    const x = xOf(s, dt);
    const g: Omit<StripGlyph, 'row'> = {
      ...base,
      key: `${e.shipId}:${e.kind}:${e.nodeId ?? e.t}${e.with ? `:${e.with.id}` : ''}`,
      x,
    };
    // A rendezvous is a bar from its start to its end, at least a glyph wide (S9-24); the row is
    // taken to its end.
    if (e.kind === 'rendezvous' && e.tEnd !== undefined) {
      const xEnd = xOf(s, Math.min(e.tEnd - now, s.span));
      g.barWidth = Math.max(GLYPH_WIDTH_PX, xEnd - x);
      // ⊂ and ⊃ bookends when both fit, as a burn's (S12-27); the start's is clipped while it runs.
      if (xEnd - x >= BURN_BAR_MIN_PX) g.rendezvous = { startShown: !running };
      placed.push({ g, from: x, to: x + g.barWidth - GLYPH_WIDTH_PX / 2 });
    } else {
      placed.push({ g, from: x, to: x });
    }
  }
  // Stable: items at the same place keep the events' order.
  placed.sort((a, b) => a.from - b.from);

  const glyphs: StripGlyph[] = [];
  const overflow: StripOverflow[] = [];
  const lastX = new Array<number>(GLYPH_ROWS).fill(-Infinity);
  for (const { g, from, to } of placed) {
    const row = lastX.findIndex((l) => from - l >= GLYPH_GAP_PX);
    if (row < 0) {
      const last = overflow.at(-1);
      if (last && from - last.x < GLYPH_GAP_PX) last.count++;
      else overflow.push({ x: from, count: 1 });
      continue;
    }
    lastX[row] = to;
    glyphs.push({ ...g, row });
  }
  return { glyphs, overflow };
}
