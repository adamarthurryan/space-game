/**
 * The deposit rules' "Ices and gases" table (S16-11 in planning/sprint-16.md; "Ices and gases" in
 * planning/notes/deposit-rules.md): one rule per row, in its order. Thresholds and rarities (S16c-35)
 * are named constants here.
 *
 * Sizes (S16-13): a small body's ice is the whole body times the ice's share; a planet's or moon's
 * is regional, by setting (`SETTING_SHAPE`), or the whole column of air. Bulk ices keep their
 * share of the body (or of the air) as their hidden number (S16-12).
 */

import { LARGE_ICY_RADIUS, THICK_AIR } from '../../ices';
import { OCEAN_HEAT } from '../../processes';
import { AMMONIA_SHARE } from '../chemistry';
import type { Chemistry } from '../../../types';
import { EARTH_OCEAN } from '../../state';
import type { DepositInput, DepositRule } from '../rule';
import { airTonnes, bodyTonnes, regionalTonnes, SETTING_SHAPE, type SettingShape } from '../size';
import {
  gasShare,
  hasIce,
  iceOrigin,
  iceShare,
  iceTotalShare,
  isSmall,
  keepsAir,
  pressureOf,
  shareBand,
} from './facts';

/** A thick atmosphere, bar (Titan's is 1.5): stage 6's, which its methane draw reads too (S16c-16). */
export { THICK_AIR };
/**
 * Enough nitrogen in a body's air to be worth taking, bar of its own (S16b-60): Titan has 1.4,
 * Earth 0.78, Venus 3.2, Mars 2 × 10⁻⁴.
 */
export const NITROGEN_AIR = 0.1;
/**
 * Enough methane in a body's air to be worth taking, bar of its own (S16c-16, the study note's G1):
 * Titan has about 0.07 at the surface.
 */
export const METHANE_AIR = 0.01;
/** A large icy body, km of radius: Triton (1 353), Pluto (1 188) and Eris (1 163), not Charon (606). */
export { LARGE_ICY_RADIUS };
/** Cold enough for nitrogen ice to stay on the surface, K: Triton is 38, Pluto about 44. */
export const NITROGEN_FROST = 50;
/** Cold enough for a carbon dioxide cap at the poles, K of mean temperature (Mars is about 210). */
export const COLD_POLES = 230;
/** An ocean under ice is nearly frozen while its heat is under this many times `OCEAN_HEAT`. */
export const BRINE_MARGIN = 3;

// Median rarities (S16c-35): the odds these rules had until sprint 16c.
/** Methane's at the Sun's C/O, times the body's C/O (S16-6). */
export const METHANE_RARITY = 0.7;
export const BRINE_AMMONIA_RARITY = 0.4;
export const NITROGEN_ICE_RARITY = 0.6;
/** Ice in polar craters where comets and asteroids fall as on the Moon today, times how many do. */
export const POLAR_ICE_RARITY = 0.6;
export const GROUND_ICE_RARITY = 0.8;

/** A methane share for a large icy body with no methane in its ices (it outgasses from within). */
export const LARGE_ICY_METHANE = 0.001;
/** Ice in cold polar craters: a few per cent of the regolith (LCROSS found 5.6%) to nearly pure. */
export const POLAR_ICE_BAND = [0.02, 0.3] as const;
/** Ice under the soil of a once-wet body: Mars's is often more than half the ground. */
export const GROUND_ICE_BAND = [0.1, 0.8] as const;
/** A polar cap of carbon dioxide (Mars's are nearly pure). */
export const POLAR_CO2_BAND = [0.5, 1] as const;
/** Nitrogen ice on a large cold body: the plains of Sputnik Planitia are mostly nitrogen. */
export const NITROGEN_ICE_BAND = [0.3, 0.95] as const;
/** Nitrogen ice in plains: 500 m over 1 to 10% of the surface. */
export const NITROGEN_ICE_SHAPE: SettingShape = { depthKm: 0.5, area: [0.01, 0.1], density: 1 };

/** Frozen seas: nearly pure, as sea ice and ice sheets are. */
export const FROZEN_WATER_BAND = [0.9, 1] as const;
/** The least water, km deep over the whole body, whose ice is more than frost: 1 m. */
export const FROZEN_WATER_DEPTH = 0.001;
/** Tonnes in a km³ of water. */
const TONNES_PER_KM3 = 1e9;
/** The least carbon dioxide on the ground, bar of air it would make, worth taking: 6 cm on an Earth. */
export const FALLEN_CO2 = 0.01;

/** One of the five ices of a body's chemistry (S16-5). */
type Ice = keyof Chemistry['ices'];

/**
 * The warmest mean surface temperature today, K, at which each ice stays within reach over billions
 * of years on an airless body: on its surface under a lag of dust a metre or so thick, or inside a
 * small body (the same, as its ice lies under the same lag). A body that formed icy and later moved
 * in (a compact chain, a hot giant's push) keeps only the ices that are below their limit today.
 * - Water: buried ice survives the age of the solar system in asteroids from about 2.5 AU out, and
 *   in Ceres's crust (mean about 155 K at this generator's albedo), under metres of regolith
 *   (Schorghofer 2008, ApJ 682; Prettyman et al. 2017); exposed ice needs under about 110 K.
 * - Ammonia (as hydrates in the water ice): seen on Charon, Miranda and Enceladus (50 to 75 K), not
 *   on Europa, Ganymede or Callisto (over 100 K).
 * - Carbon dioxide: pure CO2 ice on Uranus's moons (60 to 80 K; Grundy et al. 2006), only bound in
 *   other material on Jupiter's.
 * - Methane: kept by Pluto, Eris, Makemake and Triton (35 to 50 K), lost by smaller or warmer
 *   bodies (Schaller and Brown 2007).
 * - Nitrogen: `NITROGEN_FROST`.
 */
export const AIRLESS_ICE_LIMIT: Readonly<Record<Ice, number>> = {
  water: 165,
  ammonia: 100,
  carbonDioxide: 80,
  methane: 60,
  nitrogen: NITROGEN_FROST,
};

/**
 * The same under a thick atmosphere (at least `THICK_AIR`), which holds the vapour back: water ice
 * until it melts, the others until they boil at about 1 bar (Titan's methane lakes are at 94 K).
 */
export const UNDER_AIR_ICE_LIMIT: Readonly<Record<Ice, number>> = {
  water: 273,
  ammonia: 240,
  carbonDioxide: 195,
  methane: 112,
  nitrogen: 77,
};

/** Which of the two limits a body reads: a thick atmosphere's, or the airless one. */
export function iceLimit(input: DepositInput, ice: Ice): number {
  const thick = keepsAir(input) && pressureOf(input) >= THICK_AIR;
  return (thick ? UNDER_AIR_ICE_LIMIT : AIRLESS_ICE_LIMIT)[ice];
}

/**
 * The ice stays on (or in) the body today. A stepped body's water ice is what stage 6 left frozen at
 * its surface (S16c-14), so the two can't disagree; its other ices go once stage 6 has taken all of
 * its `ices` (S16c-5) and, as stage 6 doesn't know their mix or the sunlight that breaks them up,
 * above their limit too. A small body's (and a small moon's) mean surface temperature is at
 * most the limit.
 */
export function iceStays(input: DepositInput, ice: Ice): boolean {
  const { values } = input;
  if (values === undefined || isSmall(input))
    return input.fixed.temperature <= iceLimit(input, ice);
  if (ice === 'water') return values.water > 0 && values.waterState === 'ice';
  const allLost = (values.lost.ices ?? 0) > 0 && !(input.fixed.ingredients.ices > 0);
  return !allLost && input.fixed.temperature <= iceLimit(input, ice);
}

/** Tonnes of water ice lying on a rocky body: all its water, if that is frozen (stage 6's). */
function frozenWater(input: DepositInput): number {
  if (input.values?.waterState !== 'ice') return 0;
  const kgPerEarthMass = input.fixed.massKg / input.fixed.mass;
  return (input.values.water * EARTH_OCEAN * kgPerEarthMass) / 1000;
}

/**
 * Carbon dioxide that fell out of the air (step 16b of sprint 16c) and stays: under air, which it
 * keeps full, or too cold to leave. An icy body's own (`co2-ices`) already counts it.
 */
const fallenCo2 = (input: DepositInput) =>
  (input.values?.co2Ground ?? 0) >= FALLEN_CO2 &&
  (keepsAir(input) || input.fixed.temperature <= AIRLESS_ICE_LIMIT.carbonDioxide) &&
  !co2InIces(input);
const co2InIces = (input: DepositInput) =>
  input.fixed.icy && hasIce(input, 'carbonDioxide') && iceStays(input, 'carbonDioxide');

/** The body itself for a small body, the frozen surface for a planet or moon. */
const iceSetting = (input: DepositInput) => (isSmall(input) ? 'body' : 'surface-ice');

/** Tonnes of an ice that is `share` of the solids: of the whole small body, or of a planet's or
 *  moon's frozen surface (1 km over all of it). One draw for a planet or moon, none else. */
function iceTonnes(input: DepositInput, rng: Parameters<DepositRule['tonnes']>[1], share: number) {
  return isSmall(input)
    ? bodyTonnes(input.fixed, share)
    : regionalTonnes(input, SETTING_SHAPE['surface-ice'], rng) * share;
}

/**
 * Icy, formed beyond the ammonia line (the deposit rules' condition), and cold enough today to keep
 * it (which also keeps the water ice over a brine: ammonia's limits are the lower). The ice lines'
 * mixing gives a trace to bodies just inside it (S16-5), which moves the hidden number but places
 * nothing.
 */
const ammoniaIce = (input: DepositInput) =>
  input.fixed.icy && iceOrigin(input) >= input.fixed.iceLines.ammonia && iceStays(input, 'ammonia');
/** Rocky, volcanic in its past, and keeping an atmosphere: the carbon dioxide its volcanoes made. */
const volcanicCo2Air = (input: DepositInput) =>
  !input.fixed.icy &&
  input.past.volcanicYears > 0 &&
  keepsAir(input) &&
  gasShare(input, 'carbon-dioxide') > 0;

export const ICE_RULES: readonly DepositRule[] = [
  {
    id: 'bulk-water-ice',
    material: 'water-ice',
    applies: () => true,
    // Formed beyond the water line: an icy body (solids at least `ICY_SHARE` ice) or a comet, and
    // cold enough today to keep it.
    when: (input) => input.fixed.icy && iceShare(input, 'water') > 0 && iceStays(input, 'water'),
    grade: 'bulk',
    setting: iceSetting,
    band: (input) => shareBand('water-ice', iceShare(input, 'water')),
    tonnes: (input, rng) => iceTonnes(input, rng, iceShare(input, 'water')),
    rests: [],
  },
  {
    // Seas that froze, on a rocky body (step 16b of sprint 16c): what is there, down to 1 km. Ice
    // under the soil (`ground-ice`) is the same water, unless a sheet of it covers the body.
    id: 'frozen-water',
    material: 'water-ice',
    applies: (input) => input.world !== undefined && !input.fixed.icy,
    when: (input) =>
      input.world!.ice.global ||
      (!input.world!.ice.subsurface &&
        frozenWater(input) >= input.fixed.areaKm2 * FROZEN_WATER_DEPTH * TONNES_PER_KM3),
    grade: 'bulk',
    setting: 'surface-ice',
    band: FROZEN_WATER_BAND,
    tonnes: (input, rng) =>
      Math.min(frozenWater(input), regionalTonnes(input, SETTING_SHAPE['surface-ice'], rng)),
    rests: [],
  },
  {
    id: 'polar-ice',
    material: 'water-ice',
    applies: (input) => input.world !== undefined,
    // Stage 6's (S15-31): rocky, airless, small axial tilt. Comets and wet asteroids bring it
    // (S16c-40), so the more of them, the more craters hold some.
    when: (input) => input.world!.ice.polar,
    rarity: ({ fixed }) => POLAR_ICE_RARITY * (fixed.rain ?? 1),
    grade: 'bulk',
    setting: 'polar',
    band: POLAR_ICE_BAND,
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE.polar, rng),
    rests: [],
  },
  {
    id: 'ground-ice',
    material: 'water-ice',
    applies: (input) => input.world !== undefined && !input.fixed.icy,
    // Stage 6's (S15-31): once wet, now cold.
    when: (input) => input.world!.ice.subsurface,
    rarity: GROUND_ICE_RARITY,
    grade: 'bulk',
    setting: 'subsoil',
    band: GROUND_ICE_BAND,
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE.subsoil, rng),
    rests: ['wetYears'],
  },
  {
    id: 'co2-air',
    material: 'carbon-dioxide',
    applies: (input) => input.world !== undefined,
    when: volcanicCo2Air,
    grade: 'bulk',
    setting: 'atmosphere',
    band: (input) => shareBand('carbon-dioxide', gasShare(input, 'carbon-dioxide')),
    tonnes: (input) => airTonnes(input.fixed, pressureOf(input), gasShare(input, 'carbon-dioxide')),
    rests: ['volcanicYears'],
  },
  {
    // The table's "as above with cold poles" (its other half, icy bodies, is `co2-ices`).
    id: 'co2-ice',
    material: 'carbon-dioxide',
    applies: (input) => input.world !== undefined,
    // Where it lies all over the ground, not at the poles alone, that is `fallen-co2`.
    when: (input) =>
      volcanicCo2Air(input) && input.fixed.temperature <= COLD_POLES && !fallenCo2(input),
    grade: 'bulk',
    setting: 'polar',
    band: POLAR_CO2_BAND,
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE.polar, rng),
    rests: ['volcanicYears'],
  },
  {
    // Frozen, or liquid above 217 K, when it sinks under any ice (Turbet et al. 2017, Earth Planet.
    // Sci. Lett. 476, 11): on the ground or under the ice, all of it within reach.
    id: 'fallen-co2',
    material: 'carbon-dioxide',
    applies: (input) => input.values !== undefined,
    when: fallenCo2,
    grade: 'bulk',
    setting: 'surface-ice',
    band: POLAR_CO2_BAND,
    tonnes: (input) => airTonnes(input.fixed, input.values!.co2Ground, 1),
    rests: (input) => (input.past.volcanicYears > 0 ? ['volcanicYears'] : []),
  },
  {
    // The table's "or icy with CO2 in its ices": a starting fact, so it rests on no past.
    id: 'co2-ices',
    material: 'carbon-dioxide',
    applies: () => true,
    when: co2InIces,
    grade: 'bulk',
    setting: iceSetting,
    band: (input) => shareBand('carbon-dioxide', iceShare(input, 'carbonDioxide')),
    tonnes: (input, rng) => iceTonnes(input, rng, iceShare(input, 'carbonDioxide')),
    rests: [],
  },
  {
    id: 'methane',
    material: 'methane',
    applies: () => true,
    // A large icy body, or methane in its ices: beyond the methane line (its mixing excluded).
    when: (input) =>
      input.fixed.icy &&
      iceStays(input, 'methane') &&
      (input.fixed.radiusKm >= LARGE_ICY_RADIUS ||
        iceOrigin(input) >= input.fixed.iceLines.methane),
    rarity: (input) => METHANE_RARITY * input.chemistry.elements.carbonToOxygen,
    grade: 'bulk',
    setting: iceSetting,
    band: (input) => shareBand('methane', Math.max(LARGE_ICY_METHANE, iceShare(input, 'methane'))),
    tonnes: (input, rng) =>
      iceTonnes(input, rng, Math.max(LARGE_ICY_METHANE, iceShare(input, 'methane'))),
    rests: [],
  },
  {
    id: 'lean-ammonia',
    material: 'ammonia',
    applies: () => true,
    when: ammoniaIce,
    grade: 'lean',
    setting: iceSetting,
    // The hidden number is ammonia's share of the ice: its own, against the usual `AMMONIA_SHARE`.
    scale: (input) => input.chemistry.ices.ammonia / AMMONIA_SHARE,
    // The ore is the body's ice.
    tonnes: (input, rng) => iceTonnes(input, rng, iceTotalShare(input)),
    rests: [],
  },
  {
    id: 'brine-ammonia',
    material: 'ammonia',
    applies: (input) => input.values !== undefined,
    when: (input) =>
      ammoniaIce(input) &&
      input.past.oceanUnderIce &&
      input.values!.heat < BRINE_MARGIN * OCEAN_HEAT,
    rarity: BRINE_AMMONIA_RARITY,
    grade: 'rich',
    setting: 'brine',
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE.brine, rng),
    rests: ['oceanUnderIce'],
  },
  {
    // The air is a fact, so always, on icy and rocky bodies alike (S16b-60, S16b-64), wherever
    // nitrogen's own pressure is worth taking. In volcanoes' air it is about a hundredth of the
    // carbon dioxide's; Titan's is nearly all nitrogen.
    id: 'nitrogen-air',
    material: 'nitrogen',
    applies: (input) => input.values !== undefined,
    when: (input) => keepsAir(input) && (input.values!.air.nitrogen ?? 0) >= NITROGEN_AIR,
    grade: 'bulk',
    setting: 'atmosphere',
    band: (input) => shareBand('nitrogen', gasShare(input, 'nitrogen')),
    tonnes: (input) => airTonnes(input.fixed, pressureOf(input), gasShare(input, 'nitrogen')),
    rests: (input) => (input.past.volcanicYears > 0 ? ['volcanicYears'] : []),
  },
  {
    // Like `nitrogen-air` (S16c-16): the air is a fact, so always, wherever methane's own pressure
    // is worth taking. Stage 6 puts methane in the air only while an icy body resupplies it today.
    id: 'methane-air',
    material: 'methane',
    applies: (input) => input.values !== undefined,
    when: (input) => keepsAir(input) && (input.values!.air.methane ?? 0) >= METHANE_AIR,
    grade: 'bulk',
    setting: 'atmosphere',
    band: (input) => shareBand('methane', gasShare(input, 'methane')),
    tonnes: (input) => airTonnes(input.fixed, pressureOf(input), gasShare(input, 'methane')),
    rests: [],
  },
  {
    id: 'nitrogen-ice',
    material: 'nitrogen',
    applies: () => true,
    when: (input) =>
      input.fixed.icy &&
      input.fixed.radiusKm >= LARGE_ICY_RADIUS &&
      input.fixed.temperature <= NITROGEN_FROST &&
      iceStays(input, 'nitrogen') &&
      hasIce(input, 'nitrogen'),
    rarity: NITROGEN_ICE_RARITY,
    grade: 'bulk',
    setting: 'surface-ice',
    band: NITROGEN_ICE_BAND,
    tonnes: (input, rng) => regionalTonnes(input, NITROGEN_ICE_SHAPE, rng),
    rests: [],
  },
];
