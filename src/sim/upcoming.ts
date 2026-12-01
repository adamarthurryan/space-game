/**
 * A ship's upcoming events, from its trajectory (decision S5-2 in planning/sprint-5.md) and its
 * proximity results (S9-24 in planning/sprint-9.md), and where a warp-to for one of them stops
 * (S5-4, S5-5).
 */

import type { BodyId, BodySystem } from './body';
import { WARP_TO_NODE_LEAD } from './clock';
import type { NodeId } from './maneuver';
import {
  approachesFor,
  nextDock,
  proxName,
  stackRendezvous,
  targetObject,
  type ProxRef,
} from './proximity';
import type { ShipId } from './ship';
import { isFlying } from './stack';
import { assertNever, type SegmentEnd } from './trajectory';
import type { World } from './world';

/**
 * Segment ends and nodes; and from proximity (S9-24): the target's next closest approach, each
 * rendezvous start of the ship's stack's target pairs (with its target, or with a ship targeting
 * it, S10-30), and an armed docking.
 */
export type UpcomingKind =
  'node' | 'soi-enter' | 'soi-exit' | 'impact' | 'approach' | 'rendezvous' | 'dock';

export interface UpcomingEvent {
  shipId: ShipId;
  kind: UpcomingKind;
  t: number;
  /** The segment that ends here; for a disabled node, the segment that contains it. */
  segmentIndex: number;
  /** For nodes. */
  nodeId?: NodeId;
  /** False only for a disabled node, which never executes. */
  enabled: boolean;
  /** The parent of the segment that ends here (or contains a disabled node): an exit leaves it. */
  parentId: BodyId;
  /** The body entered, exited to, or impacted. */
  bodyId?: BodyId;
  /** km/s, for enabled nodes. */
  dvApplied?: number;
  /** For approaches, rendezvous and dockings: the other object (a stack root or a minor body). */
  with?: ProxRef;
  /** Its name, for the label. */
  withName?: string;
  /** For a rendezvous: its end. */
  tEnd?: number;
  /** For an approach: the distance (from the surface for a minor body), km. */
  distance?: number;
}

export interface ShipUpcoming {
  /** After the clock's t, in time order. */
  events: UpcomingEvent[];
  /** The trajectory's end time; null if the ship has none (destroyed). */
  horizon: number | null;
}

/** The kind of event a segment end is, or null if it isn't one (the horizon). */
function kindOf(end: SegmentEnd): UpcomingKind | null {
  switch (end) {
    // A burn is listed once, as its node (step 3 lists its start and end).
    case 'thrust-start':
      return 'node';
    case 'thrust-end':
      return null;
    case 'soi-enter':
    case 'soi-exit':
    case 'impact':
      return end;
    case 'horizon':
      return null;
    default:
      return assertNever(end);
  }
}

/** The ship's future events (S5-2): segment ends, plus disabled nodes inside the trajectory. */
export function upcomingEvents(world: World, shipId: ShipId): ShipUpcoming {
  const ship = world.ships[shipId];
  const traj = world.derived.trajectories[shipId];
  if (!ship || !isFlying(ship) || !traj || traj.segments.length === 0) {
    return { events: [], horizon: null };
  }
  const now = world.clock.t;
  const segs = traj.segments;
  const events: UpcomingEvent[] = [];
  const nodeT = new Map(ship.plan.map((n) => [n.id, n.t]));
  segs.forEach((seg, i) => {
    const kind = kindOf(seg.endEvent);
    // Until step 3's burn events, a node is listed at its time (the burn's centre).
    const node = seg.kind === 'conic' && seg.endNodeId !== undefined ? seg.endNodeId : null;
    const t = node !== null ? (nodeT.get(node) ?? seg.tEnd) : seg.tEnd;
    if (kind === null || t <= now) return;
    const e: UpcomingEvent = {
      shipId,
      kind,
      t,
      segmentIndex: i,
      parentId: seg.parentId,
      enabled: true,
    };
    if (seg.endTargetId !== undefined) e.bodyId = seg.endTargetId;
    if (seg.kind === 'conic' && seg.endNodeId !== undefined) {
      e.nodeId = seg.endNodeId;
      const burn = segs[i + 1];
      if (burn?.kind === 'thrust') e.dvApplied = burn.dvApplied;
    }
    events.push(e);
  });
  for (const node of ship.plan) {
    if (node.enabled || node.t <= now) continue;
    const i = segs.findIndex((s) => s.tStart <= node.t && node.t <= s.tEnd);
    if (i < 0) continue;
    events.push({
      shipId,
      kind: 'node',
      t: node.t,
      segmentIndex: i,
      parentId: segs[i]!.parentId,
      nodeId: node.id,
      enabled: false,
    });
  }
  const indexAt = (t: number) => {
    const i = segs.findIndex((s) => s.tStart <= t && t <= s.tEnd);
    return i >= 0 ? i : segs.length - 1;
  };
  const near = (kind: UpcomingKind, t: number, parentId: BodyId, ref: ProxRef): UpcomingEvent => ({
    shipId,
    kind,
    t,
    segmentIndex: indexAt(t),
    parentId,
    enabled: true,
    with: { ...ref },
    withName: proxName(world, ref),
  });
  const target = targetObject(world, shipId);
  const ca = target ? approachesFor(world, shipId).find((a) => a.t > now) : undefined;
  if (target && ca) {
    const e = near('approach', ca.t, ca.parentId, target);
    e.distance = ca.distance;
    events.push(e);
  }
  for (const { with: ref, rendezvous: r } of stackRendezvous(world, shipId)) {
    if (r.tStart <= now) continue;
    const e = near('rendezvous', r.tStart, r.parentId, ref);
    e.tEnd = r.tEnd;
    events.push(e);
  }
  const dock = nextDock(world, shipId);
  if (dock && dock.t > now) {
    const r = dock.pair.rendezvous.find((x) => x.tEnd >= dock.t);
    events.push(near('dock', dock.t, r?.parentId ?? ship.orbit.parentId, dock.with));
  }
  // Stable: at equal times, segment ends keep their order and come before disabled nodes, then
  // the proximity events.
  events.sort((a, b) => a.t - b.t);
  return { events, horizon: segs[segs.length - 1]!.tEnd };
}

/** Where a warp-to for the event stops: before a node by its lead, else at the event (S5-4, S5-5). */
export function warpStopTime(e: UpcomingEvent): number {
  return e.kind === 'node' ? e.t - WARP_TO_NODE_LEAD : e.t;
}

/** A warp-to must move the clock at least this far, s (S5-5). */
export const MIN_WARP_TO = 1;

/**
 * The next event worth warping to (S5-5): enabled, with its stop at least MIN_WARP_TO after now.
 * For one ship, several (S6-25), or every coasting ship if null (the earliest stop wins).
 */
export function nextWarpStop(
  world: World,
  ships: ShipId | readonly ShipId[] | null,
): UpcomingEvent | null {
  const ids =
    ships === null ? Object.keys(world.ships) : typeof ships === 'string' ? [ships] : ships;
  const now = world.clock.t;
  let best: UpcomingEvent | null = null;
  for (const id of ids) {
    for (const e of upcomingEvents(world, id).events) {
      if (!e.enabled || warpStopTime(e) < now + MIN_WARP_TO) continue;
      // A node's stop is before its time, so an earlier event can stop later: compare them all.
      if (!best || warpStopTime(e) < warpStopTime(best)) best = e;
    }
  }
  return best;
}

/**
 * A short name for the event: "Node", "Moon SOI entry", "Earth SOI exit", "Moon impact",
 * "Closest approach to Tern", "Rendezvous with Tern", "Docking with Bennu".
 */
export function eventLabel(sys: BodySystem, e: UpcomingEvent): string {
  const name = (id: BodyId | undefined) => (id && sys.bodies[id]?.name) || '?';
  switch (e.kind) {
    case 'node':
      return e.enabled ? 'Node' : 'Node (disabled)';
    case 'soi-enter':
      return `${name(e.bodyId)} SOI entry`;
    case 'soi-exit':
      return `${name(e.parentId)} SOI exit`;
    case 'impact':
      return `${name(e.bodyId)} impact`;
    case 'approach':
      return `Closest approach to ${e.withName ?? '?'}`;
    case 'rendezvous':
      return `Rendezvous with ${e.withName ?? '?'}`;
    case 'dock':
      return `Docking with ${e.withName ?? '?'}`;
    default:
      return assertNever(e.kind);
  }
}
