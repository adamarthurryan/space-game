/**
 * Sandbox ships and spawn presets (decisions S3-13 and S3-14 in planning/archive/sprint-3.md).
 */

import type { DesignId } from '../../foundation/content/types';
import { DEG } from '../../foundation/math/units';
import { cross, dot, normalize, norm, scale, sub, type Vec3 } from '../../foundation/math/vec3';
import { elementsFromState, periapsis, stateFromElements } from '../../foundation/orbital/elements';
import { planeToEcliptic } from '../../foundation/orbital/frames';
import { propagate } from '../../foundation/orbital/propagate';
import {
  bodyLocalState,
  bodyStateIn,
  getBody,
  type BodyId,
  type BodySystem,
} from '../../model/system/body';
import { targetObject } from '../../model/sim/proximity';
import type { OrbitState, ShipId } from '../../model/sim/ship';
import { computeTrajectory, segmentStart } from '../../model/sim/trajectory';
import { shipPointAt, type World } from '../../model/sim/world';

export type SpawnPreset =
  | 'leo'
  | 'leo-lunar-plane'
  | 'low-lunar'
  | 'earth-escape'
  | 'to-the-moon'
  | 'suborbital'
  | 'heavy-tanker';
/** Presets that depend on the time (the Moon's position), computed as a state at t. */
export type ComputedPreset = 'to-the-moon' | 'leo-lunar-plane' | 'heavy-tanker';
export const isComputedPreset = (p: SpawnPreset): p is ComputedPreset =>
  p === 'to-the-moon' || p === 'leo-lunar-plane' || p === 'heavy-tanker';

/** A preset's orbit, and the design it sets, if any (S11-26 in planning/archive/sprint-11.md). */
export const SPAWN_PRESETS: readonly { id: SpawnPreset; name: string; designId?: DesignId }[] = [
  { id: 'leo', name: 'LEO (400 km)' },
  { id: 'leo-lunar-plane', name: 'LEO (lunar plane)' },
  { id: 'low-lunar', name: 'Low lunar orbit (100 km)' },
  { id: 'earth-escape', name: 'Earth escape' },
  { id: 'to-the-moon', name: 'To the Moon' },
  { id: 'suborbital', name: 'Suborbital' },
  { id: 'heavy-tanker', name: 'Heavy Tanker (2200 km, lunar plane)', designId: 'heavy-tanker' },
];

/** The bodies a spawn preset is built on: the real Earth and Moon. */
export function presetBodies(preset: SpawnPreset): BodyId[] {
  switch (preset) {
    case 'leo':
    case 'earth-escape':
    case 'suborbital':
      return ['earth'];
    case 'low-lunar':
      return ['moon'];
    default:
      return ['earth', 'moon'];
  }
}

/**
 * Why a spawn preset can't be used in a system, or null: a generated system has no Earth or
 * Moon (S13-28 in planning/sprint-13.md).
 */
export function presetRefusal(sys: BodySystem, preset: SpawnPreset): string | null {
  const needs = presetBodies(preset);
  if (needs.every((id) => sys.bodies[id])) return null;
  return `Needs ${needs.map((id) => (id === 'earth' ? 'Earth' : 'the Moon')).join(' and ')}`;
}

/** The Heavy Tanker preset's altitude, km (S11-26): high enough for its tools' long burns. */
export const HEAVY_TANKER_ALTITUDE = 2200;

/** An orbit as the spawn form's fields (S3-14). */
export interface OrbitInput {
  parentId: BodyId;
  /** km above the mean radius. */
  periapsisAltitude: number;
  /** ≥ 1 for escape orbits. */
  e: number;
  /** rad. */
  i: number;
  lan: number;
  argp: number;
  nu: number;
  /** The reference plane of the angles: the parent's equator (if it has a pole) or the ecliptic. */
  plane: 'equator' | 'ecliptic';
}

/** The state of an orbit given as the form's fields, at t. */
export function orbitFromInput(sys: BodySystem, input: OrbitInput, t: number): OrbitState {
  const body = getBody(sys, input.parentId);
  const rp = body.radius + input.periapsisAltitude;
  const s = stateFromElements(body.mu, {
    p: rp * (1 + input.e),
    e: input.e,
    i: input.i,
    lan: input.lan,
    argp: input.argp,
    nu: input.nu,
  });
  const pole = input.plane === 'equator' ? body.rotation?.pole : undefined;
  return {
    parentId: input.parentId,
    t,
    r: pole ? planeToEcliptic(pole, s.r) : s.r,
    v: pole ? planeToEcliptic(pole, s.v) : s.v,
  };
}

/** The form's fields for a preset, where the preset is a fixed orbit (not a computed one). */
export function presetInput(
  sys: BodySystem,
  preset: Exclude<SpawnPreset, ComputedPreset>,
): OrbitInput {
  const base = { lan: 0, argp: 0, nu: 0, plane: 'equator' as const };
  switch (preset) {
    case 'leo':
      return { ...base, parentId: 'earth', periapsisAltitude: 400, e: 0, i: 51.6 * DEG };
    case 'low-lunar':
      return { ...base, parentId: 'moon', periapsisAltitude: 100, e: 0, i: 0 };
    case 'earth-escape': {
      // Pe 300 km, v∞ 3 km/s: e = 1 + rp·v∞²/μ.
      const earth = getBody(sys, 'earth');
      const rp = earth.radius + 300;
      return {
        ...base,
        parentId: 'earth',
        periapsisAltitude: 300,
        e: 1 + (rp * 9) / earth.mu,
        i: 28.5 * DEG,
      };
    }
    case 'suborbital': {
      // Pe −100 km, Ap 400 km, from the apoapsis: impacts within one orbit.
      const R = getBody(sys, 'earth').radius;
      const rp = R - 100;
      const ra = R + 400;
      return {
        ...base,
        parentId: 'earth',
        periapsisAltitude: -100,
        e: (ra - rp) / (ra + rp),
        i: 51.6 * DEG,
        nu: Math.PI,
      };
    }
  }
}

/** Periapsis of the 'to-the-moon' transfer, km above Earth's radius. */
const TLI_PERIAPSIS_ALTITUDE = 200;
/** The lunar periapsis the transfer aims for, km above the Moon's radius. */
const LUNAR_FLYBY_ALTITUDE = 1000;

/**
 * A transfer from a 200 km Earth periapsis at t, in the Moon's orbit plane, whose apoapsis is
 * aimed at the Moon's position at arrival by fixed-point iteration, then offset in-plane (in
 * apoapsis radius) so the lunar periapsis is above the surface (S3-13).
 */
function toTheMoon(sys: BodySystem, t: number): OrbitState {
  const earth = getBody(sys, 'earth');
  const moon = getBody(sys, 'moon');
  const mu = earth.mu;
  const rp = earth.radius + TLI_PERIAPSIS_ALTITUDE;
  const m0 = bodyStateIn(sys, 'moon', 'earth', t);
  const h = normalize(cross(m0.r, m0.v));

  /** The departure state for an apoapsis `dr` km above the Moon's position at arrival. */
  const departure = (dr: number): OrbitState => {
    let tof = 3 * 86_400;
    let target: Vec3 = m0.r;
    for (let k = 0; k < 20; k++) {
      target = bodyStateIn(sys, 'moon', 'earth', t + tof).r;
      const ra = norm(target) + dr;
      const a = (rp + ra) / 2;
      tof = Math.PI * Math.sqrt((a * a * a) / mu);
    }
    // The apoapsis direction: the Moon's direction at arrival, projected into its orbit plane.
    const apoDir = normalize(sub(target, scale(h, dot(target, h))));
    const ra = norm(target) + dr;
    const vp = Math.sqrt(mu * (2 / rp - 2 / (rp + ra)));
    const periDir = scale(apoDir, -1);
    const vDir = cross(h, periDir);
    return { parentId: 'earth', t, r: scale(periDir, rp), v: scale(vDir, vp) };
  };

  /** Lunar periapsis altitude of the transfer, or −Infinity if it misses the Moon's SOI. */
  const flyby = (dr: number): number => {
    const segs = computeTrajectory(sys, departure(dr), {
      maxSegments: 2,
      horizonCap: 20 * 86_400,
    });
    const lunar = segs[1];
    if (segs[0]?.endEvent !== 'soi-enter' || !lunar) return -Infinity;
    const s = segmentStart(lunar);
    const el = elementsFromState(moon.mu, s);
    // Only a periapsis ahead counts; an inbound hyperbola reaches it.
    return dot(s.r, s.v) < 0 ? periapsis(el) - moon.radius : -Infinity;
  };

  // Scan apoapsis offsets for the flyby altitude nearest the aim (deterministic).
  let best = 0;
  let bestErr = Infinity;
  for (let k = -40; k <= 40; k++) {
    const dr = k * 500;
    const alt = flyby(dr);
    if (!Number.isFinite(alt) || alt < 50) continue;
    const err = Math.abs(alt - LUNAR_FLYBY_ALTITUDE);
    if (err < bestErr) [best, bestErr] = [dr, err];
  }
  return departure(best);
}

/** Altitude of the 'leo-lunar-plane' preset, km (S4-19). */
const LUNAR_PLANE_LEO_ALTITUDE = 200;

/**
 * A 200 km circular Earth orbit in the Moon's orbit plane at t, moving the same way as the
 * Moon, starting under the Moon (S4-19): the parking orbit for a trans-lunar injection by hand.
 */
function leoLunarPlane(
  sys: BodySystem,
  t: number,
  altitude = LUNAR_PLANE_LEO_ALTITUDE,
): OrbitState {
  const earth = getBody(sys, 'earth');
  const m = bodyStateIn(sys, 'moon', 'earth', t);
  const h = normalize(cross(m.r, m.v));
  const rHat = normalize(m.r);
  const r = earth.radius + altitude;
  return {
    parentId: 'earth',
    t,
    r: scale(rHat, r),
    v: scale(cross(h, rHat), Math.sqrt(earth.mu / r)),
  };
}

/** The state of a spawn preset at t. */
export function presetOrbit(sys: BodySystem, preset: SpawnPreset, t: number): OrbitState {
  if (preset === 'to-the-moon') return toTheMoon(sys, t);
  if (preset === 'leo-lunar-plane') return leoLunarPlane(sys, t);
  // The Heavy Tanker's (S11-26): circular in the Moon's plane at 2200 km, where a tool's 20-min
  // departure to the Moon still corrects (S11-69).
  if (preset === 'heavy-tanker') return leoLunarPlane(sys, t, HEAVY_TANKER_ALTITUDE);
  return orbitFromInput(sys, presetInput(sys, preset), t);
}

/** Kestrel, Tern and Heron (S3-13). */
export function sandboxShips(
  sys: BodySystem,
): { designId: DesignId; name: string; orbit: OrbitState }[] {
  const R = getBody(sys, 'earth').radius;
  const tern = { rp: R + 300, ra: R + 35_786 };
  const equator = { lan: 0, argp: 0, nu: 0, plane: 'equator' as const };
  return [
    {
      designId: 'starship',
      name: 'Kestrel',
      orbit: orbitFromInput(
        sys,
        { ...equator, parentId: 'earth', periapsisAltitude: 400, e: 0, i: 51.6 * DEG },
        0,
      ),
    },
    {
      designId: 'starship',
      name: 'Tern',
      orbit: orbitFromInput(
        sys,
        {
          ...equator,
          parentId: 'earth',
          periapsisAltitude: 300,
          e: (tern.ra - tern.rp) / (tern.ra + tern.rp),
          i: 28.5 * DEG,
          lan: 40 * DEG,
        },
        0,
      ),
    },
    {
      designId: 'starship',
      name: 'Heron',
      orbit: orbitFromInput(
        sys,
        { ...equator, parentId: 'moon', periapsisAltitude: 100, e: 0, i: 0 },
        0,
      ),
    },
  ];
}

/** How far behind its target the Near target preset starts, km along the path (S9-25). */
export const NEAR_TARGET_BEHIND = 5;

/** Why Near target can't be used for the ship (S9-25). */
export const NEAR_TARGET_NEEDS = 'Near target needs a ship or minor-body target';

/**
 * The Near target spawn preset (S9-25 in planning/archive/sprint-9.md): the ship's target's orbit at t,
 * 5 km behind it in phase (the target's state propagated back by 5 km over its speed). Needs a
 * ship or minor-body target; the error says so otherwise.
 */
export function nearTargetOrbit(
  world: World,
  shipId: ShipId,
  t: number,
): OrbitState | { error: string } {
  const target = targetObject(world, shipId);
  if (!target) return { error: NEAR_TARGET_NEEDS };
  let parentId: BodyId;
  let state;
  if (target.kind === 'body') {
    const body = getBody(world.system, target.id);
    parentId = body.parentId ?? world.system.rootId;
    state = bodyLocalState(world.system, body.id, t);
  } else {
    const p = shipPointAt(world, target.id, t);
    if (!p) return { error: `${world.ships[target.id]?.name ?? target.id} is not predicted now` };
    parentId = p.parentId;
    state = p.state;
  }
  const speed = Math.hypot(state.v.x, state.v.y, state.v.z);
  if (!(speed > 0)) return { error: 'The target is not moving around its parent' };
  const s0 = propagate(getBody(world.system, parentId).mu, state, -NEAR_TARGET_BEHIND / speed);
  return { parentId, t, r: { ...s0.r }, v: { ...s0.v } };
}
