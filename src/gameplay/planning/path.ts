/**
 * Where a planning tool starts, and times on the path after the plan (decision S7-12 in
 * planning/archive/sprint-7.md). A tool works on the path after the last enabled, reached node (or after
 * now), as "Add node ▾" does, so tools chain. Moved here from game/actions.ts, which uses it for
 * "Add node ▾".
 */

import type { Vec3 } from '../../foundation/math/vec3';
import { elementsFromState, type StateVector } from '../../foundation/orbital/elements';
import { hasApsides, timeToPassage, type PassageKind } from '../../foundation/orbital/passages';
import type { BodyId } from '../../model/system/body';
import { fallbackPole, MIN_NODE_LEAD } from '../../model/sim/maneuver';
import type { ShipId } from '../../model/sim/ship';
import {
  burnSegment,
  segmentStart,
  segmentStateAt,
  type Segment,
} from '../../model/sim/trajectory';
import type { World } from '../../model/sim/world';
import type { When } from './types';

export const PASSAGE_NAMES: Record<PassageKind, string> = {
  periapsis: 'periapsis',
  apoapsis: 'apoapsis',
  'ascending-node': 'ascending node',
  'descending-node': 'descending node',
};

/** The refusal for an apsis on a circular orbit (S5b-20). */
export const CIRCULAR_ORBIT = 'Circular orbit';

/** The pole AN/DN are measured against: the parent's equator, or the ecliptic (S4-16, S7-14). */
export const nodePole = (world: World, parentId: BodyId): Vec3 =>
  fallbackPole(world.system, parentId);

/** The path a tool starts from (S7-12). */
export interface PlanStart {
  /** After the last enabled, reached node, or now. */
  tFrom: number;
  /** The ship's trajectory. */
  segments: readonly Segment[];
}

/** Where "Add node ▾" and the tools search from: after the last enabled node reached, or now. */
export function planStart(world: World, shipId: ShipId): PlanStart {
  const ship = world.ships[shipId];
  const segments = world.derived.trajectories[shipId]?.segments ?? [];
  let tFrom = world.clock.t;
  for (const n of ship?.plan ?? []) {
    // After the node's burn: its end, or its time if later (a late start's centre).
    const burn = n.enabled ? burnSegment(segments, n.id) : undefined;
    if (burn) tFrom = Math.max(tFrom, n.t, burn.burnEnd);
  }
  return { tFrom, segments };
}

/**
 * The first passage of `kind` on `segments` after tFrom (later than tFrom by at least
 * MIN_NODE_LEAD), or null. Nodes are against `poleOf(parentId)`: the parent's equator by default.
 */
export function passageOnPath(
  world: World,
  segments: readonly Segment[],
  kind: PassageKind,
  tFrom: number,
  poleOf: (parentId: BodyId, t: number) => Vec3 | null = (id) => nodePole(world, id),
): number | null {
  for (const seg of segments) {
    // No passages are looked for during a burn.
    if (seg.tEnd <= tFrom || seg.kind !== 'conic') continue;
    const t0 = Math.max(tFrom, seg.tStart);
    const s = segmentStateAt(world.system, seg, t0);
    const mu = world.system.bodies[seg.parentId]!.mu;
    const minDt = t0 === tFrom ? MIN_NODE_LEAD : 0;
    const pole = poleOf(seg.parentId, t0);
    if (!pole) continue;
    const dt = timeToPassage(mu, s, kind, pole, minDt);
    if (dt !== null && t0 + dt <= seg.tEnd) return t0 + dt;
  }
  return null;
}

/** The segment containing t (the later one at a boundary), its index and its state there. */
export function stateOnPath(
  world: World,
  segments: readonly Segment[],
  t: number,
): { index: number; parentId: BodyId; state: StateVector } | null {
  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i]!;
    if (seg.tStart <= t && t <= seg.tEnd) {
      return { index: i, parentId: seg.parentId, state: segmentStateAt(world.system, seg, t) };
    }
  }
  return null;
}

/** Whether a segment's conic is circular for its apsides (S5b-20). */
export function circularSegment(world: World, seg: Segment): boolean {
  const mu = world.system.bodies[seg.parentId]!.mu;
  return !hasApsides(elementsFromState(mu, segmentStart(seg)).e, 'periapsis');
}

/** The segment the plan start is on. */
export const startSegment = (start: PlanStart): Segment | undefined =>
  start.segments.find((s) => s.tEnd > start.tFrom);

const WHEN_PASSAGE = {
  'next-pe': 'periapsis',
  'next-ap': 'apoapsis',
  'next-an': 'ascending-node',
  'next-dn': 'descending-node',
} as const;

/**
 * The burn time for a When on the path after the plan (S7-17), or an error: "Circular orbit" for
 * an apsis on a circular orbit, "No apoapsis ahead on the path", "That is past the end of the
 * prediction".
 */
export function burnTime(
  world: World,
  start: PlanStart,
  when: When,
): { t: number } | { error: string } {
  const end = start.segments.at(-1)?.tEnd ?? -Infinity;
  if (typeof when === 'object') {
    const t = start.tFrom + when.after;
    if (!Number.isFinite(t)) return { error: 'The time is not a number' };
    if (t < world.clock.t + MIN_NODE_LEAD) return { error: 'The burn must be in the future' };
    if (t > end) return { error: 'That is past the end of the prediction' };
    return { t };
  }
  if (when === 'soonest-node') {
    const an = passageOnPath(world, start.segments, 'ascending-node', start.tFrom);
    const dn = passageOnPath(world, start.segments, 'descending-node', start.tFrom);
    if (an === null && dn === null)
      return { error: 'The orbit has no nodes: it lies in the plane' };
    return { t: Math.min(an ?? Infinity, dn ?? Infinity) };
  }
  const kind = WHEN_PASSAGE[when];
  const t = passageOnPath(world, start.segments, kind, start.tFrom);
  if (t !== null) return { t };
  const seg = startSegment(start);
  if ((kind === 'periapsis' || kind === 'apoapsis') && seg && circularSegment(world, seg)) {
    return { error: CIRCULAR_ORBIT };
  }
  return { error: `No ${PASSAGE_NAMES[kind]} ahead on the path` };
}
