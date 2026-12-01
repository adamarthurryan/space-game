/**
 * Derived values for the ship inspector and the Fleets list (decision S3-21 in
 * planning/sprint-3.md). Pure, so it's tested in the node environment.
 */

import { registry } from '../../content/registry';
import { resources, type ResourceId } from '../../content/resources';
import { norm } from '../../math/vec3';
import {
  apoapsis,
  elementsFromState,
  periapsis,
  period,
  type StateVector,
} from '../../orbital/elements';
import { eclipticToPlane } from '../../orbital/frames';
import { getBody, type BodyId } from '../../sim/body';
import { budgetAt, planBudget } from '../../sim/maneuver';
import {
  shipStateAt,
  shipStats,
  type ShipId,
  type ShipStats,
  type ShipStatus,
} from '../../sim/ship';
import { isAlive, isFlying, stackExtraMass } from '../../sim/stack';
import { assertNever, type SegmentEnd } from '../../sim/trajectory';
import { AUTO_UNITS, formatSpeed, type UnitPrefs } from '../format';
import { shipPointAt, type World } from '../../sim/world';

export interface ShipDetails {
  name: string;
  designName: string;
  status: ShipStatus;
  destroyed?: { t: number; bodyName: string };
  stats: ShipStats;
  propellant: { resource: ResourceId; name: string; mass: number; capacity: number }[];
  orbit?: {
    parentId: BodyId;
    /** Distances from the parent's centre, km. */
    periapsis: number;
    apoapsis?: number;
    e: number;
    /** From the parent's equator if it has a pole, else from the ecliptic. */
    i: number;
    inclinationPlane: 'equator' | 'ecliptic';
    period?: number;
    escape: boolean;
    /** Current distance from the parent and speed relative to it. */
    distance: number;
    speed: number;
  };
  /**
   * At a preview time (S7-9 in planning/sprint-7.md): the ship impacts before then, or its
   * trajectory doesn't reach then. Either way there is no orbit.
   */
  impactedBy?: { t: number; bodyName: string };
  notPredicted?: boolean;
  /** Upcoming events from the trajectory, excluding the horizon. */
  events: { kind: SegmentEnd; targetName?: string; t: number; dv?: number }[];
}

/** Tank capacity per resource for the ship's modules. */
function capacities(moduleIds: { moduleId: string; count: number }[]) {
  const out: Partial<Record<ResourceId, number>> = {};
  for (const inst of moduleIds) {
    const m = registry.byId(inst.moduleId);
    if (m?.category === 'tank') out[m.resource] = (out[m.resource] ?? 0) + m.capacity * inst.count;
  }
  return out;
}

/**
 * The ship's details at t: now, or a preview time (S7-9), when the orbit and SOI come from the
 * trajectory, and the propellant, mass and Δv are those left after the nodes executed by then.
 */
export function shipDetails(world: World, id: ShipId, t: number): ShipDetails {
  const ship = world.ships[id];
  if (!ship) throw new Error(`Unknown ship: ${id}`);
  const { system } = world;
  const traj = world.derived.trajectories[id];
  const future = t > world.clock.t && isFlying(ship) && traj !== undefined;
  const extra = stackExtraMass(world, id);
  const tanks = future
    ? budgetAt(ship, planBudget(ship, traj, extra), t, extra).propellant
    : ship.propellant;
  const caps = capacities(ship.modules);
  const propellant = (Object.keys(caps) as ResourceId[]).map((r) => ({
    resource: r,
    name: resources[r].name,
    mass: tanks[r] ?? 0,
    capacity: caps[r] ?? 0,
  }));

  const d: ShipDetails = {
    name: ship.name,
    designName: registry.design(ship.designId)?.name ?? ship.designId,
    status: ship.status,
    stats: shipStats(future ? { ...ship, propellant: tanks } : ship),
    propellant,
    events: [],
  };
  if (ship.destroyedAt) {
    d.destroyed = {
      t: ship.destroyedAt.t,
      bodyName: getBody(system, ship.destroyedAt.bodyId).name,
    };
  }
  if (!isAlive(ship)) return d;

  let parentId = ship.orbit.parentId;
  let s: StateVector;
  if (!isFlying(ship)) {
    // A docked member or an anchored root: the stack's point (S9-15 in planning/sprint-9.md).
    const point = shipPointAt(world, id, t);
    if (!point) {
      d.notPredicted = true;
      return d;
    }
    parentId = point.parentId;
    s = point.state;
  } else if (future) {
    const point = shipPointAt(world, id, t);
    const last = traj.segments.at(-1);
    if (!point) {
      if (last?.endEvent === 'impact' && t > last.tEnd) {
        d.impactedBy = {
          t: last.tEnd,
          bodyName: getBody(system, last.endTargetId ?? last.parentId).name,
        };
      } else d.notPredicted = true;
      return d;
    }
    parentId = point.parentId;
    s = point.state;
  } else s = shipStateAt(system, ship, t);
  const parent = getBody(system, parentId);
  const pole = parent.rotation?.pole;
  const el = elementsFromState(
    parent.mu,
    pole ? { r: eclipticToPlane(pole, s.r), v: eclipticToPlane(pole, s.v) } : s,
  );
  const escape = el.e >= 1;
  d.orbit = {
    parentId: parent.id,
    periapsis: periapsis(el),
    e: el.e,
    i: el.i,
    inclinationPlane: pole ? 'equator' : 'ecliptic',
    escape,
    distance: norm(s.r),
    speed: norm(s.v),
  };
  if (!escape) {
    d.orbit.apoapsis = apoapsis(el);
    d.orbit.period = period(parent.mu, el);
  }

  const segs = world.derived.trajectories[id]?.segments ?? [];
  segs.forEach((seg, i) => {
    // A burn is listed once, at its start.
    if (seg.endEvent === 'horizon' || seg.endEvent === 'thrust-end' || seg.tEnd < t) return;
    const e: ShipDetails['events'][number] = { kind: seg.endEvent, t: seg.tEnd };
    if (seg.endTargetId) e.targetName = getBody(system, seg.endTargetId).name;
    if (seg.endEvent === 'thrust-start') {
      const burn = segs[i + 1];
      e.dv = burn?.kind === 'thrust' ? burn.dvApplied : 0;
    }
    d.events.push(e);
  });
  return d;
}

/** One line for an event: `Moon SOI`, `Sun SOI`, `Impact (Earth)`, `Burn 3.1 km/s`. */
export function eventLabel(e: { kind: SegmentEnd; targetName?: string; dv?: number }): string {
  return eventLabelIn(AUTO_UNITS)(e);
}

/** eventLabel in the given units (S10-23). */
export const eventLabelIn =
  (u: UnitPrefs) =>
  (e: { kind: SegmentEnd; targetName?: string; dv?: number }): string => {
    switch (e.kind) {
      case 'impact':
        return `Impact (${e.targetName ?? '?'})`;
      case 'thrust-start':
        return `Burn ${formatSpeed(e.dv ?? 0, u)}`;
      case 'thrust-end':
        return 'Burn end';
      case 'soi-enter':
      case 'soi-exit':
      case 'horizon':
        return `${e.targetName ?? '?'} SOI`;
      default:
        return assertNever(e.kind);
    }
  };
