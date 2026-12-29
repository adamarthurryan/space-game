/**
 * Where rain falls on a world with seas (sprint 16d's step 7b): air takes up water over the sea, is carried by the
 * winds (`winds.ts`), and drops it where it rises, over mountains and in the belts, or under a star that never
 * moves; past mountains it is dry. One walk upwind from each place, nothing settled by repetition.
 */

import type { Climate } from './climate';
import type { SurfaceInput } from './input';
import type { Scatter } from './kinds/rivers';
import { smoothstep } from './sphere';
import { beltEdge, furtherBelts, windOf } from './winds';

/**
 * How dry the winds make each latitude, −1 to 1, on a world that turns freely: rain where air rises, at
 * the equator, and deserts where it sinks (`beltEdge`). A slow world has one great cell from equator to pole, and
 * no belt; a fast one has several, wet and dry in turn (`furtherBelts`), which its clouds follow too. Tilted worlds' seasons carry the rain back and forth, which evens it out.
 */
export function beltsOf(input: SurfaceInput): (z: number) => number {
  const { tilt } = input;
  const edge = beltEdge(input);
  const strength = Math.max(0, (3 * Math.cos(tilt) ** 2 - 1) / 2);
  // The Earth's 3.2 edges from equator to pole leave no room for more than the first.
  const several = smoothstep(3.4, 4.6, Math.PI / 2 / edge);
  return (z) => {
    const latitude = Math.asin(Math.min(1, Math.abs(z)));
    const dry = Math.exp(-(((latitude - edge) / (0.42 * edge)) ** 2));
    const wet = Math.exp(-((latitude / (0.5 * edge)) ** 2));
    return strength * (dry - 0.8 * wet - 0.45 * several * furtherBelts(latitude / edge));
  };
}

/** Rad a step upwind goes, how many there are, and how far air goes before it has lost most of its water. */
const STEP = 0.06;
const STEPS = 16;
const CARRIED = 0.42;
/** Rad either side of the mean wind: it blows from more ways than one over a year. */
const VEERS = [-0.75, 0, 0.75];

/** By point, how much rain falls, over the land's own mean; `height` under 0 is sea. */
export function rainOn(
  input: SurfaceInput,
  points: Scatter,
  height: Float64Array,
  climate: Climate,
): Float64Array {
  const { count, x, y, z, cellAt, nearest } = points;
  const { frame } = input;
  const wind = windOf(input);
  const u = new Float64Array(count);
  const v = new Float64Array(count);
  const w = new Float64Array(count);
  const gives = new Float64Array(count);
  for (let k = 0; k < count; k++) {
    const to = wind({ x: x[k]!, y: y[k]!, z: z[k]! });
    u[k] = to.x;
    v[k] = to.y;
    w[k] = to.z;
    // Warm water gives more to the air than cold, and ice next to none; land what little it had.
    const warm = smoothstep(268, 300, climate.at(x[k]!, y[k]!, z[k]!));
    gives[k] = height[k]! < 0 ? 0.08 + 0.92 * warm : 0.03;
  }
  const belt = beltsOf(input);
  const fx = Math.cos(frame.facing ?? 0);
  const fy = Math.sin(frame.facing ?? 0);
  const rises = (k: number): number => {
    // Warm air rises under the star, and sinks over all the far side.
    if (frame.dayside) return 0.12 + 1.5 * Math.max(0, x[k]! * fx + y[k]! * fy) ** 2;
    return Math.max(0.12, 0.62 - 0.55 * belt(z[k]!));
  };
  const rain = new Float64Array(count);
  const loses = Math.exp(-STEP / CARRIED);
  let sum = 0;
  let land = 0;
  for (let k = 0; k < count; k++) {
    const own = Math.max(0, height[k]!);
    let moist = 0;
    let slope = 0;
    for (const veer of VEERS) {
      let px = x[k]!;
      let py = y[k]!;
      let pz = z[k]!;
      let at = k;
      let left = 1;
      let above = own;
      const c = Math.cos(veer);
      const s = Math.sin(veer);
      for (let n = 0; n < STEPS; n++) {
        // The wind there, turned about the vertical.
        const wu = u[at]!;
        const wv = v[at]!;
        const ww = w[at]!;
        px -= STEP * (c * wu + s * (py * ww - pz * wv));
        py -= STEP * (c * wv + s * (pz * wu - px * ww));
        pz -= STEP * (c * ww + s * (px * wv - py * wu));
        const long = Math.sqrt(px * px + py * py + pz * pz);
        px /= long;
        py /= long;
        pz /= long;
        at = nearest[cellAt(px, py, pz)]!;
        const h = Math.max(0, height[at]!);
        if (n < 2) slope += own - h;
        // What the air must climb over on its way costs it its water: the dry side of a range.
        if (h > above) {
          left *= Math.exp(-0.9 * (h - above));
          above = h;
        }
        moist += left * gives[at]!;
        left *= loses;
      }
    }
    rain[k] =
      ((moist * (1 - loses)) / VEERS.length) *
        (rises(k) + (0.55 * Math.max(0, slope)) / (2 * VEERS.length)) +
      0.012;
    if (height[k]! >= 0) {
      sum += rain[k]!;
      land++;
    }
  }
  const one = land > 0 && sum > 0 ? land / sum : 1;
  for (let k = 0; k < count; k++) rain[k]! *= one;
  return rain;
}
