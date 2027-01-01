/**
 * How hot what a thermal camera sees of a body is, by place and by time of day (sprint 16e's step 13). The maps hold a world's mean heat
 * by place alone (`climateOf`), without day and night, and a real planet's none at all; so here the ground is warmed by its star and cools in its
 * night. The melt of a volcanic world is the one thing that only its heat map knows.
 *
 * Left out: eclipses, the light of a planet on its moon, a companion star's heat, mountains, and weather.
 */

import { dot, norm, scale, type Vec3 } from '../../foundation/math/vec3';
import { G, TWO_PI } from '../../foundation/math/units';
import { bodyStateIn, getBody, type Body, type BodyId, type BodySystem } from '../system/body';
import { bodyOrientation, longitudeOf, starTilt } from '../system/orientation';
import { climateOf, NIGHT_LIGHT, type Climate } from '../surface/climate';
import { skyOf } from '../surface/clouds';
import { surfaceFrameOf } from '../surface/frame';
import { starOf } from '../surface/input';
import { isGas } from '../surface/layers';
import { allSunlight } from './light';

/** The Stefan-Boltzmann constant, W/(m² K⁴), exact by the SI of 2019 to these figures. */
export const STEFAN = 5.670374419e-8;

/**
 * J m⁻² K⁻¹ s^−½: how slowly dust in a vacuum warms and cools, the Moon's (Hayne et al. 2017, arXiv:1711.00977: 55 ± 2, at 273 K). It stands
 * for all ground without air: a class value.
 */
const DUST_IN_VACUUM = 55;
/**
 * …and with air between its grains, as that carries heat by the power 0.6 of its pressure (Presley & Christensen 1997, J. Geophys. Res. 102, 6551),
 * and this goes by the square root of what is carried: from Mars, 183 under 0.007 bar (Piqueux et al. 2021, doi:10.1029/2021JE006859).
 * At 1 bar it gives 810.
 */
const inertiaUnder = (bar: number): number => Math.max(DUST_IN_VACUUM, 183 * (bar / 0.007) ** 0.3);
/**
 * The air's own hold on the ground: what wind carries off it, for each kelvin between them, goes by the air's density, its heat (7/2 R for each
 * mole of a gas of two atoms), the wind and how rough the ground is: 0.0034 (Wordsworth 2015, as given in arXiv:2004.07134).
 */
const ROUGHNESS = 0.0034;
/** m/s: the mean wind over the Earth's land, 10 m up (Archer & Jacobson 2005, doi:10.1029/2004JD005462). On every world: an assumption. */
const WIND = 3.28;
const PA_PER_BAR = 1e5;
/** W/m² for each kelvin. */
const airsHold = (bar: number, kelvin: number): number =>
  ((3.5 * bar * PA_PER_BAR) / kelvin) * ROUGHNESS * WIND;
/** bar: under this, air neither holds heat nor carries it to the night. A choice, a sixth of Mars's. */
const THIN = 1e-3;

/** W/m² of its own that a giant gives off: Jupiter's and, for smaller ones, the middle of Uranus's and Neptune's. */
const JUPITERS = { mass: 317.8, radius: 69_911, heat: 7.485 };
const ICE_GIANTS = { mass: 15.8, radius: 25_000, heat: 0.184 };
/** Earth masses: between Neptune's 17 and Saturn's 95, where one gives way to the other. A choice. */
const LARGE = 50;
const EARTH_KG = 5.9722e24;
/**
 * By the mass to the power 2.64 (Burrows & Liebert 1993, Rev. Mod. Phys. 65, 301), as the generator has a giant's magnetic field go by it
 * (`evolution/fieldStrength.ts`, with the sources). Its age isn't saved, so it is taken to be as old as the Sun's: a younger one is hotter.
 */
function ownHeat({ mu, radius }: Body): number {
  const mass = mu / G / EARTH_KG;
  const like = mass > LARGE ? JUPITERS : ICE_GIANTS;
  return like.heat * (mass / like.mass) ** 2.64 * (like.radius / radius) ** 2;
}

/**
 * The real worlds with air, which have no `world`: the mean at the ground, K, its air, bar, and the share of all sunlight it sends back (NASA NSSDC's
 * planetary fact sheets). `top`: how hot what closes its sky shines, where nothing under that is seen. The giants' is their
 * measured effective temperature (Pearl & Conrath 1991, as given in arXiv:0912.2019); Titan's is worked out from the 2.84 × 10¹⁴ W it gives
 * off (Li et al. 2011, doi:10.1029/2011GL050053); Venus's follows from its sunlight.
 */
const REAL: Readonly<
  Record<string, { kelvin?: number; bar: number; bond?: number; closed: boolean; top?: number }>
> = {
  venus: { bar: 92, bond: 0.77, closed: true },
  earth: { kelvin: 288, bar: 1.014, bond: 0.294, closed: false },
  mars: { kelvin: 214, bar: 0.00636, bond: 0.25, closed: false },
  jupiter: { bar: Infinity, closed: true, top: 124.4 },
  saturn: { bar: Infinity, closed: true, top: 95 },
  uranus: { bar: Infinity, closed: true, top: 59.1 },
  neptune: { bar: Infinity, closed: true, top: 59.3 },
  titan: { bar: 1.5, closed: true, top: 88 },
};

/** Columns, by the hour from midnight through noon to midnight, and rows from the south pole, of a body drawn as a disc or as a point. */
export const HOURS = 96;
const ROWS = { disc: 36, point: 12 } as const;

export interface Warmth {
  rows: number;
  /**
   * K, three for each place: of dry ground now, of open water, which hardly follows the day, and of what hides the ground (clouds,
   * a closed sky, a giant). The star is overhead at a declination (`Sunward`) in the middle column.
   */
  kelvin: Float32Array;
  /** Nothing under its clouds is ever seen. */
  closed: boolean;
  /** K. */
  hottest: number;
}

/** Where a body's star stands over it. */
export interface Sunward {
  /** East longitude and latitude, rad, of the place under it. */
  longitude: number;
  latitude: number;
  /** km. */
  distance: number;
  /** Seconds from noon to noon, less than 0 where the star goes from west to east; infinite where it doesn't move. */
  day: number;
}

const wrapped = (angle: number): number => angle - TWO_PI * Math.round(angle / TWO_PI);

export function sunwardOf(system: BodySystem, id: BodyId, t: number): Sunward {
  const body = getBody(system, id);
  const star = starOf(system, body);
  const at = (when: number) => {
    const to: Vec3 = scale(bodyStateIn(system, id, star.id, when).r, -1);
    const basis = bodyOrientation(body, when);
    const distance = norm(to);
    return { distance, longitude: longitudeOf(basis, to), up: dot(to, basis.y) / distance };
  };
  const now = at(t);
  const turn = body.rotation ? TWO_PI / Math.abs(body.rotation.wRate) : Infinity;
  const orbit = body.orbit ? TWO_PI / body.orbit.meanMotion : Infinity;
  const step = Math.min(turn, orbit) / 1000;
  let day = Infinity;
  if (Number.isFinite(step) && !surfaceFrameOf(system, id).dayside) {
    // A place's afternoon is east of its noon where the star's own place moves west.
    const moved = wrapped(now.longitude - at(t + step).longitude);
    day = Math.abs(moved) > 1e-9 ? (TWO_PI * step) / moved : Infinity;
  }
  return {
    longitude: now.longitude,
    latitude: Math.asin(Math.min(1, Math.max(-1, now.up))),
    distance: now.distance,
    day,
  };
}

/** Steps of a day, layers of ground and days followed: with these the Moon's equator is within 1 K of where more of each lead, but for dawn and dusk, 2 K (tested). */
const STEPS = 3 * HOURS;
const LAYERS = 14;
const DAYS = 10;
/** The first layer, in the depth that the day's heat goes down to, and how much thicker each is than the one over it. */
const FIRST = 0.1;
const THICKER = 1.25;

/**
 * The ground's heat through a day that repeats, K by step: what it takes in (`light`, W/m²), what it gives off as a black body, what air at `airs`
 * kelvin takes from it or gives (`hold`, W/m²/K), and what goes down and comes back up. Heat's flow in one dimension, by implicit steps;
 * `slowness` is its inertia by √(π / day).
 */
export function dailyHeat(
  light: ArrayLike<number>,
  slowness: number,
  hold = 0,
  airs = 0,
  days = DAYS,
  layers = LAYERS,
): Float64Array {
  const steps = light.length;
  const dt = TWO_PI / steps;
  const thick = Array.from({ length: layers }, (_, j) => FIRST * THICKER ** j);
  const between = thick.map((d, j) => (j + 1 < layers ? 2 / (d + thick[j + 1]!) : 0));
  const top = (2 * slowness) / FIRST;
  let mean = 0;
  for (let k = 0; k < steps; k++) mean += light[k]! / steps;
  const start = Math.max(20, Math.min(airs || Infinity, (mean / STEFAN) ** 0.25));
  const heat = new Float64Array(layers).fill(start);
  const upper = new Float64Array(layers);
  const right = new Float64Array(layers);
  const out = new Float64Array(steps);
  let surface = start;
  for (let d = 0; d < days; d++) {
    let sum = 0;
    for (let k = 0; k < steps; k++) {
      // Twice, as what it gives off bends with its heat.
      for (let again = 0; again < 2; again++) {
        const given = hold * airs + light[k]! + 3 * STEFAN * surface ** 4;
        const lost = hold + 4 * STEFAN * surface ** 3;
        const share = top / (lost + top);
        for (let j = 0; j < layers; j++) {
          const held = (2 * thick[j]!) / dt;
          const above = j > 0 ? between[j - 1]! : 0;
          const below = between[j]!;
          const own = held + above + below + (j === 0 ? (share * lost) / slowness : 0);
          const source = held * heat[j]! + (j === 0 ? (share * given) / slowness : 0);
          const m = 1 / (own - above * (j > 0 ? upper[j - 1]! : 0));
          upper[j] = below * m;
          right[j] = (source + above * (j > 0 ? right[j - 1]! : 0)) * m;
        }
        let under = 0;
        for (let j = layers - 1; j >= 0; j--) {
          under = right[j]! + upper[j]! * under;
          right[j] = under;
        }
        surface = Math.max(1, (given + top * right[0]!) / (lost + top));
      }
      heat.set(right);
      out[k] = surface;
      sum += surface;
    }
    // The deep comes to the day's mean in hundreds of days: put it there.
    const off = sum / steps - heat[layers - 1]!;
    if (d < days - 2) for (let j = 0; j < layers; j++) heat[j]! += off * (j / (layers - 1));
  }
  return out;
}

/** What a body's warmth is worked out from. */
interface Facts {
  /** W/m²: what ground square to its star takes in now. */
  taken: number;
  /** With air: the mean by place (K), its pressure (bar), and the mean heat of what hides it (K). */
  air: { mean: Climate; kelvin: number; bar: number; top: number } | null;
  closed: boolean;
}

/** W/m²: the star's light of every wavelength, as the mean round its orbit. */
function meanLight(system: BodySystem, body: Body, star: Body): number {
  let planet = body;
  while (planet.parentId !== null && planet.parentId !== star.id)
    planet = getBody(system, planet.parentId);
  const { a, e } = planet.orbit!;
  return allSunlight(star.star!, a) / Math.sqrt(1 - e * e);
}

function factsOf(system: BodySystem, id: BodyId, bond: number, distance: number): Facts {
  const body = getBody(system, id);
  const star = starOf(system, body);
  const { world } = body;
  const real = world ? undefined : REAL[id];
  const light = allSunlight(star.star!, distance);
  if (!real && !((world?.atmosphere.pressure ?? (world && isGas(world) ? Infinity : 0)) >= THIN)) {
    // The generator's own heat for a bare world is its ground's balance with its star: the same share of light.
    const share = world
      ? (4 * STEFAN * world.temperature ** 4) / meanLight(system, body, star)
      : 1 - bond;
    return { taken: light * Math.min(1, share), air: null, closed: false };
  }
  const gas = world ? isGas(world) : real!.bar === Infinity;
  const back = real?.bond ?? bond;
  const mean = meanLight(system, body, star);
  const given = ((1 - back) * mean) / 4 + (world && gas ? ownHeat(body) : 0);
  const top = real?.top ?? (given / STEFAN) ** 0.25;
  const kelvin = world?.temperature ?? real?.kelvin ?? top;
  const bar = world?.atmosphere.pressure ?? real?.bar ?? Infinity;
  const climate = climateOf({
    world: world ?? {
      surface: gas ? 'gaseous' : 'desert',
      temperature: kelvin,
      atmosphere: gas ? {} : { pressure: bar },
    },
    frame: surfaceFrameOf(system, id),
    tilt: starTilt(system, id) ?? 0,
  });
  return {
    taken: (1 - back) * light,
    air: { mean: climate, kelvin, bar, top },
    closed: real?.closed ?? (gas || skyOf({ world: world! })?.opaque === true),
  };
}

/**
 * A body's warmth under its star. `bond` is the share of its star's light that it sends back, for a real body without air and a made-up one
 * with it.
 *
 * - **Ground without air** is in balance with its star and what it stored (`dailyHeat`). Where the star never moves it stores nothing, and its night
 *   has the light that `climateOf` gives one (`NIGHT_LIGHT`).
 * - **Ground under air** has the day's swing about its climate's mean: the air gives back what that takes.
 * - **Water** stays at that mean.
 * - **What hides the ground,** clouds or a closed sky or a giant, shines as a whole with what the world takes in and has of its own, so at its
 *   effective temperature. That holds for the Earth (255 K, and its clouds' tops are at 261.5 ± 2.8 on the mean: Rossow & Schiffer
 *   1999), and for Venus at these wavelengths, whose camera for 11.5 µm saw cloud tops (Taylor et al. 1979, Nature 279, 613). It is no
 *   hotter than the ground, and spread over the world as that is. So a giant isn't at the heat its facts give, which is that at 1 bar.
 *
 * Clear air lets all this light through. It doesn't quite, and least where it is hot and wet or its carbon dioxide is thick: there this sees
 * ground that a real camera wouldn't.
 */
export function warmthOf(
  system: BodySystem,
  id: BodyId,
  sun: Sunward,
  bond: number,
  drawn: 'disc' | 'point' = 'disc',
): Warmth {
  const { taken, air, closed } = factsOf(system, id, bond, sun.distance);
  const rows = ROWS[drawn];
  const kelvin = new Float32Array(3 * rows * HOURS);
  const slowness =
    (air ? inertiaUnder(air.bar) : DUST_IN_VACUUM) *
    Math.sqrt(Math.PI / Math.max(Math.abs(sun.day), 1));
  // Of an airless point the night adds next to nothing, and there may be hundreds: its day is as its star makes it at once.
  const still = sun.day === Infinity || (drawn === 'point' && !air);
  const [sin, cos] = [Math.sin(sun.latitude), Math.cos(sun.latitude)];
  const light = new Float64Array(STEPS);
  let hottest = 0;
  for (let row = 0; row < rows; row++) {
    const latitude = ((row + 0.5) / rows - 0.5) * Math.PI;
    const [up, out] = [Math.sin(latitude), Math.cos(latitude)];
    /** What falls at an hour, 0 to 1, noon at 0. */
    const falls = (hour: number) => Math.max(0, up * sin + out * cos * Math.cos(hour));
    const climate = (hour: number) => {
      const at = sun.longitude + hour;
      return air!.mean.at(out * Math.cos(at), out * Math.sin(at), up);
    };
    let day: Float64Array | null = null;
    if (!still && !closed) {
      let all = 0;
      for (let k = 0; k < STEPS; k++) {
        light[k] = taken * falls(((k + 0.5) / STEPS - 0.5) * TWO_PI);
        all += light[k]! / STEPS;
      }
      if (air) {
        const mean = climate(0);
        const back = STEFAN * mean ** 4 - all;
        for (let k = 0; k < STEPS; k++) light[k]! += back;
        day = dailyHeat(light, slowness, airsHold(air.bar, mean), mean);
      } else day = dailyHeat(light, slowness);
    }
    for (let k = 0; k < HOURS; k++) {
      const hour = ((k + 0.5) / HOURS - 0.5) * TWO_PI;
      const least = (taken * NIGHT_LIGHT) / 4;
      const bare = (Math.max(least, taken * falls(hour)) / STEFAN) ** 0.25;
      const mean = air ? climate(hour) : bare;
      const ground = day
        ? Math.max(
            day[3 * (sun.day > 0 ? k : HOURS - 1 - k) + 1]!,
            air ? 0 : (least / STEFAN) ** 0.25,
          )
        : mean;
      const cover = air ? Math.min(ground, (mean * air.top) / air.kelvin) : ground;
      const water = air ? mean : ground;
      kelvin.set([ground, water, cover], 3 * (row * HOURS + k));
      hottest = Math.max(hottest, cover, closed ? 0 : Math.max(ground, water));
    }
  }
  return { rows, kelvin, closed, hottest };
}

/** K at a place, by its hour from noon and its latitude (rad), between the table's own: which is 0 ground, 1 water, 2 what hides them. */
export function warmthAt(
  { rows, kelvin }: Warmth,
  hour: number,
  latitude: number,
  which: 0 | 1 | 2,
): number {
  const x = (wrapped(hour) / TWO_PI + 0.5) * HOURS - 0.5;
  const y = Math.min(rows - 1, Math.max(0, (latitude / Math.PI + 0.5) * rows - 0.5));
  const [x0, y0] = [Math.floor(x), Math.min(rows - 2, Math.floor(y))];
  const at = (i: number, j: number) =>
    kelvin[3 * ((y0 + j) * HOURS + ((x0 + i + HOURS) % HOURS)) + which]!;
  const [u, v] = [x - x0, y - y0];
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}

/**
 * What a closed sky or a giant shines by the slant it is seen at, over its mean: less heat at the edge of the disc, where the look ends higher up, in colder
 * air. Eddington's grey air: T⁴ = ¾ (cos + ⅔) of the mean's. A factor on the temperature; its twin is in `app/render/sensor/heatBodies.ts`.
 */
export const towardsEdge = (cosine: number): number => (0.75 * (cosine + 2 / 3)) ** 0.25;
