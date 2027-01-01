/**
 * Stage 1, the cloud's collapse: the star and its mix of elements (S13-10 to S13-13).
 *
 * The type is drawn first by the mix of decision 625, then a mass within its range. Luminosity,
 * radius and temperature follow from the mass by power laws (S13-11); the age is drawn evenly up
 * to the end of the star's red giant branch, and a G or F star past its lifetime is evolved
 * (S16c-33, decision 663, amending S13-12 and S16b-10); the metal content and the early radioactive heat are one number
 * each (S13-13). The element ratios (phosphorus, sulfur, C/O, uranium) come from a stream of their
 * own, so adding them changed none of the star's draws (S16-3). So does a wide companion (S16b-2,
 * `companion.ts`).
 */

import { next, normal, range, type Rng } from '../../foundation/math/rng';
import { COMPANION_ID, companionName, drawCompanion } from './companion';
import { RGB_END, withLateLife } from './lateStar';
import { starName } from './names';
import { purposeRng, stageRng } from './seed';
import type { ElementMix, StarFacts, StarType } from '../../model/system/record';
import { STAR_ID, type WorkingSystem } from './types';

/** The element ratios, in drawing order. */
export const ELEMENT_KEYS: readonly (keyof ElementMix)[] = [
  'phosphorus',
  'sulfur',
  'carbonToOxygen',
  'uranium',
];

/** σ of each ratio's log-normal scatter round the metallicity's influence (S16-3). */
export const ELEMENT_SPREAD: Readonly<ElementMix> = {
  phosphorus: 0.3,
  sulfur: 0.3,
  carbonToOxygen: 0.15,
  uranium: 0.4,
};

/** k in ratio = metallicity^k × exp(normal(0, σ)) (S16-3). */
export const ELEMENT_METAL_POWER: Readonly<ElementMix> = {
  phosphorus: 1,
  sulfur: 1,
  carbonToOxygen: 0.5,
  uranium: 1,
};

/** Each ratio is kept within [min, max]; C/O narrowly, so no system turns to carbon worlds. */
export const ELEMENT_LIMITS: Readonly<Record<keyof ElementMix, readonly [number, number]>> = {
  phosphorus: [0.3, 3],
  sulfur: [0.3, 3],
  carbonToOxygen: [0.6, 1.6],
  uranium: [0.3, 3],
};

/** The Sun's mix, for hand-made stars. */
export const SOLAR_ELEMENTS: Readonly<ElementMix> = {
  phosphorus: 1,
  sulfur: 1,
  carbonToOxygen: 1,
  uranium: 1,
};

/** The mix of star types (decision 625), in drawing order. */
export const STAR_TYPE_MIX: readonly (readonly [StarType, number])[] = [
  ['M', 0.3],
  ['K', 0.35],
  ['G', 0.25],
  ['F', 0.1],
];

/** Mass ranges in solar masses (S13-10): [min, max). */
export const STAR_MASS_RANGE: Readonly<Record<StarType, readonly [number, number]>> = {
  M: [0.15, 0.6],
  K: [0.6, 0.9],
  G: [0.9, 1.06],
  F: [1.06, 1.2],
};

/** The Sun's surface temperature, K. */
export const SUN_TEMPERATURE = 5772;
/** The formulas run cold for the smallest stars (S13-11). */
export const MIN_STAR_TEMPERATURE = 2900;
/** The Sun's main-sequence lifetime, years. */
export const SUN_LIFETIME = 10e9;

/**
 * Years: the youngest age (S16c-33, decision 663). Planets, giant impacts and impact moons are all
 * made within about the first 0.15 Gyr (`LATE_DELAY` in `moons.ts`), so a system this young has
 * them all, still under heavy bombardment.
 */
export const MIN_AGE = 0.3e9;
/** Years: the oldest age, about the age of the Milky Way's thin disk. */
export const MAX_AGE = 11e9;

/**
 * Years: the oldest a star of this lifetime is drawn (S16c-33): `MAX_AGE`, or the end of its red
 * giant branch if sooner (`RGB_END` lifetimes after turnoff; what follows, the helium flash and a
 * white dwarf, is not modelled).
 */
export function maxAgeOf(lifetime: number): number {
  return Math.min(MAX_AGE, lifetime * (1 + RGB_END));
}

/** Relative to the Sun's: mass^4.5 above half a solar mass, mass^2.6 below, joined at 0.5. */
export function luminosityOf(mass: number): number {
  if (mass >= 0.5) return mass ** 4.5;
  return 0.5 ** 4.5 * (mass / 0.5) ** 2.6;
}

/** Solar radii: mass^0.8 up to the Sun, mass^0.57 above. */
export function radiusOf(mass: number): number {
  return mass <= 1 ? mass ** 0.8 : mass ** 0.57;
}

/** K, from L = R²T⁴ in solar units, with a floor of 2 900 K. */
export function temperatureOf(luminosity: number, radius: number): number {
  return Math.max(MIN_STAR_TEMPERATURE, (SUN_TEMPERATURE * luminosity ** 0.25) / Math.sqrt(radius));
}

/** Main-sequence lifetime in years: the Sun's, scaled by fuel over burn rate. */
export function lifetimeOf(mass: number, luminosity: number): number {
  return (SUN_LIFETIME * mass) / luminosity;
}

/** The type for a uniform draw u in [0, 1). */
export function starTypeFor(u: number): StarType {
  let acc = 0;
  for (const [type, share] of STAR_TYPE_MIX) {
    acc += share;
    if (u < acc) return type;
  }
  return STAR_TYPE_MIX[STAR_TYPE_MIX.length - 1]![0];
}

/** The star's facts for a given mass, age and element mix. Pure: no draws. */
export function starFor(
  type: StarType,
  mass: number,
  age: number,
  metallicity: number,
  earlyHeat: number,
  elements: ElementMix = SOLAR_ELEMENTS,
): StarFacts {
  const luminosity = luminosityOf(mass);
  const radius = radiusOf(mass);
  return {
    type,
    mass,
    luminosity,
    radius,
    temperature: temperatureOf(luminosity, radius),
    age,
    lifetime: lifetimeOf(mass, luminosity),
    metallicity,
    earlyHeat,
    elements: { ...elements },
  };
}

/**
 * Metal content: [Fe/H] drawn around the Sun's with a spread of 0.2 dex, kept within ±0.5 dex,
 * as a ratio. Early heat: log-uniform from 0.3 to 3 times the Sun's (deposit rules: "roll the
 * early heat once per system"; 0.38 of the Sun's is a studied case).
 */
const FE_H_SD = 0.2;
const FE_H_LIMIT = 0.5;
const EARLY_HEAT_RANGE = [0.3, 3] as const;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** The system's element ratios for a metallicity, from the stream `rng` (S16-3). */
export function drawElements(metallicity: number, rng: Rng): ElementMix {
  const out = { ...SOLAR_ELEMENTS };
  for (const key of ELEMENT_KEYS) {
    const [lo, hi] = ELEMENT_LIMITS[key];
    const ratio =
      metallicity ** ELEMENT_METAL_POWER[key] * Math.exp(normal(rng, 0, ELEMENT_SPREAD[key]));
    out[key] = clamp(ratio, lo, hi);
  }
  return out;
}

/** Stage 1. Returns a new working system with `star` set and the star's first history entry. */
export function cloudStage(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const type = starTypeFor(next(rng));
  const [mMin, mMax] = STAR_MASS_RANGE[type];
  const mass = range(rng, mMin, mMax);
  const life = lifetimeOf(mass, luminosityOf(mass));
  // Evenly in time, so a share of the stars that can leave the main sequence have (S16c-33).
  const age = range(rng, MIN_AGE, maxAgeOf(life));
  const feH = clamp(normal(rng, 0, FE_H_SD), -FE_H_LIMIT, FE_H_LIMIT);
  const [hMin, hMax] = EARLY_HEAT_RANGE;
  const earlyHeat = Math.exp(range(rng, Math.log(hMin), Math.log(hMax)));
  const metallicity = 10 ** feH;
  const elements = drawElements(metallicity, purposeRng(rng, STAR_ID, 'elements'));
  // A G or F star past its lifetime is evolved (S16c-33). Its facts stay the main-sequence star's,
  // with today's in `late` (S16b-11). The late-life stream of S16b-10 is gone: nothing is drawn.
  const main = withLateLife(starFor(type, mass, age, metallicity, earlyHeat, elements));
  // Last, from its own stream, so a system without a companion is unchanged (S16b-2). Its name
  // is the main star's, from the names stream, which this reads but doesn't move.
  const companion = drawCompanion(purposeRng(rng, STAR_ID, 'companion'), main);
  const star: StarFacts = companion
    ? {
        ...main,
        companion: { ...companion, name: companionName(starName(stageRng(ws.seed, 'names'))) },
      }
    : main;
  return {
    ...ws,
    star,
    history: {
      ...ws.history,
      [STAR_ID]: [
        ...(ws.history[STAR_ID] ?? []),
        { stage: 'cloud', time: 0, event: 'collapsed', data: { type, mass } },
      ],
      ...(companion
        ? {
            [COMPANION_ID]: [
              {
                stage: 'cloud' as const,
                time: 0,
                event: 'formed',
                data: {
                  type: companion.type,
                  mass: companion.mass,
                  a: companion.a,
                  e: companion.e,
                  i: companion.i,
                },
              },
            ],
          }
        : {}),
    },
  };
}
