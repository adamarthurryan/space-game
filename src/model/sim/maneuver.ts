/**
 * Maneuver nodes (decisions S4-1 to S4-6 in planning/archive/sprint-4.md): a Δv at a set time, in the
 * local orbital frame of the coasting state there, flown as a finite burn that has delivered half
 * its Δv at that time (S11-1 to S11-3 in planning/archive/sprint-11.md). A ship's plan is a list of nodes sorted by time. The
 * trajectory flies the enabled nodes it reaches, spending the ship's Δv node by node (a node
 * asking for more than is left gets what's left); `planBudget` gives the masses, propellant,
 * burn durations and burn windows of that spend, and `burnPropellant` deducts it at execution.
 */

import { registry as contentRegistry, type Registry } from '../../foundation/content/registry';
import type { ResourceId } from '../../foundation/content/resources';
import { G0 } from '../../foundation/math/units';
import type { Vec3 } from '../../foundation/math/vec3';
import type { StateVector } from '../../foundation/orbital/elements';
import {
  dvToVector,
  localOrbitalBasis,
  type LocalDv,
  type OrbitalBasis,
} from '../../foundation/orbital/frames';
import { bodyPole, getBody, type BodyId, type BodySystem } from '../system/body';
import { rocketDv, shipStats, type Ship } from './ship';
import type { ThrustSegment, Trajectory } from './trajectory';

export type { LocalDv };
export type NodeId = string;

export interface ManeuverNode {
  id: NodeId;
  t: number;
  enabled: boolean;
  /** km/s, local orbital frame (S4-2): the burn's Δv (S11-19). */
  dv: LocalDv;
}

/** At most this many nodes per ship (S4-1). */
export const MAX_NODES = 16;
/** A node must be at least this long after now, s (S4-18). */
export const MIN_NODE_LEAD = 1;

export const dvMagnitude = (dv: LocalDv): number => Math.hypot(dv.prograde, dv.normal, dv.radial);

const Z: Vec3 = { x: 0, y: 0, z: 1 };

/** The pole used for the frame of a radial state: the parent's, or the ecliptic's. */
export function fallbackPole(sys: BodySystem, parentId: BodyId): Vec3 {
  return bodyPole(getBody(sys, parentId)) ?? Z;
}

/** The local orbital frame of a pre-burn state relative to `parentId` (S4-2). */
export function nodeBasis(
  sys: BodySystem,
  parentId: BodyId,
  pre: StateVector,
  out?: OrbitalBasis,
): OrbitalBasis {
  return localOrbitalBasis(pre, fallbackPole(sys, parentId), out);
}

/** The Δv vector of a node, scaled to magnitude `dvApplied` (zero for a zero node). */
export function nodeDvVector(
  sys: BodySystem,
  parentId: BodyId,
  pre: StateVector,
  dv: LocalDv,
  dvApplied: number,
  out: Vec3 = { x: 0, y: 0, z: 0 },
): Vec3 {
  dvToVector(nodeBasis(sys, parentId, pre), dv, out);
  const m = dvMagnitude(dv);
  const k = m > 0 ? dvApplied / m : 0;
  // + 0 turns −0 into 0, so the segment survives a JSON round trip unchanged.
  out.x = out.x * k + 0;
  out.y = out.y * k + 0;
  out.z = out.z * k + 0;
  return out;
}

/** The post-burn state: Δv along the node's direction, with magnitude `dvApplied`. */
export function applyNode(
  sys: BodySystem,
  parentId: BodyId,
  pre: StateVector,
  node: ManeuverNode,
  dvApplied: number,
  out: StateVector = { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } },
): StateVector {
  const d = nodeDvVector(sys, parentId, pre, node.dv, dvApplied);
  out.r = { ...pre.r };
  out.v = { x: pre.v.x + d.x, y: pre.v.y + d.y, z: pre.v.z + d.z };
  return out;
}

export interface NodeBudget {
  nodeId: NodeId;
  /** On the trajectory: enabled and applied, or disabled but within it. */
  reached: boolean;
  /** km/s */
  dvRequested: number;
  /**
   * km/s; less than requested when over budget, 0 if disabled or not reached. For a running burn,
   * the Δv still to come (its propellant and duration are what is left of it too).
   */
  dvApplied: number;
  overBudget: boolean;
  /** kg */
  massBefore: number;
  propellantUsed: Partial<Record<ResourceId, number>>;
  /** s, at full combined thrust (S4-6). */
  burnDuration: number;
  /** The burn on the trajectory (S11-2, S11-11); null when disabled, zero or not reached. */
  burn: { tStart: number; tEnd: number; late: boolean } | null;
  /** The trajectory starts inside this node's burn. */
  running: boolean;
}

export interface PlanBudget {
  nodes: NodeBudget[];
  /** Σ requested Δv of the enabled, reached nodes (a running burn's Δv left), km/s. */
  dvPlanned: number;
  /** The ship's Δv now, km/s. */
  dvAvailable: number;
  /** dvAvailable − dvPlanned; negative when over budget. */
  dvLeft: number;
}

/** Exhaust velocity Isp·g0, km/s. */
const exhaust = (isp: number) => isp * G0;

/**
 * The ship's stats with `extraMass` kg more on board (the rest of its stack, S9-12 in
 * planning/archive/sprint-9.md): the same engines and propellant, wetMass and Δv at the total mass.
 */
function statsWith(ship: Ship, extraMass: number, reg: Registry) {
  const stats = shipStats(ship, reg);
  if (!(extraMass > 0)) return stats;
  const wetMass = stats.wetMass + extraMass;
  return { ...stats, wetMass, dv: rocketDv(stats.isp, wetMass, stats.usablePropellant) };
}

/**
 * Per-node budget along the plan, from the ship's stats and the trajectory's dvApplied (S4-4).
 * `extraMass` (kg) is the rest of the ship's stack (`stackExtraMass`, S9-12): masses include it.
 */
export function planBudget(
  ship: Ship,
  traj: Trajectory,
  extraMass = 0,
  reg: Registry = contentRegistry,
): PlanBudget {
  const stats = statsWith(ship, extraMass, reg);
  const ve = exhaust(stats.isp);
  // Mass flow at full thrust, kg/s: N / (s · m/s²).
  const mdot = stats.thrust > 0 ? stats.thrust / (stats.isp * G0 * 1000) : 0;
  // Each burn's first thrust segment.
  const burns = new Map<NodeId, ThrustSegment>();
  for (const seg of traj.segments) {
    if (seg.kind === 'thrust' && !burns.has(seg.nodeId)) burns.set(seg.nodeId, seg);
  }
  const first = traj.segments[0];
  const runningId = first?.kind === 'thrust' ? first.nodeId : null;
  const last = traj.segments[traj.segments.length - 1];
  const tEnd = last ? last.tEnd : -Infinity;

  let mass = stats.wetMass;
  let dvPlanned = 0;
  const nodes: NodeBudget[] = ship.plan.map((node) => {
    const dvRequested = dvMagnitude(node.dv);
    const seg = node.enabled ? burns.get(node.id) : undefined;
    const a = seg?.dvApplied;
    // A node with no burn (zero, or no Δv left) is reached if the trajectory gets to its time.
    const reached = a !== undefined || node.t <= tEnd;
    const running = seg !== undefined && seg.nodeId === runningId;
    // A running burn spends only what is left of it: the stock is the stock now (S11-6).
    const left = running ? Math.max(0, seg.mdot * (seg.burnEnd - seg.tStart)) : 0;
    const dvLeft = running && left > 0 && left < mass ? ve * Math.log(mass / (mass - left)) : 0;
    const dvApplied = node.enabled ? (running ? dvLeft : (a ?? 0)) : 0;
    const massBefore = mass;
    const used: Partial<Record<ResourceId, number>> = {};
    let dm = 0;
    if (dvApplied > 0 && ve > 0) {
      dm = running ? left : mass * -Math.expm1(-dvApplied / ve);
      mass -= dm;
      for (const [r, f] of Object.entries(stats.mixture) as [ResourceId, number][]) {
        if (f > 0) used[r] = dm * f;
      }
    }
    if (node.enabled && reached) dvPlanned += running ? dvApplied : dvRequested;
    return {
      nodeId: node.id,
      reached,
      dvRequested,
      dvApplied,
      overBudget: node.enabled && reached && !running && dvApplied < dvRequested * (1 - 1e-12),
      massBefore,
      propellantUsed: used,
      burnDuration: mdot > 0 ? dm / mdot : 0,
      burn: seg ? { tStart: seg.burnStart, tEnd: seg.burnEnd, late: seg.late === true } : null,
      running,
    };
  });
  return { nodes, dvPlanned, dvAvailable: stats.dv, dvLeft: stats.dv - dvPlanned };
}

/**
 * Deducts the propellant for `dv` (km/s) from the ship's tanks at the engines' mixture (S4-6),
 * never more than is usable, burning at the ship's mass plus `extraMass` kg (its stack, S9-12).
 * Returns the kg used per resource.
 */
export function burnPropellant(
  ship: Ship,
  dv: number,
  extraMass = 0,
  reg: Registry = contentRegistry,
): Partial<Record<ResourceId, number>> {
  const stats = statsWith(ship, extraMass, reg);
  const used: Partial<Record<ResourceId, number>> = {};
  if (!(dv > 0) || !(stats.isp > 0)) return used;
  const dm = Math.min(
    stats.wetMass * -Math.expm1(-dv / exhaust(stats.isp)),
    stats.usablePropellant,
  );
  for (const [r, f] of Object.entries(stats.mixture) as [ResourceId, number][]) {
    if (!(f > 0)) continue;
    const before = ship.propellant[r] ?? 0;
    let left = before - dm * f;
    // Rounding at the end of the limiting tank: an empty tank reads 0, not −1e-10.
    if (left < 1e-9 * Math.max(1, before)) left = 0;
    used[r] = before - left;
    ship.propellant[r] = left;
  }
  return used;
}

export interface BudgetAt {
  /** kg per resource left after the nodes passed. */
  propellant: Partial<Record<ResourceId, number>>;
  /** kg, with the budget's extraMass. */
  mass: number;
  /** km/s: the ship's Δv after those nodes. */
  dv: number;
  /** The plan's nodes whose burns have ended by then. */
  nodesPassed: number;
}

/**
 * The ship's propellant, mass and Δv at tAt (S7-9 in planning/archive/sprint-7.md), from the plan budget's
 * spend, for the inspector in preview: the burns ended by then, and the part of a burn under way
 * then (S11-25 in planning/archive/sprint-11.md).
 * `extraMass` is the rest of the stack, as given to `planBudget`.
 */
export function budgetAt(
  ship: Ship,
  budget: PlanBudget,
  tAt: number,
  extraMass = 0,
  reg: Registry = contentRegistry,
): BudgetAt {
  const propellant = { ...ship.propellant };
  let nodesPassed = 0;
  ship.plan.forEach((node, i) => {
    const b = budget.nodes[i];
    if (!b || !(b.dvApplied > 0)) return;
    // The share of the burn's spend by tAt (S11-25): mass is linear in time at full thrust, so
    // the spend is too. A running burn's spend is what is left of it, from tEnd − its duration.
    let f = 1;
    if (b.burn && b.burnDuration > 0) {
      const from = b.burn.tEnd - b.burnDuration;
      f = Math.min(Math.max((tAt - from) / b.burnDuration, 0), 1);
    } else if (node.t > tAt) f = 0;
    if (!(f > 0)) return;
    if (f === 1) nodesPassed++;
    for (const [r, kg] of Object.entries(b.propellantUsed) as [ResourceId, number][]) {
      propellant[r] = Math.max(0, (propellant[r] ?? 0) - kg * f);
    }
  });
  const stats = statsWith({ ...ship, propellant }, extraMass, reg);
  return { propellant, mass: stats.wetMass, dv: stats.dv, nodesPassed };
}
