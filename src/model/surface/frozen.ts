/**
 * Where frozen water lies on a world, and how far it reaches (S16d-12 in planning/sprint-16d.md),
 * worked out from saved facts, so nothing of it is stored but the caps' edge on a world with seas.
 *
 * Ice too thin to cover the ground gathers in its coldest place, over the share of the surface
 * `water.cover` says: at both poles; round the point opposite the star on a world locked to it; or, tilted
 * past `COLD_EQUATOR_TILT`, along the equator, which then gets less sunlight in a year than the poles.
 */

import type { SurfaceInput } from './input';

export type FrozenWater =
  /** An ice shell over everything (`ice.global`): it has no edge. */
  | { kind: 'everywhere' }
  /** Both poles, from this latitude (rad) up. */
  | { kind: 'caps'; edge: number }
  /**
   * Round the point opposite the star, to this angle from it (rad): on the equator, at
   * `frame.facing` + π.
   */
  | { kind: 'night-side'; radius: number }
  /** Along the equator, to this latitude (rad) either side. */
  | { kind: 'belt'; edge: number }
  /** Only in craters near the poles that the sun never reaches, on an airless world: no edge. */
  | { kind: 'polar-craters' };

/**
 * Rad: from this tilt up to its mirror (π less it) the equator gets less sunlight in a year than the
 * poles. At a tilt β a pole gets sin β / π of the starlight and the equator (2/π²) E(sin β), E the complete
 * elliptic integral of the second kind (the daily mean cos δ / π, averaged over the year), so it is
 * where sin β = (2/π) E(sin β): 53.9°. From about 45° to 65° the latitudes between get a little less
 * than either, by up to 6%, which this leaves out.
 */
export const COLD_EQUATOR_TILT = 0.94066677;

/**
 * Where a world's frozen water lies; null with none to place. A world with seas has only the caps
 * the generator gave it: ice on the night side of a locked one goes by the temperature there.
 */
export function frozenWater({
  world: { ice, ocean, water, atmosphere },
  tilt,
  frame,
}: Pick<SurfaceInput, 'world' | 'tilt' | 'frame'>): FrozenWater | null {
  if (ice.global) return { kind: 'everywhere' };
  if (ice.capEdge !== undefined) return { kind: 'caps', edge: (ice.capEdge * Math.PI) / 180 };
  const seas = ocean === 'surface' || ocean === 'small-seas';
  if (ice.polar && atmosphere.main === 'none') return { kind: 'polar-craters' };
  if (!water || seas) return null;
  // Each shape's area as a share of the sphere, solved for its edge.
  const { cover } = water;
  if (frame.dayside) return { kind: 'night-side', radius: Math.acos(1 - 2 * cover) };
  if (tilt > COLD_EQUATOR_TILT && tilt < Math.PI - COLD_EQUATOR_TILT) {
    return { kind: 'belt', edge: Math.asin(cover) };
  }
  return { kind: 'caps', edge: Math.asin(1 - cover) };
}
