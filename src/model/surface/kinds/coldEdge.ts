/**
 * How cold each place of a world with seas is, against the edge of its ice (sprint 16d's step 8): one smooth number for
 * land and sea, 0 on the edge and about 1 where the ice is solid. The facts' share of the world lies past 0: under
 * the caps (`ice.capEdge`), or on the night side of a world locked to its star where it is cold enough.
 */

import type { SurfaceInput } from '../input';
import { LEVEL_POINTS, levelOf } from './ground';

/** Rad over which the sea goes from the first ice to half ice, and from there to a solid sheet. */
const SPAN = 0.16;
/** …round a cap, which the winds that blow round the world keep nearer to its circle. */
const CAP_SPAN = 0.11;
/** Colder by this much for each km a place stands above the sea, and at the most. */
const PER_KM = 0.9;
const MOST_LIFT = 2;

export interface ColdEdge {
  /** By place, and by the km of land over the sea there (0 at sea). */
  at(x: number, y: number, z: number, km: number): number;
}

/** `km` are the heights of land over the sea, by `LEVEL_POINTS`; `night` as `nightIceFrom` gives it. */
export function coldEdgeOf(
  { world, frame }: SurfaceInput,
  night: number | null,
  km: Float64Array,
): ColdEdge | null {
  const edge = world.ice.capEdge;
  let raw: (x: number, y: number, z: number) => number;
  let share: number;
  if (edge !== undefined) {
    const from = (edge * Math.PI) / 180;
    share = 1 - Math.sin(from);
    if (share <= 0) return null;
    // A cap of a few degrees has no room for the whole of it.
    const span = Math.min(CAP_SPAN, 0.3 * (Math.PI / 2 - from));
    let last = NaN;
    let kept = 0;
    raw = (_x, _y, z) => {
      if (z !== last) {
        last = z;
        kept = (Math.asin(Math.min(1, Math.abs(z))) - from) / span;
      }
      return kept;
    };
  } else if (night !== null) {
    const fx = Math.cos(frame.facing ?? 0);
    const fy = Math.sin(frame.facing ?? 0);
    const from = Math.acos(night);
    share = (1 + night) / 2;
    if (share <= 0) return null;
    raw = (x, y) => (Math.acos(Math.max(-1, Math.min(1, x * fx + y * fy))) - from) / SPAN;
  } else return null;
  const lift = (above: number): number => Math.min(MOST_LIFT, PER_KM * Math.max(0, above));
  // High ground freezes first, so low ground and sea later than they would: the share stays the facts'.
  const level = levelOf(
    share,
    Float64Array.from(LEVEL_POINTS, (p, k) => -raw(p.x, p.y, p.z) - lift(km[k]!)),
  );
  const zero = Number.isFinite(level) ? -level : 0;
  return { at: (x, y, z, above) => raw(x, y, z) + lift(above) - zero };
}
