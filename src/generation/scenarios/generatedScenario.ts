/**
 * The generated scenario (S13-26 in planning/sprint-13.md): a system from `generateSystem`, with
 * one ship, a stand-in for the mothership, in a circular orbit around a planet (a moon or the star
 * if no planet has room: decision 641), and the
 * default impact alarm. Sprint 18 replaces the stand-in with the real mothership and its arrival.
 */

import { registry } from '../../foundation/content/registry';
import { addAlarm } from '../../model/sim/alarms';
import { createShip, type OrbitState } from '../../model/sim/ship';
import { addShip, createWorld, type World } from '../../model/sim/world';
import { getBody, soiRadiusOf, type BodyId, type BodySystem } from '../../model/system/body';
import { generateSystem } from '../systems/generate';
import type { PlanetFacts, SystemRecord, SystemSummary } from '../../model/system/record';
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
 * The stand-in's preferred orbit radius about a planet, km (S13-34): the low orbit, but around a
 * giant a tenth of its sphere of influence if that is higher, so a transfer to a neighbour and a
 * capture there fit the stand-in's Δv. For a giant the SOI is smaller than the Hill sphere, so this
 * is under a tenth of it, well inside the half where a prograde orbit stays bound. A hot giant's SOI
 * is so small that its low orbit is higher. `standInOrbitRadius` moves it into a gap among moons.
 */
export function preferredOrbitRadius(sys: BodySystem, summary: SystemSummary, planetId: BodyId) {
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

/**
 * The stand-in keeps this many of a moon's spheres of influence from the moon's whole orbit,
 * periapsis to apoapsis (decision 641), and at least the moon's radius and `STAND_IN_MARGIN`.
 */
export const STAND_IN_MOON_CLEARANCE = 2;
/** Round the star, it keeps this many of each planet's spheres of influence from its whole orbit. */
export const STAND_IN_STAR_CLEARANCE = 3;
/** …and stays this many star radii out at least. */
const STAND_IN_STAR_RADII = 10;

/**
 * The radius in [lo, hi] nearest `preferred` that is outside every blocked interval, or null if
 * there is none.
 */
export function nearestClear(
  preferred: number,
  lo: number,
  hi: number,
  blocked: readonly (readonly [number, number])[],
): number | null {
  const clear = (r: number) =>
    r >= lo && r <= hi && blocked.every(([b0, b1]) => r <= b0 || r >= b1);
  const candidates = [
    Math.min(hi, Math.max(lo, preferred)),
    ...blocked.flatMap(([b0, b1]) => [b0 * (1 - 1e-9), b1 * (1 + 1e-9)]),
  ].filter(clear);
  let best: number | null = null;
  for (const r of candidates) {
    if (best === null || Math.abs(r - preferred) < Math.abs(best - preferred)) best = r;
  }
  return best;
}

/** The radii a moon's whole orbit and its margin cover about its planet, km (decision 641). */
function moonBand(sys: BodySystem, moonId: BodyId): [number, number] {
  const moon = getBody(sys, moonId);
  const { a, e } = moon.orbit!;
  const reach = Math.max(
    STAND_IN_MOON_CLEARANCE * soiRadiusOf(moon),
    moon.radius + STAND_IN_MARGIN,
  );
  return [a * (1 - e) - reach, a * (1 + e) + reach];
}

/**
 * The stand-in's orbit radius about a planet, km (S13-34, decision 641): the preferred radius
 * (`preferredOrbitRadius`), or the nearest one to it in a gap among the planet's moons, clear of
 * each moon's whole orbit and `STAND_IN_MOON_CLEARANCE` of its SOI, above the low orbit (so the
 * atmosphere) and within `STAND_IN_MAX_SOI_FRACTION` of the planet's SOI. Null if there is no room.
 */
export function standInOrbitRadius(
  sys: BodySystem,
  summary: SystemSummary,
  planetId: BodyId,
): number | null {
  const planet = getBody(sys, planetId);
  if (!planet.soiRadius) return null;
  return nearestClear(
    preferredOrbitRadius(sys, summary, planetId),
    standInRadius(sys, planetId),
    STAND_IN_MAX_SOI_FRACTION * planet.soiRadius,
    planet.childIds.map((m) => moonBand(sys, m)),
  );
}

/**
 * An estimate of the cheapest trip from the stand-in's orbit about planet `k` (an index into
 * `summary.planets`) to a neighbour, km/s (S13-35): a Hohmann transfer between circular orbits at
 * the planets' semi-major axes, leaving from and captured into a circular `standInOrbitRadius`
 * orbit (the preferred one where a planet has no room), to the planet inside or outside, whichever
 * is cheaper. Infinity with no neighbour.
 */
export function neighbourTripDv(sys: BodySystem, summary: SystemSummary, k: number): number {
  const muStar = getBody(sys, sys.rootId).mu;
  const leg = (id: BodyId, vInf: number) => {
    const body = getBody(sys, id);
    const r = standInOrbitRadius(sys, summary, id) ?? preferredOrbitRadius(sys, summary, id);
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

/** Where the stand-in starts: the body it orbits, and its circular orbit's radius, km. */
export interface StandInHome {
  parentId: BodyId;
  radius: number;
  kind: 'planet' | 'moon' | 'star';
}

/**
 * The stand-in's orbit radius about a moon, km, or null (decision 641): a low orbit, if the moon is
 * major and it is within `STAND_IN_MAX_SOI_FRACTION` of the moon's SOI.
 */
function moonOrbitRadius(sys: BodySystem, moonId: BodyId): number | null {
  const soi = soiRadiusOf(getBody(sys, moonId));
  const low = standInRadius(sys, moonId);
  return soi > 0 && low <= STAND_IN_MAX_SOI_FRACTION * soi ? low : null;
}

/**
 * Where the stand-in starts (S13-26, S13-35, decisions 638 and 641). Among planets with room for
 * its orbit (`standInOrbitRadius`: a gap among moons, inside a quarter of the SOI; planets close to
 * a red dwarf have small ones) and from which `neighbourTripDv` fits `STAND_IN_TRIP_DV`, the
 * innermost rocky planet of at least 0.3 Earth masses, else the innermost sub-Neptune (no surface,
 * but a super-Earth's orbits; sprint 15 made many rocky planets sub-Neptunes), else the most
 * massive. This leaves out hot giants, whose trips cost 18–50 km/s. If no planet has such a trip,
 * the same choice among all planets with room. If no planet has room, a low orbit of the most
 * massive major moon with room; if none, a circular orbit round the star near the planet the same
 * choice makes among all planets, just clear of `STAND_IN_STAR_CLEARANCE` of its SOI over its whole
 * orbit (outside it if that is clear of the other planets too, else the nearest clear radius). A
 * companion star is never a home. Round a red giant, "round the star" is `STAND_IN_STAR_RADII` of
 * its radius today.
 */
export function standInHome(sys: BodySystem, summary: SystemSummary): StandInHome {
  if (summary.planets.length === 0) throw new Error('standInHome: the system has no planets');
  const radii = new Map(summary.planets.map((p) => [p.id, standInOrbitRadius(sys, summary, p.id)]));
  const fits = summary.planets.filter((p) => radii.get(p.id) != null);
  const reach = summary.planets.filter(
    (p, k) => radii.get(p.id) != null && neighbourTripDv(sys, summary, k) <= STAND_IN_TRIP_DV,
  );
  const pick = (better: (p: PlanetFacts, q: PlanetFacts) => boolean, list: PlanetFacts[]) =>
    list.reduce<PlanetFacts | null>((best, p) => (!best || better(p, best) ? p : best), null);
  const choose = (list: PlanetFacts[]) =>
    list.find((p) => p.kind === 'rocky' && totalMass(p) >= STAND_IN_MIN_ROCKY_MASS) ??
    list.find((p) => p.kind === 'sub-neptune') ??
    pick((p, q) => totalMass(p) > totalMass(q), list);

  const planet = choose(reach) ?? choose(fits);
  if (planet) return { parentId: planet.id, radius: radii.get(planet.id)!, kind: 'planet' };

  let moon: { id: BodyId; radius: number; mu: number } | null = null;
  for (const p of summary.planets) {
    for (const id of getBody(sys, p.id).childIds) {
      const radius = moonOrbitRadius(sys, id);
      const mu = getBody(sys, id).mu;
      if (radius !== null && (!moon || mu > moon.mu)) moon = { id, radius, mu };
    }
  }
  if (moon) return { parentId: moon.id, radius: moon.radius, kind: 'moon' };

  const near = choose(summary.planets)!;
  const star = getBody(sys, sys.rootId);
  const bands = summary.planets.map((p): [number, number] => {
    const { a, e } = getBody(sys, p.id).orbit!;
    const reachKm = STAND_IN_STAR_CLEARANCE * soiRadiusOf(getBody(sys, p.id));
    return [a * (1 - e) - reachKm, a * (1 + e) + reachKm];
  });
  // A companion star is no home, and its own sphere of influence is out of bounds (S16b-49 in
  // planning/sprint-16b.md); it is too wide for a margin of several.
  for (const id of star.childIds) {
    const b = getBody(sys, id);
    if (b.class !== 'star' || !b.orbit) continue;
    const { a, e } = b.orbit;
    bands.push([a * (1 - e) - soiRadiusOf(b), a * (1 + e) + soiRadiusOf(b)]);
  }
  const at = getBody(sys, near.id).orbit!.a;
  const radius = nearestClear(at, STAND_IN_STAR_RADII * star.radius, Infinity, bands);
  if (radius === null) throw new Error('standInHome: no clear orbit round the star');
  return { parentId: sys.rootId, radius, kind: 'star' };
}

/**
 * The stand-in's circular orbit at t = 0 about its home, in the map plane (the disk's, near every
 * planet's orbit), so a transfer to another planet leaves in plane; a planet's equator can be tilted
 * far from it, which made ejections cost more than the stand-in carries (S13-32).
 */
export function standInOrbit(sys: BodySystem, home: StandInHome): OrbitState {
  const body = getBody(sys, home.parentId);
  return orbitFromInput(
    sys,
    {
      parentId: home.parentId,
      periapsisAltitude: home.radius - body.radius,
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
 * the default impact alarm; and the record of how the system was made (S16e-7), which the world doesn't
 * hold. Deterministic. Throws RangeError for an invalid seed (S13-2).
 */
export function createGeneratedWorld(
  seed: string,
  epochJd: number,
  impactLead: number,
): { world: World; record: SystemRecord } {
  const { system, record } = generateSystem({ seed, epochJd });
  const world = createWorld(system, 0);
  const design = registry.design(STAND_IN_DESIGN);
  if (!design) throw new Error(`Unknown design: ${STAND_IN_DESIGN}`);
  const seq = world.nextShipSeq;
  const orbit = standInOrbit(system, standInHome(system, record.summary));
  addShip(world, createShip(`ship-${seq}`, seq, STAND_IN_NAME, design, orbit));
  addAlarm(world, {
    scope: { kind: 'global' },
    trigger: { kind: 'event-type', type: 'impact' },
    leadTime: impactLead,
    enabled: true,
    isDefault: true,
  });
  return { world, record };
}
