/**
 * Sim events (decisions S3-9 to S3-11 in planning/archive/sprint-3.md).
 *
 * The queue is a `PQueue<SimEvent>` keyed by sim time, in `world.derived`. Each ship has at
 * most one pending event: the end of its current segment. Handlers are registered by event type
 * in an `EventRegistry` passed to `advanceWorld`, so `sim/` never imports higher layers and no
 * module-level state is shared.
 */

import { createPQueue, push, removeWhere, tieSeq } from '../../foundation/math/pqueue';
import { deleteNodeAlarms, deleteShipAlarms, scheduleShipAlarms, type AlarmId } from './alarms';
import type { DroppableEvent } from './clock';
import { activeBurnOf, propellantAt } from './burn';
import { burnPropellant, type ManeuverNode, type NodeId } from './maneuver';
import type { Ship, ShipId } from './ship';
import {
  emptyProximity,
  nextDock,
  proxKey,
  refreshProximity,
  rendezvousAt,
  searchExpiredPairs,
  type ProxRef,
  type RefreshProximityOptions,
} from './proximity';
import { dock, isFlying, stackExtraMass, stackMembers, stackPropulsion, stackStats } from './stack';
import { clearTargetsOf } from './target';
import {
  assertNever,
  computeTrajectory,
  segmentStateAt,
  trajectoryKey,
  transitionState,
  type Propulsion,
  type Segment,
  type SegmentEnd,
} from './trajectory';
import type { Derived, World } from './world';

/** A ship's segment-end event: each ship has at most one queued (S3-10, S11-15). */
export type ShipEvent =
  | { type: 'soi-change'; shipId: ShipId; trajectoryVersion: number }
  | { type: 'impact'; shipId: ShipId; trajectoryVersion: number }
  | { type: 'trajectory-horizon'; shipId: ShipId; trajectoryVersion: number }
  | { type: 'burn-start'; shipId: ShipId; nodeId: NodeId; trajectoryVersion: number }
  | { type: 'burn-end'; shipId: ShipId; nodeId: NodeId; trajectoryVersion: number };
export type ShipEventType = ShipEvent['type'];
/**
 * Proximity events (S9-7 in planning/archive/sprint-9.md), ranked after ship events at a tie
 * (`PROXIMITY_RANK`): an armed ship's docking at the start of its rendezvous with its target
 * (stale when the pair's version changed), and the earliest end of a pair's search span.
 */
export type ProximityEvent =
  | { type: 'dock'; shipId: ShipId; with: ProxRef; pairKey: string; pairVersion: string }
  | { type: 'proximity-horizon' };
export { PROXIMITY_RANK } from './proximity';
export type SimEvent =
  | ShipEvent
  /** An alarm firing (S6-14 in planning/archive/sprint-6.md); ranked before ship events at a tie. */
  | {
      type: 'alarm';
      alarmId: AlarmId;
      /** Null for a time alarm. */
      shipId: ShipId | null;
      /** The time of the event it fires for. */
      occurrence: number;
      /** The event's name when it was queued: "Moon SOI entry". */
      label: string;
    }
  | ProximityEvent;
export type SimEventType = SimEvent['type'];

/** Why a handler drops the warp to ×1 (S10-2 in planning/archive/sprint-10.md). */
export type DropReason = 'event' | 'alarm';

export interface EventOutcome {
  /**
   * Drop the warp to ×1 and end the frame at this event's time: a ticked Drop to ×1 on event
   * ('event'), or a firing alarm ('alarm'), S10-2, S10-3.
   */
  drop?: DropReason;
}
export type EventHandler<E extends SimEvent = SimEvent> = (
  world: World,
  event: E,
) => EventOutcome | void;

export interface EventRegistry {
  handlers: Partial<Record<SimEventType, EventHandler[]>>;
}

export function createEventRegistry(): EventRegistry {
  return { handlers: {} };
}

/** Registers a handler for one event type. Handlers run in registration order. */
export function on<T extends SimEventType>(
  reg: EventRegistry,
  type: T,
  h: EventHandler<Extract<SimEvent, { type: T }>>,
): void {
  const handlers: Partial<Record<SimEventType, EventHandler[]>> = reg.handlers;
  const list: EventHandler[] = handlers[type] ?? [];
  list.push(h as EventHandler);
  handlers[type] = list;
}

/** Calls every handler for the event's type; drops if any asks to ('alarm' wins over 'event'). */
export function dispatch(reg: EventRegistry, world: World, e: SimEvent): EventOutcome {
  let drop: DropReason | undefined;
  for (const h of reg.handlers[e.type] ?? []) {
    const out = h(world, e);
    if (out?.drop && drop !== 'alarm') drop = out.drop;
  }
  return drop ? { drop } : {};
}

/** The event that ends a segment. */
function eventTypeFor(end: SegmentEnd): ShipEventType {
  switch (end) {
    case 'soi-exit':
    case 'soi-enter':
      return 'soi-change';
    case 'impact':
      return 'impact';
    case 'horizon':
      return 'trajectory-horizon';
    case 'thrust-start':
      return 'burn-start';
    case 'thrust-end':
      return 'burn-end';
    default:
      return assertNever(end);
  }
}

const SHIP_EVENT_TYPES: ReadonlySet<SimEventType> = new Set<ShipEventType>([
  'soi-change',
  'impact',
  'trajectory-horizon',
  'burn-start',
  'burn-end',
]);

export const isShipEvent = (e: SimEvent): e is ShipEvent => SHIP_EVENT_TYPES.has(e.type);

/** An empty set of derived data. */
export function emptyDerived(): Derived {
  return {
    trajectories: {},
    events: createPQueue(),
    trajectoryCache: {},
    cacheStats: { hits: 0, misses: 0 },
    alarmStats: { schedules: 0 },
    proximity: emptyProximity(),
    approaches: {},
  };
}

/** Trajectories kept per ship in the cache (S4-8). */
export const TRAJECTORY_CACHE_SIZE = 4;

/**
 * Replaces the ship's pending event with the end of its current segment (none if destroyed).
 * Its alarm events are left alone (S6-14).
 */
export function queueShipEvent(world: World, shipId: ShipId): void {
  const { events, trajectories } = world.derived;
  removeWhere(events, (e) => isShipEvent(e) && e.shipId === shipId);
  const ship = world.ships[shipId];
  const traj = trajectories[shipId];
  const seg = traj?.segments[0];
  if (!ship || !isFlying(ship) || !traj || !seg) return;
  const type = eventTypeFor(seg.endEvent);
  const trajectoryVersion = traj.version;
  const nodeId = seg.kind === 'thrust' ? seg.nodeId : (seg.endNodeId ?? '');
  push(
    events,
    seg.tEnd,
    type === 'burn-start' || type === 'burn-end'
      ? { type, shipId, nodeId, trajectoryVersion }
      : { type, shipId, trajectoryVersion },
    0,
    `ship:${tieSeq(ship.seq)}`,
  );
}

export interface RefreshOptions {
  /**
   * How much proximity to search again when the trajectory changed (S9-5): `'all'` (default) its
   * pairs; `'target'` only the ship–target pair (a node drag; call `refreshProximity` when it
   * ends); `'none'` nothing (`rebuildDerived`, which rebuilds proximity once at the end).
   */
  proximity?: 'all' | RefreshProximityOptions['only'] | 'none';
}

/**
 * Brings one ship's trajectory up to date with its orbit, plan and Δv (S4-8): nothing changes if
 * the key is the same; otherwise the segments come from the ship's cache or are computed, the
 * version is bumped, the ship's pairs are searched again (S9-5), and the ship's event and alarm
 * events are re-queued (S6-14).
 */
export function refreshShipDerived(world: World, shipId: ShipId, opts: RefreshOptions = {}): void {
  const ship = world.ships[shipId];
  if (!ship) throw new Error(`Unknown ship: ${shipId}`);
  const d = world.derived;
  const old = d.trajectories[shipId];
  const { key, segments } = cachedSegments(world, ship, ship.plan, old?.key);
  if (old && old.key === key) return;
  d.trajectories[shipId] = { segments, version: (old?.version ?? 0) + 1, key };
  queueShipEvent(world, shipId);
  const prox = opts.proximity ?? 'all';
  if (prox === 'all') refreshProximity(world, shipId);
  else if (prox === 'target') refreshProximity(world, shipId, { only: 'target' });
  scheduleShipAlarms(world, shipId);
}

/**
 * What a ship's trajectory is computed from besides its orbit and plan: the Δv available and the
 * propulsion. Docked members, anchored roots and destroyed ships have no trajectory (S9-11,
 * S9-14); a root flies at its stack's mass, and burn durations come from that mass and the root's
 * engines (S9-12, S11-2).
 */
function trajectoryInputs(
  world: World,
  ship: Ship,
): { coasting: boolean; dv: number; propulsion: Propulsion | undefined } {
  const coasting = isFlying(ship);
  const stats = coasting ? stackStats(world, ship.id) : null;
  return {
    coasting,
    dv: stats ? stats.dv : 0,
    propulsion: stats ? stackPropulsion(world, ship.id, undefined, stats) : undefined,
  };
}

/** Computes the ship's trajectory with `plan` as its plan; none if it isn't flying. */
function computeFor(world: World, ship: Ship, plan: readonly ManeuverNode[]): Segment[] {
  const { coasting, dv, propulsion } = trajectoryInputs(world, ship);
  return coasting
    ? computeTrajectory(world.system, ship.orbit, {
        plan,
        dvAvailable: dv,
        burn: ship.burn,
        ...(propulsion ? { propulsion } : {}),
      })
    : [];
}

/**
 * The segments of the ship's trajectory with `plan` as its plan, from its cache or computed, and
 * left last in the cache (S4-8). Nothing is computed if the key is `current`'s.
 */
function cachedSegments(
  world: World,
  ship: Ship,
  plan: readonly ManeuverNode[],
  current?: string,
  store = true,
): { key: string; segments: Segment[] } {
  const d = world.derived;
  const { dv, propulsion } = trajectoryInputs(world, ship);
  const key = trajectoryKey({ ...ship, plan }, dv, propulsion);
  if (key === current) return { key, segments: d.trajectories[ship.id]!.segments };
  const cache = d.trajectoryCache[ship.id] ?? [];
  const i = cache.findIndex((c) => c.key === key);
  if (!store) {
    // A look that leaves `derived` as it was.
    return { key, segments: i >= 0 ? cache[i]!.segments : computeFor(world, ship, plan) };
  }
  d.trajectoryCache[ship.id] = cache;
  let segments: Segment[];
  if (i >= 0) {
    segments = cache[i]!.segments;
    cache.splice(i, 1);
    d.cacheStats.hits++;
  } else {
    segments = computeFor(world, ship, plan);
    d.cacheStats.misses++;
  }
  cache.push({ key, segments });
  if (cache.length > TRAJECTORY_CACHE_SIZE) cache.shift();
  return { key, segments };
}

/**
 * The ship's trajectory if its plan were `plan` (S11-13: the rules check burn windows on it).
 * With `store`, it is left in the ship's cache, so the refresh after an edit that passes finds it
 * there; without, `derived` is left as it was (a tool's preview). Changes nothing else.
 */
export function trialTrajectory(
  world: World,
  shipId: ShipId,
  plan: readonly ManeuverNode[],
  store = true,
): Segment[] {
  const ship = world.ships[shipId];
  if (!ship) throw new Error(`Unknown ship: ${shipId}`);
  const current = world.derived.trajectories[shipId]?.key;
  return cachedSegments(world, ship, plan, current, store).segments;
}

/** Whether a handled event of this type drops the warp to ×1 (S4-7, S10-2). */
const dropFor = (world: World, type: DroppableEvent): EventOutcome =>
  world.clock.dropOn[type] ? { drop: 'event' } : {};

/** The ship's trajectory if the event is current for it, else null (a stale event). */
function current(world: World, e: ShipEvent) {
  const ship = world.ships[e.shipId];
  const traj = world.derived.trajectories[e.shipId];
  if (!ship || !isFlying(ship) || !traj || traj.version !== e.trajectoryVersion) {
    return null;
  }
  const seg = traj.segments[0];
  return seg ? { ship, seg } : null;
}

/** The ship handlers of S3-10. */
export function registerShipHandlers(reg: EventRegistry): void {
  // An SOI change inside a burn carries the burn on in the next frame (S11-15): the propellant is
  // set to the stock at that time, so the orbit and the stock stay at the same moment.
  on(reg, 'soi-change', (world, e) => {
    const c = current(world, e);
    if (!c) return;
    const next = transitionState(world.system, c.seg);
    if (!next) return;
    c.ship.orbit = next;
    if (c.seg.kind === 'thrust' && c.ship.burn) {
      c.ship.propellant = propellantAt(c.ship.burn, c.seg.tEnd);
    }
    refreshShipDerived(world, e.shipId);
    return dropFor(world, 'soi-change');
  });
  // The root's impact destroys the whole stack (S9-15 in planning/archive/sprint-9.md), mid-burn too.
  on(reg, 'impact', (world, e) => {
    const c = current(world, e);
    if (!c) return;
    const destroyedAt = { t: c.seg.tEnd, bodyId: c.seg.endTargetId ?? c.seg.parentId };
    if (c.seg.kind === 'thrust' && c.ship.burn) {
      c.ship.propellant = propellantAt(c.ship.burn, c.seg.tEnd);
    }
    for (const ship of stackMembers(world, e.shipId)) {
      ship.status = 'destroyed';
      ship.destroyedAt = { ...destroyedAt };
      ship.plan = [];
      ship.dockArmed = false;
      ship.burn = null;
      deleteShipAlarms(world, ship.id);
      clearTargetsOf(world, ship.id);
      refreshShipDerived(world, ship.id);
    }
    return dropFor(world, 'impact');
  });
  // Ignition (S11-15): the burn's numbers are frozen on the ship from the predicted segment, and
  // the orbit is re-based at its start, so the refreshed trajectory continues the same burn. A
  // burn with nothing to fly (zero Δv or no thrust) is executed at once.
  on(reg, 'burn-start', (world, e) => {
    const c = current(world, e);
    if (!c || c.seg.kind !== 'conic' || c.seg.endNodeId !== e.nodeId) return;
    const traj = world.derived.trajectories[e.shipId]!;
    const first = traj.segments[1];
    const next = transitionState(world.system, c.seg);
    if (!next || first?.kind !== 'thrust' || first.nodeId !== e.nodeId) return;
    c.ship.orbit = next;
    if (first.burnEnd > first.burnStart) {
      const stats = stackStats(world, e.shipId);
      c.ship.burn = activeBurnOf(first, c.ship.propellant, stats.mixture);
    } else {
      c.ship.plan = c.ship.plan.filter((n) => n.id !== e.nodeId);
      deleteNodeAlarms(world, e.shipId, e.nodeId);
    }
    refreshShipDerived(world, e.shipId);
    return dropFor(world, 'node');
  });
  // The burn's end (S11-15): the stock is the ignition stock less ṁ·D, the node leaves the plan
  // with its alarms, and the orbit is the integrated end state (the flown path is the predicted
  // one, decision 118).
  on(reg, 'burn-end', (world, e) => {
    const c = current(world, e);
    if (!c || c.seg.kind !== 'thrust' || c.seg.endEvent !== 'thrust-end') return;
    if (c.seg.nodeId !== e.nodeId) return;
    const next = transitionState(world.system, c.seg);
    if (!next) return;
    if (c.ship.burn) c.ship.propellant = propellantAt(c.ship.burn, c.seg.burnEnd);
    else burnPropellant(c.ship, c.seg.dvApplied, stackExtraMass(world, e.shipId));
    c.ship.burn = null;
    c.ship.plan = c.ship.plan.filter((n) => n.id !== e.nodeId);
    deleteNodeAlarms(world, e.shipId, e.nodeId);
    c.ship.orbit = next;
    refreshShipDerived(world, e.shipId);
  });
  on(reg, 'trajectory-horizon', (world, e) => {
    const c = current(world, e);
    if (!c) return;
    const t = world.clock.t;
    const s = segmentStateAt(world.system, c.seg, t);
    c.ship.orbit = { parentId: c.seg.parentId, t, r: s.r, v: s.v };
    refreshShipDerived(world, e.shipId);
  });
}

/**
 * The proximity handlers (S9-5, S9-7): the horizon event searches again the pairs whose span
 * ended; the `dock` event docks an armed ship with its target exactly at its time, unless it is
 * stale (the pair was searched again, or the ship's arming or target changed).
 */
export function registerProximityHandlers(reg: EventRegistry): void {
  on(reg, 'proximity-horizon', (world) => {
    searchExpiredPairs(world);
  });
  on(reg, 'dock', (world, e) => {
    const plan = nextDock(world, e.shipId);
    const t = world.clock.t;
    if (!plan || plan.pair.pairKey !== e.pairKey || plan.pair.version !== e.pairVersion) return;
    if (proxKey(plan.with) !== proxKey(e.with) || plan.t !== t) return;
    if (!rendezvousAt(world, { kind: 'ship', id: e.shipId }, e.with, t)) return;
    dock(world, e.shipId, e.with, t);
  });
}
