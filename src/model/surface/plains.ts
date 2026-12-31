/**
 * The flows a plain of lava is made of (sprint 16d's step 12). A plain isn't one sheet: it came up over millions to billions
 * of years, flow on flow, each of its own rock and so of its own tone, and each lying over the edges of those before it. The
 * Moon's seas are mapped as some two hundred units of different age and colour (Hiesinger et al. 2011), and the last flows of
 * Imbrium ran 400 to 1,200 km from their vents (Schaber 1973); both quoted from memory. Which rock, and how old, is chance,
 * from the seed.
 */

import { createRng, fork, next, range } from '../../foundation/math/rng';
import { cross, normalize, type Vec3 } from '../../foundation/math/vec3';
import { drawPlace, gridOf } from './craters';
import type { SurfaceInput } from './input';
import { smoothstep } from './sphere';

/** km from a vent to its flow's end. */
const SHORTEST = 350;
const LONGEST = 2000;
/** Rad: no longer than so on a small world, or one flow would cover a face of it. */
const FAR = 0.6;
/** How many lie one over another at a place, on the mean, and the most there are. */
const DEEP = 2.6;
const MOST = 520;
/** How much of its length a flow's edge has blurred over, new and old. */
const CRISP = 0.03;
const BLURRED = 0.3;

/** Numbers kept for each: its middle, its axes over its half length and half width, its tone, and how far its edge blurs. */
const NUMBERS = 11;

/** What the flows make of a place on a plain; reused. */
export interface PlainFlow {
  /** How the rock's tone differs from the plain's mean, −1 to 1: iron-rich and dark is over 0. */
  tone: number;
  /** 0 for the last to have come up, to 1. */
  age: number;
}

/** Makes them ready for a map whose `pixel` is so wide, rad. `wobble` (`DryPlace`) and `mottle` are the ground's own noise there, broad and fine, which fray the flows' edges. */
export function flowsOf(
  input: SurfaceInput,
  pixel: number,
): (
  cell: number,
  x: number,
  y: number,
  z: number,
  wobble: number,
  mottle: number,
  out: PlainFlow,
) => void {
  const { radius } = input;
  const rng = fork(createRng(input.world.seed), 'plains');
  const flows: {
    at: Vec3;
    reach: number;
    /** Half its length and half its width, each as 1 / chord, and the way it ran. */
    long: number;
    wide: number;
    ahead: Vec3;
    aside: Vec3;
    tone: number;
  }[] = [];
  for (let covered = 0; covered < DEEP && flows.length < MOST;) {
    // Many short, few long.
    const km = SHORTEST * (LONGEST / SHORTEST) ** next(rng);
    const half = Math.min(FAR, km / radius) / 2;
    const slim = range(rng, 0.35, 0.8);
    const at = drawPlace(rng);
    const other = drawPlace(rng);
    const ahead = normalize(cross(at, other));
    flows.push({
      at,
      reach: 1.6 * half,
      long: 1 / half,
      wide: 1 / (half * slim),
      ahead,
      aside: cross(at, ahead),
      tone: range(rng, -1, 1),
    });
    covered += (half * half * slim) / 4;
  }
  const grid = gridOf(flows);
  const { length } = flows;
  // In one array, as every pixel of a plain asks.
  const data = new Float64Array(NUMBERS * length);
  flows.forEach(({ at, ahead: a, aside: b, long, wide, tone }, k) => {
    const old = k / length;
    const blur = Math.max(0.9 * pixel * long, CRISP + (BLURRED - CRISP) * old);
    data.set(
      [
        at.x,
        at.y,
        at.z,
        a.x * long,
        a.y * long,
        a.z * long,
        b.x * wide,
        b.y * wide,
        b.z * wide,
        tone,
        blur,
      ],
      NUMBERS * k,
    );
  });
  return (cell, x, y, z, wobble, mottle, out) => {
    // From the newest down, until nothing below still shows.
    const frays = 1.1 * wobble + 0.9 * mottle;
    let left = 1;
    let tone = 0;
    let age = 0;
    const end = grid.starts[cell + 1]!;
    for (let n = grid.starts[cell]!; n < end && left > 0.04; n++) {
      const k = grid.items[n]!;
      const o = NUMBERS * k;
      if (x * data[o]! + y * data[o + 1]! + z * data[o + 2]! < 0.5) continue;
      const a = x * data[o + 3]! + y * data[o + 4]! + z * data[o + 5]!;
      if (a > 1.6 || a < -1.6) continue;
      // Broad at its end, where it slowed and spread; narrow at its vent.
      const b = (x * data[o + 6]! + y * data[o + 7]! + z * data[o + 8]!) / (0.95 + 0.2 * a);
      const r = Math.sqrt(a * a + b * b) + frays;
      const old = k / length;
      const blur = data[o + 10]!;
      if (r >= 1 + blur) continue;
      const share = left * (1 - smoothstep(1 - blur, 1 + blur, r));
      tone += share * data[o + 9]!;
      age += share * old;
      left -= share;
    }
    out.tone = tone;
    out.age = age + left;
  };
}
