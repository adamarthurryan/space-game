/**
 * The moons (S14-9 to S14-14), a step of stage 5. A moon comes to its planet in one of three ways,
 * which its orbit and make-up give away:
 *
 * - **From the giant's own disk** (S14-9): a row of round orbits in the planet's equator, spaced by
 *   the planets' rule (`spacing.ts`), icier outward, by the disk's own temperature (S16c-43,
 *   `giantDisk.ts`); the inner ones may lock into a resonant chain
 *   at exact period ratios (S16c-6, `resonance.ts`).
 * - **From a giant impact** on a solid planet (S14-10): one heavy moon of the planet's outer layers,
 *   so with little iron, near the map plane.
 * - **By capture**: small ones far out on stretched, tilted or backward orbits, made as asteroids
 *   are (S14-11), or a single large one close in, round and backward, like Triton (S14-12).
 *
 * A planet locked to its star has none (S14-14). Round a giant, disk moons stay inside 7% of the
 * sphere of influence and captured ones outside it (S14-13's empty band to 15% was dropped).
 *
 * Every limit on distance holds for the whole orbit, closest or farthest point, not only for a.
 * A planet's draws come from its own stream, all up front, and each moon's from the moon's. Moons
 * stay in working units here, in AU from the planet; the conversion makes their orbits.
 */

import { chance, int, next, normal, range, type Rng } from '../../foundation/math/rng';
import { AU_KM, DEG } from '../../foundation/math/units';
import { laplaceSoiRadius } from '../../foundation/orbital/soi';
import type { BodyId } from '../../model/system/body';
import { drawMakeUp, ICE_SPREAD, iceRatios, IRON_SHARE, solidMakeUp } from './cores';
import { giantDiskTemperature, moonIces, quietDiskTemperature } from './giantDisk';
import { settledTime, withEntries } from './history';
import {
  conditionsOf,
  EARTH_RADIUS_KM,
  radiusOf,
  REFERENCE_CONDITIONS,
  scaleMass,
  smallMassOf,
  totalMass,
} from './physical';
import { drawChain, placeChain } from './resonance';
import { purposeRng } from './seed';
import { EARTH_MASSES_PER_SUN, minOuterDistance } from './spacing';
import { isLocked } from './tides';
import type {
  DiskFacts,
  HistoryEntry,
  Ingredient,
  StarFacts,
  WorkingBody,
  WorkingMoon,
  WorkingSystem,
} from './types';

// ---- Tunable draws ----------------------------------------------------------------------------

/**
 * Round a giant, disk moons and the large captured one stay inside this share of its sphere of
 * influence (S14-9, S14-12), and small captured ones come no closer (S14-11). Step 7b of sprint 15
 * dropped S14-13's empty band, from here to 15%, kept for the stand-in: it now finds a gap.
 */
export const INNER_REGION = 0.07;

/** Disk moons start this far out, in planet radii (S14-9). The giant needs room for all of it. */
export const DISK_MOON_START = [5, 8] as const;
/** …and reach this far, in planet radii, if the sphere of influence lets them. */
export const DISK_MOON_REACH = 40;
export const MAX_DISK_MOONS = 6;
/** The gap between neighbours as a ratio of distances: log-normal, and never closer than the spacing rule. */
const DISK_GAP_RATIO_MEDIAN = 1.6;
const DISK_GAP_RATIO_LN_SD = 0.12;
/** A giant's disk moons together, as a share of its mass: log-normal, within the range. */
const DISK_MASS_MEDIAN = 1e-4;
const DISK_MASS_LN_SD = 0.4;
export const DISK_MASS_RANGE = [3e-5, 2.5e-4] as const;
/** Each moon's part of that varies by this much (log-normal). */
const DISK_MOON_LN_SD = 0.6;
/** Moons made in place, and the large captured one, are nearly round: e up to this… */
export const ROUND_E = 0.01;
/** …and disk moons lie this close to the planet's equator. */
export const DISK_MOON_TILT = 1 * DEG;

/**
 * The share of solid planets of at least `IMPACT_MOON_MIN_MASS`, with room and not locked, that a
 * giant impact gave a moon (S14-10, S16c-44): the Solar System's, one (Earth) of its four rocky
 * planets. An input, not tuned: how many keep one depends on how many are locked to their star or
 * have no room. 0.1 before sprint 16c's step 10.
 */
export const IMPACT_MOON_CHANCE = 0.25;
/** M⊕: the lightest of the four planets that share counts, Mercury (0.055). Lighter ones get none. */
export const IMPACT_MOON_MIN_MASS = 0.05;
/**
 * Years after a planet is in place for a giant impact on it, log-uniform (S16c-44): the embryos left
 * among the planets strike them within the first ~100 Myr (the Moon-forming impact came about 30 to
 * 100 Myr after the Solar System began: Kleine et al. 2009; Jacobson et al. 2014, Nature 508, 84).
 */
export const EMBRYO_TIME = [1e7, 1e8] as const;
/** Its share of the planet's mass: log-uniform. */
export const IMPACT_MOON_MASS = [0.003, 0.03] as const;
/** Its distance, in planet radii (log-uniform), kept within `FORWARD_HILL` too. */
export const IMPACT_MOON_RADII = [10, 60] as const;
export const IMPACT_MOON_E = 0.06;
export const IMPACT_MOON_TILT = 15 * DEG;
/** Its iron share, relative to the planet's. */
export const IMPACT_IRON = 0.2;

/** A giant with room gets 0 to this many small captured moons, each number as likely (S14-11). */
export const MAX_CAPTURED = 4;
/** The share of solid planets with no other moon, not locked, that captured one or two. */
export const SOLID_CAPTURE_CHANCE = 0.15;
const MAX_SOLID_CAPTURED = 2;
/** km: log-uniform. */
export const CAPTURED_RADIUS = [5, 120] as const;
export const CAPTURED_E = [0.1, 0.5] as const;
const BACKWARD_CHANCE = 0.5;
/** Tilts from the map plane. */
export const BACKWARD_TILT = [120 * DEG, 175 * DEG] as const;
export const FORWARD_TILT = [25 * DEG, 60 * DEG] as const;
/** Captured moons stay at least this many planet radii out… */
export const CAPTURED_MIN_RADII = 8;
/** …and within this share of the sphere of influence… */
export const CAPTURED_MAX_SOI = 0.85;
/** …and of the Hill radius: orbits stay bound this far out, farther if they go backward. */
export const FORWARD_HILL = 0.4;
export const BACKWARD_HILL = 0.6;

/** The share of giants with room that captured one large moon instead of making their own (S14-12). */
export const LARGE_CAPTURE_CHANCE = { 'ice-giant': 0.1, 'gas-giant': 0.05 } as const;
/** Its distance, in planet radii. */
export const LARGE_CAPTURE_RADII = [10, 20] as const;
/** Its mass, M⊕: log-uniform. Triton's is 0.0036. */
export const LARGE_CAPTURE_MASS = [5e-4, 5e-3] as const;

/** A captured moon formed this far from the star, relative to the planet's final distance. */
const CAPTURED_FROM = [0.7, 1.5] as const;
/**
 * When a giant's disk moons are made, as shares of the time from the planet's forming to the end of
 * the gas disk: the moons we see are the last ones its disk made, as the gas waned (Canup & Ward
 * 2006), so they formed a few million years after the first solids, with little aluminium-26 left
 * (Callisto never melted through). Uniform. Step 7 of sprint 15; before, 10⁴ to 10⁶ years after the
 * planet, which melted them all.
 */
export const DISK_MOON_TIME = [0.5, 1] as const;
/** …but at least this many years after the planet (one that formed as the gas went). */
export const DISK_MOON_MIN_DELAY = 1e5;
/** Years after the planet settles for a capture: log-uniform. */
const LATE_DELAY = [1e7, 1e8] as const;
/** The first asteroids form this many years after the collapse; the last when the gas is gone. */
const ASTEROID_FORMED_FROM = 1e5;

const logUniform = (rng: Rng, lo: number, hi: number) => lo * (hi / lo) ** next(rng);

// ---- Room ---------------------------------------------------------------------------------------

/** The lengths a planet's moons are measured by, AU. */
export interface PlanetReach {
  /** The planet's radius. */
  radius: number;
  /** Its sphere of influence, as the map has it. */
  soi: number;
  /** Its Hill radius at its closest approach to the star. */
  hill: number;
}

export function reachOf(
  planet: WorkingBody,
  starMass: number,
  conditions = REFERENCE_CONDITIONS,
): PlanetReach {
  const ratio = totalMass(planet.mass) / (starMass * EARTH_MASSES_PER_SUN);
  return {
    radius: (radiusOf(planet.mass, conditions) * EARTH_RADIUS_KM) / AU_KM,
    soi: laplaceSoiRadius(planet.a, ratio, 1),
    hill: planet.a * (1 - planet.e) * Math.cbrt(ratio / 3),
  };
}

const isGiant = (planet: WorkingBody) => planet.kind === 'gas-giant' || planet.kind === 'ice-giant';

/** Whether a giant has room for moons (S14-9): its inner region reaches past where they start. */
export const giantHasRoom = ({ soi, radius }: PlanetReach) =>
  INNER_REGION * soi >= DISK_MOON_START[1] * radius;

/** Where a small captured moon may go: the closest and farthest it may come, and the largest e that fits. */
function captureZone({ radius, soi, hill }: PlanetReach, backward: boolean) {
  const inner = Math.max(INNER_REGION * soi, CAPTURED_MIN_RADII * radius);
  const outer = Math.min(CAPTURED_MAX_SOI * soi, (backward ? BACKWARD_HILL : FORWARD_HILL) * hill);
  return { inner, outer, maxE: Math.min(CAPTURED_E[1], (outer - inner) / (outer + inner)) };
}

/** Whether a small captured moon fits, whichever way it goes. */
const captureHasRoom = (reach: PlanetReach) => captureZone(reach, false).maxE >= CAPTURED_E[0];

/** The farthest an impact moon may be, AU, so that its whole orbit is inside the Hill limit. */
const impactLimit = ({ radius, hill }: PlanetReach) =>
  Math.min(IMPACT_MOON_RADII[1] * radius, (FORWARD_HILL * hill) / (1 + IMPACT_MOON_E));

// ---- One planet's moons -------------------------------------------------------------------------

/** What a planet's moons are drawn from. */
interface Host {
  planet: WorkingBody;
  star: StarFacts;
  disk: DiskFacts;
  reach: PlanetReach;
  /** Years: when the planet is in place. */
  settled: number;
}

/** The farthest a disk moon's apoapsis may lie from its giant, AU (S14-9). */
export const diskMoonLimit = ({ soi, radius }: PlanetReach): number =>
  Math.min(INNER_REGION * soi, DISK_MOON_REACH * radius);

/** A moon before it has its ID, and its history's entry. */
type Made = Omit<WorkingMoon, 'id' | 'planetId'> & { event: string; time: number };

/** A disk moon's own draws, apart from where it goes. */
function drawDiskMoon(rng: Rng) {
  return {
    start: range(rng, ...DISK_MOON_START),
    gap: Math.exp(normal(rng, Math.log(DISK_GAP_RATIO_MEDIAN), DISK_GAP_RATIO_LN_SD)),
    weight: Math.exp(normal(rng, 0, DISK_MOON_LN_SD)),
    ironShare: range(rng, ...IRON_SHARE),
    iceSpread: range(rng, ...ICE_SPREAD),
    e: range(rng, 0, ROUND_E),
    i: range(rng, 0, DISK_MOON_TILT),
    when: range(rng, ...DISK_MOON_TIME),
  };
}

/**
 * The moons a giant's own disk made (S14-9), outward; `massShare` is theirs together, of the
 * planet's mass. `moonRng(n)` is the stream of the planet's n-th moon.
 *
 * Their ices go by the temperature of the giant's disk where each formed (S16c-43): how much water,
 * and which other ices (`iceFrom`). Round a giant that formed inside the star's water line there are
 * none: that region stays dry as the disk cools, the ice drifting past being held up farther out
 * (Morbidelli et al. 2016, "Fossilized condensation lines", Icarus 267, 368).
 */
function diskMoons(host: Host, massShare: number, moonRng: (n: number) => Rng): Made[] {
  const { planet, star, disk, reach } = host;
  const planetMass = totalMass(planet.mass);
  const all = massShare * planetMass;
  const limit = diskMoonLimit(reach);

  const placed: (ReturnType<typeof drawDiskMoon> & { a: number })[] = [];
  while (placed.length < MAX_DISK_MOONS) {
    const d = drawDiskMoon(moonRng(placed.length + 1));
    const last = placed.at(-1);
    let a: number;
    if (last) {
      // Their masses aren't shared out yet, but no pair is heavier than all of them together.
      const spaced = minOuterDistance(
        { a: last.a, mass: all },
        0,
        planetMass / EARTH_MASSES_PER_SUN,
      );
      a = Math.max(last.a * d.gap, spaced * (1 + 1e-9));
      if (a * (1 + d.e) > limit) break;
    } else {
      a = Math.min(d.start * reach.radius, limit / (1 + d.e));
    }
    placed.push({ ...d, a });
  }

  const weights = placed.reduce((sum, d) => sum + d.weight, 0);
  const dry = planet.formedAt < disk.iceLines.water;
  const around = quietDiskTemperature(star, planet.a);
  const radius = (reach.radius * AU_KM) / EARTH_RADIUS_KM;
  const gasLeft = Math.max(0, disk.lifetime - planet.formedTime);
  return placed.map((d) => {
    const t = giantDiskTemperature(planetMass, radius, d.a / reach.radius, around);
    const { kept, iceFrom } = moonIces(star, disk, t);
    const ices = iceRatios(disk, iceFrom);
    const icy = dry ? 0 : kept * d.iceSpread;
    const makeUp = solidMakeUp({ water: ices.water * icy, ices: ices.ices * icy }, d.ironShare);
    const time = planet.formedTime + Math.max(DISK_MOON_MIN_DELAY, gasLeft * d.when);
    return {
      origin: 'disk',
      mass: scaleMass(makeUp, (all * d.weight) / weights),
      a: d.a,
      e: d.e,
      i: d.i,
      plane: 'equator',
      formedAt: planet.a,
      iceFrom,
      formedTime: time,
      event: 'formed',
      time,
    };
  });
}

/** Where, when and of what a captured moon formed, and when it was captured. */
function drawCaptured({ planet, disk, settled }: Host, rng: Rng) {
  const formedAt = planet.a * logUniform(rng, ...CAPTURED_FROM);
  return {
    formedAt,
    formedTime: logUniform(rng, ASTEROID_FORMED_FROM, disk.lifetime),
    makeUp: drawMakeUp(rng, disk, formedAt),
    time: settled + logUniform(rng, ...LATE_DELAY),
  };
}

/** A large captured moon (S14-12), or null if the giant's inner region is too small for its orbit. */
function largeCaptured(host: Host, rng: Rng): Made | null {
  const { makeUp, ...from } = drawCaptured(host, rng);
  const mass = logUniform(rng, ...LARGE_CAPTURE_MASS);
  const e = range(rng, 0, ROUND_E);
  const i = range(rng, ...BACKWARD_TILT);
  const { radius, soi } = host.reach;
  const inner = LARGE_CAPTURE_RADII[0] * radius;
  const outer = Math.min(LARGE_CAPTURE_RADII[1] * radius, (INNER_REGION * soi) / (1 + e));
  if (outer < inner) return null;
  const a = range(rng, inner, outer);
  return {
    ...from,
    origin: 'capture',
    mass: scaleMass(makeUp, mass),
    a,
    e,
    i,
    plane: 'map',
    event: 'captured',
  };
}

/** A small captured moon (S14-11). Needs `captureHasRoom`. */
function smallCaptured(host: Host, rng: Rng): Made {
  const { makeUp, ...from } = drawCaptured(host, rng);
  const radius = logUniform(rng, ...CAPTURED_RADIUS);
  const backward = chance(rng, BACKWARD_CHANCE);
  const i = range(rng, ...(backward ? BACKWARD_TILT : FORWARD_TILT));
  const { inner, outer, maxE } = captureZone(host.reach, backward);
  const e = range(rng, CAPTURED_E[0], maxE);
  const a = logUniform(rng, inner / (1 - e), outer / (1 + e));
  return {
    ...from,
    origin: 'capture',
    mass: smallMassOf(makeUp, radius),
    a,
    e,
    i,
    plane: 'map',
    event: 'captured',
  };
}

/** What a giant impact throws off a planet: its make-up with a fifth of the iron (S14-10). */
export function impactMakeUp(planet: WorkingBody['mass']): Record<Ingredient, number> {
  const solid = scaleMass({ ...planet, gas: 0 }, 1 / (totalMass(planet) - planet.gas));
  const iron = solid.iron * IMPACT_IRON;
  return { ...scaleMass(solid, (1 - iron) / (1 - solid.iron)), iron };
}

/**
 * Whether an embryo struck a planet hard enough to give it a moon, by its `draw` (0 to 1), whatever
 * room there is for one (S16c-44). Step 11 of sprint 16c (S16c-38) takes this over with the other
 * giant impacts.
 */
export const embryoStrikes = (planet: WorkingBody, draw: number): boolean =>
  totalMass(planet.mass) >= IMPACT_MOON_MIN_MASS && draw < IMPACT_MOON_CHANCE;

/** The moon a giant impact made (S14-10). Needs `impactLimit` to be past the nearest distance. */
function impactMoon({ planet, reach, settled }: Host, rng: Rng): Made {
  const share = logUniform(rng, ...IMPACT_MOON_MASS);
  const a = logUniform(rng, IMPACT_MOON_RADII[0] * reach.radius, impactLimit(reach));
  const e = range(rng, 0, IMPACT_MOON_E);
  const i = range(rng, 0, IMPACT_MOON_TILT);
  const time = settled + logUniform(rng, ...EMBRYO_TIME);
  return {
    origin: 'impact',
    mass: scaleMass(impactMakeUp(planet.mass), share * totalMass(planet.mass)),
    a,
    e,
    i,
    plane: 'map',
    formedAt: planet.a,
    // Its ices are the planet's, from where the planet formed (S16c-43).
    iceFrom: planet.formedAt,
    formedTime: time,
    event: 'giant-impact',
    time,
  };
}

/** A planet's own draws, all made whatever it turns out to have. */
function drawPlanet(rng: Rng) {
  const diskMass = Math.exp(normal(rng, Math.log(DISK_MASS_MEDIAN), DISK_MASS_LN_SD));
  return {
    diskMass: Math.min(DISK_MASS_RANGE[1], Math.max(DISK_MASS_RANGE[0], diskMass)),
    large: next(rng),
    captured: int(rng, 0, MAX_CAPTURED),
    impact: next(rng),
    solidCapture: next(rng),
    solidCaptured: int(rng, 1, MAX_SOLID_CAPTURED),
  };
}

/**
 * A planet's moons, inner first. `moonRng(n)` is the stream of its n-th moon, and `chainRng` its
 * resonance stream (S16c-6), read only once its disk moons are made.
 */
function moonsOf(
  host: Host,
  planetRng: Rng,
  moonRng: (n: number) => Rng,
  chainRng: () => Rng,
): Made[] {
  const { planet, reach } = host;
  const d = drawPlanet(planetRng);
  const small = (count: number, after: number) =>
    Array.from({ length: count }, (_, k) => smallCaptured(host, moonRng(after + k + 1)));

  if (isGiant(planet)) {
    if (!giantHasRoom(reach)) return [];
    const chanceOfLarge = LARGE_CAPTURE_CHANCE[planet.kind as keyof typeof LARGE_CAPTURE_CHANCE];
    const large = d.large < chanceOfLarge ? largeCaptured(host, moonRng(1)) : null;
    const inner = large ? [large] : withChain(host, diskMoons(host, d.diskMass, moonRng), chainRng);
    return [...inner, ...(captureHasRoom(reach) ? small(d.captured, inner.length) : [])];
  }
  const impactRoom = impactLimit(reach) >= IMPACT_MOON_RADII[0] * reach.radius;
  if (impactRoom && embryoStrikes(planet, d.impact)) return [impactMoon(host, moonRng(1))];
  if (d.solidCapture < SOLID_CAPTURE_CHANCE && captureHasRoom(reach)) {
    return small(d.solidCaptured, 0);
  }
  return [];
}

/**
 * A giant's disk moons with its resonant chain placed (S16c-6, `resonance.ts`), from its own stream,
 * drawn after the moons' own draws. Without a chain they come back exactly as they were. A moon the
 * chain pushed past the limit is dropped, so the captured moons after it take the next IDs and their
 * streams (S14-4).
 */
function withChain(host: Host, made: Made[], chainRng: () => Rng): Made[] {
  if (made.length < 2) return made;
  const { planet, reach, star } = host;
  return placeChain(
    made,
    { kind: planet.kind, mass: totalMass(planet.mass), limit: diskMoonLimit(reach), age: star.age },
    drawChain(chainRng()),
  );
}

/**
 * Whether a moon is tidally locked to its planet (S14-23): those made in place, and the large
 * captured one, whose orbit the tides have made round; not the small captured ones.
 */
export const isLockedMoon = (m: WorkingMoon) => m.origin !== 'capture' || m.e <= ROUND_E;

// ---- The step -----------------------------------------------------------------------------------

/** The ID of a planet's n-th moon made (S14-4), from 1. */
export const moonId = (planet: BodyId, n: number): BodyId => `${planet}-m${n}`;

/** Gives the planets their moons. Changes no planet; a giant impact is in its history too. */
export function addMoons(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const { star, disk } = ws;
  if (!star || !disk) throw new Error('addMoons: the star and disk are not made yet (stages 1, 2)');
  const moons = [...ws.moons];
  let { history } = ws;
  for (const planet of ws.bodies) {
    if (isLocked(planet, star)) continue;
    const host = {
      planet,
      star,
      disk,
      reach: reachOf(planet, star.mass, conditionsOf(planet, star)),
      settled: settledTime(ws, planet),
    };
    const made = moonsOf(
      host,
      purposeRng(rng, planet.id, 'moons'),
      (n) => purposeRng(rng, moonId(planet.id, n), 'moon'),
      () => purposeRng(rng, planet.id, 'resonance'),
    );
    made.forEach(({ event, time, ...moon }, k) => {
      const id = moonId(planet.id, k + 1);
      moons.push({ id, planetId: planet.id, ...moon });
      const entry = (data: HistoryEntry['data']): HistoryEntry[] => [
        { stage: 'bombardment', time, event, data: { ...data, mass: totalMass(moon.mass) } },
      ];
      // `a` is in AU from the planet.
      history = withEntries(history, id, entry({ planet: planet.id, a: moon.a }));
      if (moon.origin === 'impact') {
        history = withEntries(history, planet.id, entry({ moon: id }));
      }
    });
  }
  return { ...ws, moons, history };
}
