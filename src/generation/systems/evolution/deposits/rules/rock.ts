/**
 * The deposit rules' "Rock and metal" table (S16-11 in planning/sprint-16.md; "Rock and metal" in
 * planning/notes/deposit-rules.md): one rule per row, in its order. Odds and thresholds are named
 * constants here, placeholders for step 7 and the checkpoint to tune (S16-19).
 *
 * A small body is its own ore (S16-13): its rock, or its metal, is the whole body times that
 * share. A planet's or moon's is regional, by setting (`SETTING_SHAPE`, `BULK_CRUST`).
 */

import type { DepositInput, DepositRule } from '../rule';
import { BULK_CRUST, bodyTonnes, regionalTonnes, SETTING_SHAPE } from '../size';
import { dirtyIce, isSmall, rockShare, rockySurface, shareBand, stonyShare } from './facts';

/**
 * A body formed at least this share of the way to the water line is "near" it (carbonaceous rock):
 * the outer main belt, where the C types are, lies just inside the snow line.
 */
export const NEAR_WATER_LINE = 0.8;
/**
 * The largest body, M⊕, whose magma ocean floats an aluminium-rich crust within reach: the Moon
 * (0.012) and Mercury (0.055), not Mars (0.107), whose crust is basalt (deposit rules' table).
 */
export const LIGHT_METAL_MAX_MASS = 0.06;
export const HIGHLAND_CRUST_ODDS = 0.8;
export const TITANIUM_LAVA_ODDS = 0.4;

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

const nearWaterLine = (input: DepositInput) =>
  input.fixed.formedAt >= NEAR_WATER_LINE * input.fixed.iceLines.water;

/**
 * A stepped icy body's dirty ice (S16c-13, `dirtyIce`) is carbonaceous rock if it formed near or
 * beyond the water line, as small bodies' is, and silicate rock if not: one or the other, regional.
 */
const dirtyCarbon = (input: DepositInput) => dirtyIce(input) && nearWaterLine(input);

/** A stepped rocky body whose magma ocean floated a light crust: full melt, small or medium. */
const lightCrust = (input: DepositInput) =>
  rockySurface(input) && input.past.melt === 'full' && input.fixed.mass <= LIGHT_METAL_MAX_MASS;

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
    odds: 1,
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
    odds: 1,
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
    odds: 1,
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
    odds: 1,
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
    odds: 1,
    grade: 'lean',
    setting: 'body',
    tonnes: (input) => bodyTonnes(input.fixed, stonyShare(input)),
    rests: [],
  },
  {
    id: 'highland-crust',
    material: 'light-metal-ore',
    applies: (input) => input.world !== undefined,
    when: lightCrust,
    odds: HIGHLAND_CRUST_ODDS,
    grade: 'lean',
    setting: 'crust',
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE.crust, rng),
    rests: ['melt'],
  },
  {
    id: 'titanium-lava',
    material: 'light-metal-ore',
    applies: (input) => input.world !== undefined,
    when: (input) => lightCrust(input) && input.past.lavaPlains,
    odds: TITANIUM_LAVA_ODDS,
    grade: 'rich',
    setting: 'lava-plains',
    tonnes: (input, rng) => regionalTonnes(input, SETTING_SHAPE['lava-plains'], rng),
    rests: ['melt', 'lavaPlains'],
  },
];
