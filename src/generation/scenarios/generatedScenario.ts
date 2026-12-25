/**
 * The generated scenario (S13-26 in planning/sprint-13.md): a system from `generateSystem`, with
 * one ship, a stand-in for the mothership, in a circular orbit around a planet, and the
 * default impact alarm. Sprint 18 replaces the stand-in with the real mothership and its arrival.
 */

import { registry } from '../../foundation/content/registry';
import { addAlarm } from '../../model/sim/alarms';
import { createShip, type OrbitState } from '../../model/sim/ship';
import { addShip, createWorld, type World } from '../../model/sim/world';
import { getBody, type BodyId, type BodySystem } from '../../model/system/body';
import { generateSystem } from '../systems/generate';
import type { PlanetFacts, SystemSummary } from '../systems/types';
import { orbitFromInput } from './sandboxShips';

/** The stand-in's design: a content design of its own, ~20 km/s (S13-26, S13-33). */
export const STAND_IN_DESIGN = 'stand-in-mothership';
export const STAND_IN_NAME = 'Mothership';
/** The lightest rocky planet the stand-in orbits by preference, Earth masses (S13-26). */
export const STAND_IN_MIN_ROCKY_MASS = 0.3;
/** The stand-in's height above the planet's atmosphere: at least this, km… */
const STAND_IN_MARGIN = 200;
/** …or this fraction of the planet's radius, if larger (giants). */
const STAND_IN_MARGIN_RADII = 0.05;
/** The orbit's radius stays below this fraction of the planet's sphere of influence. */
export const STAND_IN_MAX_SOI_FRACTION = 0.25;
/**
 * Around a gas or ice giant, the stand-in orbits at this fraction of the sphere of influence, if
 * that is above the low orbit (S13-34): leaving a giant's low orbit costs 18–50 km/s.
 */
export const STAND_IN_GIANT_SOI_FRACTION = 0.1;

const totalMass = (p: PlanetFacts) => Object.values(p.mass).reduce((s, m) => s + m, 0);

/**
 * A low orbit's radius about a planet, km: above the atmosphere by 200 km or 5% of the radius,
 * whichever is more. The stand-in's orbit about a rocky or icy planet, and the spawn form's
 * default height with no Earth.
 */
export function standInRadius(sys: BodySystem, planetId: BodyId): number {
  const body = getBody(sys, planetId);
  const top = body.radius + body.atmosphereHeight;
  return top + Math.max(STAND_IN_MARGIN, STAND_IN_MARGIN_RADII * body.radius);
}

/**
 * Whether the generator made the planet a gas or ice giant. A sub-Neptune isn't one: a few Earth
 * masses, so its low orbit is as cheap to leave as a super-Earth's.
 */
export function isGiant(summary: SystemSummary, planetId: BodyId): boolean {
  const kind = summary.planets.find((p) => p.id === planetId)?.kind;
  return kind === 'gas-giant' || kind === 'ice-giant';
}

/**
 * The stand-in's orbit radius about its planet, km (S13-34): the low orbit, but around a giant a
 * tenth of its sphere of influence if that is higher, so a transfer to a neighbour and a capture
 * there fit the stand-in's Δv. For a giant the SOI is smaller than the Hill sphere, so this is
 * under a tenth of it, well inside the half where a prograde orbit stays bound. A hot giant's SOI
 * is so small that its low orbit is higher.
 */
export function standInOrbitRadius(sys: BodySystem, summary: SystemSummary, planetId: BodyId) {
  const low = standInRadius(sys, planetId);
  const soi = getBody(sys, planetId).soiRadius;
  if (!soi || !isGiant(summary, planetId)) return low;
  return Math.max(low, STAND_IN_GIANT_SOI_FRACTION * soi);
}

/** A low orbit's radius over the planet's sphere of influence. */
export function standInSoiFraction(sys: BodySystem, planetId: BodyId): number {
  const soi = getBody(sys, planetId).soiRadius;
  return soi ? standInRadius(sys, planetId) / soi : Infinity;
}

/**
 * The Δv a trip from the stand-in's home must fit, km/s: the stand-in design's, rounded down
 * (S13-33; the test checks it against the design).
 */
export const STAND_IN_TRIP_DV = 20.5;

/** Whether the stand-in's orbit about the planet has room in its sphere of influence. */
function hasRoom(sys: BodySystem, planetId: BodyId): boolean {
  return standInSoiFraction(sys, planetId) <= STAND_IN_MAX_SOI_FRACTION;
}

/**
 * An estimate of the cheapest trip from the stand-in's orbit about planet `k` (an index into
 * `summary.planets`) to a neighbour, km/s (S13-35): a Hohmann transfer between circular orbits at
 * the planets' semi-major axes, leaving from and captured into a circular `standInOrbitRadius`
 * orbit, to the planet inside or outside, whichever is cheaper. Infinity with no neighbour.
 */
export function neighbourTripDv(sys: BodySystem, summary: SystemSummary, k: number): number {
  const muStar = getBody(sys, sys.rootId).mu;
  const leg = (id: BodyId, vInf: number) => {
    const body = getBody(sys, id);
    const r = standInOrbitRadius(sys, summary, id);
    return Math.sqrt(vInf * vInf + (2 * body.mu) / r) - Math.sqrt(body.mu / r);
  };
  const from = summary.planets[k]!;
  let best = Infinity;
  for (const to of [summary.planets[k - 1], summary.planets[k + 1]]) {
    if (!to) continue;
    const a1 = getBody(sys, from.id).orbit!.a;
    const a2 = getBody(sys, to.id).orbit!.a;
    const at = (a1 + a2) / 2;
    const vInf1 = Math.abs(Math.sqrt(muStar * (2 / a1 - 1 / at)) - Math.sqrt(muStar / a1));
    const vInf2 = Math.abs(Math.sqrt(muStar / a2) - Math.sqrt(muStar * (2 / a2 - 1 / at)));
    best = Math.min(best, leg(from.id, vInf1) + leg(to.id, vInf2));
  }
  return best;
}

/**
 * The planet the stand-in orbits (S13-26, S13-35): among planets with room for its orbit (a
 * quarter of their sphere of influence: planets close to a red dwarf have small ones) and from
 * which `neighbourTripDv` fits `STAND_IN_TRIP_DV`, the innermost rocky planet of at least 0.3
 * Earth masses, else the innermost sub-Neptune (no surface, but a super-Earth's orbits; sprint 15
 * made many rocky planets sub-Neptunes), else the most massive. This leaves out hot giants, whose trips cost 18–50 km/s.
 * If no planet has such a trip (1% of seeds), the same choice among all planets with room; if none
 * has room, the planet with the most.
 */
export function standInPlanet(sys: BodySystem, summary: SystemSummary): BodyId {
  const fits = summary.planets.filter((p) => hasRoom(sys, p.id));
  const reach = summary.planets.filter(
    (p, k) => hasRoom(sys, p.id) && neighbourTripDv(sys, summary, k) <= STAND_IN_TRIP_DV,
  );
  const pick = (better: (p: PlanetFacts, q: PlanetFacts) => boolean, list: PlanetFacts[]) =>
    list.reduce<PlanetFacts | null>((best, p) => (!best || better(p, best) ? p : best), null);
  const choose = (list: PlanetFacts[]) =>
    list.find((p) => p.kind === 'rocky' && totalMass(p) >= STAND_IN_MIN_ROCKY_MASS) ??
    list.find((p) => p.kind === 'sub-neptune') ??
    pick((p, q) => totalMass(p) > totalMass(q), list);
  const roomiest = pick(
    (p, q) => standInSoiFraction(sys, p.id) < standInSoiFraction(sys, q.id),
    summary.planets,
  );
  const id = (choose(reach) ?? choose(fits) ?? roomiest)?.id;
  if (id === undefined) throw new Error('standInPlanet: the system has no planets');
  return id;
}

/**
 * The stand-in's circular orbit at t = 0, at `standInOrbitRadius`, in the map plane (the disk's,
 * near every planet's orbit), so a transfer to another planet leaves in plane; a planet's equator
 * can be tilted far from it, which made ejections cost more than the stand-in carries (S13-32).
 */
export function standInOrbit(
  sys: BodySystem,
  summary: SystemSummary,
  planetId: BodyId,
): OrbitState {
  const body = getBody(sys, planetId);
  return orbitFromInput(
    sys,
    {
      parentId: planetId,
      periapsisAltitude: standInOrbitRadius(sys, summary, planetId) - body.radius,
      e: 0,
      i: 0,
      lan: 0,
      argp: 0,
      nu: 0,
      plane: 'ecliptic',
    },
    0,
  );
}

/**
 * A generated system from `seed` at `epochJd`, with the clock at 0, the stand-in mothership and
 * the default impact alarm. Deterministic. Throws RangeError for an invalid seed (S13-2).
 */
export function createGeneratedWorld(seed: string, epochJd: number, impactLead: number): World {
  const { system, summary } = generateSystem({ seed, epochJd });
  const world = createWorld(system, 0);
  const design = registry.design(STAND_IN_DESIGN);
  if (!design) throw new Error(`Unknown design: ${STAND_IN_DESIGN}`);
  const seq = world.nextShipSeq;
  const orbit = standInOrbit(system, summary, standInPlanet(system, summary));
  addShip(world, createShip(`ship-${seq}`, seq, STAND_IN_NAME, design, orbit));
  addAlarm(world, {
    scope: { kind: 'global' },
    trigger: { kind: 'event-type', type: 'impact' },
    leadTime: impactLead,
    enabled: true,
    isDefault: true,
  });
  return world;
}
