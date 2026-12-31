/**
 * What a gaseous planet's look follows from (sprint 16d's step 4): its heat, mass, spin and age, read
 * from the saved facts. No colour here; `giant.ts` lays out the bands and storms and `paint.ts` colours them.
 */

import { chance, createRng, fork, next, range } from '../../../foundation/math/rng';
import type { SurfaceInput } from '../input';
import { smoothstep } from '../sphere';

/**
 * A giant's saved temperature, at 1 bar, over that at which it would only give back the starlight
 * (the generator's `GIANT_1BAR`). Sudarsky's classes go by the second.
 */
const ONE_BAR = 1.5;
/** Earth masses for km and m/s²: g R² / G M⊕. */
const EARTH_G = 9.82;
const EARTH_RADIUS = 6371;
/** Jupiter's mass, Earths; gravity, m/s²; and years. */
const JUPITER_MASS = 318;
const JUPITER_GRAVITY = 24.8;
const JUPITER_AGE = 4.6e9;

export interface GiantFacts {
  /** K, in balance with the starlight alone. */
  balance: number;
  /** Earth masses. */
  mass: number;
  /**
   * How much heavier stuff than hydrogen is in its air, 0 for a Jupiter to 1 for a Neptune or less: it
   * goes up as the mass comes down (some 3 times the Sun's on Jupiter, 10 on Saturn, 80 on Uranus and
   * Neptune).
   */
  heavy: number;
  /** 0 for clear air to 1 for haze that hides all under it. */
  haze: number;
  /** 0 to about 1.5: heat from within, against Jupiter's, which stirs storms. */
  stir: number;
  /** m/s: its jets. */
  wind: number;
  /** Bands from pole to pole, zones and belts together. */
  bands: number;
  /** How far day differs from night, 0 to 1, on a planet locked to its star. */
  daily: number;
}

export function giantFacts(input: SurfaceInput): GiantFacts {
  const { world, radius, gravity, dayHours, density, frame } = input;
  const balance = world.temperature / ONE_BAR;
  const mass = (gravity / EARTH_G) * (radius / EARTH_RADIUS) ** 2;
  const heavy = clamp(Math.log(JUPITER_MASS / mass) / Math.log(JUPITER_MASS / 17));

  // Sub-Neptunes' spectra are mostly flat: haze made by starlight from methane, which is gone from very hot
  // air and hardly forms in the cold. Puffy ones have the most. Gas giants keep some, the more the weaker
  // their gravity, as a cloud deck is thicker there: why Saturn is paler than Jupiter.
  const small = 1 - smoothstep(7, 22, mass);
  const smoggy = smoothstep(90, 260, balance) * (1 - 0.8 * smoothstep(750, 1200, balance));
  const puffy = 1 - smoothstep(700, 3500, density);
  const deck = 0.45 * (1 - smoothstep(4, JUPITER_GRAVITY, gravity));
  const haze = Math.max(small * (0.14 + 0.44 * smoggy + 0.34 * puffy), deck);

  // Cooling: as its gravity, and falling with age (Jupiter gives off 7.5 W/m², Saturn 2.6 at 10.4 m/s²).
  const age = Math.max(1e8, world.surfaceAge);
  const stir = Math.min(1.5, (gravity / JUPITER_GRAVITY) * (JUPITER_AGE / age) ** 1.2);

  // Some 100 m/s on cold giants, and some km/s where a fierce sun drives them (Showman et al. 2009).
  const wind = 100 + 1400 * smoothstep(250, 1300, balance);
  // Rhines (1975): eddies grow to where the change of spin with latitude turns them into jets, a width of
  // π √(U R / 2Ω cos φ) or so. A count of √(Ω R / U) gives Jupiter 11, Saturn 10, and Uranus and Neptune 5.
  const spin = (2 * Math.PI) / (dayHours * 3600);
  const bands = Math.max(1, Math.sqrt((spin * radius * 1000) / wind));
  const daily = frame.dayside ? smoothstep(250, 1300, balance) : 0;
  return { balance, mass, heavy, haze, stir, wind, bands, daily };
}

/** How a planet's clouds differ from another's under the same facts, from the seed. */
export interface CloudStyle {
  /** How soft its bands' edges are, how curled, streaked and patchy they are. */
  sharp: number;
  curls: number;
  streaky: number;
  patchy: number;
  /** How deep and dark its clouds are on the whole, 0 to 1. */
  usual: number;
  /** Rad, the latitude past which the poles have clouds of their own, how deep they are, and how plain. */
  hood: number;
  hoodTone: number;
  hoodShows: number;
  /** How much the bands show: strong where there is little haze. */
  shows: number;
}

export function cloudsOf(input: SurfaceInput, facts = giantFacts(input)): CloudStyle {
  const rng = fork(createRng(input.world.seed), 'clouds');
  const sharp = range(rng, 0.1, 0.32);
  const curls = range(rng, 0.15, 0.45);
  const streaky = range(rng, 0.25, 0.6);
  const patchy = range(rng, 0.1, 0.35) + 0.5 / facts.bands;
  // Clear, stirred air shows deep and dark; still and hazy air is pale: a Neptune, and a Uranus.
  const usual =
    0.24 + 0.3 * (1 - facts.haze) * Math.min(1, 0.4 + facts.stir) + range(rng, -0.1, 0.1);
  // The poles, past the last jets: brighter where a tilted pole gets much sun (as Uranus's hood), duller on an
  // upright planet.
  const hood = range(rng, 0.9, 1.25);
  const sunlit = Math.sin(input.tilt) ** 2;
  return {
    sharp,
    curls,
    streaky,
    patchy,
    usual,
    hood,
    hoodTone: 0.42 - 0.35 * sunlit + 0.2 * next(rng),
    hoodShows: 0.35 + 0.4 * sunlit,
    shows: 1 - 0.4 * facts.haze,
  };
}

/** One band: its edges as latitudes (rad), and how deep and dark its clouds are, 0 to 1. */
export interface CloudBand {
  from: number;
  to: number;
  tone: number;
}

/**
 * The bands from pole to pole: a zone or a belt over the equator, then belts and zones in turn, wider towards the
 * poles as the change of spin with latitude falls (as cos^−½). Each its own depth from the seed.
 */
export function bandsOf(input: SurfaceInput, facts = giantFacts(input)): CloudBand[] {
  const rng = fork(createRng(input.world.seed), 'bands');
  const width = Math.PI / facts.bands;
  const tone = (belt: boolean) => (belt ? range(rng, 0.5, 0.95) : range(rng, 0.05, 0.36));
  // Jupiter's and Saturn's equators are bright zones; a slow or sunlit planet's wide jet may be either.
  let belt = chance(rng, facts.bands > 6 ? 0.2 : 0.5);
  const middle = width * range(rng, 0.8, 1.25);
  const out: CloudBand[] = [{ from: -middle / 2, to: middle / 2, tone: tone(belt) }];
  if (middle >= Math.PI) return [{ from: -Math.PI / 2, to: Math.PI / 2, tone: out[0]!.tone }];
  const first = belt;
  for (const side of [1, -1]) {
    let at = middle / 2;
    belt = first;
    while (at < Math.PI / 2) {
      belt = !belt;
      const wide = (width * range(rng, 0.55, 1.4)) / Math.sqrt(Math.max(0.2, Math.cos(at)));
      // The last takes what is left, with any sliver.
      const to = at + wide > Math.PI / 2 - 0.3 * width ? Math.PI / 2 : at + wide;
      const band = { from: side * at, to: side * to, tone: tone(belt) };
      if (side > 0) out.push(band);
      else out.unshift({ ...band, from: band.to, to: band.from });
      at = to;
    }
  }
  return out;
}

/** A great storm: an oval that rolls between two jets. */
export interface Storm {
  /** Rad. */
  latitude: number;
  longitude: number;
  /** Half its width north to south, rad. */
  half: number;
  /** Its length over its width. */
  long: number;
  /** How torn its edge is, 0 to 1: the great ones are smooth, and a brown barge ragged. */
  torn: number;
  /** 0 for a white oval to 1 for one as deep-coloured as Jupiter's red spot or Neptune's dark one. */
  deep: number;
}

/**
 * Its storms, largest first. How many goes by the heat from within that stirs them, and none lasts in air
 * stirred only from above, by a near star; how wide, by the bands that hold them.
 */
export function stormsOf(input: SurfaceInput, facts = giantFacts(input)): Storm[] {
  // Over an ocean the clouds are water, in banks and belts of their own (`hycean.ts`).
  if (input.world.surface === 'hycean') return [];
  const rng = fork(createRng(input.world.seed), 'storms');
  const calm = 1 - smoothstep(350, 700, facts.balance);
  const mean = facts.stir * calm;
  const bands = bandsOf(input, facts);
  const great = countOf(next(rng), 1.1 * mean);
  const small = Math.round(facts.bands * 2.2 * mean * range(rng, 0.4, 1.6));
  const out: Storm[] = [];
  for (let k = 0; k < great + small; k++) {
    const band = bands[Math.floor(next(rng) * bands.length)]!;
    const wide = Math.min(0.45, band.to - band.from);
    const edge = chance(rng, 0.5) ? band.from : band.to;
    const latitude = edge + range(rng, -0.25, 0.25) * wide;
    const longitude = range(rng, -Math.PI, Math.PI);
    // Of the small ones, most are white ovals of any size, and one in three is a brown barge: a long low that the clouds have sunk in, as in
    // Jupiter's northern belt (counts by eye, from Voyager's and Juno's pictures).
    const barge = k >= great && chance(rng, 0.33);
    const half =
      k < great
        ? range(rng, 0.22, 0.42) * wide
        : (0.04 + 0.16 * next(rng) ** 2) * wide * (barge ? 0.8 : 1);
    const deep = k < great ? next(rng) : barge ? range(rng, 0.6, 0.95) : 0.3 * next(rng);
    const long = barge ? range(rng, 2.2, 4) : range(rng, 1.15, 2);
    const torn = k < great ? 0.45 : barge ? 1 : range(rng, 0.35, 0.8);
    // Ovals keep off the poles, where there is no room between jets.
    if (Math.abs(latitude) < 1.2) out.push({ latitude, longitude, half, long, deep, torn });
  }
  return out.sort((a, b) => b.half - a.half);
}

/** How many, by chance about a mean (Poisson), for one even draw. */
function countOf(u: number, mean: number): number {
  let k = 0;
  let term = Math.exp(-mean);
  let sum = term;
  while (u > sum && k < 6) {
    k++;
    term *= mean / k;
    sum += term;
  }
  return k;
}

const clamp = (x: number): number => Math.max(0, Math.min(1, x));
