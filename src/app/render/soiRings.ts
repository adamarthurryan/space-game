/**
 * The SOI spheres layer's rule (decision S6-27 in planning/archive/sprint-6.md): which bodies get a ring
 * and how strongly it is drawn. Pure, so it is tested headlessly.
 */

import type { BodySystem } from '../../model/system/body';
import type { MapFrame } from './mapFrame';
import { projectedDiameterPx } from './orbitFade';

/** Rings smaller than this across are hidden, px. */
export const SOI_MIN_PX = 4;
/** Rings fade in up to this size across, px. */
export const SOI_FULL_PX = 24;
/** A ring's opacity at full strength. */
export const SOI_ALPHA = 0.35;

export interface SoiRing {
  /** Body index in the frame. */
  index: number;
  radius: number;
  /** 0–SOI_ALPHA. */
  alpha: number;
}

/** The rings to draw this frame: visible major non-root bodies, faded by their size on screen. */
export function soiRings(frame: MapFrame, system: BodySystem): SoiRing[] {
  const out: SoiRing[] = [];
  const cam = frame.camera;
  for (let i = 0; i < frame.order.length; i++) {
    const body = system.bodies[frame.order[i]!];
    if (!body?.soiRadius || frame.bodyHidden[i]) continue;
    const dx = frame.world[3 * i]! - frame.origin.x - cam.position.x;
    const dy = frame.world[3 * i + 1]! - frame.origin.y - cam.position.y;
    const dz = frame.world[3 * i + 2]! - frame.origin.z - cam.position.z;
    const px = projectedDiameterPx(body.soiRadius, Math.hypot(dx, dy, dz), cam.height, cam.fovRad);
    if (px < SOI_MIN_PX) continue;
    const f = Math.min((px - SOI_MIN_PX) / (SOI_FULL_PX - SOI_MIN_PX), 1);
    out.push({ index: i, radius: body.soiRadius, alpha: SOI_ALPHA * f });
  }
  return out;
}
