/**
 * The belts' names (S16b-26 in planning/sprint-16b.md): each at its band's outer edge, while the band
 * shows. They are decluttered with the other labels, but kept off `frame.labels`, so never picked.
 */

import type { BodySystem } from '../../../model/system/body';
import { beltLabelAnchor } from '../beltBands';
import { frameWorldInto, type MapFrame } from '../mapFrame';
import { occludedAt } from '../occlusion';
import { BELT_PRIORITY } from './declutter';
import { LABEL_GAP_PX, type LabelRegistry } from './labelLayout';

/** A name is shown once its band is at least this strong, of 1. */
export const BELT_LABEL_FROM = 0.4;

const star = { x: 0, y: 0, z: 0 };
const anchor = { x: 0, y: 0, depth: 0 };

/** Fills `reg.beltCandidates` from the bands the belt layer drew this frame. */
export function updateBeltCandidates(
  reg: LabelRegistry,
  frame: MapFrame,
  system: BodySystem,
  labelsOn: boolean,
): void {
  (system.belts ?? []).forEach((belt, k) => {
    const c = (reg.beltCandidates[k] ??= {
      ref: { kind: 'body', id: belt.parentId },
      belt: k,
      anchorX: 0,
      anchorY: 0,
      width: 0,
      height: 0,
      priority: BELT_PRIORITY,
      hidden: true,
    });
    c.hidden = true;
    const span = reg.beltSpans[k];
    if (!span || !labelsOn || frame.beltShown[k]! < BELT_LABEL_FROM) return;
    // Measured once, as the bodies' labels are.
    if (c.width === 0) {
      c.width = span.offsetWidth;
      c.height = span.offsetHeight;
    }
    frameWorldInto(frame, frame.indexOf[belt.parentId] ?? 0, star);
    if (!beltLabelAnchor(frame, belt, star, c.width, anchor)) return;
    c.hidden = occludedAt(frame, anchor.x, anchor.y, anchor.depth);
    c.anchorX = anchor.x + LABEL_GAP_PX;
    c.anchorY = anchor.y;
  });
}
