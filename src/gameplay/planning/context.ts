/**
 * What every tool needs at its burn (decisions S7-12 and S7-14 in planning/archive/sprint-7.md): the
 * ship's path after the plan, the burn time on it, the pre-burn state, and the parent's μ,
 * radius, SOI and equator pole.
 */

import { cross, norm, type Vec3 } from '../../foundation/math/vec3';
import type { StateVector } from '../../foundation/orbital/elements';
import type { Body, BodyId } from '../../model/system/body';
import type { ManeuverNode } from '../../model/sim/maneuver';
import type { ShipId } from '../../model/sim/ship';
import { notFlyingReason, stackPropulsion, stackStats } from '../../model/sim/stack';
import { afterBurnIndex, computeTrajectory, type Segment } from '../../model/sim/trajectory';
import type { TargetRef } from '../../model/sim/target';
import type { World } from '../../model/sim/world';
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
  const notFlying = notFlyingReason(world, ship);
  if (notFlying !== null) return { error: notFlying };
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
 * computes it, without touching the world. The extra nodes are impulsive (what the tools solve
 * on), or finite burns with `finite` (S11-20).
 */
export function pathWith(
  world: World,
  shipId: ShipId,
  extra: readonly PlannedNode[],
  opts: { finite?: boolean } = {},
): Segment[] {
  const ship = world.ships[shipId]!;
  const plan: ManeuverNode[] = [
    ...ship.plan,
    ...extra.map((n, i) => ({
      id: draftNodeId(i),
      t: n.t,
      dv: { ...n.dv },
      enabled: true,
    })),
  ].sort((a, b) => a.t - b.t);
  // The ship's own nodes are finite burns; the tool's are impulsive while it solves (S11-20),
  // and finite once corrected (`finite`: the draft drawn and applied).
  return computeTrajectory(world.system, ship.orbit, {
    plan,
    dvAvailable: stackStats(world, shipId).dv,
    propulsion: stackPropulsion(world, shipId),
    burn: ship.burn,
    ...(opts.finite ? {} : { impulsive: new Set(extra.map((_, i) => draftNodeId(i))) }),
  });
}

/** The index of the first segment after the draft node `nodeId`'s burn (0 if not flown). */
export const afterNode = (segments: readonly Segment[], nodeId: string): number =>
  afterBurnIndex(segments, nodeId);

/** The segment inside the target's SOI after the departure node, or null. */
export function encounterSegment(path: readonly Segment[], targetId: BodyId): Segment | null {
  const from = afterNode(path, draftNodeId(0));
  for (let i = from; i < path.length - 1; i++) {
    const s = path[i]!;
    if (s.endEvent === 'soi-enter' && s.endTargetId === targetId) return path[i + 1]!;
  }
  return null;
}

/** Whether a target is a body with an SOI, so the arrival is aimed and captured into orbit. */
export function hasSoi(world: World, ref: TargetRef): boolean {
  if (ref.kind !== 'body') return false;
  const b = world.system.bodies[ref.id];
  return !!b && b.major && b.parentId !== null;
}

/**
 * A secant search on k for f(k) = 0 from k0, at most `passes` steps, stopping below tol; the best
 * k found (the one with the smallest |f|), or k0 if f is undefined there.
 */
export function secant(
  f: (k: number) => number,
  k0: number,
  step: number,
  passes: number,
  tol: number,
): number {
  let a = k0;
  let fa = f(a);
  if (!Number.isFinite(fa)) return k0;
  let best = { k: a, f: Math.abs(fa) };
  let b = a + step;
  let fb = f(b);
  for (let pass = 0; pass < passes && Number.isFinite(fb); pass++) {
    if (Math.abs(fb) < best.f) best = { k: b, f: Math.abs(fb) };
    if (Math.abs(fb) < tol || fb === fa) break;
    const c = b - (fb * (b - a)) / (fb - fa);
    if (!Number.isFinite(c)) break;
    [a, fa, b, fb] = [b, fb, c, f(c)];
  }
  if (Number.isFinite(fb) && Math.abs(fb) < best.f) best = { k: b, f: Math.abs(fb) };
  return best.k;
}
