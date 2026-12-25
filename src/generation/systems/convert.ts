/**
 * The conversion: the working system → an ordinary `BodySystem` at `epochJd` (S13-1), with the
 * names (decision 627), orbits, spins and placeholder atmospheres.
 *
 * - **Orbits.** a, e and i come from the stages (S13-21); the node, periapsis and mean anomaly at
 *   t = 0 are drawn from each body's stream in the `conversion` stream. The disk's plane is the
 *   map's (ecliptic) plane, so orbits carry no reference plane (S13-25). n = √(μ★ + μ) / a³.
 * - **Spins** (S13-23). A planet is tidally locked when its locking time (Gladman et al. 1996:
 *   ω a⁶ I Q / (3 G M★² k₂ R⁵), from a 12-hour day) is shorter than the star's age: its pole is
 *   its orbit's and its day its year. Others get a day of 8 to 40 hours (log-uniform) and a tilt
 *   from their orbit's pole, usually small. Poles are converted to RA and Dec in ICRF, which
 *   `BodyRotation` expects; a spin whose axis points below the map plane takes the opposite
 *   pole and a negative rate, as the IAU does for retrograde rotators.
 * - **Atmospheres** are placeholders until sprint 15 (S13-24).
 *
 * All of a body's draws are made up front, so the lock rule never shifts another draw.
 */

import { next, normal, range, type Rng } from '../../foundation/math/rng';
import {
  AU_KM,
  DEG,
  G,
  SECONDS_PER_DAY,
  SECONDS_PER_HOUR,
  TWO_PI,
} from '../../foundation/math/units';
import { cross, normalize, type Vec3 } from '../../foundation/math/vec3';
import type { MeanElements, ReferencePlane } from '../../foundation/orbital/elements';
import { eclipticToEquatorial } from '../../foundation/orbital/frames';
import {
  buildBodySystem,
  type BodyInput,
  type BodyRotation,
  type BodySystem,
} from '../../model/system/body';
import { SUN_RADIUS_KM } from './disk';
import { planetName, starName } from './names';
import { EARTH_RADIUS_KM, ENVELOPE_GAS_FRACTION, radiusOf, totalMass } from './physical';
import { bodyRng, stageRng } from './seed';
import { EARTH_MASSES_PER_SUN } from './spacing';
import {
  STAR_ID,
  type PlanetFacts,
  type StarFacts,
  type WorkingBody,
  type WorkingSystem,
} from './types';

/** The Sun's GM, km³/s². */
export const GM_SUN = 1.327_124_400_18e11;
/** Earth's GM, km³/s², consistent with `EARTH_MASSES_PER_SUN`. */
export const GM_EARTH = GM_SUN / EARTH_MASSES_PER_SUN;

// ---- Tunable draws ----------------------------------------------------------------------------

/** A free planet's day, hours: log-uniform (S13-23). */
export const DAY_HOURS = [8, 40] as const;
/** A star's rotation period, days: log-uniform. */
const STAR_DAY_DAYS = [10, 40] as const;
/** Most tilts are |normal(0, this)|… */
const TILT_SD = 12 * DEG;
/** …and this share point anywhere (isotropic), retrograde included. */
const WILD_TILT_CHANCE = 0.1;

/** The day a planet's spin is assumed to start with, for the locking time, s. */
const INITIAL_DAY = 12 * SECONDS_PER_HOUR;
/** Moment of inertia factor, tidal Q and Love number k₂: solid worlds and those with envelopes. */
const TIDES = {
  solid: { inertia: 0.33, q: 100, k2: 0.3 },
  gaseous: { inertia: 0.25, q: 1e5, k2: 0.4 },
} as const;

/** Atmosphere heights until sprint 15 (S13-24), km. */
export const GIANT_ATMOSPHERE_KM = 1000;
export const ROCKY_ATMOSPHERE_KM = 100;
/** A rocky or icy planet gets an atmosphere above this mass (M⊕)… */
export const ROCKY_ATMOSPHERE_MIN_MASS = 0.5;
/** …if it is at least this warm (equilibrium temperature, K). */
export const WARM_TEMPERATURE = 150;

/** Bond albedo assumed for equilibrium temperatures. */
export const ALBEDO = 0.3;

// ---- Rules --------------------------------------------------------------------------------------

/** Equilibrium temperature, K, at distance a (AU) from a star of this luminosity (L☉). */
export function equilibriumTemperature(luminosity: number, a: number): number {
  return (278.6 * ((1 - ALBEDO) * luminosity) ** 0.25) / Math.sqrt(a);
}

/** Years for a planet to lock to its star (S13-23). Masses in M⊕ and M☉, a in AU, R in R⊕. */
export function lockingTime(
  planet: WorkingBody,
  a: number,
  radiusEarths: number,
  starMass: number,
): number {
  const mass = totalMass(planet.mass);
  const tides = planet.mass.gas / mass >= ENVELOPE_GAS_FRACTION ? TIDES.gaseous : TIDES.solid;
  const m = (mass * GM_EARTH) / G; // kg
  const mStar = (starMass * GM_SUN) / G;
  const aKm = a * AU_KM;
  const r = radiusEarths * EARTH_RADIUS_KM;
  const omega = TWO_PI / INITIAL_DAY;
  const seconds =
    (omega * aKm ** 6 * tides.inertia * m * tides.q) / (3 * G * mStar ** 2 * tides.k2 * r ** 3);
  return seconds / (SECONDS_PER_DAY * 365.25);
}

/** Whether a planet is tidally locked to its star (S13-23). */
export function isLocked(planet: WorkingBody, star: StarFacts): boolean {
  return lockingTime(planet, planet.a, radiusOf(planet.mass), star.mass) < star.age;
}

/** Placeholder atmosphere height, km (S13-24). */
export function atmosphereHeightOf(
  kind: WorkingBody['kind'],
  mass: number,
  temperature: number,
): number {
  if (kind === 'gas-giant' || kind === 'ice-giant') return GIANT_ATMOSPHERE_KM;
  if (
    (kind === 'rocky' || kind === 'icy') &&
    mass > ROCKY_ATMOSPHERE_MIN_MASS &&
    temperature >= WARM_TEMPERATURE
  ) {
    return ROCKY_ATMOSPHERE_KM;
  }
  return 0;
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

export function drawConversion(rng: Rng): ConversionDraws {
  const lan = range(rng, 0, TWO_PI);
  const argp = range(rng, 0, TWO_PI);
  const meanAnomaly = range(rng, 0, TWO_PI);
  const day = logUniform(rng, DAY_HOURS);
  const small = Math.abs(normal(rng, 0, TILT_SD));
  const wild = next(rng) < WILD_TILT_CHANCE;
  const isotropic = Math.acos(range(rng, -1, 1));
  const tiltAzimuth = range(rng, 0, TWO_PI);
  const w0 = range(rng, 0, TWO_PI);
  return { lan, argp, meanAnomaly, day, tilt: wild ? isotropic : small, tiltAzimuth, w0 };
}

// ---- The conversion -----------------------------------------------------------------------------

export interface Converted {
  system: BodySystem;
  /** The star's invented name. */
  name: string;
  /** Outward from the star. */
  planets: PlanetFacts[];
}

/** S13-1, S13-23 to S13-25. Needs the star; planets are numbered by their final distance. */
export function convertSystem(ws: WorkingSystem, epochJd: number): Converted {
  const { star } = ws;
  if (!star) throw new Error('convertSystem: the star is not made yet');
  const name = starName(stageRng(ws.seed, 'names'));
  const conversion = stageRng(ws.seed, 'conversion');
  const muStar = star.mass * GM_SUN;

  const starRng = bodyRng(conversion, STAR_ID);
  const starDay = logUniform(starRng, STAR_DAY_DAYS) * SECONDS_PER_DAY;
  const inputs: BodyInput[] = [
    {
      id: STAR_ID,
      name,
      class: 'star',
      parentId: null,
      mu: muStar,
      radius: star.radius * SUN_RADIUS_KM,
      atmosphereHeight: 0,
      rotation: rotationAbout({ x: 0, y: 0, z: 1 }, TWO_PI / starDay, range(starRng, 0, TWO_PI)),
      star: { type: star.type, luminosity: star.luminosity, temperature: star.temperature },
    },
  ];

  const planets: PlanetFacts[] = [];
  const outward = [...ws.bodies].sort((p, q) => p.a - q.a);
  outward.forEach((b, k) => {
    const d = drawConversion(bodyRng(conversion, b.id));
    const mass = totalMass(b.mass);
    const radius = radiusOf(b.mass);
    const temperature = equilibriumTemperature(star.luminosity, b.a);
    const mu = mass * GM_EARTH;
    const aKm = b.a * AU_KM;
    const orbit: MeanElements = {
      a: aKm,
      e: b.e,
      i: b.i,
      lan: d.lan,
      argp: d.argp,
      meanAnomaly: d.meanAnomaly,
      meanMotion: Math.sqrt((muStar + mu) / aKm ** 3),
    };
    const locked = isLocked(b, star);
    const n = orbitPole(b.i, d.lan);
    const rotation = locked
      ? rotationAbout(n, orbit.meanMotion, d.w0)
      : rotationAbout(
          tiltedAxis(n, d.tilt, d.tiltAzimuth),
          TWO_PI / (d.day * SECONDS_PER_HOUR),
          d.w0,
        );
    const planet = planetName(name, k + 1);
    inputs.push({
      id: b.id,
      name: planet,
      class: 'planet',
      parentId: STAR_ID,
      mu,
      radius: radius * EARTH_RADIUS_KM,
      atmosphereHeight: atmosphereHeightOf(b.kind, mass, temperature),
      orbit,
      rotation,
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
    });
  });

  return { system: buildBodySystem(epochJd, inputs), name, planets };
}
