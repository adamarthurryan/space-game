/**
 * A trans-lunar injection found by scanning (decision S4-19 in planning/archive/sprint-4.md), flown as a
 * finite burn (S11-26 in planning/archive/sprint-11.md). Test-only, like system/testSystem.ts: the
 * real-system test and the smoke test fly to the Moon by hand with it. It is not a planning tool
 * (those are sprint 7).
 */

import { registry } from '../../foundation/content/registry';
import { norm } from '../../foundation/math/vec3';
import { elementsFromState, periapsis } from '../../foundation/orbital/elements';
import { getBody, type BodySystem } from '../../model/system/body';
import type { ManeuverNode } from '../../model/sim/maneuver';
import { createShip, shipStats, type OrbitState } from '../../model/sim/ship';
import {
  computeTrajectory,
  segmentStart,
  type Propulsion,
  type Segment,
} from '../../model/sim/trajectory';

/** The lunar periapsis the scan aims for, and the band it accepts, km above the surface. */
export const TLI_TARGET_ALTITUDE = 200;
export const TLI_BAND: readonly [number, number] = [100, 300];
/** A direct transfer: the Moon's SOI is entered within this long of the burn, s. */
export const MAX_TOF = 6 * 86_400;

export interface Tli {
  /** Seconds after the start state's t. */
  dt: number;
  /** Prograde Δv, km/s. */
  dv: number;
  /** Lunar periapsis altitude, km. */
  lunarPeriapsisAltitude: number;
  /** The Moon SOI entry time, absolute. */
  tEnter: number;
}

export const tliNode = (
  start: OrbitState,
  tli: Pick<Tli, 'dt' | 'dv'>,
  id = 'tli',
): ManeuverNode => ({
  id,
  t: start.t + tli.dt,
  enabled: true,
  dv: { prograde: tli.dv, normal: 0, radial: 0 },
});

/** A full Starship's propulsion: what the smoke test's spawned ship burns with (S11-2). */
export function starshipPropulsion(): Propulsion {
  const ship = createShip('starship', 0, 'Starship', registry.design('starship')!, {
    parentId: 'earth',
    t: 0,
    r: { x: 7000, y: 0, z: 0 },
    v: { x: 0, y: 7.5, z: 0 },
  });
  const s = shipStats(ship);
  return { mass: s.wetMass, thrust: s.thrust, isp: s.isp };
}

/**
 * The lunar arrival of a single-node plan: the Moon-centred segment's periapsis altitude. The node
 * is a finite burn with `propulsion` (S11-1), or an instant Δv without (the impulsive scan).
 */
export function lunarArrival(
  sys: BodySystem,
  start: OrbitState,
  node: ManeuverNode,
  maxTof = MAX_TOF,
  propulsion?: Propulsion,
): { altitude: number; tEnter: number; segments: Segment[] } | null {
  const segments = computeTrajectory(sys, start, {
    plan: [node],
    ...(propulsion ? { propulsion } : { impulsive: new Set([node.id]) }),
    maxSegments: 3,
    horizonCap: node.t - start.t + maxTof,
  });
  const i = segments.findIndex((s) => s.endEvent === 'soi-enter' && s.endTargetId === 'moon');
  const lunar = segments[i + 1];
  if (i < 0 || !lunar) return null;
  const moon = getBody(sys, 'moon');
  const s = segmentStart(lunar);
  const el = elementsFromState(moon.mu, s);
  if (norm(s.r) === 0) return null;
  return { altitude: periapsis(el) - moon.radius, tEnter: lunar.tStart, segments };
}

/** Finite scans search this many time steps either side of the impulsive answer. */
const FINITE_DT_STEPS = 5;
/** And this Δv window around it, km/s (gravity loss adds a few m/s). */
const FINITE_DV_WINDOW: readonly [number, number] = [-0.01, 0.03];

/**
 * Scans departure times over one orbit of `start` (every `dtStep` s). For each, it steps the
 * prograde Δv over [dvMin, dvMax] (every `dvStep` km/s), and bisects every bracket of the lunar
 * periapsis altitude around the target. Returns the cheapest Δv found, with the time rounded to
 * whole seconds and the Δv to 1 mm/s (so the smoke test can type them), or null. Deterministic.
 * With `propulsion`, the node is a finite burn (S11-26): the impulsive scan finds the window, and
 * a finite scan around it (FINITE_DT_STEPS, FINITE_DV_WINDOW) the answer.
 */
export function findTli(
  sys: BodySystem,
  start: OrbitState,
  opts: {
    dtStep?: number;
    dvMin?: number;
    dvMax?: number;
    dvStep?: number;
    propulsion?: Propulsion;
  } = {},
): Tli | null {
  const { dtStep = 60, dvMin = 3.0, dvMax = 3.3, dvStep = 0.002, propulsion } = opts;
  if (propulsion) {
    const impulsive = findTli(sys, start, { dtStep, dvMin, dvMax, dvStep });
    if (!impulsive) return null;
    return scanTli(
      sys,
      start,
      {
        dts: {
          from: impulsive.dt - FINITE_DT_STEPS * dtStep,
          to: impulsive.dt + FINITE_DT_STEPS * dtStep,
        },
        dtStep,
        dvMin: impulsive.dv + FINITE_DV_WINDOW[0],
        dvMax: impulsive.dv + FINITE_DV_WINDOW[1],
        dvStep,
      },
      propulsion,
    );
  }
  const mu = getBody(sys, start.parentId).mu;
  const r = norm(start.r);
  const period = 2 * Math.PI * Math.sqrt((r * r * r) / mu);
  return scanTli(sys, start, { dts: { from: dtStep, to: period }, dtStep, dvMin, dvMax, dvStep });
}

/** The scan of `findTli` over departure times `dts` (every dtStep, from > 0) and a Δv range. */
function scanTli(
  sys: BodySystem,
  start: OrbitState,
  o: {
    dts: { from: number; to: number };
    dtStep: number;
    dvMin: number;
    dvMax: number;
    dvStep: number;
  },
  propulsion?: Propulsion,
): Tli | null {
  const { dtStep, dvMin, dvMax, dvStep } = o;
  const arrival = (dt: number, dv: number) =>
    lunarArrival(sys, start, tliNode(start, { dt, dv }), MAX_TOF, propulsion);
  const alt = (dt: number, dv: number) => arrival(dt, dv)?.altitude ?? null;
  let best: Tli | null = null;
  for (let dt = Math.max(o.dts.from, dtStep); dt <= o.dts.to; dt += dtStep) {
    let prev: { dv: number; f: number } | null = null;
    for (let k = 0; dvMin + k * dvStep <= dvMax + 1e-12; k++) {
      const dv = dvMin + k * dvStep;
      const a = alt(dt, dv);
      const cur = a === null ? null : { dv, f: a - TLI_TARGET_ALTITUDE };
      if (prev && cur && Math.sign(prev.f) !== Math.sign(cur.f)) {
        let [lo, hi] = [prev, cur];
        for (let i = 0; i < 40; i++) {
          const mid = (lo.dv + hi.dv) / 2;
          const m = alt(dt, mid);
          if (m === null) break;
          const f = m - TLI_TARGET_ALTITUDE;
          if (Math.sign(f) === Math.sign(lo.f)) lo = { dv: mid, f };
          else hi = { dv: mid, f };
        }
        const dvR = Math.round(((lo.dv + hi.dv) / 2) * 1e6) / 1e6;
        const got = arrival(dt, dvR);
        if (
          got &&
          got.altitude >= TLI_BAND[0] &&
          got.altitude <= TLI_BAND[1] &&
          (!best || dvR < best.dv)
        ) {
          best = { dt, dv: dvR, lunarPeriapsisAltitude: got.altitude, tEnter: got.tEnter };
        }
      }
      prev = cur;
    }
  }
  return best;
}

/**
 * The TLI the smoke test types in (S4-19): `findTli` from 'leo-lunar-plane' spawned at the
 * sandbox epoch, flown as a finite burn by a full Starship (S11-26), as a time after the spawn and
 * a prograde Δv. The unit test checks it still gives a Moon encounter, from a spawn at t = 0 and
 * a few seconds later.
 */
export const SMOKE_TLI = { dt: 3600, dv: 3.141397 } as const;
