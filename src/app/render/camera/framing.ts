import { getBody, majorChildren, type BodyId, type BodySystem } from '../../../model/system/body';
import type { ShipId } from '../../../model/sim/ship';
import { shipBodyAt, shipPointAt, type World } from '../../../model/sim/world';
import type { MapObjectRef } from '../../store/useView';
import type { Vec3 } from '../../../foundation/math/vec3';
import { segmentStateAt, type Segment } from '../../../model/sim/trajectory';
import { drawnReach } from '../minorBody';
import { anomalyAt, conicGeometry, positionAtAnomaly, segmentIndexAt } from '../trajectoryGeometry';

/** The map camera's vertical field of view, degrees. */
export const FOV_DEG = 50;

/** The farthest the camera goes from its focus, km (S2-10), unless a companion star needs more. */
export const MAX_DISTANCE = 5e10;
/**
 * With a companion star, it goes out to this many times the companion's semi-major axis if that is
 * farther (S16b-48 in planning/sprint-16b.md). The whole orbit then fits half the field of view
 * from either star, at any tilt: its far end is 2a from the companion at an apsis, which needs
 * 2a / sin 25° = 4.73a, and the companion's framing is up to 3a(1 + e) = 5.1a at e 0.7.
 */
export const COMPANION_MAX_DISTANCE_A = 5.2;

/**
 * The clip planes, km, fixed, with a logarithmic depth buffer (S2-5). The far one is beyond
 * anything drawn: the widest companion orbit a generated system can have, 1 000 AU stretched by a
 * third or so as a red giant loses mass, puts the camera about 1.1e12 km out.
 */
export const NEAR = 1e-3;
export const FAR = 1e13;

/** The farthest the camera goes from its focus in this system, km (S2-10, S16b-48). */
export function maxDistance(sys: BodySystem): number {
  let max = MAX_DISTANCE;
  for (const c of majorChildren(sys, sys.rootId)) {
    if (c.class === 'star' && c.orbit) max = Math.max(max, COMPANION_MAX_DISTANCE_A * c.orbit.a);
  }
  return max;
}

/** Apoapsis of a body's orbit at t = 0, km; 0 for the root. */
function apoapsisOf(sys: BodySystem, id: BodyId): number {
  const o = getBody(sys, id).orbit;
  return o ? o.a * (1 + o.e) : 0;
}

/** A moon more than this many times farther out than the one inside it doesn't set the framing. */
const FRAMING_MAX_GAP = 3;

/**
 * The distance a refocus moves to (S2-11): 3 × the apoapsis of the body's outermost major moon,
 * or 8 × its radius if it has none. A generated giant may also have caught a heavy moon ten or
 * twenty times farther out than its own (S14-11 in planning/sprint-14.md): the framing stops at
 * such a gap, so its other moons aren't lost in the middle. (Iapetus, 2.9 × Titan's distance, is
 * the real system's widest.) For the root, 2 × the largest planet apoapsis (Neptune's
 * in the real system), so that dwarf planets don't set the scale; nor does a companion star, tens
 * of times farther out (S16b-24). A companion is framed by 3 × its own apoapsis, which shows the
 * main star, wherever it is on its orbit.
 */
export function framingDistance(sys: BodySystem, id: BodyId): number {
  const body = getBody(sys, id);
  if (body.parentId === null) {
    const major = majorChildren(sys, id).filter((c) => c.class !== 'star');
    const planets = major.filter((c) => c.class === 'planet');
    const candidates = planets.length ? planets : major;
    const apo = Math.max(0, ...candidates.map((c) => apoapsisOf(sys, c.id)));
    return apo > 0 ? Math.min(2 * apo, MAX_DISTANCE) : 8 * body.radius;
  }
  if (body.class === 'star') return Math.min(3 * apoapsisOf(sys, id), maxDistance(sys));
  let apo = 0;
  for (const a of majorChildren(sys, id)
    .map((c) => apoapsisOf(sys, c.id))
    .sort((a, b) => a - b)) {
    if (apo > 0 && a > FRAMING_MAX_GAP * apo) break;
    apo = a;
  }
  return apo > 0 ? 3 * apo : 8 * body.radius;
}

/** The closest the camera goes to a body's centre: 1.05 × its radius (S2-10), or a minor body's farthest point. */
export function minDistance(sys: BodySystem, id: BodyId): number {
  return 1.05 * drawnReach(getBody(sys, id));
}

/** The closest the camera goes to a ship, km (S3-15). */
export const SHIP_MIN_DISTANCE = 0.05;
/** A ship's path framing is at least this multiple of its parent's radius (S5b-12). */
export const SHIP_FRAMING_MIN_RADII = 3;
/** Points sampled along the path to frame it. */
const FRAMING_SAMPLES = 64;
/** The path's farthest point from the ship, ×this, fills half the view's height. */
const FRAMING_MARGIN = 1.1;

/**
 * The distance to frame a ship (S5b-12 in planning/archive/sprint-5b.md): far enough to show its drawn
 * path, from t to the end of the segment it is on or one revolution, whichever is first, around
 * the ship at the centre; in a burn, the rest of the burn and the path after it (S11-23 in
 * planning/archive/sprint-11.md). At least 3 × the parent's radius and at most the parent's framing.
 * A ship not drawn at t gets the framing of the body it is drawn around.
 */
export function pathFramingDistance(world: World, shipId: ShipId, t: number): number {
  const parentId = shipBodyAt(world, shipId, t);
  const parentFraming = framingDistance(world.system, parentId);
  const segs = world.derived.trajectories[shipId]?.segments ?? [];
  const i = segmentIndexAt(segs, t);
  if (i < 0) return parentFraming;
  const seg = segs[i]!;
  const ship = segmentStateAt(world.system, seg, t).r;
  let extent: number;
  if (seg.kind === 'conic') {
    extent = conicExtent(world, seg, t, ship);
  } else {
    // A burn (S11-23): the rest of the burn, then the path after it around the same parent.
    extent = 0;
    for (let k = 1; k <= FRAMING_SAMPLES; k++) {
      const p = segmentStateAt(world.system, seg, t + ((seg.tEnd - t) * k) / FRAMING_SAMPLES).r;
      extent = Math.max(extent, Math.hypot(p.x - ship.x, p.y - ship.y, p.z - ship.z));
    }
    const next = segs[i + 1];
    if (next?.kind === 'conic' && next.parentId === seg.parentId && seg.endEvent === 'thrust-end') {
      extent = Math.max(extent, conicExtent(world, next, next.tStart, ship));
    }
  }
  const fit = (FRAMING_MARGIN * extent) / Math.tan((FOV_DEG * Math.PI) / 360);
  const floor = SHIP_FRAMING_MIN_RADII * getBody(world.system, seg.parentId).radius;
  return Math.max(Math.min(Math.max(fit, floor), parentFraming), SHIP_MIN_DISTANCE);
}

/**
 * The farthest a conic segment's drawn path from `from` (to its end or one revolution) gets
 * from `ship` (relative to the segment's parent), km.
 */
function conicExtent(world: World, seg: Segment, from: number, ship: Vec3): number {
  const g = conicGeometry(world.system, seg);
  const tTo = g.kind === 'elliptic' ? Math.min(seg.tEnd, from + g.period) : seg.tEnd;
  const x0 = anomalyAt(g, from);
  let x1 = anomalyAt(g, tTo);
  if (g.kind === 'elliptic' && tTo - from >= g.period * (1 - 1e-12)) x1 = x0 + 2 * Math.PI;
  const p = { x: 0, y: 0, z: 0 };
  let extent = 0;
  for (let k = 0; k <= FRAMING_SAMPLES; k++) {
    positionAtAnomaly(g, x0 + ((x1 - x0) * k) / FRAMING_SAMPLES, p);
    extent = Math.max(extent, Math.hypot(p.x - ship.x, p.y - ship.y, p.z - ship.z));
  }
  return extent;
}

/**
 * The framing distance of a body or a ship at t: now, or the preview time (S2-11, S5-10,
 * S5b-12). A ship not drawn at t is framed like the body it is drawn around.
 */
export function framingDistanceOf(world: World, ref: MapObjectRef, t: number): number {
  if (ref.kind === 'body') return framingDistance(world.system, ref.id);
  const shipId = ref.kind === 'ship' ? ref.id : ref.shipId;
  return pathFramingDistance(world, shipId, t);
}

/** The minimum camera distance for a body or a ship at t. */
export function minDistanceOf(world: World, ref: MapObjectRef, t: number): number {
  if (ref.kind === 'body') return minDistance(world.system, ref.id);
  return shipPointAt(world, ref.id, t)
    ? SHIP_MIN_DISTANCE
    : minDistance(world.system, shipBodyAt(world, ref.id, t));
}
