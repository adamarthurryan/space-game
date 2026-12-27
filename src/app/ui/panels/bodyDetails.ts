/**
 * Derived values for the body inspector (decision S2-18 in planning/archive/sprint-2.md). Pure, so it's
 * tested in the node environment.
 */

import { AU_KM, G, TWO_PI } from '../../../foundation/math/units';
import { angleBetween, norm, vec3, type Vec3 } from '../../../foundation/math/vec3';
import {
  meanElementsAt,
  meanOrbitNormal,
  stateFromMeanElements,
} from '../../../foundation/orbital/propagate';
import { equilibriumTemperature } from '../../../generation/systems/convert';
import { SUN_RADIUS_KM } from '../../../generation/systems/disk';
import { GM_SUN } from '../../../generation/systems/physical';
import {
  bodyDensity,
  bodyPole,
  getBody,
  type BodyId,
  type BodySystem,
  type StarInfo,
} from '../../../model/system/body';

/**
 * The usual name for each type of star on the main sequence. An evolved one is no dwarf: use
 * `starTypeText`, which takes the phase.
 */
export const STAR_TYPE_NAME: Readonly<Record<StarInfo['type'], string>> = {
  M: 'red dwarf',
  K: 'orange dwarf',
  G: 'yellow dwarf',
  F: 'yellow-white dwarf',
};

export interface BodyDetails {
  physical: {
    mass: number;
    mu: number;
    radius: number;
    /** kg/m³ (S14-27 in planning/sprint-14.md). */
    density: number;
    /** km/s². */
    surfaceGravity: number;
    /** km/s. */
    escapeSpeed: number;
    /** s, absent without rotation data. */
    siderealDay?: number;
    /** Spin axis vs. orbit normal (vs. the ecliptic pole for the root), rad; > 90° is retrograde. */
    axialTilt?: number;
    /**
     * K, by the light of the star it goes round (a moon's planet does), averaged over the orbit, at
     * the generator's albedo (S16c-47). Absent for stars, and where the star's light isn't known.
     */
    equilibriumTemperature?: number;
  };
  orbit?: {
    parentId: BodyId;
    a: number;
    e: number;
    inclinationEcliptic: number;
    /** Absent when the parent has no rotation data. */
    inclinationParentEquator?: number;
    /**
     * Moons only: whether it goes round the way its planet spins (S14-27). The inclination alone
     * can't say: it is measured from the northern pole, so round a planet that spins backward a
     * moon going with the spin reads near 180°.
     */
    withSpin?: boolean;
    /** Ω and ω, measured in the reference plane. */
    lan: number;
    argp: number;
    referencePlane: 'ecliptic' | 'laplace';
    period: number;
    periapsis: number;
    apoapsis: number;
    /** Current distance from the parent, km, and speed relative to it, km/s. */
    distance: number;
    speed: number;
  };
  soi: { kind: 'radius'; radius: number } | { kind: 'minor' } | { kind: 'root' };
  /** Stars only (S13-30 in planning/sprint-13.md): `StarInfo`, and the mass and radius in the Sun's. */
  star?: StarInfo & { solarMasses: number; solarRadii: number };
}

const ECLIPTIC_POLE: Vec3 = vec3(0, 0, 1);

/** The direction the body spins about: the IAU north pole, reversed for retrograde rotators. */
function spinAxis(sys: BodySystem, id: BodyId): Vec3 | undefined {
  const b = getBody(sys, id);
  const pole = bodyPole(b);
  if (!pole || !b.rotation) return undefined;
  return b.rotation.wRate < 0 ? vec3(-pole.x, -pole.y, -pole.z) : pole;
}

/** `BodyDetails.physical.equilibriumTemperature` of a body at `t`. */
function equilibriumOf(sys: BodySystem, id: BodyId, t: number): number | undefined {
  let b = getBody(sys, id);
  if (b.star) return undefined;
  while (b.orbit && b.parentId !== null) {
    const parent = getBody(sys, b.parentId);
    if (parent.star) {
      const { a, e } = meanElementsAt(b.orbit, t);
      return equilibriumTemperature(parent.star.luminosity, a / AU_KM, e);
    }
    b = parent;
  }
  return undefined;
}

export function bodyDetails(sys: BodySystem, id: BodyId, t: number): BodyDetails {
  const b = getBody(sys, id);
  const spin = spinAxis(sys, id);
  const normal = b.orbit ? meanOrbitNormal(b.orbit, t) : ECLIPTIC_POLE;

  const physical: BodyDetails['physical'] = {
    mass: b.mu / G,
    mu: b.mu,
    radius: b.radius,
    density: bodyDensity(b),
    surfaceGravity: b.mu / (b.radius * b.radius),
    escapeSpeed: Math.sqrt((2 * b.mu) / b.radius),
  };
  if (b.rotation && b.rotation.wRate !== 0)
    physical.siderealDay = TWO_PI / Math.abs(b.rotation.wRate);
  if (spin) physical.axialTilt = angleBetween(spin, normal);

  const equilibrium = equilibriumOf(sys, id, t);
  if (equilibrium !== undefined) physical.equilibriumTemperature = equilibrium;

  const details: BodyDetails = {
    physical,
    soi:
      b.parentId === null
        ? { kind: 'root' }
        : b.major
          ? { kind: 'radius', radius: b.soiRadius ?? 0 }
          : { kind: 'minor' },
  };

  if (b.star)
    details.star = { ...b.star, solarMasses: b.mu / GM_SUN, solarRadii: b.radius / SUN_RADIUS_KM };

  if (b.orbit && b.parentId !== null) {
    const el = meanElementsAt(b.orbit, t);
    const s = stateFromMeanElements(b.orbit, t);
    // The parent's equator: its IAU north pole (the plane, whichever way it spins).
    const parentPole = bodyPole(getBody(sys, b.parentId));
    details.orbit = {
      parentId: b.parentId,
      a: el.a,
      e: el.e,
      inclinationEcliptic: angleBetween(normal, ECLIPTIC_POLE),
      lan: el.lan,
      argp: el.argp,
      referencePlane: b.orbit.plane ? 'laplace' : 'ecliptic',
      period: TWO_PI / Math.abs(b.orbit.meanMotion),
      periapsis: el.a * (1 - el.e),
      apoapsis: el.a * (1 + el.e),
      distance: norm(s.r),
      speed: norm(s.v),
    };
    if (parentPole) details.orbit.inclinationParentEquator = angleBetween(normal, parentPole);
    const parentSpin = b.class === 'moon' ? spinAxis(sys, b.parentId) : undefined;
    if (parentSpin) details.orbit.withSpin = angleBetween(normal, parentSpin) < Math.PI / 2;
  }
  return details;
}
