/**
 * What the grounds, seas and clouds of one world are made of, where that is one answer for the whole world: how
 * rusted its iron is, how pale its crust, what its ice holds, what stains its gas. Worked out from the saved facts
 * and the seed alone.
 *
 * **The rule** (the user's, sprint 16d): whatever a player could find out is decided in the layers, by place, or
 * here, for a whole world, and never while painting. `paint.ts` is given the layers and this record and nothing else, so
 * it can only give them colours; `surfaceAt` returns both, for surveys. No colour here.
 */

import { createRng, fork, next, range } from '../../foundation/math/rng';
import type { SurfaceInput } from './input';
import { giantFacts } from './kinds/giantFacts';
import { dirtOf } from './kinds/ice';
import { familyOf, isDryRock, isGas, type SurfaceFamily } from './layers';
import { smoothstep } from './sphere';

export interface Makeup {
  family: SurfaceFamily | null;
  /** Air enough that weather makes its ground's surface, and not the bare star's wear. */
  weathered: boolean;
  /** K, the world's mean: how far space has worn bare rock goes by it. */
  temperature: number;
  crust: {
    /** How much light the rock its crust happens to be made of sends back, beside the most usual, 1. Only told under air. */
    pale: number;
    /** Its cast, from cool, under 0, to warm: a share of red more and of blue less. */
    warm: number;
    /** 0 to 1: carbon and clays in rock light enough to hold them, as in Ceres. */
    carbon: number;
  };
  rust: {
    /** How far the iron in its ground has rusted, 0 to 1. */
    share: number;
    /** …and to what: 0 for ochre (goethite), which holds water, to 1 for red hematite. */
    hematite: number;
  };
  /** How deep in dust old lava lies, 0 to 1. */
  dusted: number;
  /** How far lava that has cooled has weathered since, 0 to 1: none bare to space, all of it under real air. */
  weatheredLava: number;
  air: {
    /** Optical depth, straight up, of the dust its winds keep in the air (`airborneDust`). */
    dust: number;
  };
  ice: {
    /** `dirtOf`: how much dark matter is in the top of it, before place and weather. */
    dirt: number;
    /** How much of that is the body's own carbon-bearing rock, 0 to 1, and not dust that fell. */
    ownRock: number;
    /** How far cold and rays have turned it to red tholins, 0 to 1. */
    tholins: number;
    /** Rock was never parted from it, so that its cleanest holds a trace too. */
    neverParted: boolean;
  };
  sea: {
    /** Iron is rusting in the water (`isIronSea`). */
    iron: boolean;
  };
  /** K: the starlight that what grows there lives by. */
  leavesFor: number;
  /** A giant's or a sub-Neptune's air; null for any other world. */
  gas: {
    /** K, by its star's light alone: which clouds form. */
    balance: number;
    /** How much clear, blue, methane-rich gas shows in the place of clouds, 0 to 1. */
    methane: number;
    /** How much of the brown and red stuff whose recipe nobody knows is in its clouds and haze, 0 to 1. */
    stain: number;
    /** 0 to 1. */
    haze: number;
    /** How red its great storms are, 0 to 1. */
    redStorms: number;
  } | null;
  /** How high its craters and hills stand, beside the Moon's. */
  relief: number;
}

/** bar: with this much air or more, weather makes the ground's colour and not the bare star's wear. */
const WEATHER = 0.001;
export const isWeathered = ({ world }: Pick<SurfaceInput, 'world'>): boolean =>
  (world.atmosphere.pressure ?? 0) >= WEATHER;

/** bar: under about as much carbon dioxide, a star's ultraviolet still reaches the ground. */
const THIN_AIR = [0.5, 3] as const;

/**
 * How far iron has rusted under air that holds oxygen, as the Earth's did when life first filled the air with it (its oldest
 * red beds, some 2.3 billion years old, are how that is dated). Life that has only begun to make it has had less time to rust
 * the ground than any more complex.
 */
const rustByAir = ({ atmosphere, life }: SurfaceInput['world']): number =>
  atmosphere.oxygen ? (life === 'oxygen-making' ? 0.55 : 1) : 0;

/**
 * How far a dry world's iron has rusted, 0 to 1 (look 1, the user's choice): where it has met water, or
 * oxygen. Oxygen rusts ground all over. Seas that lasted, or that left their beds, rusted what they and their rain
 * reached. Under thin carbon dioxide sunlight splits the gas and what water there is, and the oxygen left behind
 * rusts dust, as on Mars. None elsewhere: dry airless rock stays grey.
 */
export function rustOf({ world }: Pick<SurfaceInput, 'world'>): number {
  const { atmosphere, dried, traits } = world;
  const pressure = atmosphere.pressure ?? 0;
  const thin =
    atmosphere.main === 'carbon-dioxide' && pressure >= WEATHER
      ? 0.9 * (1 - smoothstep(...THIN_AIR, pressure))
      : 0;
  // A puddle rusts its own shores, a sea the world.
  const wet = Math.max(
    traits.includes('once-wet') ? 0.7 : 0,
    dried ? 0.35 + 0.45 * smoothstep(-3, -1, Math.log10(dried.cover)) : 0,
  );
  return Math.max(rustByAir(world), thin, wet);
}

/**
 * Whether iron is rusting in a world's seas, and makes them green (the user's choice, sprint 16d's step 8): only while life has
 * begun to make oxygen, and no more. Before, iron lies dissolved, and the water is clear and blue; by the time life is
 * complex the oxygen has long used the iron up, and so it stays if the life that made it ends.
 */
export const isIronSea = ({ life }: Pick<SurfaceInput['world'], 'life'>): boolean =>
  life === 'oxygen-making';

function rustIn(input: SurfaceInput, family: SurfaceFamily | null): Makeup['rust'] {
  const { world } = input;
  // Dry ground's rust is hematite, or nearly, whatever its heat: ochre needs water to stay.
  if (isDryRock(family))
    return {
      share: rustOf(input),
      hematite: 0.55 + 0.45 * smoothstep(230, 380, world.temperature),
    };
  // Without oxygen iron washes out of wet soil and leaves it grey and drab; with it, ochre where cool and wet to red where hot.
  return {
    share: isWeathered(input) ? rustByAir(world) : 0,
    hematite: smoothstep(290, 380, world.temperature),
  };
}

/** What rock the crust happens to be made of: pale or dark, warm or cool, from the seed. Bare to space, wear hides it. */
function crustIn(input: SurfaceInput, family: SurfaceFamily | null): Makeup['crust'] {
  const carbon = Math.max(0, Math.min(1, (3300 - input.density) / 900));
  if (!isWeathered(input)) return { pale: 1, warm: 0, carbon };
  const rng = fork(createRng(input.world.seed), 'rock');
  if (isDryRock(family)) return { pale: range(rng, 0.75, 1.1), warm: 0, carbon };
  return { pale: range(rng, 0.62, 1.2), warm: range(rng, -0.13, 0.11), carbon };
}

/** Earth masses: under this a giant is a sub-Neptune, whose haze light makes of methane. */
const SMALL_GIANT = 22;

function gasIn(input: SurfaceInput): Makeup['gas'] {
  if (input.world.surface === 'hycean' || !isGas(input.world)) return null;
  const { balance, heavy, haze, mass } = giantFacts(input);
  const chanced = next(fork(createRng(input.world.seed), 'stain'));
  // Ammonia clouds rise over it by about Saturn's warmth, and rich air shows it at more.
  const methane = heavy * (1 - smoothstep(55 + 25 * heavy, 75 + 45 * heavy, balance));
  return {
    balance,
    methane,
    // More on some worlds than on others. On a small one it is what its haze is made of, so the hazier the browner.
    stain: mass < SMALL_GIANT ? Math.min(1, 0.3 + 0.7 * haze + 0.35 * chanced) : chanced,
    haze,
    // Storms are red only where ammonia clouds are.
    redStorms:
      (1 - methane) *
      smoothstep(55, 85, balance) *
      (1 - smoothstep(130, 180, balance)) *
      (1 - haze),
  };
}

/**
 * Dust in the air, optical depth straight up in visible light. Over dry ground: Mars's between its storms (a round figure), and the Earth's
 * over a whole desert, a year's mean (Gkikas et al. 2022, Atmos. Chem. Phys. 22, 3553: the western Sahara 0.30, the Taklamakan 0.25; the
 * 1.2 of the one dustiest hollow, the Bodélé, is no measure of a world). And the whole Earth's, under its 71% of sea (0.030 ± 0.010:
 * Ridley et al. 2016, as Kok et al. 2017 quote it; 0.032 in Gkikas et al.).
 */
const MARS_DUST = { depth: 0.5, bar: 0.0061 };
const DESERT_DUST = { depth: 0.3, bar: 1.013 };
const EARTH_DUST = { depth: 0.03, sea: 0.71 };
/**
 * Between those two deserts, and on past the Earth's, by a power of the pressure: a hundred and seventy times the air holds somewhat less.
 * Denser air lifts dust more easily but its winds are slower; two worlds are all there is to go by.
 */
const DENSER =
  Math.log(DESERT_DUST.depth / MARS_DUST.depth) / Math.log(DESERT_DUST.bar / MARS_DUST.bar);
const dryDust = (bar: number): number => MARS_DUST.depth * (bar / MARS_DUST.bar) ** DENSER;
/** Water binds the ground round it, and its rain washes the air: exponential in the share it covers, by the Earth's. */
const WASHED = Math.log(DESERT_DUST.depth / EARTH_DUST.depth) / EARTH_DUST.sea;

/**
 * How much dust hangs in a world's air, as optical depth straight up (sprint 16d's step 12): by how much of its ground is dry, its air's
 * weight, and the sunlight that drives its winds, which no closed deck lets down. None where there is no air to lift it, nor on ice.
 */
export function airborneDust(input: Pick<SurfaceInput, 'world'>): number {
  const { atmosphere, water, ice, surface } = input.world;
  const bar = atmosphere.pressure ?? 0;
  const family = familyOf(input.world);
  if (!(isDryRock(family) || family === 'wet') || surface === 'molten' || ice.global) return 0;
  // Mars's air is about the thinnest that lifts any.
  const lifts = smoothstep(
    Math.log(0.0005),
    Math.log(MARS_DUST.bar),
    Math.log(Math.max(bar, 1e-9)),
  );
  if (lifts === 0) return 0;
  const calm = smoothstep(...CALM, bar);
  return lifts * (1 - calm) * dryDust(bar) * Math.exp(-WASHED * (water?.cover ?? 0));
}
/** bar: past the first a dry world's deck begins to shut its sun out, and under the second, Venus's, the wind near the ground is a metre a second. */
const CALM = [20, 92] as const;

const MOON_GRAVITY = 1.62;
const MOON_RADIUS = 1737;

export function makeupOf(input: SurfaceInput): Makeup {
  const { world, gravity, radius, star } = input;
  const family = familyOf(world);
  const weathered = isWeathered(input);
  const { traits, temperature, atmosphere } = world;
  // On a small world the craters are small too, so shallower than its weak gravity would let them be.
  const weak = MOON_GRAVITY / gravity;
  return {
    family,
    weathered,
    temperature,
    crust: crustIn(input, family),
    rust: rustIn(input, family),
    // Under crushing air no wind brings any dust to bury it, and with none, none can.
    dusted: !weathered
      ? 0
      : isDryRock(family)
        ? 1 - smoothstep(...CALM, atmosphere.pressure ?? 0)
        : 1,
    // Gas and water rot its glass to rust and clay; the thinnest air, as Mars's, slowly.
    weatheredLava: weathered
      ? 0.5 + 0.5 * smoothstep(Math.log(0.006), 0, Math.log(atmosphere.pressure ?? 1e-9))
      : 0,
    air: { dust: airborneDust(input) },
    ice: {
      dirt: dirtOf(input),
      ownRock: traits.includes('unlayered') ? 1 : traits.includes('layered') ? 0 : 0.45,
      tholins: Math.max(0, Math.min(1, (75 - temperature) / 45)),
      neverParted: world.surface === 'cratered-ice' && traits.includes('unlayered'),
    },
    sea: { iron: isIronSea(world) },
    leavesFor: star.temperature,
    gas: gasIn(input),
    relief: Math.min(weak, Math.sqrt((weak * radius) / MOON_RADIUS)),
  };
}
