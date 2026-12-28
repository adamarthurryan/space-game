/**
 * The deposit rules' "Rock and metal" table (S16-11 in planning/sprint-16.md; "Rock and metal" in
 * planning/notes/deposit-rules.md): one rule per row, in its order. Thresholds and rarities (S16c-35)
 * are named constants here.
 *
 * A small body is its own ore (S16-13): its rock, or its metal, is the whole body times that
 * share. A planet's or moon's is regional, by setting (`SETTING_SHAPE`, `BULK_CRUST`).
 */

import type { DepositInput, DepositRule } from '../rule';
import { BULK_CRUST, bodyTonnes, regionalTonnes, SETTING_SHAPE } from '../size';
import {
  dirtyIce,
  IMPACTOR_RARITY,
  impactorBasin,
  isSmall,
  lightCrust,
  nearWaterLine,
  rockShare,
  rockySurface,
  shareBand,
  stonyShare,
} from './facts';

/** Median rarities (S16c-35): the odds these rules had until sprint 16c. */
export const HIGHLAND_CRUST_RARITY = 0.8;
export const TITANIUM_LAVA_RARITY = 0.4;

/**
 * Carbon in carbonaceous rock, the deposit's hidden number: Bennu's samples hold about 4.5%, the
 * deposit rules' yield is 3%. Drawn in the band, times the body's C/O (S16-6), clamped to it.
 */
export const CARBON_BAND = [0.01, 0.08] as const;

/**
 * Small, formed near or beyond the water line, not a broken core, and its rock never melted: never
 * melted at all, or an icy body melted only partly, whose heat went into melting its ice (the
 * water-altered CM and CI chondrites, where salts form; S15-30's icy bodies melt at most partly).
 * Step 6 of sprint 16: with "never melted" alone, no carbonaceous asteroid could hold salts, which
 * the deposit rules' solar system test expects "sometimes".
 */
const carbonaceous = (input: DepositInput) =>
  isSmall(input) &&
  (input.past.melt === 'none' || (input.past.melt === 'partial' && input.fixed.icy)) &&
  !input.past.brokenCore &&
  nearWaterLine(input);

/**
 * A stepped icy body's dirty ice (S16c-13, `dirtyIce`) is carbonaceous rock if it formed near or
 * beyond the water line, as small bodies' is, and silicate rock if not: one or the other, regional.
 */
const dirtyCarbon = (input: DepositInput) => dirtyIce(input) && nearWaterLine(input);

export const ROCK_RULES: readonly DepositRule[] = [
  {
    id: 'silicate-rock',
    material: 'silicate-rock',
    applies: () => true,
    // A planet's or moon's bare rock (or an unlayered icy body's dirty ice, S16c-13, formed inside
    // the water line), or a stony small body's (not icy, carbonaceous or metal).
    when: (input) =>
      isSmall(input)
        ? !input.fixed.icy && !input.past.brokenCore && !carbonaceous(input)
        : rockySurface(input) || (dirtyIce(input) && !dirtyCarbon(input)),
    grade: 'bulk',
    setting: (input) => (isSmall(input) ? 'body' : 'crust'),
    band: (input) => shareBand('silicate-rock', rockShare(input)),
    tonnes: (input, rng) =>
      isSmall(input)
        ? bodyTonnes(input.fixed, rockShare(input))
        : regionalTonnes(input, BULK_CRUST, rng),
    rests: [],
  },
  {
    // "Formed late" is its rock never melting: little aluminium-26 was left when it formed.
    id: 'carbonaceous-rock',
    material: 'carbonaceous-rock',
    // A small body, its whole rock; or a stepped icy body's dirty ice, regionally (S16c-13).
    applies: (input) => isSmall(input) || input.fixed.icy,
    when: (input) => carbonaceous(input) || dirtyCarbon(input),
    grade: 'bulk',
    setting: (input) => (isSmall(input) ? 'body' : 'crust'),
    band: CARBON_BAND,
    scale: (input) => input.chemistry.elements.carbonToOxygen,
    tonnes: (input, rng) =>
      isSmall(input)
        ? bodyTonnes(input.fixed, stonyShare(input))
        : regionalTonnes(input, BULK_CRUST, rng),
    rests: [],
  },
  {
    id: 'metal-core',
    material: 'iron-nickel',
    applies: isSmall,
    when: (input) => input.past.brokenCore,
    grade: 'rich',
    setting: 'body',
    // The whole broken core is the ore.
    tonnes: (input) => bodyTonnes(input.fixed, 1),
    rests: ['brokenCore'],
  },
  {
    // Its giant impact stripped the mantle (S16c-29) and threw up metal of the core, which fell back
    // in patches: not a whole core laid bare, as an asteroid's.
    id: 'stripped-core',
    material: 'iron-nickel',
    applies: (input) => !isSmall(input) && input.role !== 'moon',
    when: (input) => input.past.strippedMantle && rockySurface(input),
    grade: 'rich',
    setting: 'crust',
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE.crust, rng),
    rests: ['strippedMantle'],
  },
  {
    id: 'metal-grains',
    material: 'iron-nickel',
    applies: isSmall,
    // An unmelted stony body: metal grains through its rock.
    when: (input) =>
      input.past.melt === 'none' &&
      !input.past.brokenCore &&
      !input.fixed.icy &&
      !carbonaceous(input),
    grade: 'lean',
    setting: 'body',
    tonnes: (input) => bodyTonnes(input.fixed, stonyShare(input)),
    rests: [],
  },
  {
    // Rock that never separated holds about 1% aluminium (with 10 to 15% magnesium, harder to free):
    // meteorites' make-up, `DEPOSIT_BANDS`. Wherever there is silicate rock, whose size it has.
    id: 'bulk-light-metals',
    material: 'light-metal-ore',
    applies: () => true,
    reads: ['silicate-rock'],
    when: (_input, placed) => placed.length > 0,
    grade: 'bulk',
    setting: (input) => (isSmall(input) ? 'body' : 'crust'),
    tonnes: (input, rng) =>
      isSmall(input)
        ? bodyTonnes(input.fixed, rockShare(input))
        : regionalTonnes(input, BULK_CRUST, rng),
    rests: [],
  },
  {
    // Basalt: 4 to 5% aluminium on the Moon, 5 to 6 on Mars, 7 to 8 on Earth.
    id: 'lean-light-metals',
    material: 'light-metal-ore',
    applies: (input) => input.world !== undefined,
    when: (input) => rockySurface(input) && input.past.volcanicYears > 0,
    grade: 'lean',
    setting: 'lava-plains',
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE['lava-plains'], rng),
    rests: ['volcanicYears'],
  },
  {
    // Metal of what made the largest basin (S16c-40), mixed into its melt.
    id: 'impactor-metal',
    material: 'iron-nickel',
    applies: (input) => input.world !== undefined,
    when: (input) => impactorBasin(input) !== undefined,
    rarity: IMPACTOR_RARITY,
    grade: 'lean',
    setting: 'crater',
    tonnes: (input, rng) =>
      regionalTonnes(input, SETTING_SHAPE.crater, rng, impactorBasin(input)!.craterKm),
    rests: ['impacts'],
  },
  {
    // Lunar highlands: 9 to 15% aluminium, the rich band (deposit rules; lean until sprint 16c).
    id: 'highland-crust',
    material: 'light-metal-ore',
    applies: (input) => input.world !== undefined,
    when: lightCrust,
    rarity: HIGHLAND_CRUST_RARITY,
    grade: 'rich',
    setting: 'crust',
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE.crust, rng),
    rests: ['melt'],
  },
  {
    // Its titanium settled out of the last of a magma ocean, so one that froze slowly (S16c-35).
    id: 'titanium-lava',
    material: 'light-metal-ore',
    applies: (input) => input.world !== undefined,
    when: (input) => lightCrust(input) && input.past.lavaPlains && input.past.magmaOceanSlow,
    rarity: TITANIUM_LAVA_RARITY,
    grade: 'rich',
    setting: 'lava-plains',
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE['lava-plains'], rng),
    rests: ['magmaOceanSlow', 'lavaPlains'],
  },
];
