/**
 * A world's weather on one day (sprint 16d's step 9a): the winds that blow over it, with the eddies and storms that pass, as
 * one field for all that reads it. The clouds are what these winds have stirred (`clouds.ts`), and the sea is rough
 * where they are strong (`windMap`, for the star's glint). Weather passes, so nothing here is a feature a player could
 * come back to; but it is worked out from the facts and the seed, and the same each time.
 *
 * Kept on a grid some 0.7° wide, as winds are smooth. Speeds are the Earth's, as a world stores none.
 */

import { chance, createRng, fork, next, range } from '../../foundation/math/rng';
import { createNoise, noiseAt, type Noise } from './noise';
import { evenPoints, smoothstep } from './sphere';
import { beltEdge, beltSpeed, beltWind, EARTH_SPIN, spinOf, swirlsOf, windOf } from './winds';
import type { SurfaceInput } from './input';

/** All that weather goes by, so that the real Earth can have some too. */
export type WeatherInput = Pick<
  SurfaceInput,
  'radius' | 'dayHours' | 'tilt' | 'frame' | 'backwards'
> & {
  world: Pick<SurfaceInput['world'], 'seed'>;
};

/** What the weather needs to know of the ground: 1 over open water to 0 over land and ice, and K. */
export interface Below {
  sea(x: number, y: number, z: number): number;
  temperature(x: number, y: number, z: number): number;
}

/** A low, with the air running round it: broad ones on the storm tracks, and small fierce ones born over warm sea. */
export interface Storm {
  /** Its middle, a unit vector. */
  x: number;
  y: number;
  z: number;
  /** Rad, how far out its winds reach. */
  reach: number;
  /** Rad, how far round its middle has turned since it began, east of north for north: signed by its hemisphere. */
  turned: number;
  tropical: boolean;
}

export const GRID = { width: 512, height: 256 } as const;
const COUNT = GRID.width * GRID.height;

export interface Weather {
  storms: readonly Storm[];
  /** m/s near the ground, by the grid's pixel, as a map's (`sphere.ts`). */
  speed: Float32Array;
  /** Where the air at each place of the grid was: `far` some three days ago on the Earth, `near` a third of that. As x, y, z in turn. */
  far: Float32Array;
  near: Float32Array;
}

/** K: a sea this warm feeds a tropical storm, 26.5 °C (Gray 1968, as commonly given). */
const WARM_SEA = 299.5;
/** A tropical storm needs the ground to turn under it: none on worlds that turn slower than this share of the Earth's rate, for their size. */
const SLOWEST = 0.3;

/** The lows of one day. */
function stormsOf(input: WeatherInput, below: Below | null, edge: number, swirls: number): Storm[] {
  if (input.frame.dayside) return [];
  const spin = spinOf(input);
  const out: Storm[] = [];
  const put = (
    latitude: number,
    longitude: number,
    reach: number,
    turns: number,
    tropical: boolean,
  ) => {
    const c = Math.cos(latitude);
    // Round a low the way the world turns, as seen from over its own pole: against the clock in the Earth's north.
    const turned = turns * spin * Math.sign(latitude);
    out.push({
      x: c * Math.cos(longitude),
      y: c * Math.sin(longitude),
      z: Math.sin(latitude),
      reach,
      turned,
      tropical,
    });
  };
  // On the storm tracks between the dry belts and the poles, one after another round the world, some missing.
  const rng = fork(createRng(input.world.seed), 'lows');
  if (edge < 1.1) {
    for (const side of [1, -1]) {
      const track = Math.min(1.25, 1.75 * edge);
      const count = Math.max(2, Math.round((2 * Math.PI * Math.cos(track) * swirls) / 2.7));
      const first = range(rng, -Math.PI, Math.PI);
      for (let k = 0; k < count; k++) {
        const latitude = side * Math.min(1.35, track + range(rng, -0.3, 0.35) * edge);
        const longitude = first + ((k + range(rng, -0.35, 0.35)) * 2 * Math.PI) / count;
        const reach = (range(rng, 0.45, 0.95) * 0.9) / swirls;
        const turns = range(rng, 2.2, 4.6);
        if (chance(rng, 0.8)) put(latitude, longitude, reach, turns, false);
      }
    }
  }
  // Over warm seas, off the equator, where the ground turns fast enough to wind them up.
  const hot = fork(createRng(input.world.seed), 'cyclones');
  const share = input.radius / input.dayHours / EARTH_SPIN;
  if (share > SLOWEST) {
    let left = 5;
    for (let k = 0; k < 26; k++) {
      const latitude = (chance(hot, 0.5) ? 1 : -1) * range(hot, 0.3, 0.95) * edge;
      const longitude = range(hot, -Math.PI, Math.PI);
      const reach = range(hot, 0.06, 0.115) * Math.min(1.4, 6371 / input.radius);
      const turns = range(hot, 5, 7.5);
      const luck = next(hot);
      const c = Math.cos(latitude);
      const [x, y, z] = [c * Math.cos(longitude), c * Math.sin(longitude), Math.sin(latitude)];
      const warm = below
        ? smoothstep(WARM_SEA - 1, WARM_SEA + 5, below.temperature(x, y, z))
        : 0.35;
      const wet = below ? smoothstep(0.6, 1, below.sea(x, y, z)) : 1;
      const apart = out.every((s) => !s.tropical || s.x * x + s.y * y + s.z * z < Math.cos(0.4));
      if (left > 0 && apart && luck < 0.3 * warm * wet) {
        put(latitude, longitude, reach, turns, true);
        left--;
      }
    }
  }
  return out;
}

/** The grid's place under a direction, for reading it between its points. */
function readGrid(from: Float32Array, x: number, y: number, z: number, out: Float64Array): void {
  const { width, height } = GRID;
  const u = (Math.atan2(y, x) / (2 * Math.PI) + 0.5) * width - 0.5;
  const v = Math.min(
    height - 1.001,
    Math.max(0, (0.5 - Math.asin(z < -1 ? -1 : z > 1 ? 1 : z) / Math.PI) * height - 0.5),
  );
  const c0 = Math.floor(u);
  const r0 = Math.floor(v);
  const a = u - c0;
  const b = v - r0;
  const left = c0 < 0 ? c0 + width : c0;
  const right = c0 + 1 >= width ? c0 + 1 - width : c0 + 1;
  const p = 3 * (r0 * width + left);
  const q = 3 * (r0 * width + right);
  const down = 3 * width;
  for (let k = 0; k < 3; k++) {
    out[k] =
      (1 - b) * ((1 - a) * from[p + k]! + a * from[q + k]!) +
      b * ((1 - a) * from[p + down + k]! + a * from[q + down + k]!);
  }
}

/** How many steps the air is followed back by, and after which `near` is. */
const STEPS = 15;
const NEAR = 5;
/** How far eddies carry air in that time, in their own widths. */
const CARRIED = 1.7;

/** The slope of a noise along the sphere, turned a quarter: a flow that neither gathers nor thins. */
function curl(noise: Noise, f: number, x: number, y: number, z: number, out: Float64Array): void {
  const e = 0.02;
  const [ox, oy, oz] = noise.offset;
  const at = (a: number, b: number, c: number) =>
    noiseAt(noise, a * f + ox, b * f + oy, c * f + oz);
  const middle = at(x, y, z);
  const gx = (at(x + e / f, y, z) - middle) / e;
  const gy = (at(x, y + e / f, z) - middle) / e;
  const gz = (at(x, y, z + e / f) - middle) / e;
  out[0] = y * gz - z * gy;
  out[1] = z * gx - x * gz;
  out[2] = x * gy - y * gx;
}

export function weatherOf(input: WeatherInput, below: Below | null): Weather {
  const { width, height } = GRID;
  const { frame } = input;
  const root = fork(createRng(input.world.seed), 'weather');
  const [broad, small, gusts] = ['broad', 'small', 'gusts'].map((n) =>
    createNoise(fork(root, n)),
  ) as [Noise, Noise, Noise];
  const swirls = swirlsOf(input);
  const edge = Math.min(Math.PI / 2, beltEdge(input));
  const spin = spinOf(input);
  const mean = windOf(input);
  const storms = stormsOf(input, below, edge, swirls);
  const [fx, fy] = [Math.cos(frame.facing ?? 0), Math.sin(frame.facing ?? 0)];
  /** On a locked world that turns in under some weeks, a jet runs round the equator the way it turns (Haqq-Misra et al. 2018). */
  const jet = frame.dayside ? smoothstep(1000, 120, input.dayHours) : 0;

  // Rad the air aloft goes in the whole time, and m/s near the ground.
  const flow = new Float32Array(3 * COUNT);
  const speed = new Float32Array(COUNT);
  const far = new Float32Array(3 * COUNT);
  const near = new Float32Array(3 * COUNT);
  const go = CARRIED / swirls;
  const eddy = new Float64Array(3);
  for (let row = 0, at = 0; row < height; row++) {
    const latitude = Math.PI / 2 - ((row + 0.5) * Math.PI) / height;
    const z = Math.sin(latitude);
    const c = Math.cos(latitude);
    const belt = Math.abs(latitude) / edge;
    const { along } = beltWind(belt);
    // Aloft all goes the world's own way outside the tropics, and hardest over the dry belts' far side.
    const aloft =
      0.35 * along + 1.1 * Math.exp(-(((belt - 1.35) / 0.45) ** 2)) + (belt > 1.35 ? 0.3 : 0);
    const stormy = frame.dayside ? 0.5 : 0.28 + 0.72 * smoothstep(0.75, 1.4, belt);
    for (let column = 0; column < width; column++, at++) {
      const longitude = ((column + 0.5) * 2 * Math.PI) / width - Math.PI;
      const x = c * Math.cos(longitude);
      const y = c * Math.sin(longitude);
      let u: number;
      let v: number;
      let w = 0;
      let ground: number;
      curl(broad, 0.75 * swirls, x, y, z, eddy);
      let [a, b, d] = [eddy[0]!, eddy[1]!, eddy[2]!];
      curl(small, 2.1 * swirls, x, y, z, eddy);
      [a, b, d] = [a + 0.5 * eddy[0]!, b + 0.5 * eddy[1]!, d + 0.5 * eddy[2]!];
      if (frame.dayside) {
        const noon = x * fx + y * fy;
        const side = Math.sqrt(Math.max(1e-9, 1 - noon * noon));
        // Out over the day side aloft, where the air under the star has risen, and round with the jet.
        const outward = 1.25 * side * smoothstep(-0.5, 0.35, noon) * (1 - 0.6 * jet);
        const round = 1.5 * jet * spin * Math.exp(-((latitude / 0.45) ** 2));
        const s = -outward / side;
        u = s * (fx - noon * x) - y * round;
        v = s * (fy - noon * y) + x * round;
        w = -s * noon * z;
        const m = mean({ x, y, z });
        // In along the ground: hardest half way out, and still under the star and far behind.
        ground = 2.5 + 7 * side * smoothstep(-0.6, 0.6, noon);
        eddy.set([m.x * ground, m.y * ground, m.z * ground]);
      } else {
        // Turned about the pole: `aloft` is a speed, so as far on the ground at any latitude.
        const turn = (spin * aloft) / Math.max(0.35, c);
        u = -y * turn;
        v = x * turn;
        // Near the ground the belts' edges wander, and the wind is least there, where it turns round.
        const [ox, oy, oz] = gusts.offset;
        const sway = belt + 0.3 * noiseAt(gusts, 2.6 * x + ox, 2.6 * y + oy, 2.6 * z + oz);
        const here = beltWind(Math.max(0, sway));
        ground = beltSpeed(Math.max(0, sway));
        const east = (spin * here.along * ground) / c;
        const north = here.poleward * Math.sign(z) * Math.min(1, belt / 0.15) * ground;
        eddy.set([-y * east - (x * z * north) / c, x * east - (y * z * north) / c, c * north]);
      }
      flow[3 * at] = go * (u + stormy * a);
      flow[3 * at + 1] = go * (v + stormy * b);
      flow[3 * at + 2] = go * (w + stormy * d);
      const gust = 9 * stormy;
      // Lulls and gusts some hundreds of km wide.
      const [ox, oy, oz] = gusts.offset;
      const g =
        0.8 * noiseAt(gusts, 5 * x + oz, 5 * y + ox, 5 * z + oy) +
        noiseAt(gusts, 13 * x + ox, 13 * y + oy, 13 * z + oz) +
        0.6 * noiseAt(gusts, 34 * x + oy, 34 * y + oz, 34 * z + ox);
      speed[at] =
        Math.hypot(eddy[0]! + gust * a, eddy[1]! + gust * b, eddy[2]! + gust * d) *
        Math.max(0.15, 1 + 1.3 * g);
    }
  }

  // Round each low: a turn about its middle, less the farther out.
  for (const s of storms) {
    const reach = 2.6 * s.reach;
    const top = Math.asin(s.z) + reach;
    const bottom = Math.asin(s.z) - reach;
    const from = Math.max(0, Math.floor((0.5 - top / Math.PI) * height));
    const to = Math.min(height - 1, Math.ceil((0.5 - bottom / Math.PI) * height));
    // m/s where it blows hardest.
    const hard = s.tropical ? 24 : 9;
    for (let row = from; row <= to; row++) {
      const latitude = Math.PI / 2 - ((row + 0.5) * Math.PI) / height;
      const z = Math.sin(latitude);
      const c = Math.cos(latitude);
      for (let column = 0; column < width; column++) {
        const longitude = ((column + 0.5) * 2 * Math.PI) / width - Math.PI;
        const x = c * Math.cos(longitude);
        const y = c * Math.sin(longitude);
        const dot = x * s.x + y * s.y + z * s.z;
        if (dot < Math.cos(reach)) continue;
        const r = Math.acos(Math.min(1, dot)) / s.reach;
        const turn = s.turned * Math.exp(-r * r * (s.tropical ? 1.1 : 0.9));
        const at = row * width + column;
        flow[3 * at]! += turn * (s.y * z - s.z * y);
        flow[3 * at + 1]! += turn * (s.z * x - s.x * z);
        flow[3 * at + 2]! += turn * (s.x * y - s.y * x);
        speed[at]! += hard * 2.2 * r * Math.exp(-1.2 * r * r);
      }
    }
  }

  // Each place's air, followed back up the wind.
  const place = new Float64Array(3);
  const wind = new Float64Array(3);
  for (let row = 0, at = 0; row < height; row++) {
    const latitude = Math.PI / 2 - ((row + 0.5) * Math.PI) / height;
    const c = Math.cos(latitude);
    for (let column = 0; column < width; column++, at += 3) {
      const longitude = ((column + 0.5) * 2 * Math.PI) / width - Math.PI;
      place[0] = c * Math.cos(longitude);
      place[1] = c * Math.sin(longitude);
      place[2] = Math.sin(latitude);
      for (let k = 1; k <= STEPS; k++) {
        readGrid(flow, place[0]!, place[1]!, place[2]!, wind);
        const x: number = place[0]! - wind[0]! / STEPS;
        const y: number = place[1]! - wind[1]! / STEPS;
        const z: number = place[2]! - wind[2]! / STEPS;
        const long = Math.sqrt(x * x + y * y + z * z);
        place[0] = x / long;
        place[1] = y / long;
        place[2] = z / long;
        if (k === NEAR) near.set(place, at);
      }
      far.set(place, at);
    }
  }
  return { storms, speed, far, near };
}

/** m/s for one step of `windMap`'s bytes: up to 25.5. */
export const WIND_STEP = 0.1;
/** m/s: the wind a sea is taken to have where nothing says, and the mean over a world's own: the Earth's. */
export const MEAN_WIND = 7;

const MEAN_POINTS = evenPoints(600);

/** How hard it blows over a world, a byte a pixel, `GRID` wide, in steps of `WIND_STEP`; its mean is the Earth's (`MEAN_WIND`). */
export function windMap({ speed }: Pick<Weather, 'speed'>): Uint8Array<ArrayBuffer> {
  const { width, height } = GRID;
  let sum = 0;
  for (const { x, y, z } of MEAN_POINTS) {
    const column = Math.min(
      width - 1,
      Math.floor((Math.atan2(y, x) / (2 * Math.PI) + 0.5) * width),
    );
    const row = Math.min(height - 1, Math.floor((0.5 - Math.asin(z) / Math.PI) * height));
    sum += speed[row * width + column]!;
  }
  const by = (MEAN_WIND * MEAN_POINTS.length) / sum / WIND_STEP;
  return Uint8Array.from(speed, (v) => Math.max(5, Math.min(255, Math.round(v * by))));
}

/** The real Earth, for the wind over its own seas: any one day's. */
export const EARTH_WEATHER: WeatherInput = {
  radius: 6371,
  dayHours: 23.93,
  tilt: 0.409,
  frame: {},
  world: { seed: 1 },
};
