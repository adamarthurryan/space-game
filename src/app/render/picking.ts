/**
 * Screen-space picking (decision S2-14 in planning/archive/sprint-2.md, S3-20 in sprint-3.md, S4-13 in
 * sprint-4.md): one path for nodes, ships, discs, labels and markers, reading the MapFrame's
 * projection. Priority: the nearest node glyph within reach > the nearest drawn ship marker
 * within reach, even one dimmed behind a nearer disc (S12-14 in planning/archive/sprint-12.md) > a disc
 * under the cursor (the nearest) > a label under the cursor > the nearest body marker within
 * reach. Ships come first because they are tiny, and hard to reach next to or behind a planet.
 */

import type { MapObjectRef } from '../store/useView';
import type { MapFrame, PlacedLabel, Rect } from './mapFrame';
import type { ShipId } from '../../model/sim/ship';
import { PATH_PICK_PX } from './pathPicking';
import { projectPathScreen } from './pathScreen';
import type { PlacedMarker } from './overlays/trajectoryMarkerLayout';

export type { PlacedLabel, Rect };

/** How far from a marker's centre a click still picks it, px. */
export const PICK_RADIUS_PX = 8;

/** The object under (x, y) in CSS px from the canvas's top left, or null. */
export function pick(
  frame: MapFrame,
  x: number,
  y: number,
  radiusPx = PICK_RADIUS_PX,
): MapObjectRef | null {
  const n = frame.order.length;

  // Node glyphs (S4-13): they often sit next to their ship, so they come first.
  let bestNode: (typeof frame.nodes)[number] | null = null;
  let bestNodeD = radiusPx;
  for (const nd of frame.nodes) {
    const d = Math.hypot(x - nd.x, y - nd.y);
    if (d <= bestNodeD) {
      bestNodeD = d;
      bestNode = nd;
    }
  }
  if (bestNode) return { kind: 'node', shipId: bestNode.shipId, id: bestNode.nodeId };

  // 0. Ship markers: drawn, if dimmed, behind a nearer disc too (S12-14).
  const fs = frame.ships;
  let bestShip = -1;
  let bestShipD = radiusPx;
  for (let k = 0; k < fs.ids.length; k++) {
    if (!fs.markerShown[k]) continue;
    const d = Math.hypot(x - fs.screenX[k]!, y - fs.screenY[k]!);
    if (d <= bestShipD) {
      bestShipD = d;
      bestShip = k;
    }
  }
  if (bestShip >= 0) return { kind: 'ship', id: fs.ids[bestShip]! };

  // 1. Discs: the nearest one whose drawn sphere contains the cursor.
  let best = -1;
  for (let i = 0; i < n; i++) {
    if (!frame.sphereShown[i] || !(frame.depth[i]! < Infinity)) continue;
    const d = Math.hypot(x - frame.screenX[i]!, y - frame.screenY[i]!);
    if (d <= frame.discPx[i]! && (best < 0 || frame.depth[i]! < frame.depth[best]!)) best = i;
  }
  if (best >= 0) return { kind: 'body', id: frame.order[best]! };

  // 2. Labels.
  for (const l of frame.labels) {
    const r = l.rect;
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return l.ref;
  }

  // 3. Markers: the nearest within reach.
  let bestD = radiusPx;
  for (let i = 0; i < n; i++) {
    if (!frame.markerShown[i]) continue;
    const d = Math.hypot(x - frame.screenX[i]!, y - frame.screenY[i]!);
    if (d <= bestD) {
      bestD = d;
      best = i;
    }
  }
  return best >= 0 ? { kind: 'body', id: frame.order[best]! } : null;
}

/**
 * Every ship under (x, y), for the chooser of S12-14: on a merged label's "+N", all the label's
 * ships; otherwise the drawn ship markers within `radiusPx` (dimmed ones too), nearest first.
 * The chooser opens when there is more than one.
 */
export function pickShipsAt(
  frame: MapFrame,
  x: number,
  y: number,
  radiusPx = PICK_RADIUS_PX,
): ShipId[] {
  for (const l of frame.labels) {
    const r = l.rect;
    if (l.ships && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return [...l.ships];
  }
  const fs = frame.ships;
  const near: { id: ShipId; d: number }[] = [];
  for (let k = 0; k < fs.ids.length; k++) {
    if (!fs.markerShown[k]) continue;
    const d = Math.hypot(x - fs.screenX[k]!, y - fs.screenY[k]!);
    if (d <= radiusPx) near.push({ id: fs.ids[k]!, d });
  }
  return near.sort((a, b) => a.d - b.d).map((s) => s.id);
}

/**
 * The ship whose drawn trajectory passes nearest (x, y), within `radiusPx` (S12-15), from
 * `frame.pathScreen` (projected on the frame's first pick); null if none does. A linear scan,
 * run on a click or a hover.
 */
export function pickPath(
  frame: MapFrame,
  x: number,
  y: number,
  radiusPx = PATH_PICK_PX,
): ShipId | null {
  const ps = frame.pathScreen;
  projectPathScreen(ps, frame.camera);
  const xy = ps.xy;
  let best: ShipId | null = null;
  let bestD = radiusPx;
  for (let s = 0; s < ps.ships; s++) {
    const from = ps.start[s]!;
    const to = from + ps.count[s]!;
    for (let k = from; k + 1 < to; k++) {
      const ax = xy[2 * k]!;
      const ay = xy[2 * k + 1]!;
      const bx = xy[2 * k + 2]!;
      const by = xy[2 * k + 3]!;
      if (!Number.isFinite(ax + ay + bx + by)) continue;
      // A quick reject on the segment's box grown by the best distance so far.
      if (
        x < Math.min(ax, bx) - bestD ||
        x > Math.max(ax, bx) + bestD ||
        y < Math.min(ay, by) - bestD ||
        y > Math.max(ay, by) + bestD
      ) {
        continue;
      }
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const u = len2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / len2)) : 0;
      const d = Math.hypot(x - (ax + u * dx), y - (ay + u * dy));
      if (d <= bestD) {
        bestD = d;
        best = ps.shipIds[s]!;
      }
    }
  }
  return best;
}

/** The kinds of trajectory marker that are events, with a context menu (S6-19). */
const EVENT_MARKERS = new Set(['soi-enter', 'soi-exit', 'impact']);

/**
 * The nearest SOI or impact marker within `radiusPx` of the pointer (S6-19 in
 * planning/archive/sprint-6.md), skipping markers dimmed behind a body. Null if there is none.
 */
export function pickTrajectoryMarker(
  placed: readonly PlacedMarker[],
  x: number,
  y: number,
  radiusPx = 8,
): PlacedMarker | null {
  let best: PlacedMarker | null = null;
  let bestD = radiusPx;
  for (const m of placed) {
    if (!EVENT_MARKERS.has(m.kind) || m.dimmed || m.draft || m.t === undefined) continue;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d <= bestD) [best, bestD] = [m, d];
  }
  return best;
}

/**
 * The nearest closest-approach marker within `radiusPx` (S9-10 in planning/archive/sprint-9.md): on the
 * active ship's path, not the draft's (S7-23), and not dimmed behind a body. Null if none.
 */
export function pickApproachMarker(
  placed: readonly PlacedMarker[],
  x: number,
  y: number,
  radiusPx = 8,
): PlacedMarker | null {
  let best: PlacedMarker | null = null;
  let bestD = radiusPx;
  for (const m of placed) {
    if (m.kind !== 'approach' || m.dimmed || m.draft || !m.approachKey) continue;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d <= bestD) [best, bestD] = [m, d];
  }
  return best;
}
