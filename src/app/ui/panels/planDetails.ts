/**
 * The live feedback of a ship's plan (decision S4-17 in planning/archive/sprint-4.md): per node, the Δv,
 * propellant, burn duration (with the long-burn warning), over-budget flag and the resulting
 * orbit or encounter; and the plan's totals. Pure: computed from the world.
 */

import { resources, type ResourceId } from '../../../foundation/content/resources';
import {
  apoapsis,
  elementsFromState,
  period,
  periapsis,
} from '../../../foundation/orbital/elements';
import { eclipticToPlane, type LocalDv } from '../../../foundation/orbital/frames';
import { getBody } from '../../../model/system/body';
import { planBudget, type NodeId } from '../../../model/sim/maneuver';
import type { ShipId } from '../../../model/sim/ship';
import { stackExtraMass } from '../../../model/sim/stack';
import { massAt } from '../../../model/sim/burn';
import {
  afterBurnIndex,
  burnSegment,
  segmentStart,
  type Segment,
} from '../../../model/sim/trajectory';
import type { World } from '../../../model/sim/world';
import {
  AUTO_UNITS,
  formatCountdown,
  formatDistance,
  formatDuration,
  type UnitPrefs,
} from '../format';

/** A burn longer than this share of the pre-burn orbit's period is flagged (S4-17). */
export const LONG_BURN_FRACTION = 0.1;

export type NodeResult =
  | {
      kind: 'encounter';
      bodyName: string;
      periapsisAlt: number;
      /** s from now to the SOI entry. */
      in: number;
      impact: boolean;
    }
  | {
      kind: 'orbit';
      parentName: string;
      periapsisAlt: number;
      apoapsisAlt?: number;
      i: number;
      period?: number;
      escape: boolean;
    }
  | { kind: 'none' };

export interface NodeDetails {
  nodeId: NodeId;
  t: number;
  /** s from now. */
  countdown: number;
  reached: boolean;
  enabled: boolean;
  dv: LocalDv;
  dvRequested: number;
  dvApplied: number;
  overBudget: boolean;
  propellant: { resource: ResourceId; name: string; mass: number }[];
  burnDuration: number;
  longBurn: boolean;
  /** The pre-burn orbit's period, if it is closed. */
  prePeriod?: number;
  result: NodeResult;
}

export interface PlanDetails {
  nodes: NodeDetails[];
  dvPlanned: number;
  dvAvailable: number;
  dvLeft: number;
  overBudget: boolean;
}

/** Elements of a segment's start, with i measured from the parent's equator if it has one. */
function segmentElements(world: World, seg: Segment) {
  const parent = getBody(world.system, seg.parentId);
  const pole = parent.rotation?.pole;
  const s = segmentStart(seg);
  const el = elementsFromState(
    parent.mu,
    pole ? { r: eclipticToPlane(pole, s.r), v: eclipticToPlane(pole, s.v) } : s,
  );
  return { parent, el };
}

/**
 * The result of the burn whose last segment is i: the next encounter before the next burn, or the
 * orbit.
 */
export function resultAfter(
  world: World,
  segments: readonly Segment[],
  i: number,
  t: number,
): NodeResult {
  for (let j = i + 1; j < segments.length; j++) {
    const seg = segments[j]!;
    if (seg.endEvent === 'soi-enter') {
      const entered = segments[j + 1];
      if (!entered) break;
      const { parent, el } = segmentElements(world, entered);
      return {
        kind: 'encounter',
        bodyName: parent.name,
        periapsisAlt: periapsis(el) - parent.radius,
        in: seg.tEnd - t,
        impact: entered.endEvent === 'impact',
      };
    }
    if (seg.endEvent === 'thrust-start' || seg.endEvent === 'soi-exit') break;
  }
  const next = segments[i + 1];
  if (!next) return { kind: 'none' };
  const { parent, el } = segmentElements(world, next);
  const escape = el.e >= 1;
  return {
    kind: 'orbit',
    parentName: parent.name,
    periapsisAlt: periapsis(el) - parent.radius,
    ...(escape ? {} : { apoapsisAlt: apoapsis(el) - parent.radius, period: period(parent.mu, el) }),
    i: el.i,
    escape,
  };
}

export function planDetails(world: World, shipId: ShipId, t: number): PlanDetails {
  const ship = world.ships[shipId];
  const traj = world.derived.trajectories[shipId];
  if (!ship || !traj) throw new Error(`Unknown ship: ${shipId}`);
  const budget = planBudget(ship, traj, stackExtraMass(world, shipId));
  const segments = traj.segments;
  const nodes = ship.plan.map((node, k): NodeDetails => {
    const b = budget.nodes[k]!;
    // The conic the burn starts from, and the burn's last segment.
    const pre = segments.findIndex((s) => s.kind === 'conic' && s.endNodeId === node.id);
    const i = afterBurnIndex(segments, node.id) - 1;
    let prePeriod: number | undefined;
    if (pre >= 0) {
      const { parent, el } = segmentElements(world, segments[pre]!);
      const P = period(parent.mu, el);
      if (Number.isFinite(P)) prePeriod = P;
    }
    return {
      nodeId: node.id,
      t: node.t,
      countdown: node.t - t,
      reached: b.reached,
      enabled: node.enabled,
      dv: node.dv,
      dvRequested: b.dvRequested,
      dvApplied: b.dvApplied,
      overBudget: b.overBudget,
      propellant: (Object.entries(b.propellantUsed) as [ResourceId, number][]).map(
        ([resource, mass]) => ({ resource, name: resources[resource].name, mass }),
      ),
      burnDuration: b.burnDuration,
      longBurn: prePeriod !== undefined && b.burnDuration > LONG_BURN_FRACTION * prePeriod,
      ...(prePeriod !== undefined ? { prePeriod } : {}),
      result: i >= 0 && node.enabled ? resultAfter(world, segments, i, t) : { kind: 'none' },
    };
  });
  return {
    nodes,
    dvPlanned: budget.dvPlanned,
    dvAvailable: budget.dvAvailable,
    dvLeft: budget.dvLeft,
    overBudget: budget.dvLeft < 0,
  };
}

/** Why a burn starts late (S11-11): it overlaps the previous burn, or its start has passed. */
export type LateReason = 'overlap' | 'passed';

/** A node's burn for the node editor's Burn section (S11-25). */
export interface BurnDetails {
  /** The burn on the trajectory, s; for a running burn, its frozen window. */
  tStart: number;
  tEnd: number;
  duration: number;
  /** S11-11: null when the burn starts where its node puts it. */
  late: LateReason | null;
  /** The engines are lit on this node's burn now (`ship.burn`), S11-14. */
  running: boolean;
  /**
   * At the time asked, inside the burn: the share of its duration done, and the Δv still to come
   * (km/s, along the burn's mass law).
   */
  progress: { fraction: number; dvLeft: number } | null;
}

/**
 * The node's burn at t (now or a preview time), from the trajectory's thrust segments; null when
 * the node has no burn on it (disabled, zero or not reached).
 */
export function burnDetails(
  world: World,
  shipId: ShipId,
  nodeId: NodeId,
  t: number,
): BurnDetails | null {
  const ship = world.ships[shipId];
  const segments = world.derived.trajectories[shipId]?.segments ?? [];
  const first = burnSegment(segments, nodeId);
  if (!ship || !first) return null;
  const { burnStart: tStart, burnEnd: tEnd } = first;
  const duration = tEnd - tStart;
  let late: LateReason | null = null;
  if (first.late) {
    // A late burn starts at the previous burn's end, or at the trajectory's start (S11-11).
    const overlaps = segments.some(
      (s) =>
        s.kind === 'thrust' &&
        s.nodeId !== nodeId &&
        s.endEvent === 'thrust-end' &&
        s.tEnd === tStart,
    );
    late = overlaps ? 'overlap' : 'passed';
  }
  let progress: BurnDetails['progress'] = null;
  if (duration > 0 && t >= tStart && t < tEnd) {
    // ve = F/ṁ; Δv left = ve·ln(m(t)/m(tEnd)).
    const ve = first.mdot > 0 ? first.thrust / (first.mdot * 1000) : 0;
    const m = massAt(first, t);
    const mEnd = massAt(first, tEnd);
    progress = {
      fraction: (t - tStart) / duration,
      dvLeft: mEnd > 0 && m > mEnd ? ve * Math.log(m / mEnd) : 0,
    };
  }
  return { tStart, tEnd, duration, late, running: ship.burn?.nodeId === nodeId, progress };
}

/** `in 12 min 3 s`, `4 min 10 s ago`: a time from the inspector's (S11-25). */
export const relativeText = (dt: number) =>
  dt >= 0 ? `in ${formatDuration(dt)}` : `${formatDuration(-dt)} ago`;

/** "Starts late: overlaps the previous burn", "Starts late: the start has passed" (S11-11). */
export function lateText(reason: LateReason): string {
  return reason === 'overlap'
    ? 'Starts late: overlaps the previous burn'
    : 'Starts late: the start has passed';
}

/** `Moon encounter, Pe 230 km, in 3 d 4 h`; `Moon impact in 3 d 4 h`; `Earth orbit, Pe …`. */
export function resultText(r: NodeResult, u: UnitPrefs = AUTO_UNITS): string {
  switch (r.kind) {
    case 'encounter':
      return r.impact
        ? `${r.bodyName} impact in ${formatCountdown(r.in)}`
        : `${r.bodyName} encounter, Pe ${formatDistance(r.periapsisAlt, u)}, in ${formatCountdown(r.in)}`;
    case 'orbit':
      return r.escape
        ? `${r.parentName} escape, Pe ${formatDistance(r.periapsisAlt, u)}`
        : `${r.parentName} orbit, Pe ${formatDistance(r.periapsisAlt, u)}, Ap ${formatDistance(
            r.apoapsisAlt ?? 0,
            u,
          )}, period ${formatDuration(r.period ?? 0)}`;
    case 'none':
      return 'No result: the node is disabled or not reached';
  }
}
