/**
 * Label placement (decision S2-15 in planning/archive/sprint-2.md): greedy, highest priority first; a
 * label that overlaps one already placed is hidden. The focus and the selection are always
 * placed when on screen.
 */

import type { Body } from '../../../model/system/body';
import { sameRef, type FocusRef, type MapObjectRef } from '../../store/useView';
import type { PlacedLabel, Rect } from '../mapFrame';

export interface LabelCandidate {
  ref: FocusRef;
  /** Left edge and vertical centre of the label: it goes right of the marker or disc. */
  anchorX: number;
  anchorY: number;
  /** Measured once per label text. */
  width: number;
  height: number;
  /** Higher first. */
  priority: number;
  /** Behind the camera, occluded, or merged into its parent. */
  hidden: boolean;
  /** A belt's name (S16b-26): its index in `system.belts`; `ref` is its star. Never picked. */
  belt?: number;
}

/**
 * Priority tiers (S3-20); the body's radius (< 1e7 km), or the ship's seq, breaks ties within a
 * tier.
 */
const TIER = {
  focus: 8,
  selected: 7,
  hovered: 6,
  star: 5,
  planet: 4,
  'dwarf-planet': 3,
  ship: 2,
  moon: 1,
  asteroid: 0,
  comet: 0,
};
const TIER_SCALE = 1e7;
/** A belt's name comes after the ships' and before the moons' and small bodies' (S16b-26). */
export const BELT_PRIORITY = 1.5 * TIER_SCALE;
/** Priorities at or above this are always placed. */
export const FORCED = TIER.selected * TIER_SCALE;

type LabelView = {
  focus: MapObjectRef;
  selected: MapObjectRef | null;
  hovered: MapObjectRef | null;
};

/** The view tier of a ref, or `fallback`. */
function tierOf(ref: MapObjectRef, view: LabelView, fallback: number): number {
  return sameRef(view.focus, ref)
    ? TIER.focus
    : sameRef(view.selected, ref)
      ? TIER.selected
      : sameRef(view.hovered, ref)
        ? TIER.hovered
        : fallback;
}

/**
 * Focus > selection > hover > star > planet > dwarf planet > ship > moon > asteroid and comet
 * (S14-25), then by radius.
 */
export function labelPriority(body: Body, ref: MapObjectRef, view: LabelView): number {
  const tier = tierOf(ref, view, TIER[body.class]);
  return tier * TIER_SCALE + Math.min(body.radius, TIER_SCALE - 1);
}

/** A ship's label priority: the ship tier, earlier ships first (S3-20). */
export function shipLabelPriority(seq: number, ref: MapObjectRef, view: LabelView): number {
  const tier = tierOf(ref, view, TIER.ship);
  return tier * TIER_SCALE + Math.max(TIER_SCALE - 1 - seq, 0);
}

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function labelRect(c: LabelCandidate): Rect {
  return { x: c.anchorX, y: c.anchorY - c.height / 2, w: c.width, h: c.height };
}

/**
 * Greedy placement: highest priority first, skipping labels that overlap an earlier one or lie
 * outside the viewport. Stable for equal priorities. The focus and the selection are placed
 * whenever they are on screen, even over another label.
 */
export function declutter(cands: readonly LabelCandidate[], viewport: Rect): PlacedLabel[] {
  const idx = cands.map((_, i) => i).filter((i) => !cands[i]!.hidden);
  idx.sort((a, b) => cands[b]!.priority - cands[a]!.priority || a - b);
  const placed: PlacedLabel[] = [];
  for (const i of idx) {
    const c = cands[i]!;
    const rect = labelRect(c);
    if (!overlaps(rect, viewport)) continue;
    if (c.priority < FORCED && placed.some((p) => overlaps(p.rect, rect))) continue;
    placed.push(c.belt === undefined ? { ref: c.ref, rect } : { ref: c.ref, rect, belt: c.belt });
  }
  return placed;
}
