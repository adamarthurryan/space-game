/**
 * The conversion: the working system → an ordinary `BodySystem` at `epochJd` (S13-1), with the
 * names (decision 627), orbits, spins, present-day worlds and atmospheres.
 *
 * - **Orbits.** a, e and i come from the stages (S13-21); the node, periapsis and mean anomaly at
 *   t = 0 are drawn from each body's stream in the `conversion` stream. The disk's plane is the
 *   map's (ecliptic) plane, so orbits carry no reference plane (S13-25). n = √(μ★ + μ) / a³.
 * - **Spins** (S13-23). A tidally locked planet (`tides.ts`) has its orbit's pole, and its day is
 *   its year. Others get a day of 8 to 40 hours (log-uniform) and a tilt from their orbit's pole,
 *   usually small. Poles are converted to RA and Dec in ICRF, which `BodyRotation` expects; a
 *   spin whose axis points below the map plane takes the opposite pole and a negative rate, as
 *   the IAU does for retrograde rotators.
 * - **The star** spins every 10 to 40 days about a pole a few degrees from the disk's (Rayleigh 5°),
 *   widely after a hot giant's migration (step 7b of sprint 15). The disk stays the reference plane.
 * - **Moons** (S14-22, S14-23). A disk moon's orbit has its planet's equator as reference plane,
 *   and goes round with the planet's spin; other moons' orbits are in the map plane. Moons made in
 *   place and large captured ones are locked to their planet, spinning about their orbit's pole.
 *   An unbroken resonant chain's members take angles that put them in resonance (S16c-6,
 *   `chainPhases`), from the same draws.
 * - **Small captured moons, asteroids and comets** spin every 4 to 20 hours about a random axis
 *   (S14-23). They have no atmosphere.
 * - **Radii** of moons and small bodies come from their ingredients' densities (S14-21).
 * - **The present day** (S15-31, S15-32): each planet and moon above the major-body mass carries
 *   the `world` stage 6 made, and its atmosphere height comes from that world's air.
 *   The seed of its surface is drawn here (S16d-10), from `conversion/<body>/surface`, so nothing else
 *   moves; until then it is 0. The edge of the polar caps on a world with seas is worked out here too
 *   (S16d-12, `capEdgeOf`), from the pole and spin made here.
 * - **A companion** (S16b-9) is a `'star'` body round the main one, `gen-companion`, "<star> B".
 * - **Rings** (S16b-20): a planet's come from `ws.rings`; one without has no `rings` key.
 * - **Deposits** (S16-9): every planet, moon and small body carries the list stage 6 placed
 *   (`ws.deposits`), on its `Body` and in its facts; empty where there are none. The star has none.
 *
 * All of a body's draws are made up front, from its own stream, so the lock rule never shifts
 * another draw and no body changes another's.
 */

import { next, nextUint32, normal, range, type Rng } from '../../foundation/math/rng';
import { AU_KM, DEG, SECONDS_PER_DAY, SECONDS_PER_HOUR, TWO_PI } from '../../foundation/math/units';
import {
  angleBetween,
  cross,
  normalize,
  scale as scaled,
  type Vec3,
} from '../../foundation/math/vec3';
import type { MeanElements, ReferencePlane } from '../../foundation/orbital/elements';
import { eclipticToEquatorial, planePole, planeToEcliptic } from '../../foundation/orbital/frames';
import {
  buildBodySystem,
  type BodyInput,
  type BodyRotation,
  type AtmosphereGas,
  type BackgroundGroup,
  type Belt,
  type BodySystem,
  type Rings,
  type WorldFacts,
} from '../../model/system/body';
import { SUN_RADIUS_KM } from './disk';
import { backgroundId } from './evolution/background';
import { beltId } from './evolution/belts';
import { capEdgeOf } from './evolution/capEdge';
import { companionName } from './companion';
import { fieldOf } from './evolution/fieldStrength';
import { lateOrbitScale, todayStar } from './lateStar';
import { isLockedMoon } from './moons';
import { chainPhases } from './resonance';
import { asteroidName, beltName, cometName, moonName, planetName, starName } from './names';
import {
  AIR_TOP,
  ALBEDO,
  conditionsOf,
  EARTH_RADIUS_KM,
  fluxFactor,
  GM_EARTH,
  GM_SUN,
  radiusOf,
  smallRadiusKm,
  totalMass,
} from './physical';
import { bodyRng, purposeRng, stageRng } from './seed';
import { smallBodyClass } from './smallBodies';
import { tiltIsFree } from './giantImpacts';
import { isLocked } from './tides';
import type { MoonFacts, PlanetFacts, SmallBodyFacts } from '../../model/system/record';
import { STAR_ID, type WorkingMoon, type WorkingSmallBody, type WorkingSystem } from './types';

// ---- Tunable draws ----------------------------------------------------------------------------

/** A free planet's day, hours: log-uniform (S13-23). */
export const DAY_HOURS = [8, 40] as const;
/** A star's rotation period, days: log-uniform. */
const STAR_DAY_DAYS = [10, 40] as const;
/**
 * The star's pole is tilted from the disk's (the map's) by a Rayleigh draw of this scale (step 7b of
 * sprint 15; the Sun's is 7°)…
 */
export const STAR_TILT_SCALE = 5 * DEG;
/**
 * …or of this one after a hot giant's migration, capped at 180°: hot Jupiters' stars are often
 * misaligned, some retrograde (about 8% of them past 90° at this scale).
 */
export const HOT_GIANT_STAR_TILT_SCALE = 40 * DEG;
/** Most tilts are |normal(0, this)|… */
const TILT_SD = 12 * DEG;
/** …and this share point anywhere (isotropic), retrograde included. */
const WILD_TILT_CHANCE = 0.1;
/** The day of a small captured moon, asteroid or comet, hours: log-uniform (S14-23). */
export const SMALL_BODY_DAY_HOURS = [4, 20] as const;

/**
 * Atmosphere heights (S15-32), km: giants and sub-Neptunes, which have no surface, keep this; a
 * scale height of hydrogen there is 100 to 700 km.
 */
export const GIANT_ATMOSPHERE_KM = 1000;
/** No solid body's air reaches higher than this, km: a thin air on a small moon would. */
export const MAX_ATMOSPHERE_KM = GIANT_ATMOSPHERE_KM;
/** The gas constant, J/(mol K). */
const GAS_CONSTANT = 8.314;
/** Molar masses, kg/mol, weighted by `molarMassOf` over the air's listed gases. */
export const MOLAR_MASS: Readonly<Record<Exclude<AtmosphereGas, 'none'>, number>> = {
  hydrogen: 0.002016,
  'carbon-dioxide': 0.04401,
  nitrogen: 0.028014,
  methane: 0.016043,
  water: 0.018015,
  'rock-vapour': 0.04408,
};

/** Bond albedo assumed for equilibrium temperatures (in `physical.ts`, for thin envelopes too). */
export { ALBEDO };

// ---- Rules --------------------------------------------------------------------------------------

/**
 * Equilibrium temperature, K, on an orbit of semi-major axis a (AU) and eccentricity e round a star
 * of this luminosity (L☉): the light averaged over the orbit (`fluxFactor`, S16c-9).
 */
export function equilibriumTemperature(luminosity: number, a: number, e: number): number {
  return (278.6 * ((1 - ALBEDO) * luminosity * fluxFactor(e)) ** 0.25) / Math.sqrt(a);
}

/**
 * A body's atmosphere height, km, from its present-day air (S15-32): the scale height RT/(μg) at
 * the surface (μ the air's mean, `molarMassOf`), times ln(P / `AIR_TOP`), the e-foldings down to the top: about 120 km for Earth,
 * 90 for Mars, 290 for Venus and Titan. Giants and envelopes keep `GIANT_ATMOSPHERE_KM`; an airless
 * body has none. `mu` in km³/s², `radiusKm` the surface's.
 */
export function atmosphereHeightOf(world: WorldFacts, mu: number, radiusKm: number): number {
  const { main, pressure } = world.atmosphere;
  if (pressure === undefined) return GIANT_ATMOSPHERE_KM;
  if (main === 'none' || !(pressure > AIR_TOP)) return 0;
  const gravity = (mu / radiusKm ** 2) * 1000;
  const scaleKm = (GAS_CONSTANT * world.temperature) / (molarMassOf(world) * gravity) / 1000;
  return Math.min(MAX_ATMOSPHERE_KM, scaleKm * Math.log(pressure / AIR_TOP));
}

/**
 * kg/mol: the mean molar mass of a world's air, its listed gases weighted by their pressures (step
 * 8b of planning/sprint-16c.md); the main gas's where none are listed.
 */
export function molarMassOf({ atmosphere: { gases, main } }: WorldFacts): number {
  let sum = 0;
  let weighted = 0;
  for (const [gas, p] of Object.entries(gases) as [keyof typeof MOLAR_MASS, number][]) {
    sum += p;
    weighted += p * MOLAR_MASS[gas];
  }
  if (sum > 0) return weighted / sum;
  if (main === 'none') throw new Error('An airless world has no molar mass');
  return MOLAR_MASS[main];
}

/** A unit vector in ecliptic axes as a pole's RA and Dec in ICRF. */
export function poleOf(v: Vec3): ReferencePlane {
  const q = eclipticToEquatorial(normalize(v));
  const ra = Math.atan2(q.y, q.x);
  return { poleRa: ra < 0 ? ra + TWO_PI : ra, poleDec: Math.asin(Math.max(-1, Math.min(1, q.z))) };
}

/** The pole of an orbit in the map plane (i from it, node λ), in ecliptic axes. */
export function orbitPole(i: number, lan: number): Vec3 {
  return { x: Math.sin(i) * Math.sin(lan), y: -Math.sin(i) * Math.cos(lan), z: Math.cos(i) };
}

/** A rotation about `axis` (the angular velocity's direction) at `rate` rad/s, IAU style. */
export function rotationAbout(axis: Vec3, rate: number, w0: number): BodyRotation {
  const down = axis.z < 0;
  const pole = poleOf(down ? { x: -axis.x, y: -axis.y, z: -axis.z } : axis);
  return { pole, w0, wRate: down ? -rate : rate };
}

/** `n` tilted by `tilt` towards the direction at `azimuth` round it. */
function tiltedAxis(n: Vec3, tilt: number, azimuth: number): Vec3 {
  const ref = Math.abs(n.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
  const u = normalize(cross(ref, n));
  const v = cross(n, u);
  const s = Math.sin(tilt);
  const c = Math.cos(tilt);
  const ca = Math.cos(azimuth);
  const sa = Math.sin(azimuth);
  return {
    x: c * n.x + s * (ca * u.x + sa * v.x),
    y: c * n.y + s * (ca * u.y + sa * v.y),
    z: c * n.z + s * (ca * u.z + sa * v.z),
  };
}

const logUniform = (rng: Rng, [lo, hi]: readonly [number, number]) => lo * (hi / lo) ** next(rng);

/** All of a planet's conversion draws (S13-3). */
export interface ConversionDraws {
  lan: number;
  argp: number;
  meanAnomaly: number;
  /** Hours. */
  day: number;
  tilt: number;
  tiltAzimuth: number;
  w0: number;
}

export function drawConversion(rng: Rng, free = false): ConversionDraws {
  const lan = range(rng, 0, TWO_PI);
  const argp = range(rng, 0, TWO_PI);
  const meanAnomaly = range(rng, 0, TWO_PI);
  const day = logUniform(rng, DAY_HOURS);
  const small = Math.abs(normal(rng, 0, TILT_SD));
  const wild = next(rng) < WILD_TILT_CHANCE;
  const isotropic = Math.acos(range(rng, -1, 1));
  const tiltAzimuth = range(rng, 0, TWO_PI);
  const w0 = range(rng, 0, TWO_PI);
  return { lan, argp, meanAnomaly, day, tilt: wild || free ? isotropic : small, tiltAzimuth, w0 };
}

/** All of a moon's or small body's conversion draws. The spin is only for one that isn't locked. */
interface SmallDraws {
  lan: number;
  argp: number;
  meanAnomaly: number;
  /** Hours. */
  day: number;
  /** The spin's axis, a unit vector from any direction, in ecliptic axes. */
  axis: Vec3;
  w0: number;
}

function drawSmall(rng: Rng): SmallDraws {
  const lan = range(rng, 0, TWO_PI);
  const argp = range(rng, 0, TWO_PI);
  const meanAnomaly = range(rng, 0, TWO_PI);
  const day = logUniform(rng, SMALL_BODY_DAY_HOURS);
  const axis = orbitPole(Math.acos(range(rng, -1, 1)), range(rng, 0, TWO_PI));
  const w0 = range(rng, 0, TWO_PI);
  return { lan, argp, meanAnomaly, day, axis, w0 };
}

// ---- One body's orbit and spin ------------------------------------------------------------------

/** A body's orbit: its shape from the stages (a in AU), its angles drawn; `mu` is both bodies'. */
function orbitOf(
  { a, e, i }: { a: number; e: number; i: number },
  { lan, argp, meanAnomaly }: Pick<SmallDraws, 'lan' | 'argp' | 'meanAnomaly'>,
  mu: number,
): MeanElements {
  const aKm = a * AU_KM;
  return { a: aKm, e, i, lan, argp, meanAnomaly, meanMotion: Math.sqrt(mu / aKm ** 3) };
}

/** A free small body's spin (S14-23). */
const freeSpin = (d: SmallDraws) =>
  rotationAbout(d.axis, TWO_PI / (d.day * SECONDS_PER_HOUR), d.w0);

/** A moon round its planet, whose spin is `spin` (S14-22, S14-23). `mu` is both bodies'. */
function moonMotion(
  moon: WorkingMoon,
  spin: BodyRotation,
  d: SmallDraws,
  mu: number,
): { orbit: MeanElements; rotation: BodyRotation } {
  let orbit = orbitOf(moon, d, mu);
  if (moon.plane === 'equator') {
    // `pole` is always the northern one: round a planet that spins backward about it, so does the moon.
    const i = spin.wRate < 0 ? Math.PI - moon.i : moon.i;
    orbit = { ...orbit, i, plane: { ...spin.pole } };
  }
  if (!isLockedMoon(moon)) return { orbit, rotation: freeSpin(d) };
  const normal = orbitPole(orbit.i, orbit.lan);
  const axis = orbit.plane ? planeToEcliptic(orbit.plane, normal) : normal;
  return { orbit, rotation: rotationAbout(axis, orbit.meanMotion, d.w0) };
}

/**
 * A planet's moons' draws (in `moons`' order) with an unbroken resonant chain's angles set by
 * `chainPhases` (S16c-6): each pair's resonant angle 0, each three's Laplace angle 180°. The same
 * draws, transformed; a broken chain drifts, so its members keep theirs.
 */
function withChainPhases(moons: readonly WorkingMoon[], draws: SmallDraws[]): SmallDraws[] {
  const members = moons
    .map((m, k) => ({ m, k }))
    .filter(({ m }) => m.chain && m.chain.brokenAt === undefined)
    .sort((p, q) => p.m.chain!.place - q.m.chain!.place);
  if (members.length < 2) return draws;
  const phased = chainPhases(
    members.map(({ k }) => draws[k]!),
    members.map(({ m }) => m.chain!.ratio),
  );
  const out = [...draws];
  members.forEach(({ k }, j) => (out[k] = { ...draws[k]!, ...phased[j]! }));
  return out;
}

// ---- The conversion -----------------------------------------------------------------------------

export interface Converted extends ConvertedFacts {
  system: BodySystem;
}

/** The conversion's facts, for the summary. */
export interface ConvertedFacts {
  /** The star's invented name. */
  name: string;
  /** Outward from the star. */
  planets: PlanetFacts[];
  /** By planet, then outward. */
  moons: MoonFacts[];
  /** The A numbers in order, then the C numbers. */
  smallBodies: SmallBodyFacts[];
}

/**
 * S13-1, S13-23 to S13-25, S14-21 to S14-24. Needs the star; planets are numbered by their final
 * distance.
 */
export function convertSystem(ws: WorkingSystem, epochJd: number): Converted {
  const { inputs, belts, background, facts } = convertBodies(ws);
  const system = buildBodySystem(
    epochJd,
    inputs,
    belts.length > 0 ? belts : undefined,
    background.length > 0 ? background : undefined,
  );
  return { system, ...facts };
}

/**
 * The conversion without building and validating the `BodySystem`, for a caller that only wants the
 * summary (`systemRows`). A system that fails validation is found by `convertSystem`.
 */
export const convertFacts = (ws: WorkingSystem): ConvertedFacts => convertBodies(ws).facts;

/** The bodies and belts to build the system from, and the facts beside them. */
function convertBodies(ws: WorkingSystem): {
  inputs: BodyInput[];
  belts: Belt[];
  background: BackgroundGroup[];
  facts: ConvertedFacts;
} {
  const { star } = ws;
  if (!star) throw new Error('convertSystem: the star is not made yet');
  const name = starName(stageRng(ws.seed, 'names'));
  const conversion = stageRng(ws.seed, 'conversion');
  // Today's star (S16b-11): a red giant's mass, radius, light and temperature, not its turnoff's.
  const today = todayStar(star);
  const scale = lateOrbitScale(star);
  const muStar = today.mass * GM_SUN;

  const starRng = bodyRng(conversion, STAR_ID);
  const starDay = logUniform(starRng, STAR_DAY_DAYS) * SECONDS_PER_DAY;
  const starW0 = range(starRng, 0, TWO_PI);
  // After the day and w0, so they are what they were before the tilt (step 7b).
  const tiltScale = ws.migration === 'hot-giant' ? HOT_GIANT_STAR_TILT_SCALE : STAR_TILT_SCALE;
  const starTilt = Math.min(Math.PI, tiltScale * Math.sqrt(-2 * Math.log(1 - next(starRng))));
  const starAxis = tiltedAxis({ x: 0, y: 0, z: 1 }, starTilt, range(starRng, 0, TWO_PI));
  const inputs: BodyInput[] = [
    {
      id: STAR_ID,
      name,
      class: 'star',
      parentId: null,
      mu: muStar,
      radius: today.radius * SUN_RADIUS_KM,
      atmosphereHeight: 0,
      rotation: rotationAbout(starAxis, TWO_PI / starDay, starW0),
      star: {
        type: star.type,
        luminosity: today.luminosity,
        temperature: today.temperature,
        ...(star.late ? { phase: star.late.phase } : {}),
      },
    },
  ];

  // A wide companion (S16b-9): a star on rails round the main one, its spin drawn like the main
  // star's from its own stream, about its orbit's pole.
  const { companion } = star;
  if (companion) {
    const rng = bodyRng(conversion, companion.id);
    const day = logUniform(rng, STAR_DAY_DAYS) * SECONDS_PER_DAY;
    const w0 = range(rng, 0, TWO_PI);
    const tilt = Math.min(Math.PI, STAR_TILT_SCALE * Math.sqrt(-2 * Math.log(1 - next(rng))));
    const pole = orbitPole(companion.i, companion.node);
    const axis = tiltedAxis(pole, tilt, range(rng, 0, TWO_PI));
    const mu = companion.mass * GM_SUN;
    inputs.push({
      id: companion.id,
      name: companionName(name),
      class: 'star',
      parentId: STAR_ID,
      mu,
      radius: companion.radius * SUN_RADIUS_KM,
      atmosphereHeight: 0,
      orbit: orbitOf(
        companion,
        { lan: companion.node, argp: companion.periapsis, meanAnomaly: companion.meanAnomaly },
        muStar + mu,
      ),
      rotation: rotationAbout(axis, TWO_PI / day, w0),
      star: {
        type: companion.type,
        luminosity: companion.luminosity,
        temperature: companion.temperature,
      },
    });
  }

  /** A planet's rings (S16b-20), without what only the facts say. */
  const ringsOf = (id: string): Rings | undefined => {
    const made = ws.rings.find((r) => r.planetId === id);
    if (!made) return undefined;
    const { inner, outer, kind, composition, mass, opticalDepth } = made;
    return { inner, outer, kind, composition, mass, opticalDepth };
  };

  /**
   * A stepped body's present day with its surface's seed, from a stream of its own (S16d-10), and its
   * polar caps where it has seas and isn't locked to its star (S16d-12). `starOrbit` is the pole of its
   * orbit round the star, a moon's planet's: undefined for a body locked to it. Its magnetic field goes
   * by its size and spin, and by that seed (S16e-8).
   */
  const worldOf = (
    id: string,
    { rotation, ...size }: { mu: number; radius: number; rotation: BodyRotation },
    starOrbit: Vec3 | undefined,
  ): WorldFacts | undefined => {
    const before = ws.worlds[id];
    if (!before) return undefined;
    const seed = nextUint32(purposeRng(conversion, id, 'surface'));
    const field = fieldOf(ws.dynamos[id], { rotation, ...size }, { ...before, seed });
    const world: WorldFacts = { ...before, seed, field };
    const sunlight = ws.sunlight[id];
    if (sunlight === undefined || !starOrbit) return world;
    const { temperature, atmosphere } = world;
    const axis = scaled(planePole(rotation.pole), Math.sign(rotation.wRate));
    const tilt = angleBetween(axis, starOrbit);
    const spin = Math.abs(rotation.wRate);
    const capEdge = capEdgeOf({ temperature, atmosphere, sunlight, tilt, spin });
    return { ...world, ice: { ...world.ice, ...(capEdge === undefined ? {} : { capEdge }) } };
  };

  // Every planet, moon and small body carries its list, empty if it has none (S16-9).
  const depositsOf = (id: string) => ws.deposits[id] ?? [];

  const planets: PlanetFacts[] = [];
  const outward = [...ws.bodies].sort((p, q) => p.a - q.a);
  outward.forEach((b, k) => {
    const d = drawConversion(bodyRng(conversion, b.id), tiltIsFree(ws, b.id));
    const mass = totalMass(b.mass);
    // At the present day: a thin envelope's size depends on its flux and age (S15-17).
    const radius = radiusOf(b.mass, conditionsOf(b, today));
    const temperature = equilibriumTemperature(today.luminosity, b.a, b.e);
    const mu = mass * GM_EARTH;
    // A node a stage fixed (the Kozai step, S16b-31) stands; the draw is made all the same.
    const lan = b.lan ?? d.lan;
    const orbit = orbitOf(b, { ...d, lan }, muStar + mu);
    // Locked by the tides it had before its orbit widened (S16b-13), as stage 6 stepped it.
    const locked = isLocked(scale === 1 ? b : { ...b, a: b.a / scale }, star);
    const n = orbitPole(b.i, lan);
    const rotation = locked
      ? rotationAbout(n, orbit.meanMotion, d.w0)
      : rotationAbout(
          tiltedAxis(n, d.tilt, d.tiltAzimuth),
          TWO_PI / (d.day * SECONDS_PER_HOUR),
          d.w0,
        );
    const planet = planetName(name, k + 1);
    const rings = ringsOf(b.id);
    const world = worldOf(
      b.id,
      { mu, radius: radius * EARTH_RADIUS_KM, rotation },
      locked ? undefined : n,
    );
    if (!world) throw new Error(`convertSystem: ${b.id} has no present day (stage 6)`);
    inputs.push({
      id: b.id,
      name: planet,
      class: 'planet',
      parentId: STAR_ID,
      mu,
      radius: radius * EARTH_RADIUS_KM,
      atmosphereHeight: atmosphereHeightOf(world, mu, radius * EARTH_RADIUS_KM),
      orbit,
      rotation,
      // buildBodySystem copies its inputs, and summaryOf the facts.
      world,
      deposits: depositsOf(b.id),
      ...(rings ? { rings } : {}),
    });
    planets.push({
      id: b.id,
      name: planet,
      kind: b.kind,
      mass: { ...b.mass },
      radius,
      a: b.a,
      temperature,
      locked,
      envelope: b.mass.gas / mass,
      world,
      runaway: ws.states[b.id]?.runaway ?? false,
      deposits: depositsOf(b.id),
    });
  });

  const moons: MoonFacts[] = [];
  for (const planet of planets) {
    const host = inputs.find((b) => b.id === planet.id)!;
    const own = ws.moons.filter((m) => m.planetId === planet.id).sort((p, q) => p.a - q.a);
    const draws = withChainPhases(
      own,
      own.map((m) => drawSmall(bodyRng(conversion, m.id))),
    );
    own.forEach((m, k) => {
      const d = draws[k]!;
      const mu = totalMass(m.mass) * GM_EARTH;
      const radius = smallRadiusKm(m.mass);
      const name = moonName(planet.name, k + 1);
      // Moons above the major-body mass only (S15-2).
      const motion = moonMotion(m, host.rotation!, d, host.mu + mu);
      const { i, lan } = host.orbit!;
      const world = worldOf(m.id, { mu, radius, rotation: motion.rotation }, orbitPole(i, lan));
      inputs.push({
        id: m.id,
        name,
        class: 'moon',
        parentId: planet.id,
        mu,
        radius,
        atmosphereHeight: world ? atmosphereHeightOf(world, mu, radius) : 0,
        ...motion,
        ...(world ? { world } : {}),
        deposits: depositsOf(m.id),
      });
      moons.push({
        id: m.id,
        name,
        planetId: planet.id,
        origin: m.origin,
        mass: { ...m.mass },
        radius,
        a: (m.a * AU_KM) / host.radius,
        ...(world ? { world } : {}),
        deposits: depositsOf(m.id),
        ...(m.chain ? { chain: { ...m.chain, ratio: [...m.chain.ratio] } } : {}),
        ...(m.forcedE !== undefined ? { forcedE: m.forcedE } : {}),
      });
    });
  }

  const smallBodies: SmallBodyFacts[] = [];
  const addAll = (list: WorkingSmallBody[], nameOf: (star: string, n: number) => string) => {
    // Largest first (S14-24); the sort keeps ties in the order of their IDs.
    const sized = list.map((body) => ({ body, radius: smallRadiusKm(body.mass) }));
    sized.sort((p, q) => q.radius - p.radius);
    sized.forEach(({ body: b, radius }, k) => {
      const d = drawSmall(bodyRng(conversion, b.id));
      const mu = totalMass(b.mass) * GM_EARTH;
      const common = {
        id: b.id,
        name: nameOf(name, k + 1),
        // A comet a red giant dried out is an extinct one, an asteroid (S16b-14); it keeps its name.
        class: b.dried && b.group === 'comet' ? 'asteroid' : smallBodyClass(b.group, radius),
      };
      inputs.push({
        ...common,
        parentId: STAR_ID,
        mu,
        radius,
        atmosphereHeight: 0,
        orbit: orbitOf(b, d, muStar + mu),
        rotation: freeSpin(d),
        deposits: depositsOf(b.id),
      });
      smallBodies.push({
        ...common,
        group: b.group,
        mass: { ...b.mass },
        radius,
        a: b.a,
        e: b.e,
        melt: b.melt ?? 'none',
        brokenCore: b.brokenCore ?? false,
        deposits: depositsOf(b.id),
      });
    });
  };
  addAll(
    ws.smallBodies.filter((b) => b.group !== 'comet'),
    asteroidName,
  );
  addAll(
    ws.smallBodies.filter((b) => b.group === 'comet'),
    cometName,
  );

  // Each belt with a population (S16b-16), outward; no list without any.
  const belts = ws.belts
    .flatMap(({ group, inner, outer, population }): Belt[] =>
      population
        ? [
            {
              id: beltId(group),
              name: beltName(
                name,
                group === 'outer-belt' && (population.kind === 'kuiper' || ws.belts.length > 1),
              ),
              parentId: STAR_ID,
              inner: inner * AU_KM,
              outer: outer * AU_KM,
              ...population,
            },
          ]
        : [],
    )
    .sort((p, q) => p.inner - q.inner);
  // The asteroids outside them (step 16e of sprint 16c), in the generator's order.
  const background = ws.background.map((group): BackgroundGroup => ({
    ...group,
    id: backgroundId(group),
    parentId: STAR_ID,
    inner: group.inner * AU_KM,
    outer: group.outer * AU_KM,
  }));
  return { inputs, belts, background, facts: { name, planets, moons, smallBodies } };
}
