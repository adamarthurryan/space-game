/**
 * The Target section's texts (decision S7-6 in planning/sprint-7.md). Pure, so it's tested in the
 * node environment.
 */

import { targetName, targetPhase, targetRelative } from '../../sim/target';
import type { ShipId } from '../../sim/ship';
import type { World } from '../../sim/world';
import { formatAngle, formatDistance, formatSpeed } from '../format';

export interface TargetDetails {
  name: string;
  distance: string;
  altitude?: string;
  /** "1.02 km/s, closing". */
  speed: string;
  closing: boolean;
  phase?: string;
  /** Set when the relative state can't be computed then (a ship past its prediction). */
  unavailable?: string;
}

/** The ship's target at t, as texts; null without a target. */
export function targetDetails(world: World, shipId: ShipId, t: number): TargetDetails | null {
  const ref = world.ships[shipId]?.target;
  if (!ref) return null;
  const name = targetName(world, ref) ?? ref.id;
  const rel = targetRelative(world, shipId, t);
  if (!rel) {
    return { name, distance: '—', speed: '—', closing: false, unavailable: 'Not predicted then' };
  }
  const closing = rel.rangeRate < 0;
  const out: TargetDetails = {
    name,
    distance: formatDistance(rel.distance),
    speed: `${formatSpeed(rel.relSpeed)}, ${closing ? 'closing' : 'separating'}`,
    closing,
  };
  if (rel.altitude !== undefined) out.altitude = formatDistance(rel.altitude);
  const phase = targetPhase(world, shipId, t);
  if (phase !== null) out.phase = formatAngle(phase);
  return out;
}
