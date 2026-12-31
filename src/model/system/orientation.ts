import { angleBetween, cross, scale, type Vec3 } from '../../foundation/math/vec3';
import { planePole, planeToEcliptic } from '../../foundation/orbital/frames';
import {
  bodyLocalState,
  getBody,
  rotationAngle,
  type Body,
  type BodyId,
  type BodySystem,
} from './body';

/**
 * Where a body's sphere axes point, in ecliptic (scene) axes (S8b-5 in planning/archive/sprint-8b.md;
 * moved here from `render/` in sprint 16d, as `model/surface/` needs it too):
 * local +Y on the north pole, local +X on the prime meridian, and local +Z = X × Y, which is
 * 90° west. three's SphereGeometry puts u = 0.5 on +X and u = 0.75 on −Z, so an
 * equirectangular map with east longitudes and 0° at its centre lands on the right meridians.
 */
export interface BodyBasis {
  x: Vec3;
  y: Vec3;
  z: Vec3;
}

/** Without rotation data: the pole on the ecliptic pole. */
const FIXED: BodyBasis = {
  x: { x: 1, y: 0, z: 0 },
  y: { x: 0, y: 0, z: 1 },
  z: { x: 0, y: -1, z: 0 },
};

/**
 * The body-fixed frame at t: the prime meridian is the IAU node Q (the equator's ascending node
 * on the ICRF equator) turned by W = rotationAngle(body, t) about the pole. Retrograde rotators
 * need nothing extra: their Ẇ is negative.
 */
export function bodyOrientation(body: Body, t: number): BodyBasis {
  const w = rotationAngle(body, t);
  if (!body.rotation || w === undefined) return FIXED;
  const plane = body.rotation.pole;
  const c = Math.cos(w);
  const s = Math.sin(w);
  const meridian = planeToEcliptic(plane, { x: c, y: s, z: 0 });
  const east = planeToEcliptic(plane, { x: -s, y: c, z: 0 });
  return { x: meridian, y: planePole(plane), z: { x: -east.x, y: -east.y, z: -east.z } };
}

/** East longitude, rad in (−π, π], of a direction in ecliptic axes, in the body-fixed frame. */
export function longitudeOf(b: BodyBasis, d: Vec3): number {
  const along = d.x * b.x.x + d.y * b.x.y + d.z * b.x.z;
  const east = -(d.x * b.z.x + d.y * b.z.y + d.z * b.z.z);
  return Math.atan2(east, along);
}

/**
 * The tilt of a planet or moon to its star, rad in [0, π]: its spin's axis against the pole of the
 * orbit round the star, which for a moon is its planet's. The year's sunlight by latitude goes by it
 * (S16d-12 in planning/sprint-16d.md). Undefined without rotation data, and for a star.
 */
export function starTilt(system: BodySystem, id: BodyId): number | undefined {
  const body = getBody(system, id);
  if (!body.rotation || body.class === 'star') return undefined;
  let planet = body;
  while (planet.parentId !== null) {
    const parent = getBody(system, planet.parentId);
    if (parent.class === 'star') break;
    planet = parent;
  }
  const { r, v } = bodyLocalState(system, planet.id, 0);
  const axis = scale(planePole(body.rotation.pole), Math.sign(body.rotation.wRate));
  return angleBetween(axis, cross(r, v));
}
