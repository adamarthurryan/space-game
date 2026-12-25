/**
 * The active ship's target on the map (decision S7-7 in planning/archive/sprint-7.md): four corner ticks
 * around its projected disc, marker or triangle. Pure placement; the label overlay owns the DOM
 * element and the labels stage positions it.
 */

import type { ShipId } from '../../model/sim/ship';
import type { World } from '../../model/sim/world';
import type { MapFrame } from './mapFrame';
import { SHIP_MARKER_PX } from './shipStyle';

/** The reticle is at least this many px across. */
export const RETICLE_PX = 18;
/** The gap between the object's edge and the ticks, px. */
export const RETICLE_GAP_PX = 3;

export interface ReticlePlacement {
  x: number;
  y: number;
  /** Side length, px. */
  size: number;
}

/** Where the reticle goes this frame, or null (no target, hidden, off screen or behind). */
export function reticlePlacement(
  frame: MapFrame,
  world: World,
  activeShipId: ShipId | null,
): ReticlePlacement | null {
  const ref = activeShipId ? world.ships[activeShipId]?.target : null;
  if (!ref) return null;
  let x: number, y: number, depth: number, r: number;
  if (ref.kind === 'body') {
    const i = frame.indexOf[ref.id];
    if (i === undefined || frame.bodyHidden[i]) return null;
    x = frame.screenX[i]!;
    y = frame.screenY[i]!;
    depth = frame.depth[i]!;
    r = frame.discPx[i]!;
  } else {
    const k = frame.ships.indexOf[ref.id];
    if (k === undefined) return null;
    x = frame.ships.screenX[k]!;
    y = frame.ships.screenY[k]!;
    depth = frame.ships.depth[k]!;
    r = SHIP_MARKER_PX / 2;
  }
  if (!Number.isFinite(depth) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const { width, height } = frame.camera;
  const size = Math.max(RETICLE_PX, 2 * (r + RETICLE_GAP_PX));
  if (x + size / 2 < 0 || y + size / 2 < 0 || x - size / 2 > width || y - size / 2 > height) {
    return null;
  }
  return { x, y, size };
}

/** Positions the reticle element, or hides it. */
export function placeReticle(el: HTMLElement | null, p: ReticlePlacement | null): void {
  if (!el) return;
  if (!p) {
    el.style.visibility = 'hidden';
    return;
  }
  el.style.visibility = 'visible';
  el.style.width = `${p.size}px`;
  el.style.height = `${p.size}px`;
  el.style.transform = `translate(${p.x - p.size / 2}px, ${p.y - p.size / 2}px)`;
}
