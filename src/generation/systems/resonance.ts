/**
 * Resonant chains of moons (S16c-6, S16c-12 in planning/sprint-16c.md), a part of stage 5's moons:
 * a giant's inner disk moons locked at exact period ratios, as Io, Europa and Ganymede are at
 * 1 : 2 : 4. Each moon's neighbours keep up its eccentricity, which the tides would otherwise damp,
 * so the tides keep heating it (Peale, Cassen & Reynolds 1979). Chains formed as the moons migrated
 * in the planet's disk (Peale & Lee 2002; Canup & Ward 2002); whether they did seems to depend on
 * the disk (Sasaki, Stewart & Ida 2010), so here it is a chance by the giant's kind.
 *
 * - `drawChain`: all of a giant's draws, from its own stream `purposeRng(stage, planet, 'resonance')`,
 *   always the same number, so a giant without a chain has exactly the moons it had before.
 * - `placeChain` (pure): the members at exact ratios of mean motion, with each moon's own μ_p + μ_m
 *   as the conversion computes n; the moons beyond keep their gaps outward from the last member, and
 *   any that no longer fit inside the limit are dropped.
 * - `chainPhases` (pure): the conversion's angles for an unbroken chain, each pair's resonant angle 0
 *   and each three's Laplace angle 180°, from the same draws transformed.
 *
 * A chain may break (logged `resonance-broken` by stage 6): its heat then dies away (`E_DAMP_TIME`
 * in `evolution/state.ts`) and its outer members drift a little off the exact ratios, so the map
 * shows a near-resonance. Distances in AU from the planet, masses in Earth masses.
 */

import { next, type Rng } from '../../foundation/math/rng';
import { TWO_PI } from '../../foundation/math/units';
import { totalMass } from './physical';
import { EARTH_MASSES_PER_SUN, spacedEnough } from './spacing';
import type { Ingredient, PlanetKind } from '../../model/system/record';

// ---- Tunable draws ----------------------------------------------------------------------------

/**
 * The share of giants with at least two disk moons whose moons formed a chain (S16c-6): about half
 * of gas giants (Jupiter's did, Saturn's mostly not: Enceladus and Dione, Mimas and Tethys are pairs)
 * and fewer ice giants (Uranus's and Neptune's moons have none today).
 */
export const CHAIN_CHANCE: Readonly<Partial<Record<PlanetKind, number>>> = {
  'gas-giant': 0.5,
  'ice-giant': 0.2,
};
/** A chain holds the inner two to this many disk moons (uniform), no more than there are. */
export const MAX_CHAIN = 4;
/** Each pair is at 2 : 1, or at 3 : 2 this often where the spacing rule allows it (S16c-6). */
export const THREE_TWO_SHARE = 0.3;
/**
 * A member's forced eccentricity, log-uniform (S16c-12): Io's is 0.004, Europa's 0.009, Enceladus's
 * 0.005 (Ganymede's, 0.0013, is mostly free).
 */
export const FORCED_E = [0.001, 0.01] as const;
/** The share of chains that broke, at a time uniform between the moons' forming and today. */
export const CHAIN_BREAK_CHANCE = 0.3;
/** After a break each outer member drifts outward off the exact ratio by this share of its a (uniform). */
export const CHAIN_DRIFT = [0.01, 0.03] as const;

// ---- Draws --------------------------------------------------------------------------------------

/** All of a giant's chain draws, made whether or not it has a chain (S16c-6). */
export interface ChainDraws {
  /** Against `CHAIN_CHANCE`. */
  formed: number;
  /** In [0, 1): picks the length from 2 to `MAX_CHAIN`. */
  length: number;
  /** One per pair, inside out, against `THREE_TWO_SHARE`. */
  threeTwo: number[];
  /** One per member: its forced e. */
  forcedE: number[];
  /** Against `CHAIN_BREAK_CHANCE`. */
  broken: number;
  /** In [0, 1): when it broke, between the moons' forming and today. */
  breakAt: number;
  /** One per outer member: how far it drifted after a break, in [0, 1) of `CHAIN_DRIFT`. */
  drift: number[];
}

/** A giant's chain draws, always the same number (S16c-6). */
export function drawChain(rng: Rng): ChainDraws {
  const formed = next(rng);
  const length = next(rng);
  const threeTwo = Array.from({ length: MAX_CHAIN - 1 }, () => next(rng));
  const forcedE = Array.from({ length: MAX_CHAIN }, () => {
    const u = next(rng);
    return FORCED_E[0] * (FORCED_E[1] / FORCED_E[0]) ** u;
  });
  const broken = next(rng);
  const breakAt = next(rng);
  const drift = Array.from({ length: MAX_CHAIN - 1 }, () => next(rng));
  return { formed, length, threeTwo, forcedE, broken, breakAt, drift };
}

// ---- Placing ------------------------------------------------------------------------------------

/** A moon's place in a chain, as `WorkingMoon.chain` and `MoonFacts.chain` hold it. */
export interface ChainPlace {
  /** 0 for the innermost member. */
  place: number;
  /** n of the moon inside it over its own n, `[2, 1]` for 2 : 1; `[1, 1]` for the innermost. */
  ratio: [number, number];
  /** Years after collapse, for a chain that broke. */
  brokenAt?: number;
}

/** A disk moon as the chain sees it. */
export interface ChainMoon {
  /** Earth masses, by ingredient. */
  mass: Record<Ingredient, number>;
  /** AU, from the planet. */
  a: number;
  e: number;
  /** Years after collapse. */
  formedTime: number;
  chain?: ChainPlace;
  forcedE?: number;
}

/** The giant a chain forms round. */
export interface ChainHost {
  kind: PlanetKind;
  /** Earth masses, in all. */
  mass: number;
  /** AU: no disk moon's apoapsis may lie beyond it (`diskMoonLimit` in `moons.ts`). */
  limit: number;
  /** The star's age, years: a break comes before it. */
  age: number;
}

/**
 * The semi-major axis, AU, at which a moon of `mass` has exactly `q / p` of the mean motion of a
 * moon of `innerMass` at `innerA` round a planet of `planetMass` (all M⊕): n = √(G (M_p + m) / a³),
 * as the conversion computes it with each moon's own μ.
 */
export function resonantA(
  innerA: number,
  innerMass: number,
  mass: number,
  planetMass: number,
  [p, q]: readonly [number, number],
): number {
  return innerA * Math.cbrt((planetMass + mass) / (planetMass + innerMass)) * (p / q) ** (2 / 3);
}

/** The chain's length as drawn: 2 to `MAX_CHAIN`, no more than `count` disk moons; 0 for none. */
export function chainLength(kind: PlanetKind, count: number, d: ChainDraws): number {
  if (count < 2 || !(d.formed < (CHAIN_CHANCE[kind] ?? 0))) return 0;
  return Math.min(count, 2 + Math.floor(d.length * (MAX_CHAIN - 1)));
}

/**
 * A giant's disk moons, inner first, with its chain placed (S16c-6): the innermost stays where it
 * was; each outer member moves to the exact ratio of its inner neighbour's mean motion (3 : 2 when
 * drawn and the spacing rule allows it, else 2 : 1), drifting `CHAIN_DRIFT` outward after a break.
 * Unbroken members take their forced e as their orbit's (S16c-12). The moons beyond keep their gaps
 * outward from the last member. A chain whose members would not all fit inside `host.limit`, or
 * break the spacing rule even at 2 : 1, is shortened, and none is left under two members; a moon
 * beyond it that no longer fits is dropped, with every one beyond that. Pure: `moons` is left
 * unchanged, and a giant without a chain gets them back as they were.
 */
export function placeChain<M extends ChainMoon>(
  moons: readonly M[],
  host: ChainHost,
  d: ChainDraws,
): M[] {
  const starMass = host.mass / EARTH_MASSES_PER_SUN;
  for (let length = chainLength(host.kind, moons.length, d); length >= 2; length--) {
    const formed = Math.max(...moons.slice(0, length).map((m) => m.formedTime));
    const broken = d.broken < CHAIN_BREAK_CHANCE;
    const brokenAt = formed + d.breakAt * (host.age - formed);
    const placed: M[] = [];
    let fits = true;
    for (let k = 0; k < length && fits; k++) {
      const m = moons[k]!;
      const forcedE = d.forcedE[k]!;
      const e = broken ? m.e : forcedE;
      let a = m.a;
      let ratio: [number, number] = [1, 1];
      if (k > 0) {
        const inner = placed[k - 1]!;
        const innerMass = totalMass(inner.mass);
        const mass = totalMass(m.mass);
        const at = (r: [number, number]) => resonantA(inner.a, innerMass, mass, host.mass, r);
        const spaced = (r: [number, number]) =>
          spacedEnough({ a: inner.a, mass: innerMass }, { a: at(r), mass }, starMass);
        ratio = d.threeTwo[k - 1]! < THREE_TWO_SHARE && spaced([3, 2]) ? [3, 2] : [2, 1];
        if (!spaced(ratio)) fits = false;
        a = at(ratio);
        if (broken) a *= 1 + CHAIN_DRIFT[0] + d.drift[k - 1]! * (CHAIN_DRIFT[1] - CHAIN_DRIFT[0]);
      }
      if (a * (1 + e) > host.limit) fits = false;
      const chain: ChainPlace = { place: k, ratio, ...(broken ? { brokenAt } : {}) };
      placed.push({ ...m, a, e, chain, forcedE });
    }
    if (!fits) continue;
    // The moons beyond keep their gaps outward from the last member, as far as the limit.
    const scale = placed[length - 1]!.a / moons[length - 1]!.a;
    for (const m of moons.slice(length)) {
      const a = m.a * scale;
      if (a * (1 + m.e) > host.limit) break;
      placed.push({ ...m, a });
    }
    return placed;
  }
  return [...moons];
}

// ---- Phases -------------------------------------------------------------------------------------

/** A body's conversion angles, rad. */
export interface Angles {
  lan: number;
  argp: number;
  meanAnomaly: number;
}

const wrap = (x: number) => ((x % TWO_PI) + TWO_PI) % TWO_PI;

/**
 * An unbroken chain's angles in the conversion (S16c-6), inside out, from the members' drawn angles
 * and ratios (`ChainPlace.ratio`, the innermost's unused). With mean longitude λ = Ω + ω + M and
 * longitude of periapsis ϖ = Ω + ω: each pair's resonant angle p λ₂ − q λ₁ − ϖ₁ is 0 (conjunctions
 * at the inner moon's periapsis), and each three's Laplace angle λ₁ − 3 λ₂ + 2 λ₃ is 180°, as Io's,
 * Europa's and Ganymede's is. Every node is kept; the first two members keep their λ, and each later
 * one's follows from the Laplace angle; then every member but the last takes the periapsis its pair's
 * angle asks, and the last keeps its own. So the number of draws is unchanged.
 */
export function chainPhases(
  drawn: readonly Angles[],
  ratios: readonly (readonly [number, number])[],
): Angles[] {
  const lambda = drawn.map((d) => d.lan + d.argp + d.meanAnomaly);
  for (let k = 2; k < drawn.length; k++) {
    lambda[k] = (Math.PI - lambda[k - 2]! + 3 * lambda[k - 1]!) / 2;
  }
  return drawn.map((d, k) => {
    const outer = ratios[k + 1];
    const varpi = outer ? outer[0] * lambda[k + 1]! - outer[1] * lambda[k]! : d.lan + d.argp;
    return {
      lan: d.lan,
      argp: wrap(varpi - d.lan),
      meanAnomaly: wrap(lambda[k]! - varpi),
    };
  });
}
