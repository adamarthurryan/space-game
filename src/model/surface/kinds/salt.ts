/**
 * Salt (sprint 16d's step 10): left where closed low ground held the last of a sea or a lake, on every world whose facts say
 * water dried there, whether or not there is enough of it to be a deposit.
 *
 * Water that has no way out leaves what was dissolved in it in rings, by how soon each part of it falls: lime and
 * clay first and farthest out, then gypsum, then rock salt where the last brine stood (Hardie, Smoot & Eugster 1978,
 * as commonly given; not read for this). So a flat has no edge: it is stained mud at its rim, whiter inwards, with a
 * line at each level where the brine stood for a time. Wind blows dust over it, and craters and time bury it.
 *
 * Under ice an ocean's brine comes up where a large crater has cracked the shell above it, and leaves bright patches
 * on the floor (`brineWells`): Ceres' Occator has them, about its middle and to one side. Through a young, thin shell it
 * wells up by itself, and pools and freezes in stained patches a hundred km and more across, as Europa's Thera and Thrace.
 * Where jets' snow falls over everything (Enceladus) it shows only in their stripes.
 */

import { createRng, fork, next, range } from '../../../foundation/math/rng';
import type { Vec3 } from '../../../foundation/math/vec3';
import { drawCraters, drawPlace, isIcyBody } from '../craters';
import type { SurfaceInput } from '../input';
import { chordOf, smoothstep } from '../sphere';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { clamp, levelOf } from './ground';

/** One place's salt, 0 to 1 of the ground, and its `mix`; reused. */
export interface SaltPlace {
  cover: number;
  mix: number;
}

/** What a place is like, for the salt on it. */
export interface SaltGround {
  /** km, before any lava. */
  ground: number;
  /** Broad and fine noise, about ±0.5. */
  patch: number;
  mottle: number;
  /** Streaks along the wind, about ±0.5; null where no wind carries dust. */
  streak: number | null;
}

/**
 * How clearly the bed of a sea that has gone still shows, 0 to 1, by the years since: buried in dust and
 * battered by craters, by half in about 3 billion. Mars's, some 3.5 billion years old, can still be made
 * out. A judgement, not a measured rate.
 */
export const bedShows = (age: number): number => 0.25 + 0.75 * 0.5 ** (age / 3e9);

/** The share of a dried sea's bed that the last of its brine stood over. A judgement: the flats of the Earth's dry lakes are of this order. */
const LAST_BRINE = 0.12;
/** Km of height, in units of the coarse relief's scale, over which a flat goes from its rim to its whitest. */
const RIM = 0.07;
/** Where the brine stood as it shrank, in units of `RIM` under its highest. */
const STOOD = [0.2, 0.9, 1.7, 2.7] as const;

/**
 * The salt in the beds of a dry world's seas: `grounds` are its heights at `LEVEL_POINTS`, km, and `scale` the km of its
 * coarse relief. Null for a world that has none.
 */
export function drySalt(
  { world: { dried } }: SurfaceInput,
  grounds: Float64Array,
  scale: number,
): ((g: SaltGround, out: SaltPlace) => void) | null {
  if (!dried) return null;
  const rim = RIM * scale;
  // The very lowest ground was the last to dry, however small the sea.
  const lowest = grounds.reduce((a, b) => Math.min(a, b));
  const level = Math.max(levelOf(dried.cover * LAST_BRINE, grounds), lowest + rim);
  const shows = bedShows(dried.age);
  return ({ ground, patch, mottle, streak }, out) => {
    const deep = (level - ground) / rim;
    out.cover = 0;
    if (deep < -1.6) return;
    const within = deep + 0.9 * mottle + 0.5 * patch;
    // Dust and craters bury it in patches, more the older: a trace in the lowest places by 4 billion years.
    const left = smoothstep(-0.3, 0.2, 1.5 * shows - 1.1 + 1.4 * patch + 0.9 * mottle);
    const blown = streak === null ? 0 : 0.6 * smoothstep(-0.05, 0.4, streak + 0.5 * mottle);
    let line = 0;
    for (const s of STOOD) line += Math.exp(-(((deep - s) / 0.16) ** 2));
    out.cover = 0.92 * smoothstep(-0.8, 1.6, within) * left * (1 - blown);
    out.mix = clamp(
      0.8 -
        0.72 * smoothstep(-0.4, 2.4, within) +
        0.35 * line +
        0.7 * (1 - shows) +
        0.45 * mottle +
        0.4 * blown,
    );
  };
}

/** km of height over a small sea's shore, in the same units, to which spray and its higher stands have left salt. */
const SPLASHED = 0.02;

/**
 * The white fringe round small seas on a dry world: they lie in ground that nothing flows out of, so they are brine and
 * stand now higher, now lower, as the Dead Sea does. `above` is the height over the water in units of the coarse relief.
 */
export function shoreSalt(above: number, patch: number, mottle: number, out: SaltPlace): void {
  const up = above / SPLASHED;
  out.cover =
    up > 3 ? 0 : 0.7 * Math.exp(-(up * up) / 2) * smoothstep(-0.15, 0.4, patch + 1.2 * mottle);
  out.mix = clamp(0.35 + 0.2 * up + 0.6 * mottle);
}

/** Of the radius: the least crater, across, whose cracks reach down to an ocean under old, thick ice. */
const REACHES_BRINE = 0.05;
/** How many of them are looked at: the youngest, as the last to be opened are the last to have dried. */
const WELLS = 3;

/** Of the radius: how wide the ground is that brine pools over where it wells up through a thin shell: Thera's and Thrace's. */
const POOLED = 0.12;

/** Brine that came up and dried, or froze. */
export interface BrineWell {
  at: Vec3;
  /** Rad, the crater's radius, or that of the ground it pooled over. */
  reach: number;
  /** km across. */
  diameter: number;
  /** Years; absent where it still wells up. */
  age?: number;
  /** The patches, each with its place, how far it reaches (chord), and how thick it is. */
  patches: readonly { at: Vec3; reach: number; thick: number }[];
}

const wells = new WeakMap<SurfaceInput, readonly BrineWell[]>();

/** Where the brine of an ocean under ice has come up; none on any other world. */
export function brineWells(input: SurfaceInput): readonly BrineWell[] {
  const { world, radius } = input;
  if (world.ocean !== 'under-ice' || !isIcyBody(input) || world.water) return [];
  const kept = wells.get(input);
  if (kept) return kept;
  const rng = fork(createRng(world.seed), 'brine');
  if (world.ongoing.includes('plumes')) return [];
  const thin = world.surface === 'icy';
  // Water with nothing in it freezes as clear as the ice round it.
  if (thin && !input.deposits.some((d) => d.setting === 'brine')) return [];
  const craters = thin
    ? []
    : drawCraters(input, REACHES_BRINE * radius, 0)
        .filter((c) => c.diameter >= REACHES_BRINE * radius)
        .sort((a, b) => a.age - b.age)
        .slice(0, WELLS);
  // Old ground that nothing so large has struck was opened by cracks of its own, long ago.
  const age = thin ? undefined : world.surfaceAge;
  const opened: { at: Vec3; diameter: number; age?: number | undefined }[] =
    craters.length === 0
      ? Array.from({ length: WELLS }, () => ({
          at: drawPlace(rng),
          diameter: POOLED * radius * range(rng, 0.6, 1.4),
          age,
        }))
      : craters.map((c) => ({ at: c, diameter: c.diameter, age: c.age }));
  const found = opened.map(({ at, diameter, age }): BrineWell => {
    const reach = diameter / 2 / radius;
    // Most of it over the pit in the middle, and a few spots along the cracks round it.
    const count = 5 + Math.floor(5 * next(rng));
    const side = range(rng, 0, 2 * Math.PI);
    const patches = Array.from({ length: count }, (_, k) => {
      const off = k === 0 ? 0.05 * next(rng) : range(rng, 0.15, 0.6);
      const turn = side + range(rng, -1.3, 1.3);
      return {
        at: beside(at, off * reach, turn),
        reach: chordOf(
          (k === 0 ? range(rng, 0.2, 0.3) : range(rng, 0.06, 0.16)) *
            (craters.length === 0 ? 2.2 : 1) *
            reach,
        ),
        thick: k === 0 ? 1 : range(rng, 0.4, 0.95),
      };
    });
    return { at, reach, diameter, ...(age === undefined ? {} : { age }), patches };
  });
  wells.set(input, found);
  return found;
}

/** The direction this far (rad) from another, by a turn about it. */
export function beside({ x, y, z }: Vec3, off: number, turn: number): Vec3 {
  const across = Math.hypot(x, y) || 1e-12;
  const [ex, ey] = [-y / across, x / across];
  const [e, n] = [Math.sin(off) * Math.cos(turn), Math.sin(off) * Math.sin(turn)];
  const up = Math.cos(off);
  return {
    x: up * x + e * ex - n * z * ey,
    y: up * y + e * ey + n * z * ex,
    z: Math.max(-1, Math.min(1, up * z + n * (x * ey - y * ex))),
  };
}

/** Years by which dust and rays have dulled bright salt on airless ice to the ground's own shade, half of it. */
const DULLS = 6e8;

/** Features across a well's radius of the noise that frays its salt, and how many octaves of it at most. */
const FRAYED = 3.5;
const FRAYS = 5;

/**
 * Lays wells' salt: how much of a place it covers. It is what flowed, seeped and boiled off over years, so it has no one
 * edge: thick over the vents, broken into fingers and islands farther out, and thinning to a haze thrown round them, as
 * about Occator's bright spots on Ceres. `mottle` is the ground's own, about ±0.4.
 */
export function wellSalt(
  input: SurfaceInput,
  width: number,
): ((x: number, y: number, z: number, mottle: number, out: SaltPlace) => void) | null {
  const found = brineWells(input);
  if (found.length === 0) return null;
  // Pools through a thin shell haze the ground well beyond their own.
  const near = found.map((w) => Math.cos(Math.min(Math.PI, 2 * w.reach)));
  const root = fork(createRng(input.world.seed), 'brine-frays');
  const frays = found.map(({ reach }) => {
    const frequency = FRAYED / reach;
    return octavesOf(
      createNoise(root),
      frequency,
      Math.max(1, Math.min(FRAYS, octavesFor(frequency, width))),
      0.55,
    );
  });
  return (x, y, z, mottle, out) => {
    out.cover = 0;
    for (let k = 0; k < found.length; k++) {
      const { at, patches, age } = found[k]!;
      if (x * at.x + y * at.y + z * at.z < near[k]!) continue;
      const kept = age === undefined ? 1 : 0.6 + 0.4 * 0.5 ** (age / DULLS);
      // How far in: 1 over a vent, 0 at the mean edge of what flowed from it, less beyond.
      let within = -2;
      for (const p of patches) {
        const from = Math.sqrt(Math.max(0, 2 - 2 * (x * p.at.x + y * p.at.y + z * p.at.z)));
        within = Math.max(within, 1 - from / (1.15 * p.reach) - 0.3 * (1 - p.thick));
      }
      if (within < -1.6) continue;
      const fray = 1.1 * frays[k]!(x, y, z) + 0.4 * mottle;
      const flowed = smoothstep(-0.35, 1.05, within + fray);
      const haze = 0.35 * smoothstep(-1.6, 0.5, within + 0.7 * fray) ** 2;
      const cover = kept * (haze + (0.95 - haze) * flowed);
      if (cover > out.cover) {
        out.cover = cover;
        out.mix = clamp(0.75 * (1 - kept) + 0.45 * (1 - flowed) + 0.35 * fray);
      }
    }
  };
}
