/**
 * A ship's upcoming events, from its trajectory (decision S5-2 in planning/archive/sprint-5.md) and its
 * proximity results (S9-24 in planning/archive/sprint-9.md), and where a warp-to for one of them stops
 * (S5-4, S5-5).
 */

import type { BodyId, BodySystem } from '../system/body';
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
import { assertNever, type Segment, type SegmentEnd, type ThrustSegment } from './trajectory';
import type { World } from './world';

/**
 * Segment ends and burns (a node's burn start and end, S11-24 in planning/archive/sprint-11.md); and from
 * proximity (S9-24): the target's next closest approach, each rendezvous start of the ship's
 * stack's target pairs (with its target, or with a ship targeting it, S10-30), and an armed
 * docking.
 */
export type UpcomingKind =
  | 'burn-start'
  | 'burn-end'
  | 'soi-enter'
  | 'soi-exit'
  | 'impact'
  | 'approach'
  | 'rendezvous'
  | 'dock';

/** A node's burn, either end. */
export const isBurnEvent = (e: Pick<UpcomingEvent, 'kind'>): boolean =>
  e.kind === 'burn-start' || e.kind === 'burn-end';

export interface UpcomingEvent {
  shipId: ShipId;
  kind: UpcomingKind;
  t: number;
  /** The segment that ends here; for a disabled node, the segment that contains it. */
  segmentIndex: number;
  /** For burns: the node, its time (the burn's centre) and its number in the plan (1-based). */
  nodeId?: NodeId;
  nodeT?: number;
  nodeNumber?: number;
  /** False only for a disabled node, which never executes (listed as a burn start at its time). */
  enabled: boolean;
  /** The parent of the segment that ends here (or contains a disabled node): an exit leaves it. */
  parentId: BodyId;
  /** The body entered, exited to, or impacted. */
  bodyId?: BodyId;
  /** km/s, for enabled burns. */
  dvApplied?: number;
  /**
   * For enabled burns, either end: the whole burn on the trajectory, from its start (its frozen
   * start for a running burn) to its end (or an impact inside it), for the strip's bar (S11-24).
   */
  burnStart?: number;
  burnEnd?: number;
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
    case 'thrust-start':
      return 'burn-start';
    case 'thrust-end':
      return 'burn-end';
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

/**
 * The span of the burn holding segment i (a thrust segment): its start, and the end of its last
 * thrust segment (the burn's end, or an impact inside it).
 */
function burnSpan(segs: readonly Segment[], i: number): { burnStart: number; burnEnd: number } {
  const seg = segs[i] as ThrustSegment;
  let j = i;
  while (segs[j + 1]?.kind === 'thrust' && (segs[j + 1] as ThrustSegment).nodeId === seg.nodeId) {
    j++;
  }
  return { burnStart: seg.burnStart, burnEnd: segs[j]!.tEnd };
}

/**
 * The ship's future events (S5-2): segment ends (a burn's start and end, S11-24), plus disabled
 * nodes inside the trajectory, as burn starts at the node's time.
 */
export function upcomingEvents(world: World, shipId: ShipId): ShipUpcoming {
  const ship = world.ships[shipId];
  const traj = world.derived.trajectories[shipId];
  if (!ship || !isFlying(ship) || !traj || traj.segments.length === 0) {
    return { events: [], horizon: null };
  }
  const now = world.clock.t;
  const segs = traj.segments;
  const events: UpcomingEvent[] = [];
  const nodeOf = new Map(ship.plan.map((n, i) => [n.id, { t: n.t, number: i + 1 }]));
  const forNode = (e: UpcomingEvent, nodeId: NodeId) => {
    e.nodeId = nodeId;
    const n = nodeOf.get(nodeId);
    if (n) {
      e.nodeT = n.t;
      e.nodeNumber = n.number;
    }
  };
  segs.forEach((seg, i) => {
    const kind = kindOf(seg.endEvent);
    if (kind === null || seg.tEnd <= now) return;
    const e: UpcomingEvent = {
      shipId,
      kind,
      t: seg.tEnd,
      segmentIndex: i,
      parentId: seg.parentId,
      enabled: true,
    };
    if (seg.endTargetId !== undefined) e.bodyId = seg.endTargetId;
    if (seg.kind === 'conic' && seg.endNodeId !== undefined) {
      forNode(e, seg.endNodeId);
      const burn = segs[i + 1];
      if (burn?.kind === 'thrust') {
        e.dvApplied = burn.dvApplied;
        Object.assign(e, burnSpan(segs, i + 1));
      }
    } else if (seg.kind === 'thrust' && kind === 'burn-end') {
      forNode(e, seg.nodeId);
      e.dvApplied = seg.dvApplied;
      Object.assign(e, burnSpan(segs, i));
    }
    events.push(e);
  });
  for (const node of ship.plan) {
    if (node.enabled || node.t <= now) continue;
    const i = segs.findIndex((s) => s.tStart <= node.t && node.t <= s.tEnd);
    if (i < 0) continue;
    const e: UpcomingEvent = {
      shipId,
      kind: 'burn-start',
      t: node.t,
      segmentIndex: i,
      parentId: segs[i]!.parentId,
      enabled: false,
    };
    forNode(e, node.id);
    events.push(e);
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

/**
 * Where a warp-to for the event stops: before a burn's start by the node lead (S11-16), else at
 * the event (a burn's end included: a warp-to during a burn stops there), S5-4, S5-5.
 */
export function warpStopTime(e: UpcomingEvent): number {
  return e.kind === 'burn-start' ? e.t - WARP_TO_NODE_LEAD : e.t;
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
      // A burn's stop is before its start, so an earlier event can stop later: compare them all.
      if (!best || warpStopTime(e) < warpStopTime(best)) best = e;
    }
  }
  return best;
}

/** "node 2", or "node" when the number isn't known. */
const nodeWords = (e: UpcomingEvent) =>
  e.nodeNumber !== undefined ? `node ${e.nodeNumber}` : 'node';

/**
 * A short name for the event: "Burn start · node 2", "Burn end · node 2", "Moon SOI entry",
 * "Earth SOI exit", "Moon impact", "Closest approach to Tern", "Rendezvous with Tern", "Docking
 * with Bennu".
 */
export function eventLabel(sys: BodySystem, e: UpcomingEvent): string {
  const name = (id: BodyId | undefined) => (id && sys.bodies[id]?.name) || '?';
  switch (e.kind) {
    case 'burn-start':
      return `Burn start · ${nodeWords(e)}${e.enabled ? '' : ' (disabled)'}`;
    case 'burn-end':
      return `Burn end · ${nodeWords(e)}`;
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

/** The label an alarm's notification reads (S11-17): "Burn for node 2 starts", or the event's. */
export function alarmEventLabel(sys: BodySystem, e: UpcomingEvent): string {
  return e.kind === 'burn-start' && e.enabled
    ? `Burn for ${nodeWords(e)} starts`
    : eventLabel(sys, e);
}

/**
 * The ship's rendezvous running now (S12-28 in planning/archive/sprint-12.md): started and not yet ended,
 * for the timeline strip's bar, which stays until the end. Not part of `upcomingEvents`: a running
 * rendezvous's start depends on when the search ran (a reload finds it from the reload's time),
 * and a reloaded game must have the same upcoming events, alarms and next event. Its t is that
 * start, in the past; its tEnd the end.
 */
export function runningRendezvous(world: World, shipId: ShipId): UpcomingEvent[] {
  const ship = world.ships[shipId];
  const segs = world.derived.trajectories[shipId]?.segments;
  if (!ship || !isFlying(ship) || !segs || segs.length === 0) return [];
  const now = world.clock.t;
  const i = segs.findIndex((s) => s.tStart <= now && now <= s.tEnd);
  const out: UpcomingEvent[] = [];
  for (const { with: ref, rendezvous: r } of stackRendezvous(world, shipId)) {
    if (r.tStart > now || r.tEnd <= now) continue;
    out.push({
      shipId,
      kind: 'rendezvous',
      t: r.tStart,
      segmentIndex: i >= 0 ? i : segs.length - 1,
      parentId: r.parentId,
      enabled: true,
      with: { ...ref },
      withName: proxName(world, ref),
      tEnd: r.tEnd,
    });
  }
  return out;
}
