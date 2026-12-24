/**
 * Shared set-up for the alarm tests (sprint 6): ships on the synthetic system, and a run of the
 * clock until the warp drops to ×1. Test-only.
 */

import { registry } from '../../foundation/content/registry';
import { propagate } from '../../foundation/orbital/propagate';
import { timeToRadius } from '../../foundation/orbital/soi';
import { vec3 } from '../../foundation/math/vec3';
import { registerAlarmHandlers } from './alarms';
import { createEventRegistry, registerProximityHandlers, registerShipHandlers } from './events';
import type { ManeuverNode } from './maneuver';
import { createShip, type OrbitState } from './ship';
import { buildBodySystem, type BodyInput } from '../system/body';
import { MOON_A, MU_PLANET, moonMeanMotion, syntheticSystem } from '../system/testSystem';
import { burnSegment } from './trajectory';
import { addShip, advanceWorld, createWorld, type World } from './world';

export const reg = createEventRegistry();
registerShipHandlers(reg);
registerProximityHandlers(reg);
registerAlarmHandlers(reg);

const R = 7000;
const V = Math.sqrt(MU_PLANET / R);
export const leo: OrbitState = { parentId: 'planet', t: 0, r: vec3(R, 0, 0), v: vec3(0, V, 0) };
export const escape: OrbitState = { ...leo, v: vec3(0, V * 1.45, 0) };

/** A transfer from a 6700 km periapsis on +x to a 420,000 km apoapsis, in the moon's plane. */
export const transfer: OrbitState = (() => {
  const rp = 6700;
  const a = (rp + 420_000) / 2;
  return {
    parentId: 'planet',
    t: 0,
    r: vec3(rp, 0, 0),
    v: vec3(0, Math.sqrt(MU_PLANET * (2 / rp - 1 / a)), 0),
  };
})();

/** The moon phase that puts the moon just ahead of `transfer` when it reaches the moon's orbit. */
export function encounterPhase(delta = 0.01): number {
  const s = { r: transfer.r, v: transfer.v };
  const dt = timeToRadius(MU_PLANET, s, MOON_A, 'outbound')!;
  const p = propagate(MU_PLANET, s, dt).r;
  return Math.atan2(p.y, p.x) + delta - moonMeanMotion * dt;
}

export const node = (id: string, t: number, prograde: number, enabled = true): ManeuverNode => ({
  id,
  t,
  enabled,
  dv: { prograde, normal: 0, radial: 0 },
});

/** A world with ships `ship-1`, `ship-2`, … on the given orbits and plans. */
export function alarmWorld(
  ships: { orbit: OrbitState; plan?: ManeuverNode[] }[],
  moonPhase = 0,
): World {
  const w = createWorld(syntheticSystem(moonPhase), 0);
  for (const s of ships) addTestShip(w, s.orbit, s.plan);
  return w;
}

export function addTestShip(w: World, orbit: OrbitState, plan: ManeuverNode[] = []): string {
  const seq = w.nextShipSeq;
  const ship = createShip(`ship-${seq}`, seq, `S${seq}`, registry.designs[0]!, orbit);
  ship.plan = plan;
  addShip(w, ship);
  return ship.id;
}

/**
 * Runs ×10⁷ frames until the warp drops to ×1 (S10-2), or `limit` frames. Returns why it dropped,
 * or null if it didn't.
 */
export function runUntilDropped(w: World, limit = 1e5): 'event' | 'alarm' | 'arrival' | null {
  w.clock.warpIndex = 7;
  for (let i = 0; i < limit; i++) {
    const r = advanceWorld(w, 1 / 60, reg);
    if (r.dropped) return r.dropped;
  }
  return null;
}

/** A circular, equatorial orbit of radius r around the planet, `phase` rad ahead of +x. */
export function circular(r: number, phase = 0): OrbitState {
  const v = Math.sqrt(MU_PLANET / r);
  return {
    parentId: 'planet',
    t: 0,
    r: vec3(r * Math.cos(phase), r * Math.sin(phase), 0),
    v: vec3(-v * Math.sin(phase), v * Math.cos(phase), 0),
  };
}

/** The radius of `rockWorld`'s minor body's orbit, km. */
export const ROCK_ORBIT = 7000;
export const ROCK_RADIUS = 5;

/**
 * The synthetic system plus `rock`, a 5 km minor body on a circular orbit of radius ROCK_ORBIT
 * around the planet (sprint 9). No ships.
 */
export function rockWorld(): World {
  const base = syntheticSystem();
  const inputs: BodyInput[] = Object.values(base.bodies).map((b) => {
    const { id, name, class: cls, parentId, mu, radius, atmosphereHeight, orbit } = b;
    const out: BodyInput = { id, name, class: cls, parentId, mu, radius, atmosphereHeight };
    if (orbit) out.orbit = orbit;
    return out;
  });
  inputs.push({
    id: 'rock',
    name: 'Rock',
    class: 'asteroid',
    parentId: 'planet',
    mu: 1e-9,
    radius: ROCK_RADIUS,
    atmosphereHeight: 0,
    orbit: {
      a: ROCK_ORBIT,
      e: 0,
      i: 0,
      lan: 0,
      argp: 0,
      meanAnomaly: 0,
      meanMotion: Math.sqrt(MU_PLANET / ROCK_ORBIT ** 3),
    },
  });
  return createWorld(buildBodySystem(base.epochJd, inputs), 0);
}

/** When a node is executed and leaves the plan: its burn's end (S11-15). */
export const nodeExecTime = (w: World, shipId: string, nodeId: string): number =>
  burnSegment(w.derived.trajectories[shipId]!.segments, nodeId)!.burnEnd;

/** When a node's burn starts (S11-15): its alarms lead this, and the warp drops here. */
export const burnStartTime = (w: World, shipId: string, nodeId: string): number =>
  burnSegment(w.derived.trajectories[shipId]!.segments, nodeId)!.burnStart;
