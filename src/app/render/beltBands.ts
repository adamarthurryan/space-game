/**
 * The belts' bands: how strongly each is drawn, and where its name goes (S16b-26 in
 * planning/sprint-16b.md). Pure, so it is tested headlessly; `layers/BeltLayer.ts` draws them.
 */

import type { Vec3 } from '../../foundation/math/vec3';
import { KG_PER_EARTH_MASS } from '../../generation/systems/physical';
import type { Belt } from '../../model/system/body';
import type { MapFrame } from './mapFrame';
import { projectedDiameterPx } from './orbitFade';
import { projectPoint } from './projection';

/** A band's opacity at its middle, seen from above: the lightest belts', and the heaviest'. */
export const BELT_ALPHA = { least: 0.05, most: 0.14 } as const;
/** Earth masses: at and below the first a band is faintest, at and above the second strongest. */
export const BELT_MASS_RANGE = [1e-6, 0.1] as const;
/** The band's diameter on screen, px: hidden below `from`, full above `to`. */
export const BELT_SCREEN_PX = { from: 24, to: 60 } as const;
/**
 * The belt's outer edge over the camera's distance from its focus: full up to `full`, gone from
 * `gone`. Close to a planet, a belt would otherwise be a haze over half the view.
 */
export const BELT_ZOOM = { full: 4, gone: 30 } as const;

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

/** The band's opacity by the logarithm of the belt's mass, so a heavier belt looks denser. */
export function beltAlpha(massKg: number): number {
  const [lo, hi] = BELT_MASS_RANGE.map(Math.log10) as [number, number];
  const share = clamp01((Math.log10(massKg / KG_PER_EARTH_MASS) - lo) / (hi - lo));
  return BELT_ALPHA.least + (BELT_ALPHA.most - BELT_ALPHA.least) * share;
}

/** How much of its opacity a belt keeps at this zoom, 0 to 1: too small or too close hides it. */
export function beltFade(outer: number, starDistance: number, cam: MapFrame['camera']): number {
  const px = projectedDiameterPx(outer, starDistance, cam.height, cam.fovRad);
  const small = clamp01((px - BELT_SCREEN_PX.from) / (BELT_SCREEN_PX.to - BELT_SCREEN_PX.from));
  const zoom = outer / Math.hypot(cam.position.x, cam.position.y, cam.position.z);
  const near =
    1 - clamp01(Math.log(zoom / BELT_ZOOM.full) / Math.log(BELT_ZOOM.gone / BELT_ZOOM.full));
  return small * near;
}

/** Room kept between a name and the edge of the map, px. */
const LABEL_MARGIN_PX = 12;
const point = { x: 0, y: 0, depth: 0 };

/**
 * Where a belt's name goes: a point of its outer edge on screen, to the right of the star if that is
 * in view with room for `nameWidth` px beside it, else above it, to the left, or below. `star` is the star's world position. Writes `out`
 * (CSS px, and the distance from the camera, km) and returns true, or false when none is in view.
 */
export function beltLabelAnchor(
  frame: MapFrame,
  belt: Pick<Belt, 'outer'>,
  star: Vec3,
  nameWidth: number,
  out: { x: number; y: number; depth: number },
): boolean {
  const { right, up, forward, width, height } = frame.camera;
  // The screen's right and up, laid in the belt's plane; seen from the side, up is lost, and
  // the way the camera looks (the belt's far side) stands in for it.
  const rl = Math.hypot(right.x, right.y);
  const ahead = Math.hypot(up.x, up.y) > 0.1 ? up : forward;
  const ul = Math.hypot(ahead.x, ahead.y);
  if (rl < 1e-6 || ul < 1e-6) return false;
  const sides = [
    [right.x / rl, right.y / rl],
    [ahead.x / ul, ahead.y / ul],
    [-right.x / rl, -right.y / rl],
    [-ahead.x / ul, -ahead.y / ul],
  ] as const;
  for (const [dx, dy] of sides) {
    projectPoint(frame, star.x + dx * belt.outer, star.y + dy * belt.outer, star.z, point);
    if (
      point.depth < Infinity &&
      point.x > 0 &&
      point.x < width - nameWidth - LABEL_MARGIN_PX &&
      point.y > LABEL_MARGIN_PX &&
      point.y < height - LABEL_MARGIN_PX
    ) {
      out.x = point.x;
      out.y = point.y;
      out.depth = point.depth;
      return true;
    }
  }
  return false;
}
