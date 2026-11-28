/**
 * What every tool needs at its burn (decisions S7-12 and S7-14 in planning/sprint-7.md): the
 * ship's path after the plan, the burn time on it, the pre-burn state, and the parent's μ,
 * radius, SOI and equator pole.
 */

import { cross, norm, type Vec3 } from '../math/vec3';
import type { StateVector } from '../orbital/elements';
import type { Body, BodyId } from '../sim/body';
import type { ManeuverNode } from '../sim/maneuver';
import { shipStats, type ShipId } from '../sim/ship';
import { computeTrajectory, type Segment } from '../sim/trajectory';
import type { World } from '../sim/world';
import { burnTime, nodePole, planStart, stateOnPath, type PlanStart } from './path';
import type { PlannedNode, When } from './types';
import { unit } from './burn';

export interface BurnContext {
  start: PlanStart;
  t: number;
  parentId: BodyId;
  parent: Body;
  mu: number;
  /** The pre-burn state, in the parent's frame. */
  pre: StateVector;
  /** |r| at the burn, km. */
  r: number;
  /** The unit orbit normal of the pre-burn state. */
  hHat: Vec3;
  /** The parent's equator pole (or the ecliptic's), for inclination and AN/DN (S7-14). */
  pole: Vec3;
}

/** The ship's path after its plan, or an error for a ship that can't plan. */
export function shipStart(world: World, shipId: ShipId): PlanStart | { error: string } {
  const ship = world.ships[shipId];
  if (!ship) return { error: `Unknown ship: ${shipId}` };
  if (ship.status !== 'coasting') return { error: `${ship.name} is destroyed` };
  const start = planStart(world, shipId);
  if (start.segments.length === 0) return { error: `${ship.name} has no trajectory` };
  return start;
}

/** The burn context at time t on the start's path, or an error. */
export function contextAt(
  world: World,
  start: PlanStart,
  t: number,
): BurnContext | { error: string } {
  const at = stateOnPath(world, start.segments, t);
  if (!at) return { error: 'That is past the end of the prediction' };
  const parent = world.system.bodies[at.parentId]!;
  const h = cross(at.state.r, at.state.v);
  if (!(norm(h) > 0)) return { error: 'The orbit is radial there' };
  return {
    start,
    t,
    parentId: at.parentId,
    parent,
    mu: parent.mu,
    pre: at.state,
    r: norm(at.state.r),
    hHat: unit(h),
    pole: nodePole(world, at.parentId),
  };
}

/** The burn context for a When (S7-17), or an error. */
export function burnContext(
  world: World,
  shipId: ShipId,
  when: When,
): BurnContext | { error: string } {
  const start = shipStart(world, shipId);
  if ('error' in start) return start;
  const b = burnTime(world, start, when);
  if ('error' in b) return b;
  return contextAt(world, start, b.t);
}

export const isError = <T extends object>(x: T | { error: string }): x is { error: string } =>
  'error' in x;

/** Draft node IDs: the tools' nodes before `game/actions.ts` gives them real ones (S7-19). */
export const draftNodeId = (i: number): string => `draft-${i}`;

/**
 * The ship's trajectory through its plan and extra planned nodes (S7-16, S7-19), as the cache
 * computes it, without touching the world.
 */
export function pathWith(world: World, shipId: ShipId, extra: readonly PlannedNode[]): Segment[] {
  const ship = world.ships[shipId]!;
  const plan: ManeuverNode[] = [
    ...ship.plan,
    ...extra.map((n, i) => ({
      id: draftNodeId(i),
      t: n.t,
      dv: { ...n.dv },
      enabled: true,
      execution: 'impulsive' as const,
    })),
  ].sort((a, b) => a.t - b.t);
  return computeTrajectory(world.system, ship.orbit, { plan, dvAvailable: shipStats(ship).dv });
}
