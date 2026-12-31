import { createRng, fork, normal } from '../../foundation/math/rng';
import { longitudeOf, bodyOrientation } from './orientation';
import { meanPositionInto } from '../../foundation/orbital/propagate';
import { bodyDensity, type Body } from './body';

/**
 * The shapes of minor bodies (sprint 16d's closing changes): those too small to have pulled themselves round. A shape is
 * a ball stretched along three axes, with smooth lumps on it. It is worked out from the body's saved facts, and by chance from its
 * ID and size, so it is the same every time and nothing of it is saved. Lengths are over the body's `radius`, which stays
 * its mean radius: the shape holds the same volume as that ball.
 *
 * A direction here is a unit vector in the body-fixed frame of `bodyOrientation`, +Y on the north pole.
 */
export interface BodyShape {
  /** Half lengths: the long axis and the middle one in the equator's plane, and the short one, which it spins about. */
  axes: readonly [long: number, middle: number, short: number];
  /** East longitude of the long axis, rad. A locked moon's points at its planet. */
  longitude: number;
  lumps: readonly Lump[];
  /** How far its farthest point is from its centre. */
  reach: number;
}

/**
 * Lumps that are even all round one axis: on the logarithm of the radius, `heights[k]` × the Legendre polynomial of degree 3 + k in the
 * cosine from `axis`.
 */
interface Lump {
  axis: Direction;
  heights: readonly number[];
}

export type Direction = readonly [x: number, y: number, z: number];

/**
 * Pieces of a broken rock are on average 2 : √2 : 1, in laboratory impacts (Fujiwara et al. 1978, Nature 272, 602) and among boulders on
 * Eros, whose middle axis is 0.73 ± 0.17 of the long one (Michikami et al.): so each axis is about this much shorter than the last, as a
 * logarithm, give or take the second.
 */
const FRAGMENT = Math.log(2) / 2;
const FRAGMENT_SPREAD = 0.2;

/**
 * How high lumps stand by their degree (3 to 6: how many round the body), as the standard deviation of the logarithm of the radius.
 * Measured from the shape models of Eros, Itokawa, Steins, Lutetia, Phobos and comet 67P (NAIF's DSK files): the root mean
 * square of the six. Finer lumps would be craters and boulders, and are left out.
 */
const LUMPS = [0.051, 0.044, 0.033, 0.024] as const;
const LOWEST = 3;
/** Axes for them: as many as the finest has harmonics, so that together they can lie any way. */
const LUMP_AXES = 13;

/** km: the size from which bodies are round, for ice and for rock, and those two's mean densities, kg/m³ (Lineweaver & Norman 2010, "The Potato Radius"). */
const POTATO_RADIUS = { ice: 200, rock: 300 } as const;
const POTATO_DENSITY = { ice: 1000, rock: 2500 } as const;
/** Theirs is the size at which the longest axis can be this much over the mean radius. */
const POTATO_EXCESS = 0.1;

const clamp01 = (x: number): number => Math.min(Math.max(x, 0), 1);

/**
 * How much of a broken rock's shape a body of this radius (km) and density keeps, 0 to 1. A bump weighs on what is under it, and
 * sinks where that is more than the ground can bear. By Lineweaver & Norman's eq. 8 the most the longest axis can be over the mean
 * radius, h, goes as h (2 + h) ∝ strength / (density × radius)²; their potato radius sets the strength. A body
 * far smaller keeps the shape it broke off with, and one far larger only what its strength holds.
 *
 * With `FRAGMENT` this gives the 42 asteroids that Vernazza et al. 2021 (A&A 654, A56, table 1) measured their mean ratio of short to long
 * axis by size, though nothing here was fitted to them (`shape.test.ts`).
 */
export function shapeKept(radius: number, density: number): number {
  const rocky = clamp01(
    (density - POTATO_DENSITY.ice) / (POTATO_DENSITY.rock - POTATO_DENSITY.ice),
  );
  const potato = POTATO_RADIUS.ice + rocky * (POTATO_RADIUS.rock - POTATO_RADIUS.ice);
  const held = Math.sqrt(1 + POTATO_EXCESS * (2 + POTATO_EXCESS) * (potato / radius) ** 2) - 1;
  const broken = Math.exp(FRAGMENT) - 1;
  return held / (held + broken);
}

/**
 * Whether a body is one of the minor ones, which have a shape: every asteroid, comet and dwarf planet, and moons under the major-body
 * mass (some 100 km in radius). Large dwarf planets come out round by `shapeKept`.
 */
export const hasShape = ({ class: kind, major, world }: Body): boolean =>
  !world &&
  (kind === 'asteroid' ||
    kind === 'comet' ||
    kind === 'dwarf-planet' ||
    (kind === 'moon' && !major));

const shapes = new WeakMap<Body, BodyShape>();

/** A minor body's shape, made when first asked for; null for a body that is round. */
export function shapeOf(body: Body): BodyShape | null {
  if (!hasShape(body)) return null;
  let shape = shapes.get(body);
  if (!shape) {
    shape = makeShape(body);
    shapes.set(body, shape);
  }
  return shape;
}

function makeShape(body: Body): BodyShape {
  // Every generated system has the same IDs, so the size tells its bodies from another's.
  const rng = createRng(`shape:${body.id}:${body.radius}`);
  const kept = shapeKept(body.radius, bodyDensity(body));
  const axesRng = fork(rng, 'axes');
  const step = () => kept * Math.max(0, normal(axesRng, FRAGMENT, FRAGMENT_SPREAD));
  const [toMiddle, toShort] = [step(), step()];
  const longest = (2 * toMiddle + toShort) / 3;
  const lumpsRng = fork(rng, 'lumps');
  const lumps = Array.from({ length: LUMP_AXES }, (): Lump => {
    const [x, y, z] = [normal(lumpsRng), normal(lumpsRng), normal(lumpsRng)];
    const length = Math.hypot(x, y, z) || 1;
    return {
      axis: [x / length, y / length, z / length],
      // The polynomial's own variance over the sphere is 1 / (2 l + 1).
      heights: LUMPS.map((spread, k) =>
        normal(lumpsRng, 0, kept * spread * Math.sqrt((2 * (LOWEST + k) + 1) / LUMP_AXES)),
      ),
    };
  });
  const shape: BodyShape = {
    axes: [Math.exp(longest), Math.exp(longest - toMiddle), Math.exp(longest - toMiddle - toShort)],
    longitude: facing(body),
    lumps,
    reach: 0,
  };
  // The lumps change the volume a little, so the lengths are set again.
  let cubes = 0;
  let farthest = 0;
  for (const d of DIRECTIONS) {
    const r = heightAt(shape, d);
    cubes += r ** 3;
    farthest = Math.max(farthest, r);
  }
  // The tips of a long body are narrow, and could fall between two directions.
  const { longitude } = shape;
  for (const end of [1, -1])
    farthest = Math.max(
      farthest,
      heightAt(shape, [end * Math.cos(longitude), 0, -end * Math.sin(longitude)]),
    );
  const scale = (cubes / DIRECTIONS.length) ** (-1 / 3);
  const [long, middle, short] = shape.axes;
  return {
    ...shape,
    axes: [long * scale, middle * scale, short * scale],
    reach: farthest * scale,
  };
}

/** Longitude 0 for a body that turns freely. Tides turn a locked one's long axis to its planet. */
function facing(body: Body): number {
  const { orbit, rotation } = body;
  if (body.class !== 'moon' || !orbit || !rotation) return 0;
  if (Math.abs(Math.abs(rotation.wRate) / orbit.meanMotion - 1) > 1e-3) return 0;
  const out = { x: 0, y: 0, z: 0 };
  meanPositionInto(orbit, 0, out);
  return longitudeOf(bodyOrientation(body, 0), { x: -out.x, y: -out.y, z: -out.z });
}

const DIRECTION_COUNT = 1500;
/** Directions spread evenly over a sphere (Fibonacci's spiral), some 5° apart: fine enough for lumps of degree 6. */
const DIRECTIONS: readonly Direction[] = Array.from({ length: DIRECTION_COUNT }, (_, k) => {
  const y = 1 - (2 * k + 1) / DIRECTION_COUNT;
  const around = k * Math.PI * (3 - Math.sqrt(5));
  const flat = Math.sqrt(1 - y * y);
  return [flat * Math.cos(around), y, flat * Math.sin(around)];
});

/**
 * How far the surface is from the centre in the direction `d`, over the mean radius; and into `out`, if given, the way the
 * ground faces there, as a unit vector.
 */
export function heightAt(
  { axes, longitude, lumps }: BodyShape,
  d: Direction,
  out?: [number, number, number],
): number {
  const [x, y, z] = d;
  const [cos, sin] = [Math.cos(longitude), Math.sin(longitude)];
  // Over the square of each half length: along the long axis, the middle one and the short one.
  const long = (x * cos - z * sin) / axes[0] ** 2;
  const middle = (x * sin + z * cos) / axes[1] ** 2;
  const short = y / axes[2] ** 2;
  const sum = long * (x * cos - z * sin) + middle * (x * sin + z * cos) + short * y;
  let log = -0.5 * Math.log(sum);
  // The gradient of the logarithm of the radius.
  let gx = -(long * cos + middle * sin) / sum;
  let gy = -short / sum;
  let gz = -(middle * cos - long * sin) / sum;
  for (const { axis, heights } of lumps) {
    const c = x * axis[0] + y * axis[1] + z * axis[2];
    let before = 1;
    let value = c;
    let slopeBefore = 0;
    let slope = 1;
    let steep = 0;
    for (let l = 2; l < LOWEST + heights.length; l++) {
      const next = ((2 * l - 1) * c * value - (l - 1) * before) / l;
      const nextSlope = slopeBefore + (2 * l - 1) * value;
      before = value;
      value = next;
      slopeBefore = slope;
      slope = nextSlope;
      if (l < LOWEST) continue;
      log += heights[l - LOWEST]! * value;
      steep += heights[l - LOWEST]! * slope;
    }
    gx += steep * axis[0];
    gy += steep * axis[1];
    gz += steep * axis[2];
  }
  if (out) {
    const along = gx * x + gy * y + gz * z;
    const [nx, ny, nz] = [x - gx + along * x, y - gy + along * y, z - gz + along * z];
    const length = Math.hypot(nx, ny, nz);
    out[0] = nx / length;
    out[1] = ny / length;
    out[2] = nz / length;
  }
  return Math.exp(log);
}
