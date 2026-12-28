/**
 * Fixed directions on a body locked to what it orbits (S16d-16 in planning/sprint-16d.md), and its
 * tilt and day: worked out from the saved orbit and spin, not drawn.
 */

import { angleBetween, cross, scale } from '../../foundation/math/vec3';
import { planePole } from '../../foundation/orbital/frames';
import { stateFromMeanElements } from '../../foundation/orbital/propagate';
import { getBody, type BodyId, type BodySystem } from '../system/body';
import { bodyOrientation, longitudeOf } from '../system/orientation';
import type { SurfaceFrame } from './input';

/** How near, relative, a locked body's spin is to its orbit's mean motion: exact but for rounding. */
const SPIN_TOLERANCE = 1e-9;
/** Rad: and its pole to its orbit's. Free poles are drawn at random, so none comes this near. */
const POLE_TOLERANCE = 1e-6;

/**
 * Where a locked body's parent stands in its sky and which way it moves, on the mean (an eccentric
 * orbit swings both a little to either side). The leading point is 90° west of the facing one on every
 * locked body, since it turns the way it orbits: as on the Moon, whose Orientale is near it.
 */
export function surfaceFrameOf(system: BodySystem, id: BodyId): SurfaceFrame {
  const body = getBody(system, id);
  const { rotation, orbit, parentId } = body;
  if (!rotation || !orbit || parentId === null) return {};
  const spin = Math.abs(rotation.wRate);
  if (Math.abs(spin / orbit.meanMotion - 1) > SPIN_TOLERANCE) return {};
  const parent = getBody(system, parentId);
  // Round the parent at the mean anomaly, so a circle.
  const { r, v } = stateFromMeanElements({ ...orbit, e: 0 }, 0);
  const axis = scale(planePole(rotation.pole), Math.sign(rotation.wRate));
  if (angleBetween(axis, cross(r, v)) > POLE_TOLERANCE) return {};
  const basis = bodyOrientation(body, 0);
  return {
    facing: longitudeOf(basis, scale(r, -1)),
    leading: longitudeOf(basis, v),
    ...(parent.class === 'star' ? { dayside: true } : {}),
  };
}
