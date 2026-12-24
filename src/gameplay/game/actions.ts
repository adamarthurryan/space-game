/**
 * Player actions (decision S3-12 in planning/sprint-3.md). Every player action goes through
 * here: a function `(world, …args) → ActionResult` that checks the rules and changes the world.
 * The store calls them and bumps its version on success. `sim/` holds the mechanisms; actions
 * add the rules.
 */

import { registry } from '../../foundation/content/registry';
import type { DesignId } from '../../foundation/content/types';
import {
  calendarFromJd,
  formatCountdown,
  formatDate,
  jdFromSimTime,
} from '../../foundation/math/time';
import { norm } from '../../foundation/math/vec3';
import { soiRadiusOf } from '../../model/system/body';
import {
  cancelWarpTo as cancelClockWarpTo,
  DROPPABLE_EVENTS,
  toggleX1 as clockToggleX1,
  type DroppableEvent,
  setWarpIndex as setClockWarpIndex,
  startWarpTo,
  WARP_TO_NODE_LEAD,
  warpDown as clockWarpDown,
  warpUp as clockWarpUp,
} from '../../model/sim/clock';
import type { LocalDv } from '../../foundation/orbital/frames';
import { nearestPassage, timeToPassage, type PassageKind } from '../../foundation/orbital/passages';
import { burnLead, stopBurn as simStopBurn } from '../../model/sim/burn';
import { trialTrajectory } from '../../model/sim/events';
import { MAX_NODES, MIN_NODE_LEAD, type ManeuverNode, type NodeId } from '../../model/sim/maneuver';
import {
  assignShip as simAssignShip,
  checkFleetName,
  createFleet as simCreateFleet,
  defaultFleetName,
  deleteFleet as simDeleteFleet,
  renameFleet as simRenameFleet,
  type FleetId,
} from '../../model/sim/fleet';
import {
  addAlarm as simAddAlarm,
  ALARM_EVENT_TYPES,
  BODY_EVENT_TYPES,
  deleteAlarm as simDeleteAlarm,
  deleteNodeAlarms,
  MAX_LEAD_TIME,
  updateAlarm,
  type AlarmId,
  type AlarmPatch,
  type AlarmScope,
  type AlarmTrigger,
} from '../../model/sim/alarms';
import { createShip, type OrbitState, type Ship, type ShipId } from '../../model/sim/ship';
import {
  isMinorBody,
  isTargetObject,
  proxName,
  refreshProximity,
  rendezvousAt,
  type ProxRef,
} from '../../model/sim/proximity';
import {
  dock,
  isAlive,
  isBurning,
  isDocked,
  notFlyingReason,
  setDockArmed as simSetDockArmed,
  stackPropulsion,
  stackRoot,
  stackStats,
  undock,
} from '../../model/sim/stack';
import {
  assertNever,
  burnSegment,
  computeTrajectory,
  segmentStateAt,
  type Segment,
} from '../../model/sim/trajectory';
import {
  eventLabel,
  MIN_WARP_TO,
  nextWarpStop,
  warpStopTime,
  type UpcomingEvent,
} from '../../model/sim/upcoming';
import { addShip, refreshShip, type World } from '../../model/sim/world';
import {
  CIRCULAR_ORBIT,
  circularSegment,
  nodePole,
  PASSAGE_NAMES,
  passageOnPath,
  planStart,
} from '../planning/path';
import { NEEDS_TARGET, runTool } from '../planning/tools';
import type { PlannedNode, ToolParams, ToolResult } from '../planning/types';
import {
  setTarget as simSetTarget,
  targetName,
  targetRefusal,
  type TargetRef,
} from '../../model/sim/target';

export type ActionResult<T = void> = { ok: true; value: T } | { ok: false; error: string };

const ok = (): ActionResult => ({ ok: true, value: undefined });

/** Space and the timeline's ×1 button (S10-4 in planning/sprint-10.md): ×1 ↔ the last warp. */
export function toggleX1(world: World): ActionResult {
  clockToggleX1(world.clock);
  return ok();
}

export function warpUp(world: World): ActionResult {
  clockWarpUp(world.clock);
  return ok();
}

export function warpDown(world: World): ActionResult {
  clockWarpDown(world.clock);
  return ok();
}

export function setWarpIndex(world: World, i: number): ActionResult {
  if (!Number.isFinite(i)) return { ok: false, error: `Invalid warp step: ${i}` };
  setClockWarpIndex(world.clock, i);
  return ok();
}

export interface SpawnShipParams {
  designId: DesignId;
  /** Default: `<Design> <seq>`. */
  name?: string;
  orbit: OrbitState;
  /** The fleet to put it in (S6-4); default Unassigned. */
  fleetId?: FleetId | null;
}

/**
 * Adds a ship with full tanks. Refuses an unknown design or body, a minor-body parent, a
 * non-finite state, or a start outside the parent's SOI, leaving the world unchanged.
 */
export function spawnShip(world: World, p: SpawnShipParams): ActionResult<ShipId> {
  const design = registry.design(p.designId);
  if (!design) return { ok: false, error: `Unknown design: ${p.designId}` };
  const body = world.system.bodies[p.orbit.parentId];
  if (!body) return { ok: false, error: `Unknown body: ${p.orbit.parentId}` };
  if (!body.major) {
    return { ok: false, error: `${body.name} is a minor body: ships can't orbit it (no SOI)` };
  }
  const { r, v, t } = p.orbit;
  if (![r.x, r.y, r.z, v.x, v.y, v.z, t].every(Number.isFinite)) {
    return { ok: false, error: 'The orbit is not a valid state' };
  }
  const soi = soiRadiusOf(body);
  if (norm(r) >= soi) {
    return { ok: false, error: `The start is outside ${body.name}'s sphere of influence` };
  }
  if (p.fleetId && !world.fleets[p.fleetId])
    return { ok: false, error: `Unknown fleet: ${p.fleetId}` };
  const seq = world.nextShipSeq;
  const id = `ship-${seq}`;
  const name = p.name?.trim() || `${design.name} ${seq}`;
  addShip(world, createShip(id, seq, name, design, p.orbit));
  if (p.fleetId) simAssignShip(world, id, p.fleetId);
  return { ok: true, value: id };
}

// ---- Maneuver nodes (decisions S4-1 and S4-16 to S4-18 in planning/sprint-4.md) ------------

/** Largest Δv component a node may ask for, km/s (S4-18). */
export const MAX_NODE_DV_COMPONENT = 50;
/** Two nodes of one ship may not be closer than this, s (S4-18). */
export const MIN_NODE_SEPARATION = 1e-3;

export interface NodeEdit {
  t?: number;
  dv?: Partial<LocalDv>;
  enabled?: boolean;
}

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });

/** The ship, if it can have nodes. */
function plannable(world: World, shipId: ShipId): Ship | Fail {
  const ship = world.ships[shipId];
  if (!ship) return fail(`Unknown ship: ${shipId}`);
  const notFlying = notFlyingReason(world, ship);
  if (notFlying !== null) return fail(notFlying);
  return ship;
}
const isFail = (x: Ship | Fail): x is Fail => 'ok' in x;

/** An error for a node time, or null if it is allowed. */
function checkTime(world: World, ship: Ship, t: number, ignore?: NodeId): string | null {
  if (!Number.isFinite(t)) return 'The node time is not a number';
  if (t < world.clock.t + MIN_NODE_LEAD) return 'The node must be in the future';
  const clash = ship.plan.find((n) => n.id !== ignore && Math.abs(n.t - t) < MIN_NODE_SEPARATION);
  if (clash) return 'Another node is at the same time';
  return null;
}

function checkDv(dv: LocalDv): string | null {
  for (const v of [dv.prograde, dv.normal, dv.radial]) {
    if (!Number.isFinite(v)) return 'The Δv is not a number';
    if (Math.abs(v) > MAX_NODE_DV_COMPONENT) {
      return `A Δv component may be at most ${MAX_NODE_DV_COMPONENT} km/s`;
    }
  }
  return null;
}

/** The end of the ship's trajectory: nodes may be added up to it (before an impact). */
function pathEnd(world: World, shipId: ShipId): { t: number; impact: boolean } {
  const last = world.derived.trajectories[shipId]?.segments.at(-1);
  return last
    ? { t: last.tEnd, impact: last.endEvent === 'impact' }
    : { t: -Infinity, impact: false };
}

const sortPlan = (ship: Ship) => ship.plan.sort((a, b) => a.t - b.t);

/** Adds a node to the ship's plan (S4-18). */
export function addNode(
  world: World,
  shipId: ShipId,
  p: { t: number; dv?: LocalDv },
): ActionResult<NodeId> {
  const ship = plannable(world, shipId);
  if (isFail(ship)) return ship;
  if (ship.plan.length >= MAX_NODES) return fail(`A plan may have at most ${MAX_NODES} nodes`);
  const dv = p.dv ?? { prograde: 0, normal: 0, radial: 0 };
  const error = checkTime(world, ship, p.t) ?? checkDv(dv);
  if (error) return fail(error);
  const end = pathEnd(world, shipId);
  if (end.impact ? p.t >= end.t : p.t > end.t) {
    return fail(
      end.impact ? 'The ship impacts before then' : 'That is past the end of the trajectory',
    );
  }
  const id = `node-${world.nextNodeSeq}`;
  const node: ManeuverNode = { id, t: p.t, enabled: true, dv: { ...dv } };
  const refusal = burnRefusal(world, shipId, [...ship.plan, node], [id]);
  if (refusal) return fail(refusal);
  world.nextNodeSeq++;
  ship.plan.push(node);
  sortPlan(ship);
  refreshShip(world, shipId);
  return { ok: true, value: id };
}

// ---- Burn rules (S11-13, S11-14 in planning/sprint-11.md) -----------------------------------

/** "4 min 10 s", "12 s", "1 h 3 min": how long before the node a burn starts. */
function formatHalfBurn(s: number): string {
  if (s < 60 || s >= 3600) return formatCountdown(s);
  const m = Math.floor(s / 60);
  const sec = Math.floor(s - m * 60);
  return sec > 0 ? `${m} min ${sec} s` : `${m} min`;
}

/** The running burn's node, if the ship is burning. */
const runningNodeId = (ship: Ship): NodeId | null => ship.burn?.nodeId ?? null;

/**
 * Why the ship's plan can't be `plan` (S11-13), or null: from a trial trajectory with the plan,
 * so burn durations are exact. Refused if the ship has no thrust, or if one of the nodes in
 * `check` (default: every enabled node) has a burn that would start less than MIN_NODE_LEAD
 * after now, or that overlaps another enabled node's burn (the running burn included). Disabled
 * and zero burns never overlap. `cache`: keep the trial in the ship's trajectory cache (an edit
 * about to be made); a tool's preview leaves `derived` alone.
 */
export function burnRefusal(
  world: World,
  shipId: ShipId,
  plan: readonly ManeuverNode[],
  check?: readonly NodeId[],
  cache = true,
): string | null {
  const ship = world.ships[shipId];
  if (!ship) return `Unknown ship: ${shipId}`;
  if (!(stackStats(world, shipId).thrust > 0)) return `${ship.name} has no engines`;
  const sorted = [...plan].sort((a, b) => a.t - b.t);
  const segments = trialTrajectory(world, shipId, sorted, cache);
  const running = ship.burn;
  // Each burn's window as it would be flown from its node's time (S11-2), not where a late start
  // moved it (S11-11).
  const windows: {
    nodeId: NodeId;
    number: number;
    tStart: number;
    tEnd: number;
    lead: number;
  }[] = [];
  sorted.forEach((n, i) => {
    if (running && n.id === running.nodeId) {
      windows.push({
        nodeId: n.id,
        number: i + 1,
        tStart: running.tStart,
        tEnd: running.tEnd,
        lead: n.t - running.tStart,
      });
      return;
    }
    if (!n.enabled) return;
    const seg = burnSegment(segments, n.id);
    if (!seg) return;
    // Half the Δv delivered at node.t (S11-2): the burn starts t½ before it.
    const d = seg.burnEnd - seg.burnStart;
    const lead = burnLead(d, seg.m0 - seg.mdot * (seg.tStart - seg.burnStart), seg.mdot);
    windows.push({ nodeId: n.id, number: i + 1, tStart: n.t - lead, tEnd: n.t - lead + d, lead });
  });
  const now = world.clock.t;
  for (const w of windows) {
    if (check && !check.includes(w.nodeId)) continue;
    if (w.nodeId === runningNodeId(ship)) continue;
    if (!(w.tEnd > w.tStart)) continue;
    if (w.tStart < now + MIN_NODE_LEAD) {
      return `The burn would start in the past: it starts ${formatHalfBurn(w.lead)} before the node`;
    }
    const other = windows.find(
      (o) => o !== w && o.tEnd > o.tStart && o.tStart < w.tEnd && w.tStart < o.tEnd,
    );
    if (other) return `The burn overlaps node ${other.number}'s`;
  }
  return null;
}

/**
 * Ends the ship's running burn now (S11-14): thrust stops, the orbit is re-based on the burn's
 * state now, the propellant is what the burn has used so far, and the node is removed with its
 * alarms.
 */
export function stopBurn(world: World, shipId: ShipId): ActionResult {
  const ship = world.ships[shipId];
  if (!ship) return fail(`Unknown ship: ${shipId}`);
  const burn = ship.burn;
  if (!burn || !isBurning(world, shipId)) return fail(`${ship.name} is not burning`);
  simStopBurn(world, shipId, world.clock.t);
  ship.plan = ship.plan.filter((n) => n.id !== burn.nodeId);
  deleteNodeAlarms(world, shipId, burn.nodeId);
  refreshShip(world, shipId);
  return ok();
}

/** The refusal for an apsis on a circular orbit (S5b-20). */
export { CIRCULAR_ORBIT };

const circular = circularSegment;
const addNodeFrom = (world: World, ship: Ship) => planStart(world, ship.id).tFrom;

/**
 * Why "At next Pe" or "At next Ap" can't be used on the ship's path, or null: the path is
 * circular where the search starts (S5b-20). The menu disables the item with this reason.
 */
export function addApsisRefusal(
  world: World,
  shipId: ShipId,
  kind: 'periapsis' | 'apoapsis',
): string | null {
  const ship = world.ships[shipId];
  const segments = world.derived.trajectories[shipId]?.segments ?? [];
  if (!ship) return null;
  const tFrom = addNodeFrom(world, ship);
  const seg = segments.find((s) => s.tEnd > tFrom);
  return seg && circular(world, seg) && passageOnPath(world, segments, kind, tFrom) === null
    ? CIRCULAR_ORBIT
    : null;
}

/**
 * Adds a node at the next passage of `at` on the planned path after the last enabled node (or
 * after now), or at a given time (S4-16). Pe and Ap are refused on a circular orbit (S5b-20).
 */
export function addNodeAt(
  world: World,
  shipId: ShipId,
  at: PassageKind | { t: number },
): ActionResult<NodeId> {
  if (typeof at === 'object') return addNode(world, shipId, { t: at.t });
  const ship = plannable(world, shipId);
  if (isFail(ship)) return ship;
  const segments = world.derived.trajectories[shipId]?.segments ?? [];
  const tFrom = addNodeFrom(world, ship);
  const t = passageOnPath(world, segments, at, tFrom);
  if (t === null) {
    if (at === 'periapsis' || at === 'apoapsis') {
      const refusal = addApsisRefusal(world, shipId, at);
      if (refusal) return fail(refusal);
    }
    return fail(`No ${PASSAGE_NAMES[at]} ahead on the path`);
  }
  return addNode(world, shipId, { t });
}

/**
 * Why a node can't be snapped to Pe or Ap, or null: the path it sits on is circular there
 * (S5b-20). Read from the current trajectory: the segment that ends at the node, or (for a node
 * not executed) the one containing it, which is the path without the node up to its time.
 */
export function snapRefusal(world: World, shipId: ShipId, nodeId: NodeId): string | null {
  const node = world.ships[shipId]?.plan.find((n) => n.id === nodeId);
  const segments = world.derived.trajectories[shipId]?.segments ?? [];
  if (!node) return null;
  const seg =
    segments.find((s) => s.kind === 'conic' && s.endNodeId === nodeId) ??
    segments.find((s) => s.tStart <= node.t && node.t <= s.tEnd);
  return seg && circular(world, seg) ? CIRCULAR_ORBIT : null;
}

/**
 * Edits a node's time, Δv or enabled flag (S4-18). The plan is re-sorted. During a gizmo drag,
 * `drag` searches only the ship–target pair again (S9-5); `endNodeDrag` searches the rest.
 */
export function editNode(
  world: World,
  shipId: ShipId,
  nodeId: NodeId,
  edit: NodeEdit,
  opts: { drag?: boolean } = {},
): ActionResult {
  const ship = plannable(world, shipId);
  if (isFail(ship)) return ship;
  const node = ship.plan.find((n) => n.id === nodeId);
  if (!node) return fail(`Unknown node: ${nodeId}`);
  if (runningNodeId(ship) === nodeId) {
    // Disabling a running burn stops it (S11-14); nothing else about it can change.
    const onlyDisable = edit.enabled === false && edit.t === undefined && edit.dv === undefined;
    return onlyDisable ? stopBurn(world, shipId) : fail('The burn is running');
  }
  if (node.t < world.clock.t + MIN_NODE_LEAD) return fail('The node is about to execute');
  const t = edit.t ?? node.t;
  const dv = { ...node.dv, ...edit.dv };
  const enabled = edit.enabled ?? node.enabled;
  const error = (edit.t !== undefined ? checkTime(world, ship, t, nodeId) : null) ?? checkDv(dv);
  if (error) return fail(error);
  // Disabling a node only takes a burn away; anything else is checked on the edited plan.
  if (enabled) {
    const edited = ship.plan.map((n) => (n.id === nodeId ? { ...n, t, dv, enabled } : n));
    const refusal = burnRefusal(world, shipId, edited, [nodeId]);
    if (refusal) return fail(refusal);
  }
  node.t = t;
  node.dv = dv;
  node.enabled = enabled;
  sortPlan(ship);
  refreshShip(world, shipId, opts.drag ? { proximity: 'target' } : {});
  return ok();
}

/**
 * The end of a node drag (S9-5): searches again the ship's pairs that the drag's edits left
 * stale. Cheap when nothing changed.
 */
export function endNodeDrag(world: World, shipId: ShipId): ActionResult {
  if (!world.ships[shipId]) return fail(`Unknown ship: ${shipId}`);
  refreshProximity(world, shipId);
  return ok();
}

export function deleteNode(world: World, shipId: ShipId, nodeId: NodeId): ActionResult {
  const ship = world.ships[shipId];
  if (!ship) return fail(`Unknown ship: ${shipId}`);
  const i = ship.plan.findIndex((n) => n.id === nodeId);
  if (i < 0) return fail(`Unknown node: ${nodeId}`);
  // Deleting a running burn stops it (S11-14).
  if (runningNodeId(ship) === nodeId) return stopBurn(world, shipId);
  ship.plan.splice(i, 1);
  deleteNodeAlarms(world, shipId, nodeId);
  refreshShip(world, shipId);
  return ok();
}

/** The ship's trajectory with one node left out (the path the node sits on). */
export function pathWithout(world: World, ship: Ship, nodeId: NodeId): Segment[] {
  return computeTrajectory(world.system, ship.orbit, {
    plan: ship.plan.filter((n) => n.id !== nodeId),
    dvAvailable: stackStats(world, ship.id).dv,
    propulsion: stackPropulsion(world, ship.id),
  });
}

/** Moves a node to the nearest Pe or Ap of the path it sits on (S4-15); not on a circular orbit (S5b-20). */
export function snapNode(
  world: World,
  shipId: ShipId,
  nodeId: NodeId,
  to: 'periapsis' | 'apoapsis',
): ActionResult {
  const ship = plannable(world, shipId);
  if (isFail(ship)) return ship;
  const node = ship.plan.find((n) => n.id === nodeId);
  if (!node) return fail(`Unknown node: ${nodeId}`);
  if (runningNodeId(ship) === nodeId) return fail('The burn is running');
  const seg = pathWithout(world, ship, nodeId).find((s) => s.tStart <= node.t && node.t <= s.tEnd);
  if (!seg) return fail('The node is not on the trajectory');
  if (circular(world, seg)) return fail(CIRCULAR_ORBIT);
  const mu = world.system.bodies[seg.parentId]!.mu;
  const s = segmentStateAt(world.system, seg, node.t);
  const pole = nodePole(world, seg.parentId);
  const candidates = [nearestPassage(mu, s, to), timeToPassage(mu, s, to, pole)]
    .filter((dt): dt is number => dt !== null)
    .map((dt) => node.t + dt)
    .filter((t) => t >= seg.tStart && t <= seg.tEnd && t >= world.clock.t + MIN_NODE_LEAD)
    .sort((a, b) => Math.abs(a - node.t) - Math.abs(b - node.t));
  const t = candidates[0];
  if (t === undefined) return fail(`No ${PASSAGE_NAMES[to]} on this part of the path`);
  return editNode(world, shipId, nodeId, { t });
}

/** Sets whether the warp drops to ×1 at one event type, or at all of them (S4-7, S10-2). */
export function setDropOn(world: World, type: DroppableEvent | 'all', on: boolean): ActionResult {
  for (const k of type === 'all' ? DROPPABLE_EVENTS : [type]) world.clock.dropOn[k] = on;
  return ok();
}

// ---- Warp-to (decisions S5-3 to S5-5 in planning/sprint-5.md) ------------------------------

/**
 * Warps to WARP_TO_NODE_LEAD before the start of one of the ship's burns, arriving at ×1 (S5-4,
 * S10-2, S11-16); to its end if it is running.
 */
export function warpToNode(world: World, shipId: ShipId, nodeId: NodeId): ActionResult {
  const ship = plannable(world, shipId);
  if (isFail(ship)) return ship;
  const node = ship.plan.find((n) => n.id === nodeId);
  if (!node) return fail(`Unknown node: ${nodeId}`);
  if (!node.enabled) return fail('The node is disabled');
  const segments = world.derived.trajectories[shipId]?.segments ?? [];
  const seg = burnSegment(segments, nodeId);
  if (!seg) return fail('The node is not reached');
  const number = ship.plan.indexOf(node) + 1;
  if (runningNodeId(ship) === nodeId) {
    if (seg.burnEnd < world.clock.t + MIN_WARP_TO)
      return fail('The burn ends in less than a second');
    startWarpTo(world.clock, {
      t: seg.burnEnd,
      kind: 'event',
      shipId,
      label: `Burn end · node ${number}`,
    });
    return ok();
  }
  const stop = seg.burnStart - WARP_TO_NODE_LEAD;
  if (stop < world.clock.t + MIN_WARP_TO) return fail('The burn starts in less than a minute');
  startWarpTo(world.clock, { t: stop, kind: 'node', shipId, label: `Burn start · node ${number}` });
  return ok();
}

/**
 * Warps to the ship's next event, the earliest of several ships' (the timeline's shown ships,
 * S6-25), or of any ship's if null (S5-5): a node stops WARP_TO_NODE_LEAD before it, any other
 * event just after it is handled.
 */
export function warpToNextEvent(
  world: World,
  ships: ShipId | readonly ShipId[] | null,
): ActionResult<UpcomingEvent> {
  if (typeof ships === 'string') {
    const ship = plannable(world, ships);
    if (isFail(ship)) return ship;
  }
  const e = nextWarpStop(world, typeof ships === 'string' ? [ships] : ships);
  if (!e) return fail('No upcoming events');
  startWarpTo(world.clock, {
    t: warpStopTime(e),
    kind: e.kind === 'burn-start' ? 'node' : 'event',
    shipId: e.shipId,
    label: eventLabel(world.system, e),
  });
  return { ok: true, value: e };
}

/**
 * Warps to one upcoming event (the context menus' Warp to, S6-19): 60 s before a node, or just
 * after any other event.
 */
export function warpToEvent(world: World, e: UpcomingEvent): ActionResult {
  if (!e.enabled) return fail('The node is disabled');
  const stop = warpStopTime(e);
  if (stop < world.clock.t + MIN_WARP_TO) {
    return fail(
      e.kind === 'burn-start' ? 'The burn starts in less than a minute' : 'The event has passed',
    );
  }
  startWarpTo(world.clock, {
    t: stop,
    kind: e.kind === 'burn-start' ? 'node' : 'event',
    shipId: e.shipId,
    label: eventLabel(world.system, e),
  });
  return ok();
}

/** The label of a warp to a time (S8b-15): the date to the minute. */
export function warpTimeLabel(world: World, t: number): string {
  return formatDate(calendarFromJd(jdFromSimTime(world.system.epochJd, t))).slice(0, 16);
}

/** Why a time can't be warped to, or null (S8b-15). */
export function warpToTimeRefusal(world: World, t: number): string | null {
  return t < world.clock.t + MIN_WARP_TO ? 'That time has passed' : null;
}

/**
 * Warps to a time chosen on the timeline strip (S8b-15): eases in and drops to ×1 there, as the
 * other warp-tos do. Replaces a warp-to in progress.
 */
export function warpToTime(world: World, t: number): ActionResult {
  const refusal = warpToTimeRefusal(world, t);
  if (refusal) return fail(refusal);
  startWarpTo(world.clock, { t, kind: 'time', shipId: null, label: warpTimeLabel(world, t) });
  return ok();
}

/** Ends a warp-to; the clock keeps running at its warp step. */
export function cancelWarpTo(world: World): ActionResult {
  if (!world.clock.warpTo) return fail('No warp-to in progress');
  cancelClockWarpTo(world.clock);
  return ok();
}

// ---- Fleets (decisions S6-1 and S6-2 in planning/sprint-6.md) ------------------------------

/** Adds a fleet; with no name, "Fleet <n>". */
export function createFleet(world: World, name?: string): ActionResult<FleetId> {
  const check = checkFleetName(world, name ?? defaultFleetName(world));
  if (!check.ok) return check;
  return { ok: true, value: simCreateFleet(world, check.name) };
}

export function renameFleet(world: World, id: FleetId, name: string): ActionResult {
  if (!world.fleets[id]) return fail(`Unknown fleet: ${id}`);
  const check = checkFleetName(world, name, id);
  if (!check.ok) return check;
  simRenameFleet(world, id, check.name);
  return ok();
}

/** Deletes a fleet: its ships move to Unassigned, and its fleet alarms are deleted (S6-2). */
export function deleteFleet(world: World, id: FleetId): ActionResult {
  if (!world.fleets[id]) return fail(`Unknown fleet: ${id}`);
  simDeleteFleet(world, id);
  return ok();
}

/** Moves a ship to a fleet, or to Unassigned with null. Destroyed ships can be moved. */
export function assignShip(world: World, shipId: ShipId, fleetId: FleetId | null): ActionResult {
  if (!world.ships[shipId]) return fail(`Unknown ship: ${shipId}`);
  if (fleetId !== null && !world.fleets[fleetId]) return fail(`Unknown fleet: ${fleetId}`);
  simAssignShip(world, shipId, fleetId);
  return ok();
}

// ---- Alarms (decisions S6-12 to S6-21 in planning/sprint-6.md) -----------------------------

export interface AlarmParams {
  scope: AlarmScope;
  trigger: AlarmTrigger;
  leadTime: number;
}

const EVENT_TYPE_WORDS: Partial<Record<string, string>> = {
  node: 'node',
  approach: 'closest-approach',
  rendezvous: 'rendezvous',
  dock: 'docking',
};

/** Why an alarm can't be set as given, or null (S6-12). */
function alarmError(world: World, p: AlarmParams): string | null {
  const { scope, trigger } = p;
  if (scope.kind === 'ship' && !world.ships[scope.shipId]) return `Unknown ship: ${scope.shipId}`;
  if (scope.kind === 'fleet' && !world.fleets[scope.fleetId]) {
    return `Unknown fleet: ${scope.fleetId}`;
  }
  if (!Number.isFinite(p.leadTime) || p.leadTime < 0) return 'The lead time must be 0 or more';
  if (p.leadTime > MAX_LEAD_TIME) return 'The lead time is longer than 10 years';
  switch (trigger.kind) {
    case 'plan-item': {
      if (scope.kind !== 'ship') return 'A node alarm needs a ship';
      const ship = world.ships[scope.shipId]!;
      if (!ship.plan.some((n) => n.id === trigger.itemId)) {
        return `Unknown node: ${trigger.itemId}`;
      }
      return null;
    }
    case 'event-type': {
      if (!ALARM_EVENT_TYPES.includes(trigger.type)) return `Unknown event type: ${trigger.type}`;
      if (trigger.targetId !== undefined) {
        if (!BODY_EVENT_TYPES.has(trigger.type)) {
          return `A ${EVENT_TYPE_WORDS[trigger.type] ?? trigger.type} alarm has no body`;
        }
        const body = world.system.bodies[trigger.targetId];
        if (!body) return `Unknown body: ${trigger.targetId}`;
        if (!body.major) return `${body.name} is a minor body: it has no SOI`;
      }
      if (trigger.withRef !== undefined) {
        if (trigger.type !== 'rendezvous') return 'Only a rendezvous alarm names an object';
        const w = trigger.withRef;
        if (w.kind === 'ship' ? !world.ships[w.id] : !isMinorBody(world.system, w.id)) {
          return `Unknown ship or minor body: ${w.id}`;
        }
      }
      return null;
    }
    case 'time':
      if (scope.kind !== 'global') return 'A time alarm covers every ship';
      if (!Number.isFinite(trigger.t) || trigger.t <= world.clock.t) return 'The time has passed';
      return null;
    default:
      return assertNever(trigger);
  }
}

/** Sets an alarm, enabled. */
export function addAlarm(world: World, p: AlarmParams): ActionResult<AlarmId> {
  const error = alarmError(world, p);
  if (error) return fail(error);
  return { ok: true, value: simAddAlarm(world, { ...p, enabled: true }) };
}

/** Changes an alarm's trigger, lead time or enabled flag. Its scope is fixed. */
export function editAlarm(
  world: World,
  id: AlarmId,
  p: Partial<Omit<AlarmParams, 'scope'>> & { enabled?: boolean },
): ActionResult {
  const alarm = world.alarms[id];
  if (!alarm) return fail(`Unknown alarm: ${id}`);
  const next: AlarmParams = {
    scope: alarm.scope,
    trigger: p.trigger ?? alarm.trigger,
    leadTime: p.leadTime ?? alarm.leadTime,
  };
  // An unchanged time trigger that has passed is fine to keep while editing the rest.
  const error = p.trigger || next.trigger.kind !== 'time' ? alarmError(world, next) : null;
  if (error) return fail(error);
  const patch: AlarmPatch = {};
  if (p.trigger) patch.trigger = p.trigger;
  if (p.leadTime !== undefined) patch.leadTime = p.leadTime;
  if (p.enabled !== undefined) patch.enabled = p.enabled;
  updateAlarm(world, id, patch);
  return ok();
}

export function deleteAlarm(world: World, id: AlarmId): ActionResult {
  if (!world.alarms[id]) return fail(`Unknown alarm: ${id}`);
  simDeleteAlarm(world, id);
  return ok();
}

/**
 * An alarm on one upcoming event (S6-20): a plan-item alarm for a node; for any other event, a
 * once alarm on its kind, narrowed to its body (the body entered, left or hit). It drops to ×1
 * when it fires, as every alarm does (S10-3).
 */
export function setAlarmForEvent(
  world: World,
  e: UpcomingEvent,
  leadTime: number,
): ActionResult<AlarmId> {
  if (e.t <= world.clock.t) return fail('The event has passed');
  const scope: AlarmScope = { kind: 'ship', shipId: e.shipId };
  let trigger: AlarmTrigger;
  switch (e.kind) {
    // A node's alarm leads its burn's start (S11-17), whichever end of the burn it is set from.
    case 'burn-start':
    case 'burn-end':
      if (!e.nodeId) return fail('Unknown node');
      trigger = { kind: 'plan-item', itemId: e.nodeId };
      break;
    case 'soi-enter':
    case 'impact':
      trigger = { kind: 'event-type', type: e.kind, once: true };
      if (e.bodyId) trigger.targetId = e.bodyId;
      break;
    case 'soi-exit':
      trigger = { kind: 'event-type', type: 'soi-exit', targetId: e.parentId, once: true };
      break;
    case 'approach':
    case 'dock':
      trigger = { kind: 'event-type', type: e.kind, once: true };
      break;
    case 'rendezvous':
      trigger = { kind: 'event-type', type: 'rendezvous', once: true };
      if (e.with) trigger.withRef = { ...e.with };
      break;
    default:
      return assertNever(e.kind);
  }
  return addAlarm(world, { scope, trigger, leadTime });
}

export function dismissNotification(world: World, id: string): ActionResult {
  const n = world.notifications.find((x) => x.id === id);
  if (!n) return fail(`Unknown notification: ${id}`);
  n.dismissed = true;
  return ok();
}

export function dismissAllNotifications(world: World): ActionResult {
  for (const n of world.notifications) n.dismissed = true;
  return ok();
}

// ---- Targets (S7-1 to S7-4 in planning/sprint-7.md) ----------------------------------------

/** Sets the ship's target, or clears it with null (S7-3: the UI passes the active ship). */
export function setTarget(world: World, shipId: ShipId, ref: TargetRef | null): ActionResult {
  if (ref === null) {
    if (!world.ships[shipId]) return fail(`Unknown ship: ${shipId}`);
    simSetTarget(world, shipId, null);
    return ok();
  }
  const error = targetRefusal(world, shipId, ref);
  if (error) return fail(error);
  simSetTarget(world, shipId, ref);
  return ok();
}

// ---- Docking (S9-1, S9-6, S9-13, S9-14 in planning/sprint-9.md) -----------------------------

/** The refusal while either side of a docking or undocking burns (S11-14). */
export const WAIT_FOR_BURN = 'Wait for the burn to end';

/** Why the ship can't dock (or be armed to dock) with ref, or null; ref's existence included. */
function dockRefusal(world: World, shipId: ShipId, ref: ProxRef): string | null {
  const ship = world.ships[shipId];
  if (!ship) return `Unknown ship: ${shipId}`;
  if (!isAlive(ship)) return `${ship.name} is destroyed`;
  const reason = notFlyingReason(world, ship);
  if (reason) return reason.replace(/: undock to plan$/, ': undock first');
  if (isBurning(world, shipId)) return WAIT_FOR_BURN;
  if (ref.kind === 'ship') {
    const other = world.ships[ref.id];
    if (!other) return `Unknown ship: ${ref.id}`;
    if (!isAlive(other)) return `${other.name} is destroyed`;
    if (stackRoot(world, ref.id).id === stackRoot(world, shipId).id) {
      return `${other.name} is in ${ship.name}'s stack`;
    }
    if (isBurning(world, ref.id)) return WAIT_FOR_BURN;
    return null;
  }
  const body = world.system.bodies[ref.id];
  if (!body) return `Unknown body: ${ref.id}`;
  if (!isMinorBody(world.system, ref.id)) return `${body.name} is not a minor body`;
  return null;
}

/**
 * Docks the ship with `withRef` now (S9-1): its target, a ship (of another stack) or a minor
 * body, while the two are in rendezvous (S10-30: only target pairs are searched). The UI passes
 * the active ship.
 */
export function dockWith(world: World, shipId: ShipId, withRef: ProxRef): ActionResult {
  const error = dockRefusal(world, shipId, withRef);
  if (error) return fail(error);
  const now = world.clock.t;
  if (!isTargetObject(world, shipId, withRef)) {
    return fail(`${proxName(world, withRef)} is not ${world.ships[shipId]!.name}'s target`);
  }
  if (!rendezvousAt(world, { kind: 'ship', id: shipId }, withRef, now)) {
    return fail(
      `${world.ships[shipId]!.name} is not in rendezvous with ${proxName(world, withRef)}`,
    );
  }
  dock(world, shipId, withRef, now);
  return ok();
}

/**
 * Arms the ship to dock with its target at their next rendezvous, or disarms it (S9-6). Arming
 * needs a ship or minor-body target outside the ship's own stack.
 */
export function setDockArmed(world: World, shipId: ShipId, armed: boolean): ActionResult {
  const ship = world.ships[shipId];
  if (!ship) return fail(`Unknown ship: ${shipId}`);
  if (armed) {
    const target = ship.target;
    if (!target) return fail(`${ship.name} has no target`);
    if (target.kind === 'body' && !isMinorBody(world.system, target.id)) {
      const name = world.system.bodies[target.id]?.name ?? target.id;
      return fail(`${name} is not a ship or a minor body: it can't be docked with`);
    }
    const error = dockRefusal(world, shipId, target);
    if (error) return fail(error);
  }
  simSetDockArmed(world, shipId, armed);
  return ok();
}

/**
 * Undocks the ship now (S9-13, S9-14): a member leaves its stack, a root leaves its members, and
 * an anchored root takes its stack off the body. No impulse. The UI passes the active ship.
 */
export function undockShip(world: World, shipId: ShipId): ActionResult {
  const ship = world.ships[shipId];
  if (!ship) return fail(`Unknown ship: ${shipId}`);
  if (!isAlive(ship)) return fail(`${ship.name} is destroyed`);
  if (!isDocked(world, shipId)) return fail(`${ship.name} is not docked`);
  if (isBurning(world, shipId)) return fail(WAIT_FOR_BURN);
  undock(world, shipId, world.clock.t);
  return ok();
}

// ---- Planning tools (S7-11, S7-20 in planning/sprint-7.md) ---------------------------------

/**
 * Why the ship's target can't be planned for, or null (decision 33). In the milestone 1 sandbox
 * every orbit is known, so only a target that no longer exists is refused; milestone 2's
 * knowledge layer adds the orbit-uncertainty check here.
 */
function targetKnown(world: World, ship: Ship): string | null {
  return ship.target && targetName(world, ship.target) === null
    ? 'The target no longer exists'
    : null;
}

/** The rule checks applyTool makes, on a tool's nodes, without changing the world (S7-20). */
function toolRules(world: World, ship: Ship, nodes: readonly PlannedNode[]): string | null {
  if (ship.plan.length + nodes.length > MAX_NODES) {
    return `A plan may have at most ${MAX_NODES} nodes`;
  }
  const end = pathEnd(world, ship.id);
  for (const n of nodes) {
    const error = checkTime(world, ship, n.t) ?? checkDv(n.dv);
    if (error) return error;
    if (n === nodes[0] && (end.impact ? n.t >= end.t : n.t > end.t)) {
      return end.impact ? 'The ship impacts before then' : 'That is past the end of the trajectory';
    }
  }
  // The burns of the tool's nodes, as they would be added (S11-13).
  const added = nodes.map((n, i) => ({ id: `tool-${i}`, t: n.t, enabled: true, dv: { ...n.dv } }));
  return burnRefusal(
    world,
    ship.id,
    [...ship.plan, ...added],
    added.map((n) => n.id),
    false,
  );
}

/** The tool's result, with the rule checks of applyTool, without changing the world (S7-20). */
export function previewTool(world: World, shipId: ShipId, params: ToolParams): ToolResult {
  const ship = plannable(world, shipId);
  if (isFail(ship)) return ship;
  const known = NEEDS_TARGET[params.tool] ? targetKnown(world, ship) : null;
  if (known) return fail(known);
  const r = runTool(world, shipId, params);
  if (!r.ok) return r;
  const error = toolRules(world, ship, r.nodes);
  return error ? fail(error) : r;
}

/**
 * Reruns the tool against the current world and adds its nodes, all or none (S7-20). Returns the
 * new node IDs, in time order.
 */
export function applyTool(
  world: World,
  shipId: ShipId,
  params: ToolParams,
): ActionResult<NodeId[]> {
  const r = previewTool(world, shipId, params);
  if (!r.ok) return r;
  if (r.nodes.length === 0) return fail('Nothing to apply: pick a transfer first');
  const added: NodeId[] = [];
  for (const n of r.nodes) {
    const a = addNode(world, shipId, { t: n.t, dv: n.dv });
    if (!a.ok) {
      for (const id of added) deleteNode(world, shipId, id);
      return a;
    }
    added.push(a.value);
  }
  return { ok: true, value: added };
}
