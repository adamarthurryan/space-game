/**
 * Shared set-up for the planning tests (sprint 7): ships on the circular test system, and the
 * orbit after a tool's nodes. Test-only.
 */

import { registry } from '../content/registry';
import { vec3 } from '../math/vec3';
import { elementsFromState, type ConicElements } from '../orbital/elements';
import { createShip, type OrbitState } from '../sim/ship';
import { circularSystem, MU_PLANET, PLANET_RADIUS } from '../sim/testSystem';
import type { Segment } from '../sim/trajectory';
import { addShip, createWorld, refreshShip, type World } from '../sim/world';
import type { ToolResult } from './types';

/** A circular orbit around the planet at altitude alt, inclined by inc about +x. */
export function circular(
  alt: number,
  inc = 0,
  parentId = 'planet',
  mu = MU_PLANET,
  R = PLANET_RADIUS,
): OrbitState {
  const r = R + alt;
  const v = Math.sqrt(mu / r);
  return { parentId, t: 0, r: vec3(r, 0, 0), v: vec3(0, v * Math.cos(inc), v * Math.sin(inc)) };
}

export function planningWorld(orbits: OrbitState[], moonPhase = 0, outerPhase = 0): World {
  const w = createWorld(circularSystem(moonPhase, outerPhase), 0);
  for (const o of orbits) {
    const seq = w.nextShipSeq;
    const ship = createShip(`ship-${seq}`, seq, `S${seq}`, registry.designs[0]!, o);
    addShip(w, ship);
  }
  return w;
}

/** Adds the result's nodes to the ship's plan (with test IDs) and returns the new trajectory. */
export function applyResult(w: World, shipId: string, r: ToolResult): Segment[] {
  if (!r.ok) throw new Error(r.error);
  const ship = w.ships[shipId]!;
  r.nodes.forEach((n, i) => {
    ship.plan.push({
      id: `t-${ship.plan.length}-${i}`,
      t: n.t,
      dv: n.dv,
      enabled: true,
      execution: 'impulsive',
    });
  });
  ship.plan.sort((a, b) => a.t - b.t);
  refreshShip(w, shipId);
  return w.derived.trajectories[shipId]!.segments;
}

/** The elements of the segment after the k-th maneuver. */
export function orbitAfter(
  w: World,
  segments: Segment[],
  k = 0,
): ConicElements & { parentId: string } {
  const ends = segments.map((s, i) => (s.endEvent === 'maneuver' ? i : -1)).filter((i) => i >= 0);
  const seg = segments[ends[k]! + 1]!;
  const mu = w.system.bodies[seg.parentId]!.mu;
  return { ...elementsFromState(mu, { r: seg.r0, v: seg.v0 }), parentId: seg.parentId };
}

export const dvOf = (r: ToolResult, k = 0): number => {
  if (!r.ok) throw new Error(r.error);
  const d = r.nodes[k]!.dv;
  return Math.hypot(d.prograde, d.normal, d.radial);
};
