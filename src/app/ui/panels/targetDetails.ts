/**
 * The Target section's texts (decision S7-6 in planning/archive/sprint-7.md). Pure, so it's tested in the
 * node environment.
 */

import {
  approachesFor,
  isMinorBody,
  rendezvousAt,
  targetObject,
  type ApproachInfo,
} from '../../../model/sim/proximity';
import { targetName, targetPhase, targetRelative } from '../../../model/sim/target';
import type { ShipId } from '../../../model/sim/ship';
import type { World } from '../../../model/sim/world';
import {
  formatAngle,
  formatCloseDistance,
  formatCloseSpeed,
  formatCountdown,
  formatDistance,
  formatSpeed,
  AUTO_UNITS,
  type UnitPrefs,
} from '../format';

/** Frame pair is offered within this distance, km (S9-20 in planning/archive/sprint-9.md). */
export const FRAME_PAIR_RANGE = 1000;

/** The range rate is shown as closing or separating only above this floor, km/s (1 mm/s). */
const RANGE_RATE_FLOOR = 1e-6;
/** …and above this fraction of the relative speed, so mostly sideways motion has no word. */
const RANGE_RATE_FRACTION = 0.05;

/**
 * "closing", "separating", or null when the range barely changes. A circular orbit about a body
 * target has a range rate near zero whose sign flickers frame by frame; a band relative to the
 * speed hides it there, while a docking approach at centimetres per second still reads.
 */
export function rangeDirection(
  rangeRate: number,
  relSpeed: number,
): 'closing' | 'separating' | null {
  const band = Math.max(RANGE_RATE_FLOOR, RANGE_RATE_FRACTION * relSpeed);
  if (rangeRate < -band) return 'closing';
  if (rangeRate > band) return 'separating';
  return null;
}

/** An approach line of the Target section (S9-20): "340.0 m · 0.35 m/s · in 3h 12m". */
export interface ApproachLine {
  text: string;
  rendezvous: boolean;
  t: number;
}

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
  /** Centre-to-centre distance, km; null when not predicted then. */
  distanceKm: number | null;
  /** The next closest approach, and the closest if it is another one (S9-9, S9-20). */
  next?: ApproachLine;
  closest?: ApproachLine;
  /** In rendezvous with the target at t (S9-3). */
  inRendezvous: boolean;
  /**
   * Why the ship can't be armed to dock with this target (a major body, S9-6), or null when it
   * is a ship or a minor body.
   */
  armRefusal: string | null;
}

/** An approach as a line, from t (S9-20). */
/**
 * The relative speed: two decimals of m/s up to 1 km/s (as the approach markers), so docking
 * speeds don't jump from `0.98 m/s` to `1 m/s` (S12-35 in planning/archive/sprint-12.md); km/s from
 * there. With speeds fixed to km/s, m/s below 1 m/s only (S10-23). The band is checked on the
 * shown m/s.
 */
export function relativeSpeedText(kmps: number, u: UnitPrefs = AUTO_UNITS): string {
  const limitMps = u.speed === 'km/s' ? 1 : 1000;
  return Math.abs(Number((kmps * 1000).toFixed(2))) < limitMps
    ? formatCloseSpeed(kmps, u)
    : formatSpeed(kmps, u);
}

export function approachLine(a: ApproachInfo, t: number, u: UnitPrefs = AUTO_UNITS): ApproachLine {
  return {
    text: `${formatCloseDistance(Math.max(0, a.distance), u)} · ${formatCloseSpeed(a.speed, u)} · in ${formatCountdown(Math.max(0, a.t - t))}`,
    rendezvous: a.rendezvous,
    t: a.t,
  };
}

/** The ship's target at t, as texts; null without a target. */
export function targetDetails(
  world: World,
  shipId: ShipId,
  t: number,
  u: UnitPrefs = AUTO_UNITS,
): TargetDetails | null {
  const ref = world.ships[shipId]?.target;
  if (!ref) return null;
  const name = targetName(world, ref) ?? ref.id;
  // Rendezvous and approaches with a ship or a minor body (S9-9, S9-20).
  const obj = targetObject(world, shipId);
  const armRefusal =
    ref.kind === 'body' && !isMinorBody(world.system, ref.id)
      ? `${name} is not a ship or a minor body: it can't be docked with`
      : null;
  const prox: Pick<TargetDetails, 'next' | 'closest' | 'inRendezvous' | 'armRefusal'> = {
    inRendezvous: !!obj && !!rendezvousAt(world, { kind: 'ship', id: shipId }, obj, t),
    armRefusal,
  };
  const list = obj ? approachesFor(world, shipId, t) : [];
  if (list.length > 0) {
    const next = list[0]!;
    const closest = list.reduce((b, a) => (a.distance < b.distance ? a : b));
    prox.next = approachLine(next, t, u);
    if (closest !== next) prox.closest = approachLine(closest, t, u);
  }
  const rel = targetRelative(world, shipId, t);
  if (!rel) {
    return {
      name,
      distance: '—',
      speed: '—',
      closing: false,
      unavailable: 'Not predicted then',
      distanceKm: null,
      ...prox,
    };
  }
  const direction = rangeDirection(rel.rangeRate, rel.relSpeed);
  const closing = direction === 'closing';
  const out: TargetDetails = {
    name,
    // Close range in metres (S9-20); formatCloseDistance falls back to formatDistance.
    distance: formatCloseDistance(rel.distance, u),
    speed: `${relativeSpeedText(rel.relSpeed, u)}${direction ? `, ${direction}` : ''}`,
    closing,
    distanceKm: rel.distance,
    ...prox,
  };
  if (rel.altitude !== undefined) out.altitude = formatDistance(rel.altitude, u);
  const phase = targetPhase(world, shipId, t);
  if (phase !== null) out.phase = formatAngle(phase);
  return out;
}
