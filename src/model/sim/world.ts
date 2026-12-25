/**
 * The world: everything the sim owns, as plain data (decision S2-2 in planning/archive/sprint-2.md),
 * with ships and their derived data (S3-9 to S3-11 in planning/archive/sprint-3.md).
 */

import { peek, pop, type PQueue } from '../../foundation/math/pqueue';
import { bodyLocalState, getBody, type BodyId, type BodySystem } from '../system/body';
import { clockTarget, createClock, dropToX1, type Clock } from './clock';
import {
  dispatch,
  emptyDerived,
  refreshShipDerived,
  type EventRegistry,
  type RefreshOptions,
  type SimEvent,
} from './events';
import { scheduleAllAlarms, type Alarm, type AlarmId, type AlarmNotification } from './alarms';
import type { Fleet, FleetId } from './fleet';
import { rebuildProximity, type ApproachInfo, type ProximityState } from './proximity';
import type { Ship, ShipId } from './ship';
import { isFlying, stackRoot } from './stack';
import type { StateVector } from '../../foundation/orbital/elements';
import {
  trajectoryStateAt,
  type Segment,
  type Trajectory,
  type TrajectoryPoint,
} from './trajectory';

export interface World {
  system: BodySystem;
  clock: Clock;
  /** Insertion order = seq order. */
  ships: Record<ShipId, Ship>;
  nextShipSeq: number;
  /** The next node's number: IDs are `node-<n>`, unique across ships (S4-1). */
  nextNodeSeq: number;
  /** Fleets by ID, in seq order (S6-1 in planning/archive/sprint-6.md). */
  fleets: Record<FleetId, Fleet>;
  nextFleetSeq: number;
  /** Alarms by ID (S6-12). */
  alarms: Record<AlarmId, Alarm>;
  nextAlarmSeq: number;
  /** Fired alarms, newest last (S6-17). */
  notifications: AlarmNotification[];
  nextNotificationSeq: number;
  /** Rebuildable from the rest; not saved (S3-11). */
  derived: Derived;
}

export interface Derived {
  trajectories: Record<ShipId, Trajectory>;
  events: PQueue<SimEvent>;
  /** The last few trajectories of each ship, by key, most recent last (S4-8). */
  trajectoryCache: Record<ShipId, { key: string; segments: Segment[] }[]>;
  cacheStats: { hits: number; misses: number };
  /** Ship alarm schedules rebuilt, counted for the performance stats (S10-18). */
  alarmStats: { schedules: number };
  /** Pairs, their rendezvous and the span horizon (S9-4, S9-5 in planning/archive/sprint-9.md). */
  proximity: ProximityState;
  /** Closest approaches of ships targeting a ship or a minor body (S9-9). */
  approaches: Record<ShipId, ApproachInfo[]>;
}

/** At most this many events are handled per frame (S3-9). */
export const MAX_EVENTS_PER_FRAME = 256;

/** A world around `system` with a running ×1 clock at `t`, and no ships. */
export function createWorld(system: BodySystem, t = 0): World {
  return {
    system,
    clock: createClock(t),
    ships: {},
    nextShipSeq: 1,
    nextNodeSeq: 1,
    fleets: {},
    nextFleetSeq: 1,
    alarms: {},
    nextAlarmSeq: 1,
    notifications: [],
    nextNotificationSeq: 1,
    derived: emptyDerived(),
  };
}

/** Adds a ship, computes its trajectory and queues its event. */
export function addShip(world: World, ship: Ship): void {
  if (world.ships[ship.id]) throw new Error(`Duplicate ship: ${ship.id}`);
  world.ships[ship.id] = ship;
  world.nextShipSeq = Math.max(world.nextShipSeq, ship.seq + 1);
  refreshShipDerived(world, ship.id);
}

/**
 * Recomputes one ship's trajectory from its orbit, bumps its version, re-queues its event and
 * searches its proximity pairs again (`opts.proximity`, S9-5).
 */
export function refreshShip(world: World, shipId: ShipId, opts?: RefreshOptions): void {
  refreshShipDerived(world, shipId, opts);
}

/**
 * Rebuilds the trajectories, proximity and the event queue from the ships and alarms (S3-11,
 * S6-14, S9-5).
 */
export function rebuildDerived(world: World): void {
  world.derived = emptyDerived();
  for (const id of Object.keys(world.ships)) {
    refreshShipDerived(world, id, { proximity: 'none' });
  }
  rebuildProximity(world);
  scheduleAllAlarms(world);
}

/**
 * A ship's state at t (S5-10 in planning/archive/sprint-5.md): for a coasting ship, from its trajectory,
 * the right conic and parent after nodes and SOI changes. A docked member is at its root's point,
 * and an anchored root at its minor body's state in the body's parent frame, with segmentIndex −1
 * (S9-14, S9-15 in planning/archive/sprint-9.md). Null if the ship is destroyed, or its trajectory doesn't
 * reach t (it ends at an impact or a cap before then).
 */
export function shipPointAt(
  world: World,
  shipId: ShipId,
  t: number,
  out?: StateVector,
): TrajectoryPoint | null {
  const found = world.ships[shipId];
  if (!found) return null;
  const ship = stackRoot(world, shipId);
  if (ship !== found && found.status !== 'docked') return null;
  if (ship.status === 'anchored' && ship.anchoredTo !== null) {
    const body = getBody(world.system, ship.anchoredTo);
    const s = bodyLocalState(world.system, body.id, t);
    const state = out ?? { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
    state.r.x = s.r.x;
    state.r.y = s.r.y;
    state.r.z = s.r.z;
    state.v.x = s.v.x;
    state.v.y = s.v.y;
    state.v.z = s.v.z;
    return { segmentIndex: -1, parentId: body.parentId ?? world.system.rootId, state };
  }
  const traj = world.derived.trajectories[ship.id];
  if (!isFlying(ship) || !traj) return null;
  return trajectoryStateAt(world.system, traj.segments, t, out);
}

/**
 * The body a ship is drawn around at t: its point's parent then (its root's for a docked member,
 * the minor body's parent for an anchored root); past a predicted impact, the body it hits;
 * otherwise the body it hit, or its current parent (S5-10).
 */
export function shipBodyAt(world: World, shipId: ShipId, t: number): BodyId {
  const point = shipPointAt(world, shipId, t);
  if (point) return point.parentId;
  const found = world.ships[shipId];
  // A docked member goes with its root (S9-15).
  const ship = found && found.status === 'docked' ? stackRoot(world, shipId) : found;
  const last = ship && world.derived.trajectories[ship.id]?.segments.at(-1);
  if (ship && isFlying(ship) && last?.endEvent === 'impact' && t > last.tEnd) {
    return last.endTargetId ?? last.parentId;
  }
  return ship?.destroyedAt?.bodyId ?? ship?.orbit.parentId ?? world.system.rootId;
}

/** What a frame of `advanceWorld` did. */
export interface AdvanceResult {
  /** Events handled. */
  events: number;
  /**
   * Why the warp dropped to ×1 this frame, if it did (S10-2 in planning/archive/sprint-10.md): a Drop to
   * ×1 on event, a firing alarm, or a warp-to reaching its stop.
   */
  dropped: 'event' | 'alarm' | 'arrival' | null;
}

/**
 * The clock stage (S3-9): aims for `clockTarget`, and on the way sets t to each due event's
 * time exactly and dispatches it. Handlers may queue events, which run in the same frame if
 * due. After MAX_EVENTS_PER_FRAME events, t stays at the last one. When a handler asks to drop
 * (a Drop to ×1 on event, S4-7, or an alarm, S6-16), the warp drops to ×1 with t at that event's
 * time, a warp-to is cancelled, and nothing more runs this frame (S10-2). A warp-to (S5-3) caps
 * the target at its stop; reaching it, after the events due there, ends the warp-to and drops to
 * ×1 exactly at the stop. There is no pause: every call moves t on unless an event or the frame
 * cap holds it (S10-1).
 */
export function advanceWorld(world: World, dtWall: number, reg: EventRegistry): AdvanceResult {
  const { clock } = world;
  const target = clockTarget(clock, dtWall);
  const queue = world.derived.events;
  let events = 0;
  for (;;) {
    const next = peek(queue);
    if (!next || next.key > target) break;
    if (events >= MAX_EVENTS_PER_FRAME) return { events, dropped: null };
    pop(queue);
    clock.t = Math.max(clock.t, next.key);
    events++;
    const out = dispatch(reg, world, next.value);
    if (out.drop) {
      // The rest of the frame would run at the old rate.
      dropToX1(clock);
      return { events, dropped: out.drop };
    }
  }
  clock.t = Math.max(clock.t, target);
  if (clock.warpTo && clock.t >= clock.warpTo.t) {
    dropToX1(clock);
    return { events, dropped: 'arrival' };
  }
  return { events, dropped: null };
}
