/**
 * The deposit rules' "Concentrated by a body's history" table (S16-11 in planning/sprint-16.md;
 * "Concentrated by a body's history" in planning/notes/deposit-rules.md): one rule per row, in its
 * order. Odds and thresholds are named constants here, placeholders for step 7 and the checkpoint
 * to tune (S16-19).
 *
 * Element ratios (S16-6): sulfur scales the odds of nickel and hydrothermal sulfides (the rows the
 * table marks "× sulfur"); uranium the hidden number of lean uranium and the odds of rich uranium;
 * phosphorus the odds of volcanic phosphate and the hidden number of every phosphate. No odds pass
 * `MAX_ODDS`. Life's rules read the most life ever reached (S16-2), so a dead world keeps its ores.
 *
 * Ores in the crust, lava plains, basins and craters need the rock within reach (`rockySurface`):
 * not under a global ocean, ice or a molten surface. Two rows read deposits placed before them on
 * the same body (`reads`): lean uranium wherever there is rare-earth ore, carbonatite phosphate
 * with rich rare-earth ore, and rich uranium after lean uranium.
 */

import { next, type Rng } from '../../../../../foundation/math/rng';
import type { DepositGrade } from '../../../../../model/system/body';
import type { DepositInput, DepositRule } from '../rule';
import { bodyTonnes, regionalTonnes, SETTING_SHAPE, type SettingShape } from '../size';
import { MAX_ODDS } from './ices';
import { gasShare, iceTotalShare, isSmall, keepsAir, rockySurface } from './facts';

/** A crater at least this wide, km, can hold impact sulfides (Sudbury's is about 130 to 250). */
export const IMPACT_ORE_CRATER_KM = 100;
/** A body at least this massive, M⊕, can hold a layered intrusion: a very large magma body that
 *  cooled slowly in an evolved crust (Earth's Bushveld and Stillwater, in old continents). */
export const LAYERED_MASS = 0.1;
/** Years of volcanism for carbonatites, and so rich rare earths (the deposit rules' ~2 Gyr). */
export const REE_VOLCANIC_YEARS = 2e9;
/** Years of oxidising water rich uranium needs (S15-26's `oxidising`, lasting; ~500 Myr). */
export const URANIUM_WATER_YEARS = 5e8;

export const NICKEL_SULFIDE_ODDS = 0.4;
export const HYDROTHERMAL_SULFIDE_ODDS = 0.4;
export const PLATE_SULFIDE_ODDS = 0.8;
/** Each large crater's chance of sulfide ore… */
export const IMPACT_SULFIDE_ODDS = 0.15;
/** …and of its being rich, else lean. */
export const IMPACT_RICH = 0.3;
/** A broken core's platinum is rich this often, else lean. */
export const CORE_PLATINUM_RICH = 0.5;
export const LAYERED_PLATINUM_ODDS = 0.1;
export const LEAN_REE_ODDS = 0.6;
export const RICH_REE_ODDS = 0.2;
export const RICH_URANIUM_ODDS = 0.3;
export const VOLCANIC_PHOSPHATE_ODDS = 0.5;
export const CARBONATITE_PHOSPHATE_ODDS = 0.6;
export const BRINE_PHOSPHATE_ODDS = 0.7;
export const LIFE_PHOSPHATE_ODDS = 0.9;
export const DRY_BASIN_SALTS_ODDS = 0.8;
export const BRINE_SALTS_ODDS = 0.6;

/** Phosphorus in an ocean under ice, as a share (0.003 to 0.07%; Enceladus's is near the top). */
export const BRINE_PHOSPHATE_BAND = [0.003e-2, 0.07e-2] as const;
/**
 * Phosphorus in dry plankton (S16c-31), as a share: 78 carbon atoms to one in Earth's rich cold seas,
 * 137 in its warm ones, dry matter being 45% carbon (Martiny et al. 2013, Nature Geoscience 6, 279).
 */
export const BIOMASS_P_BAND = [0.8e-2, 1.5e-2] as const;
/**
 * …and this much of it with no land to weather, as in Earth's own starved seas far from any (195 to
 * one, against 106 over all: ibid.).
 */
export const NO_LAND_FACTOR = 0.55;
/** Salts in an old sea's beds, or in a brine or a small body's rock: their share of the ore. */
export const SALTS_BAND = [0.05, 0.5] as const;
/** The salts in a small body once wet inside, as a share of its rock (Bennu's are a few per cent). */
export const SMALL_BODY_SALTS = 0.02;
/** Lean rare earths in a magma ocean's last melt: a huge province (the Moon's KREEP terrane is
 *  about 16% of its surface), 30 m deep. */
export const REE_PROVINCE_SHAPE: SettingShape = { depthKm: 0.03, area: [0.05, 0.2], density: 3 };

/** Odds times a ratio, at most `MAX_ODDS` (S16-6). */
const scaled = (odds: number, ratio: number) => Math.min(MAX_ODDS, odds * ratio);

/** Rich this often, else lean: one draw. */
const richOr =
  (share: number) =>
  (_input: DepositInput, rng: Rng): DepositGrade =>
    next(rng) < share ? 'rich' : 'lean';

/** A stepped body: the rules on planets and moons. */
const stepped = (input: DepositInput) => input.world !== undefined;

const crustTonnes = (input: DepositInput, rng: Rng) =>
  regionalTonnes(input, SETTING_SHAPE.crust, rng);
const basinTonnes = (input: DepositInput, rng: Rng) =>
  regionalTonnes(input, SETTING_SHAPE.basin, rng);
const brineTonnes = (input: DepositInput, rng: Rng) =>
  regionalTonnes(input, SETTING_SHAPE.brine, rng);

const sulfur = (input: DepositInput) => input.chemistry.elements.sulfur;
const uranium = (input: DepositInput) => input.chemistry.elements.uranium;
const phosphorus = (input: DepositInput) => input.chemistry.elements.phosphorus;

/** Volcanism and water together in its past, on or under the surface (seas, or ground ice). */
const volcanicAndWet = (input: DepositInput) =>
  input.past.volcanicYears > 0 && input.past.wetYears > 0;

/** Seas or lakes that dried up: the water went, or a sea that left land (some basins dry). */
const driedBasins = (input: DepositInput) =>
  input.past.wetYears > 0 && (input.past.dried !== 'no' || input.world?.surface === 'continental');

/** A small body once warm and wet inside: partly melted, with ice in it. */
const wetInside = (input: DepositInput) =>
  isSmall(input) && input.past.melt === 'partial' && iceTotalShare(input) > 0;

export const HISTORY_RULES: readonly DepositRule[] = [
  {
    id: 'nickel-sulfides',
    material: 'sulfide-ore',
    applies: stepped,
    when: (input) => rockySurface(input) && input.past.hotLavas,
    odds: (input) => scaled(NICKEL_SULFIDE_ODDS, sulfur(input)),
    grade: 'lean',
    setting: 'lava-plains',
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE['lava-plains'], rng),
    rests: ['hotLavas'],
  },
  {
    id: 'hydrothermal-sulfides',
    material: 'sulfide-ore',
    applies: stepped,
    when: (input) => rockySurface(input) && volcanicAndWet(input),
    odds: (input) => scaled(HYDROTHERMAL_SULFIDE_ODDS, sulfur(input)),
    // Lean only (step 7): copper-rich sulfides need plates (`plate-sulfides`) or an impact's melt.
    grade: 'lean',
    setting: 'crust',
    tonnes: crustTonnes,
    rests: ['volcanicYears', 'wetYears'],
  },
  {
    // Plates need liquid water (S15-25), so "with water" is its wet years.
    id: 'plate-sulfides',
    material: 'sulfide-ore',
    applies: stepped,
    when: (input) => rockySurface(input) && input.past.everPlates && input.past.wetYears > 0,
    odds: PLATE_SULFIDE_ODDS,
    grade: 'rich',
    setting: 'crust',
    tonnes: crustTonnes,
    rests: ['everPlates', 'wetYears'],
  },
  {
    // One try per large crater, each from its own stream (S16-18).
    id: 'impact-sulfides',
    material: 'sulfide-ore',
    applies: stepped,
    when: (input) =>
      rockySurface(input) && input.past.impacts.some((i) => i.craterKm >= IMPACT_ORE_CRATER_KM),
    each: (input) =>
      input.past.impacts.flatMap((i, k) =>
        i.craterKm >= IMPACT_ORE_CRATER_KM
          ? [
              {
                key: `crater${k}`,
                craterKm: i.craterKm,
                basis: [{ event: 'large-impact', time: i.time }],
              },
            ]
          : [],
      ),
    odds: IMPACT_SULFIDE_ODDS,
    grade: richOr(IMPACT_RICH),
    setting: 'crater',
    tonnes: (input, rng, instance) =>
      regionalTonnes(input, SETTING_SHAPE.crater, rng, instance?.craterKm),
    rests: ['impacts'],
  },
  {
    id: 'core-platinum',
    material: 'platinum-ore',
    applies: isSmall,
    when: (input) => input.past.brokenCore,
    odds: 1,
    grade: richOr(CORE_PLATINUM_RICH),
    setting: 'body',
    // The platinum is spread through the whole metal body.
    tonnes: (input) => bodyTonnes(input.fixed, 1),
    rests: ['brokenCore'],
  },
  {
    // Step 7: an intrusion in an evolved crust (plates ever, as rich uranium's), not any slowly
    // frozen magma ocean, which every rocky planet over `LAYERED_MASS` had (2 990 bodies in
    // seed-1 to seed-1000): asteroids are platinum's main source, planets a second (decision 616).
    id: 'layered-platinum',
    material: 'platinum-ore',
    applies: stepped,
    when: (input) =>
      rockySurface(input) &&
      input.past.everPlates &&
      input.past.volcanicYears > 0 &&
      input.fixed.mass >= LAYERED_MASS,
    odds: LAYERED_PLATINUM_ODDS,
    grade: 'rich',
    setting: 'crust',
    tonnes: crustTonnes,
    rests: ['everPlates', 'volcanicYears'],
  },
  {
    id: 'lean-rare-earths',
    material: 'rare-earth-ore',
    applies: stepped,
    when: (input) => rockySurface(input) && input.past.magmaOceanSlow,
    odds: LEAN_REE_ODDS,
    grade: 'lean',
    setting: 'crust',
    tonnes: (input, rng) => regionalTonnes(input, REE_PROVINCE_SHAPE, rng),
    rests: ['magmaOceanSlow'],
  },
  {
    // Carbon dioxide in the air today is the volcanoes' (the magma ocean's has long weathered or
    // escaped where it would have mattered).
    id: 'rich-rare-earths',
    material: 'rare-earth-ore',
    applies: stepped,
    when: (input) =>
      rockySurface(input) &&
      input.past.volcanicYears >= REE_VOLCANIC_YEARS &&
      keepsAir(input) &&
      gasShare(input, 'carbon-dioxide') > 0,
    odds: RICH_REE_ODDS,
    grade: 'rich',
    setting: 'crust',
    tonnes: crustTonnes,
    rests: ['volcanicYears'],
  },
  {
    // A by-product: it rests on the rare-earth deposit it reads, whose own basis it shares.
    id: 'lean-uranium',
    material: 'uranium-ore',
    applies: stepped,
    reads: ['lean-rare-earths', 'rich-rare-earths'],
    when: (_input, placed) => placed.length > 0,
    odds: 1,
    grade: 'lean',
    setting: 'crust',
    scale: uranium,
    tonnes: crustTonnes,
    rests: [],
  },
  {
    // Lean uranium or an evolved crust, then S15-26's oxidising water for long enough (its odds
    // already hold the "~10% of wet planets without life": not rolled twice). In the beds of
    // vanished seas if the water has gone, else in the crust. The "or ever plates" route rests on
    // `everPlates` too, which a single list can't say; `oxidisingYears` is common to both.
    id: 'rich-uranium',
    material: 'uranium-ore',
    applies: stepped,
    reads: ['lean-uranium'],
    when: (input, placed) =>
      rockySurface(input) &&
      (placed.length > 0 || input.past.everPlates) &&
      input.past.oxidisingYears >= URANIUM_WATER_YEARS,
    odds: (input) => scaled(RICH_URANIUM_ODDS, uranium(input)),
    grade: 'rich',
    setting: (input) => (input.past.dried !== 'no' ? 'basin' : 'crust'),
    tonnes: (input, rng) =>
      input.past.dried !== 'no' ? basinTonnes(input, rng) : crustTonnes(input, rng),
    rests: ['oxidisingYears'],
  },
  {
    id: 'volcanic-phosphate',
    material: 'phosphate',
    applies: stepped,
    when: (input) => rockySurface(input) && input.past.volcanicYears > 0,
    odds: (input) => scaled(VOLCANIC_PHOSPHATE_ODDS, phosphorus(input)),
    grade: 'lean',
    setting: 'crust',
    scale: phosphorus,
    tonnes: crustTonnes,
    rests: ['volcanicYears'],
  },
  {
    id: 'carbonatite-phosphate',
    material: 'phosphate',
    applies: stepped,
    reads: ['rich-rare-earths'],
    when: (_input, placed) => placed.length > 0,
    odds: CARBONATITE_PHOSPHATE_ODDS,
    grade: 'rich',
    setting: 'crust',
    scale: phosphorus,
    tonnes: crustTonnes,
    rests: ['volcanicYears'],
  },
  {
    id: 'brine-phosphate',
    material: 'phosphate',
    applies: stepped,
    when: (input) => input.past.oceanUnderIce && input.past.oceanOnRock,
    odds: BRINE_PHOSPHATE_ODDS,
    grade: 'lean',
    setting: 'brine',
    band: BRINE_PHOSPHATE_BAND,
    scale: phosphorus,
    tonnes: brineTonnes,
    rests: ['oceanUnderIce', 'oceanOnRock'],
  },
  {
    id: 'life-phosphate',
    material: 'phosphate',
    applies: stepped,
    when: (input) => rockySurface(input) && input.past.life !== 'none' && input.past.shallowSeas,
    odds: LIFE_PHOSPHATE_ODDS,
    grade: 'rich',
    setting: 'basin',
    scale: phosphorus,
    tonnes: basinTonnes,
    rests: ['life', 'shallowSeas'],
  },
  {
    // The life itself (S16c-31), where no land or shallow bed gathers its phosphorus.
    id: 'biomass-phosphate',
    material: 'phosphate',
    applies: stepped,
    when: ({ world }) => world!.life !== 'none' && world!.surface === 'ocean',
    odds: 1,
    grade: 'lean',
    setting: 'ocean',
    band: [BIOMASS_P_BAND[0] * NO_LAND_FACTOR, BIOMASS_P_BAND[1] * NO_LAND_FACTOR],
    scale: phosphorus,
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE.ocean, rng),
    rests: ['life'],
  },
  {
    id: 'dry-basin-salts',
    material: 'salts',
    applies: stepped,
    when: (input) => rockySurface(input) && driedBasins(input),
    odds: DRY_BASIN_SALTS_ODDS,
    grade: 'bulk',
    setting: 'basin',
    band: SALTS_BAND,
    tonnes: basinTonnes,
    rests: ['wetYears'],
  },
  {
    // An ocean under ice (its brine), or a small body's rock (Bennu's). The two routes rest on
    // different facts (`oceanUnderIce`; a small body's starting melt), so the list is empty.
    id: 'brine-salts',
    material: 'salts',
    applies: () => true,
    when: (input) => (stepped(input) ? input.past.oceanUnderIce : wetInside(input)),
    odds: BRINE_SALTS_ODDS,
    grade: 'bulk',
    setting: (input) => (stepped(input) ? 'brine' : 'body'),
    band: SALTS_BAND,
    tonnes: (input, rng) =>
      stepped(input) ? brineTonnes(input, rng) : bodyTonnes(input.fixed, SMALL_BODY_SALTS),
    rests: [],
  },
];
