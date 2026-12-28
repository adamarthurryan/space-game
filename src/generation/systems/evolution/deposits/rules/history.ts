/**
 * The deposit rules' "Concentrated by a body's history" table (S16-11 in planning/sprint-16.md;
 * "Concentrated by a body's history" in planning/notes/deposit-rules.md): one rule per row, in its
 * order. Each places its deposit wherever its conditions hold (S16c-35): no chance decides, so a rich
 * grade is as rare as the history it needs. Thresholds, each with its reason, and rarities (how much
 * of the setting holds the ore) are named constants here.
 *
 * Element ratios (S16-6), each against the Sun's and measured against rock (`rockMix`), scale the
 * rarities they scaled as odds: sulfur of nickel and hot-water sulfides, uranium of rich uranium,
 * phosphorus of volcanic phosphate; and the hidden numbers of the plates' sulfides, all uranium and
 * all phosphate. A rich rule's ore is rich only if its number is still in the rich band after that
 * (step 14c of sprint 16c, `concentratedOre`), so no threshold is set on the star. Life's rules read
 * the most life ever reached (S16-2), so a dead world keeps its ores.
 *
 * Ores in the crust, lava plains, basins and craters need the rock within reach (`rockySurface`):
 * not under a global ocean, ice or a molten surface. Two rows read deposits placed before them on
 * the same body (`reads`): lean uranium wherever there is rare-earth ore, carbonatite phosphate
 * with rich rare-earth ore, and rich uranium after lean uranium.
 */

import type { Rng } from '../../../../../foundation/math/rng';
import { BASIN_KM } from '../../../impactRate';
import { makesOxygen } from '../../rules/life';
import type { DepositInput, DepositRule } from '../rule';
import { bodyTonnes, regionalTonnes, SETTING_SHAPE, type SettingShape } from '../size';
import {
  gasShare,
  iceTotalShare,
  IMPACTOR_RARITY,
  impactorBasin,
  isSmall,
  keepsAir,
  lightCrust,
  rockySurface,
} from './facts';

/** A crater at least this wide, km, can hold impact sulfides (Sudbury's is about 130 to 250). */
export const IMPACT_ORE_CRATER_KM = 100;
/**
 * Molten rock drops nickel and copper as sulfides only once it holds all the sulfur it can: here,
 * where the body has more sulfur in its rock than the Sun's mix would give (S16c-35's condition for
 * hot lavas; an impact's melt needs it too: Sudbury's took much of its sulfur from the crust it
 * melted).
 */
export const SULFUR_RICH = 1;
/** Lavas make phosphate ore on a body with more phosphorus in its rock than the Sun's mix would give,
 *  as Mars (deposit rules: "a phosphorus-rich body"). */
export const PHOSPHORUS_RICH = 1;
/**
 * Years of volcanism before a very large magma body can cool slowly in a crust old and thick enough
 * to hold it: Earth's three giant platinum intrusions came 1.9 (Stillwater, 2.71 Gyr ago) to 2.5 Gyr
 * (Bushveld, 2.06) after it formed, into the first old continents (Maier & Groves 2011, Miner.
 * Deposita 46, 841). The plates it also needs hold only on a planet of half Earth's mass or more
 * (`PLATES_MASS`), so size needs no limit here.
 */
export const LAYERED_VOLCANIC_YEARS = 1.9e9;
/**
 * Years of volcanism for rich rare earths: carbonatites come from slight melting under old, thick
 * plates, and Earth's oldest rich one, Mount Weld, is 2.06 to 2.08 Gyr old, 2.5 Gyr after Earth formed.
 */
export const REE_VOLCANIC_YEARS = 2.5e9;
/**
 * Years of oxidising water for rich uranium: oxygen rose about 2.4 Gyr ago, and the ores of over 0.1%
 * uranium gathered along old erosion surfaces, 1.6 Gyr ago in the Athabasca basin, the richest, once
 * thick beds had been laid under oxygen. 0.5 Gyr until sprint 16c.
 */
export const URANIUM_WATER_YEARS = 1e9;

// Median rarities (S16c-35): the odds these rules had until sprint 16c.
export const NICKEL_SULFIDE_RARITY = 0.4;
export const HYDROTHERMAL_SULFIDE_RARITY = 0.4;
export const PLATE_SULFIDE_RARITY = 0.8;
export const IMPACT_SULFIDE_RARITY = 0.15;
export const LAYERED_PLATINUM_RARITY = 0.1;
export const LEAN_REE_RARITY = 0.6;
export const RICH_REE_RARITY = 0.2;
export const RICH_URANIUM_RARITY = 0.3;
export const VOLCANIC_PHOSPHATE_RARITY = 0.5;
export const CARBONATITE_PHOSPHATE_RARITY = 0.6;
export const BRINE_PHOSPHATE_RARITY = 0.7;
export const LIFE_PHOSPHATE_RARITY = 0.9;
export const DRY_BASIN_SALTS_RARITY = 0.8;
export const BRINE_SALTS_RARITY = 0.6;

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

/**
 * Sulfur enough for a melt to drop sulfides (`SULFUR_RICH`). A giant impact's moon boiled off its
 * sulfur with its water: the Moon's rock has about 75 to 80 g/t, Earth's some 200 (arXiv:2103.02045).
 */
const sulfurRich = (input: DepositInput) =>
  sulfur(input) > SULFUR_RICH && input.fixed.origin !== 'impact';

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
    when: (input) =>
      rockySurface(input) && input.past.hotLavas && input.past.melt === 'full' && sulfurRich(input),
    rarity: (input) => NICKEL_SULFIDE_RARITY * sulfur(input),
    grade: 'lean',
    setting: 'lava-plains',
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE['lava-plains'], rng),
    rests: ['hotLavas'],
  },
  {
    // Hot springs over long-lived magma under water, along plates' edges.
    id: 'hydrothermal-sulfides',
    material: 'sulfide-ore',
    applies: stepped,
    when: (input) => rockySurface(input) && volcanicAndWet(input) && input.past.everPlates,
    rarity: (input) => HYDROTHERMAL_SULFIDE_RARITY * sulfur(input),
    // Lean only (step 7): copper-rich sulfides need plates (`plate-sulfides`) or an impact's melt.
    grade: 'lean',
    setting: 'crust',
    tonnes: crustTonnes,
    rests: ['volcanicYears', 'wetYears', 'everPlates'],
  },
  {
    // Hot water in a large crater, for up to a few million years (S16c-40; Osinski et al. 2013,
    // Icarus 224, 347): the zinc and copper ores over Sudbury's melt.
    id: 'crater-springs',
    material: 'sulfide-ore',
    applies: stepped,
    when: (input) => rockySurface(input) && input.past.impacts.some((i) => i.kept && i.hotWater),
    each: (input) =>
      input.past.impacts.flatMap((i, k) =>
        i.kept && i.hotWater
          ? [
              {
                key: `crater${k}`,
                craterKm: i.craterKm,
                basis: [{ event: 'large-impact', time: i.time }],
              },
            ]
          : [],
      ),
    rarity: (input) => HYDROTHERMAL_SULFIDE_RARITY * sulfur(input),
    grade: 'lean',
    setting: 'crater',
    tonnes: (input, rng, instance) =>
      regionalTonnes(input, SETTING_SHAPE.crater, rng, instance?.craterKm),
    rests: ['impacts'],
  },
  {
    // Plates need liquid water (S15-25), so "with water" is its wet years.
    id: 'plate-sulfides',
    material: 'sulfide-ore',
    applies: stepped,
    when: (input) => rockySurface(input) && input.past.everPlates && input.past.wetYears > 0,
    rarity: PLATE_SULFIDE_RARITY,
    grade: 'rich',
    setting: 'crust',
    scale: sulfur,
    tonnes: crustTonnes,
    rests: ['everPlates', 'wetYears'],
  },
  {
    // Sulfides sunk to the floor of an impact's melt (S16c-40), certain; one deposit for all the
    // body's large basins, growing with how many show. Lean: Sudbury's average about 1% copper.
    id: 'impact-sulfides',
    material: 'sulfide-ore',
    applies: stepped,
    when: (input) =>
      rockySurface(input) &&
      input.past.melt === 'full' &&
      sulfurRich(input) &&
      input.past.impacts.some((i) => i.kept && i.craterKm >= IMPACT_ORE_CRATER_KM),
    rarity: IMPACT_SULFIDE_RARITY,
    grade: 'lean',
    setting: 'crater',
    tonnes: (input, rng) =>
      regionalTonnes(
        input,
        SETTING_SHAPE.crater,
        rng,
        BASIN_KM * Math.sqrt(input.world!.cratering?.basins ?? 1),
      ),
    rests: ['impacts'],
  },
  {
    id: 'core-platinum',
    material: 'platinum-ore',
    applies: isSmall,
    when: (input) => input.past.brokenCore,
    grade: 'rich',
    setting: 'body',
    // Rich, always: half of one class of iron meteorites hold over 7 g/t of platinum metals, and the
    // top tenth some 75, against 2 to 6 in Earth's good mines (Elvis 2014, arXiv:1312.4450). It is
    // spread through the whole metal body.
    tonnes: (input) => bodyTonnes(input.fixed, 1),
    rests: ['brokenCore'],
  },
  {
    id: 'impactor-platinum',
    material: 'platinum-ore',
    applies: stepped,
    when: (input) => impactorBasin(input) !== undefined,
    rarity: IMPACTOR_RARITY,
    grade: 'lean',
    setting: 'crater',
    tonnes: (input, rng) =>
      regionalTonnes(input, SETTING_SHAPE.crater, rng, impactorBasin(input)!.craterKm),
    rests: ['impacts'],
  },
  {
    // A very large magma body cooled slowly in an evolved crust: plates and long volcanism.
    id: 'layered-platinum',
    material: 'platinum-ore',
    applies: stepped,
    when: (input) =>
      rockySurface(input) &&
      input.past.everPlates &&
      input.past.volcanicYears >= LAYERED_VOLCANIC_YEARS,
    rarity: LAYERED_PLATINUM_RARITY,
    grade: 'rich',
    setting: 'crust',
    tonnes: crustTonnes,
    rests: ['everPlates', 'volcanicYears'],
  },
  {
    id: 'lean-rare-earths',
    material: 'rare-earth-ore',
    applies: stepped,
    when: (input) => lightCrust(input) && input.past.magmaOceanSlow,
    rarity: LEAN_REE_RARITY,
    grade: 'lean',
    setting: 'crust',
    tonnes: (input, rng) => regionalTonnes(input, REE_PROVINCE_SHAPE, rng),
    rests: ['magmaOceanSlow'],
  },
  {
    // Carbonatites need carbonate-rich magma (S16c-35): carbonates laid by seas and carried down by
    // plates (both need liquid water; Dasgupta & Hirschmann 2010, Earth Planet. Sci. Lett. 298, 1),
    // on a body that keeps its volcanoes' carbon dioxide.
    id: 'rich-rare-earths',
    material: 'rare-earth-ore',
    applies: stepped,
    when: (input) =>
      rockySurface(input) &&
      input.past.everPlates &&
      input.past.volcanicYears >= REE_VOLCANIC_YEARS &&
      keepsAir(input) &&
      gasShare(input, 'carbon-dioxide') > 0,
    rarity: RICH_REE_RARITY,
    grade: 'rich',
    setting: 'crust',
    tonnes: crustTonnes,
    rests: ['everPlates', 'volcanicYears'],
  },
  {
    // A by-product: it rests on the rare-earth deposit it reads, whose own basis it shares.
    id: 'lean-uranium',
    material: 'uranium-ore',
    applies: stepped,
    reads: ['lean-rare-earths', 'rich-rare-earths'],
    when: (_input, placed) => placed.length > 0,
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
    rarity: (input) => RICH_URANIUM_RARITY * uranium(input),
    grade: 'rich',
    setting: (input) => (input.past.dried !== 'no' ? 'basin' : 'crust'),
    scale: uranium,
    tonnes: (input, rng) =>
      input.past.dried !== 'no' ? basinTonnes(input, rng) : crustTonnes(input, rng),
    rests: ['oxidisingYears'],
  },
  {
    id: 'volcanic-phosphate',
    material: 'phosphate',
    applies: stepped,
    when: (input) =>
      rockySurface(input) && input.past.volcanicYears > 0 && phosphorus(input) > PHOSPHORUS_RICH,
    rarity: (input) => VOLCANIC_PHOSPHATE_RARITY * phosphorus(input),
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
    rarity: CARBONATITE_PHOSPHATE_RARITY,
    grade: 'rich',
    setting: 'crust',
    scale: phosphorus,
    tonnes: crustTonnes,
    rests: ['everPlates', 'volcanicYears'],
  },
  {
    id: 'brine-phosphate',
    material: 'phosphate',
    applies: stepped,
    when: (input) => input.past.oceanUnderIce && input.past.oceanOnRock,
    rarity: BRINE_PHOSPHATE_RARITY,
    grade: 'lean',
    setting: 'brine',
    band: BRINE_PHOSPHATE_BAND,
    scale: phosphorus,
    tonnes: brineTonnes,
    rests: ['oceanUnderIce', 'oceanOnRock'],
  },
  {
    // Phosphorites: the oldest are about 2 Gyr old, after life's oxygen (Papineau 2010, Astrobiology
    // 10, 165), so life that makes it.
    id: 'life-phosphate',
    material: 'phosphate',
    applies: stepped,
    when: (input) => rockySurface(input) && makesOxygen(input.past.life) && input.past.shallowSeas,
    rarity: LIFE_PHOSPHATE_RARITY,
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
    rarity: DRY_BASIN_SALTS_RARITY,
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
    rarity: BRINE_SALTS_RARITY,
    grade: 'bulk',
    setting: (input) => (stepped(input) ? 'brine' : 'body'),
    band: SALTS_BAND,
    tonnes: (input, rng) =>
      stepped(input) ? brineTonnes(input, rng) : bodyTonnes(input.fixed, SMALL_BODY_SALTS),
    rests: [],
  },
];
