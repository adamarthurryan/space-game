/**
 * Closest-approach markers and the target's ghost (decision S9-10 in planning/archive/sprint-9.md): on
 * the active ship's path (and on a tool's draft path), "CA 1" and "CA 2" for the next two
 * approaches to its target, and "CA min" for the closest if it is neither; each with the
 * distance (from the surface for a minor body, clamped at 0), the relative speed, the countdown
 * and ✓ Rendezvous. The ghost is the target where it will be at CA 1, or at the picked marker.
 * Pure: placements are world positions, km, as the map draws them at the view time.
 */

import { add, type Vec3 } from '../../foundation/math/vec3';
import { bodyStateIn, bodyWorldState, type BodyId } from '../../model/system/body';
import type { ApproachInfo, ProxRef } from '../../model/sim/proximity';
import type { ShipId } from '../../model/sim/ship';
import { trajectoryStateAt, type Segment } from '../../model/sim/trajectory';
import { shipPointAt, type World } from '../../model/sim/world';

export type ApproachMarkerKey = 'ca-1' | 'ca-2' | 'ca-min';

const LABELS: Record<ApproachMarkerKey, string> = {
  'ca-1': 'CA 1',
  'ca-2': 'CA 2',
  'ca-min': 'CA min',
};

export interface ApproachPick {
  key: ApproachMarkerKey;
  label: string;
  approach: ApproachInfo;
}

/**
 * The markers for an approach list from t on (S9-10): the next two, and the closest if it is
 * neither of them. In time order.
 */
export function approachPicks(list: readonly ApproachInfo[], t: number): ApproachPick[] {
  const after = list.filter((a) => a.t >= t);
  const out: ApproachPick[] = [];
  const [first, second] = after;
  if (first) out.push({ key: 'ca-1', label: LABELS['ca-1'], approach: first });
  if (second) out.push({ key: 'ca-2', label: LABELS['ca-2'], approach: second });
  let min: ApproachInfo | null = null;
  for (const a of after) if (!min || a.distance < min.distance) min = a;
  if (min && min !== first && min !== second) {
    out.push({ key: 'ca-min', label: LABELS['ca-min'], approach: min });
  }
  return out.sort((a, b) => a.approach.t - b.approach.t);
}

/** Formatters passed in from `ui/` (render/ may not import it). */
export interface ApproachFormat {
  distance(km: number): string;
  speed(kmps: number): string;
  countdown(s: number): string;
}

/** "CA 1 · 340.0 m · 0.35 m/s · in 3h 12m · ✓ Rendezvous" (S9-10). */
export function approachText(p: ApproachPick, t: number, fmt: ApproachFormat): string {
  const a = p.approach;
  const parts = [
    p.label,
    fmt.distance(Math.max(0, a.distance)),
    fmt.speed(a.speed),
    `in ${fmt.countdown(Math.max(0, a.t - t))}`,
  ];
  if (a.rendezvous) parts.push('✓ Rendezvous');
  return parts.join(' · ');
}

/** A point of a path at t, relative to the frame body; null if the path doesn't reach t. */
export function pathPointIn(
  world: World,
  segments: readonly Segment[],
  t: number,
  frameBodyId: BodyId,
): Vec3 | null {
  const p = trajectoryStateAt(world.system, segments, t);
  if (!p) return null;
  if (p.parentId === frameBodyId) return { ...p.state.r };
  return add(p.state.r, bodyStateIn(world.system, p.parentId, frameBodyId, t).r);
}

/** A proximity object's position at t relative to the frame body; null if it has none then. */
export function proxPointIn(
  world: World,
  ref: ProxRef,
  t: number,
  frameBodyId: BodyId,
): Vec3 | null {
  if (ref.kind === 'body') {
    if (!world.system.bodies[ref.id]) return null;
    return bodyStateIn(world.system, ref.id, frameBodyId, t).r;
  }
  const p = shipPointAt(world, ref.id, t);
  if (!p) return null;
  if (p.parentId === frameBodyId) return { ...p.state.r };
  return add(p.state.r, bodyStateIn(world.system, p.parentId, frameBodyId, t).r);
}

/** An approach marker placed on a path, with the target's point at the same time. */
export interface ApproachPlacement extends ApproachPick {
  shipId: ShipId;
  target: ProxRef;
  /** On a tool's draft path (S9-10): not pickable. */
  draft: boolean;
  /** The ship's point on the path, world km at the view's frame. */
  ship: Vec3;
  /** The target's point then, world km at the view's frame. */
  targetPos: Vec3;
  /** Whether the target's ghost is drawn here. */
  ghost: boolean;
}

/**
 * Places a path's approach markers (S9-10) in the frame body as it is drawn at `viewTime`
 * (like the encounter ghosts, S5b-13), and marks the ghost: at the picked marker if it is one of
 * them, else at CA 1.
 */
export function placeApproaches(
  world: World,
  p: {
    shipId: ShipId;
    segments: readonly Segment[];
    approaches: readonly ApproachInfo[];
    target: ProxRef;
    frameBodyId: BodyId;
    viewTime: number;
    draft: boolean;
    picked: ApproachMarkerKey | null;
  },
): ApproachPlacement[] {
  const picks = approachPicks(p.approaches, p.viewTime);
  const base = bodyWorldState(world.system, p.frameBodyId, p.viewTime).r;
  const ghostKey = picks.some((x) => x.key === p.picked) ? p.picked : 'ca-1';
  const out: ApproachPlacement[] = [];
  for (const pick of picks) {
    const t = pick.approach.t;
    const ship = pathPointIn(world, p.segments, t, p.frameBodyId);
    const target = proxPointIn(world, p.target, t, p.frameBodyId);
    if (!ship || !target) continue;
    out.push({
      ...pick,
      shipId: p.shipId,
      target: p.target,
      draft: p.draft,
      ship: add(base, ship),
      targetPos: add(base, target),
      ghost: pick.key === ghostKey,
    });
  }
  return out;
}
