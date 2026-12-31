/**
 * Dry rock (sprint 16d's steps 3 and 7): battered worlds with and without lava, volcanic ones, and deserts. One
 * ground for all, as they are one history with different facts: craters stamped oldest first, lava standing
 * level in the low ground over exactly `lavaCover` of it (`dryGround.ts`), volcanoes and rifts where a world
 * is volcanic, the beds of seas that have gone, wind-blown dust and sand where there is air to carry it, sulfur
 * where it falls, and ice where `frozenWater` puts it.
 */

import { coatsOf } from '../coatings';
import { createRng, fork, range } from '../../../foundation/math/rng';
import type { WorldFacts } from '../../system/body';
import { isTrap, oldestGround, trapShare, wornBy } from '../craters';
import { frozenWater } from '../frozen';
import type { SurfaceInput } from '../input';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { flowsOf, type PlainFlow } from '../plains';
import { baseRelief } from '../relief';
import { flowLooks, GREY, groundYears, type FlowLook } from '../lavaWear';
import { dulledBy } from '../volcanoes';
import { smoothstep } from '../sphere';
import { UNIT } from '../units';
import {
  basinCraters,
  clamp,
  coverOf,
  lay,
  layOver,
  LEVEL_POINTS,
  levelOf,
  type Place,
  type Prepare,
} from './ground';
import { createDryPlace, dryGround } from './dryGround';
import { bedShows, drySalt, shoreSalt, type SaltPlace } from './salt';

/** K, a world's mean: warmer than this, fallen carbon dioxide is liquid and has sunk under any ice (its triple point is 217). */
const CO2_FREEZES = 230;
/** The share of the world under frost at both cold poles, about that of Mars's lasting caps. A judgement. */
const POLAR_FROST = 0.012;

/** bar: air that can move sand and dust; Mars's 0.006 does, now and then. */
export const WINDY = 0.001;

const oreOf = (input: SurfaceInput, setting: string, material: string) =>
  input.deposits.find(
    (d) => d.setting === setting && d.material === material && d.grade === 'rich',
  );

/**
 * How much of a dry world's ground is pale crust, 0 to 1 (sprint 16d's step 10): light feldspar that floated up while the
 * whole world was molten, as the Moon's highlands did. That it once was is told by what the melt left behind: rich
 * aluminium ore in the crust, titanium-rich lava, or the rare earths of its last drops. Where the ore is there its own share
 * is taken; else one of the same kind, from the seed. 0 where nothing says so: the facts keep no other word of it.
 */
export function paleCrustOf(input: SurfaceInput): number {
  const ore = oreOf(input, 'crust', 'light-metal-ore');
  if (ore) return ore.rarity;
  const melted =
    oreOf(input, 'lava-plains', 'light-metal-ore') ??
    input.deposits.find(
      (d) => d.setting === 'crust' && d.material === 'rare-earth-ore' && d.grade === 'lean',
    );
  return melted ? range(fork(createRng(input.world.seed), 'pale crust'), 0.4, 1) : 0;
}

/**
 * Where it lies, lowest first, from broad noise and the coarse relief: it is thickest under the high ground. Not by the
 * height itself, or every crater's floor would be a dark disc.
 */
export const paleOrder = (patch: number, coarse: number): number => patch - 0.3 * coarse;
/** The broad noise that places it and much else. */
export const patchesOf = ({ world }: Pick<SurfaceInput, 'world'>) =>
  octavesOf(createNoise(fork(createRng(world.seed), 'patches')), 2.6, 4, 0.6);
/** The ground's fine mottling, about ±0.5. */
export const mottleOf = ({ world }: Pick<SurfaceInput, 'world'>, width: number) =>
  octavesOf(
    createNoise(fork(createRng(world.seed), 'mottle')),
    9,
    Math.min(5, octavesFor(9, width)),
    0.7,
  );
/** How far either side of its edge impacts have mixed the two, in units of `paleOrder`. */
const PALE_MIXED = 0.2;

/** K: below this sulfur stays where it falls; it melts at 388. */
const SULFUR_STAYS = 380;

/**
 * How much sulfur lies on the ground, 0 to 1. A volcanic neighbour's falls on a moon `sulfur-stained`; and an
 * airless world of its own volcanoes keeps theirs where it is cold, all the more under tides that never let
 * them rest (Io).
 */
export function sulfurOf({ world }: Pick<SurfaceInput, 'world'>): number {
  const stained = world.traits.includes('sulfur-stained') ? 0.4 : 0;
  if (world.atmosphere.main !== 'none' || world.temperature > SULFUR_STAYS) return stained;
  const own = !world.volcanic ? 0 : world.traits.includes('tidally-heated') ? 0.85 : 0.12;
  return Math.max(stained, own);
}

/** Whether dust and sand cover a world's ground, and not only the powder of its craters. */
export const isWindy = ({ atmosphere }: Pick<WorldFacts, 'atmosphere'>): boolean =>
  (atmosphere.pressure ?? 0) >= WINDY;

/** Of a desert's ground, the share under dunes: from the Earth's fifth or so, by the seed. */
export const dunesOf = ({ world }: Pick<SurfaceInput, 'world'>): number =>
  world.surface === 'desert' ? range(fork(createRng(world.seed), 'dunes'), 0.08, 0.32) : 0;

/**
 * How new ground looks, by its age and by how steep it is. The level parts of a new crater have some soil already, melt and
 * powder, so its rim and walls still stand out from them, as Tycho's do.
 */
const both = (fresh: number, bare: number): number => 1 - (1 - NEW * fresh) * (1 - BARE * bare);
const NEW = 0.8;

/** Over this much of the coarse relief's scale lava thins out at its shore, new and old: hummocks some 100 to 400 m high on the Moon. */
const NEW_SHORE = 0.015;
const OLD_SHORE = 0.07;
/** How much darker or paler one flow is than another, as `mix`: titanium and iron differ by about as much over the Moon's seas. */
const LAPS = 0.3;
/**
 * How much paler, as `mix`, the oldest flows of a battered world's plains have grown than the newest, and how much more so where most
 * is strewn over them. Its lava came up within one age, long ago, and all of it is dulled alike. A volcanic world's goes by
 * each flow's years instead (`lavaWear.ts`).
 */
const DULLED = 0.126;
const STREWN = 0.18;
const clampTo = (x: number, most: number): number => Math.max(-most, Math.min(most, x));

/** How fresh ground looks that is too steep to keep its soil: rock and rubble, still dusted by what creeps over it. */
const BARE = 0.7;

/**
 * How dark a world's plains of lava are, as a `mix`: by the iron oxide in its rock. Where the iron sank to the core as
 * metal, little was left to colour the lava, and its plains are nearly as pale as the ground round them (Mercury's
 * crust holds under some 2% of iron, the Moon's seas about 20% of its oxide). Read from the density, with what the
 * body's own weight squeezes it by taken off.
 */
export function lavaTone({ density, radius }: Pick<SurfaceInput, 'density' | 'radius'>): number {
  const loose = density / (1 + 0.35 * (radius / 6371) ** 2);
  return 0.7 - 0.4 * smoothstep(4300, 5200, loose);
}

/**
 * The `mix` at which cooled lava is as dark as the grey end of `new-lava`, bare to space and under air, so that a flow goes from the one to
 * the other with no step as its black skin wears off; and how far new lava's own goes when it is just made.
 */
const SKINLESS = 0.69;
const SKINLESS_IN_AIR = 1;
const JUST_MADE = 0.78;

/**
 * Where the wind lets dust settle for good, by how swept a place is, from none to all: about two fifths of the ground, as Tharsis, Arabia and
 * Elysium are to Mars (from memory).
 */
const SWEPT = [0.65, 0.1] as const;

export const dryRock: Prepare = (input, features, width) => {
  const { world, frame } = input;
  const ground = dryGround(input, basinCraters(features), width);
  const { scale } = ground;
  const root = createRng(world.seed);
  const mottleAt = mottleOf(input, width);
  const patchAt = patchesOf(input);
  const sandAt = octavesOf(createNoise(fork(root, 'sand')), 2.6, 4, 0.6);
  const windy = isWindy(world);
  const streaksAt = octavesOf(
    createNoise(fork(root, 'streaks')),
    7,
    Math.min(4, octavesFor(7, width)),
    0.65,
  );

  const cratering = world.cratering;
  const lavaSome = !world.ice.global && (cratering?.lavaCover ?? 0) > 0;
  // Of a volcanic world, whose flows are thin and many; a battered one's deep seas end more sharply.
  const sulfur = sulfurOf(input);
  // Where sulfur lies too, a place can't hold a shore's two grounds and that, so shores are narrow.
  const oldShore = (world.volcanic ? OLD_SHORE : 0.5 * OLD_SHORE) * (sulfur > 0 ? 0.35 : 1);
  const flowAt = lavaSome ? flowsOf(input, (2 * Math.PI) / width) : null;
  const sheet: PlainFlow = { tone: 0, age: 0 };
  const oldestFlow = dulledBy(input);
  const oldest = oldestGround(input);
  // Ground whose whole crust turned over froze as rock, as lava does, and was never bright powder but where craters threw it out.
  const wear = world.traits.includes('overturned') ? 1 : wornBy(cratering?.density ?? 0, oldest);
  const ironed = lavaTone(input);
  // A volcanic world's lava is of every age, and each flow looks as old as it is.
  const lookAt = flowLooks(input);
  const groundAge = groundYears(input);
  const skinless = windy ? SKINLESS_IN_AIR : SKINLESS;
  /** Lays flows over a share of the place: black while their skin lasts, then as dark as their rock, less what lies on them. */
  const layFlows = (
    out: Place,
    rock: number,
    { skin, strewn }: Pick<FlowLook, 'skin' | 'strewn'>,
    settles: number,
    speckle: number,
    cover: number,
  ): void => {
    const bare = clamp(rock) * (1 - Math.min(1, strewn * settles));
    if (skin > 0.5) layOver(out, UNIT['new-lava'], JUST_MADE * (2 * skin - 1) + speckle, cover);
    else layOver(out, UNIT.lava, bare + (skinless - bare) * 2 * skin + speckle, cover);
  };

  const pale = paleCrustOf(input);
  const { coarse: coarseAt } = baseRelief(input);
  const titanium = oreOf(input, 'lava-plains', 'light-metal-ore');
  const kinds = Float64Array.from(LEVEL_POINTS, (p) => patchAt(p.x, p.y, p.z));
  const paleLevel = levelOf(
    pale,
    pale > 0
      ? kinds.map((k, n) => {
          const { x, y, z } = LEVEL_POINTS[n]!;
          return paleOrder(k, coarseAt(x, y, z));
        })
      : kinds,
  );
  // Dark lava rich in titanium, over the share that holds its ore.
  const titaniumLevel = levelOf(
    titanium?.rarity ?? 0,
    kinds.map((k) => -k),
  );

  // The seas that went: their bed is the ground they covered, before any lava.
  const { dried } = world;
  const bedLevel = levelOf(dried?.cover ?? 0, ground.grounds);
  const saltAt = drySalt(input, ground.grounds, scale);
  const salt: SaltPlace = { cover: 0, mix: 0 };
  /** Where it stood for a time as it shrank: ledges its waves cut, each at a level. */
  const stands = [0.8, 0.55, 0.3].map((s) => levelOf((dried?.cover ?? 0) * s, ground.grounds));
  const shows = dried ? bedShows(dried.age) : 0;
  const bedMargin = 0.03 * scale;

  const seas = world.water && world.ocean !== 'none' ? world.water.cover : 0;
  const seaLevel = seas > 0 ? levelOf(seas, ground.elevations()) : -Infinity;

  // Dust, clay and tar that were in ice its star has boiled off (`ice-stripped`), or that melted and dried (`thawed`).
  const { traits } = world;
  const lag = traits.includes('ice-stripped') ? 0.46 : traits.includes('thawed') ? 0.3 : 0;
  const coats = coatsOf(input, width);

  const dunes = dunesOf(input);
  const duneOrder = (h: number, patch: number, kind: number) =>
    0.5 * (h / scale) + patch + 0.4 * kind;
  const duneLevel =
    dunes > 0
      ? levelOf(
          dunes,
          ground.elevations().map((h, k) => {
            const p = LEVEL_POINTS[k]!;
            return duneOrder(h, sandAt(p.x, p.y, p.z), kinds[k]!);
          }),
        )
      : -Infinity;

  /** Pale crust's `mix`: as the ground's own provinces have it, and darker in the great basins, which went deep into it. */
  const paleTone = (tone: number, dugOut: number): number =>
    0.9 * tone - 0.35 + 0.2 * smoothstep(-0.5, -1.2, dugOut / scale);

  const ice = frozenWater(input);
  const facing = frame.facing ?? 0;
  const fx = Math.cos(facing);
  const fy = Math.sin(facing);
  const shadowed = trapShare(input);
  /**
   * How far a place is from the coldest there is, as a share of the sphere nearer to it, made uneven by the ground:
   * thin ice lies in patches, not to a line.
   */
  const warmth = (x: number, y: number, z: number, patch: number, fine: number): number => {
    const rough = 0.09 * patch + 0.05 * fine;
    switch (ice?.kind) {
      case undefined:
      case 'caps':
        return 1 - Math.abs(z) + 0.6 * rough;
      case 'belt':
        return Math.abs(z) + rough;
      default:
        return (1 + x * fx + y * fy) / 2 + 0.6 * rough;
    }
  };
  const thin = ice && ice.kind !== 'everywhere' && ice.kind !== 'polar-craters';
  const iceShare =
    ice?.kind === 'caps' && world.ice.capEdge !== undefined
      ? 1 - Math.sin(ice.edge)
      : (world.water?.cover ?? 0);
  const warmths = thin
    ? Float64Array.from(LEVEL_POINTS, ({ x, y, z }, k) => warmth(x, y, z, kinds[k]!, 0))
    : null;
  // However little there is, the coldest place of all has some.
  const iceLevel = warmths
    ? Math.max(levelOf(iceShare, warmths), warmths.reduce((a, b) => Math.min(a, b)) + 0.006)
    : -Infinity;
  /** Over this much of the way it thins. */
  const thins = 0.012 + 0.1 * iceShare;
  // Carbon dioxide frozen on the coldest ground of all: at cold poles under thin air, or over ice where thick air has fallen.
  const frost =
    world.temperature < CO2_FREEZES
      ? input.deposits.find(
          (d) =>
            d.material === 'carbon-dioxide' &&
            (d.setting === 'polar' || d.setting === 'surface-ice'),
        )
      : undefined;
  const frostLevel = frost
    ? levelOf(
        frost.setting === 'polar' ? POLAR_FROST : 0.5 * iceShare,
        warmths ??
          Float64Array.from(LEVEL_POINTS, ({ x, y, z }, k) => warmth(x, y, z, kinds[k]!, 0)),
      )
    : -Infinity;
  const place = createDryPlace();
  const { basin, crater, eruption, rift } = place;
  /** How much of the ground ice covers, 0 to 1. */
  const iced = (x: number, y: number, z: number, patch: number, fine: number): number => {
    if (!ice) return 0;
    if (ice.kind === 'everywhere') return 1;
    if (ice.kind === 'polar-craters') {
      return crater.crest < -0.6 && isTrap(crater.centre, shadowed) ? 1 : 0;
    }
    return coverOf(iceLevel - warmth(x, y, z, patch, fine), thins);
  };

  return {
    at(cell, x, y, z, out) {
      ground.at(cell, x, y, z, place);
      const { wobble, fine, kind, coarse, dry, lavaAge, ground: before } = place;
      out.elevation = place.elevation;
      const mottle = mottleAt(x, y, z);
      // How old and dulled the flow here is, 0 to 1: by the years since the plains' last lava, and by how long before that it ran.
      let old = 0;
      // Nothing asks far from the plains, on most of a battered world.
      if (lavaSome && (dry < 0 || 0.2 * place.dryOfPlains < scale * oldShore)) {
        flowAt!(cell, x, y, z, wobble, mottle, sheet);
        const years = smoothstep(0, GREY, lavaAge);
        old = years + (1 - years) * oldestFlow * sheet.age ** 0.7;
      }
      // Lava thins to nothing at its shore, so the ground's hummocks stand out of it there, more of them the longer impacts and
      // dust have worked on it.
      const thins = scale * (NEW_SHORE + (oldShore - NEW_SHORE) * old);
      const plainCover = lavaSome
        ? coverOf(-place.dryOfPlains * (1 + clampTo(1.6 * mottle, 0.8)), thins)
        : 0;
      const flowCover =
        lavaSome && eruption.flow < 1 + eruption.frayed
          ? coverOf(
              Math.min(1 - eruption.flow, -place.dryOfFlows / scale) *
                (1 + clampTo(1.6 * mottle, 0.8)),
              eruption.frayed,
            )
          : 0;
      const covered = Math.max(plainCover, flowCover);
      const lava = lavaSome && dry < 0;
      const speckle = 0.24 * mottle;
      const patch = patchAt(x, y, z);

      // Highlands: dust and sand where wind has sorted them, or the powder of the craters.
      const highlands =
        (pale > 0 ? 0.68 : 0.55) +
        0.3 * patch +
        0.25 * kind +
        0.22 * crater.dug +
        (windy ? 0 : speckle);
      let paler = 0;
      if (pale > 0) {
        // Each crater on its border threw some of the one over the other.
        const within = paleLevel - paleOrder(patch, coarse) + 0.12 * crater.dug + 0.12 * mottle;
        paler = pale < 1 ? smoothstep(-PALE_MIXED, PALE_MIXED, within) : 1;
      }
      let streak: number | null = null;
      let swept: number | null = null;
      if (windy) {
        // Drawn out along the wind: round the world, or in to the point under a star that stands still.
        const toward = x * fx + y * fy;
        streak = frame.dayside
          ? streaksAt((x - toward * fx) * 1.1, (y - toward * fy) * 1.1, 1.1 * z + 0.12 * toward)
          : streaksAt(0.16 * x + 0.1 * wobble, 0.16 * y, z);
        // Dust lies bright in the lee and the lowlands; where the wind scours, dark sand and rock show.
        swept = 0.42 + 0.9 * patch + 0.5 * streak + 0.35 * coarse + 0.5 * speckle;
        lay(out, UNIT.soil, swept);
        // Dust lies over most of it.
        layOver(out, UNIT['pale-crust'], paleTone(highlands, basin.height), 0.45 * paler);
        const bare =
          1.1 * fine + 0.5 * place.high - 0.25 + 0.5 * coarse + 0.5 * kind + 0.35 * crater.crest;
        layOver(out, UNIT['bare-rock'], 0.4 + 0.6 * mottle + 0.4 * kind, coverOf(bare - 0.34, 0.2));
      } else {
        lay(out, UNIT.regolith, highlands);
        layOver(out, UNIT['pale-crust'], paleTone(highlands, basin.height), paler);
      }

      let newest = 0;
      if (covered > 0) {
        // Flow on flow, each of its own rock and lapping over the last, in provinces.
        const own = (rock: number) =>
          titanium
            ? 0.34 + 0.6 * smoothstep(-0.07, 0.07, titaniumLevel + patch)
            : rock + 0.5 * kind + 0.3 * patch;
        // Where what is strewn or blown over lava settles: in the lee and the lowlands, or anywhere, in patches.
        const settles = swept === null ? 1 + 1.6 * mottle : smoothstep(...SWEPT, swept);
        if (plainCover > 0) {
          if (world.volcanic) {
            const years = lavaAge + Math.max(0, groundAge - lavaAge) * sheet.age ** 0.7;
            const look = lookAt(years);
            layFlows(out, own(ironed) + LAPS * sheet.tone, look, settles, speckle, plainCover);
          } else {
            // An old flow is dulled towards the ground it lies on, whose dust and rubble are strewn over it in patches.
            const dull = DULLED * (old - 0.62) + STREWN * old * mottle;
            layOver(out, UNIT.lava, own(ironed) + speckle + LAPS * sheet.tone - dull, plainCover);
          }
        }
        if (flowCover > 0) {
          layFlows(out, own(ironed) + eruption.rock, eruption, settles, speckle, flowCover);
          if (eruption.flow < 1) newest = eruption.recent;
        }
      }

      // What lies on lava is thin: it is lava still, by the share the facts give it.
      const most = lava ? 0.49 : 1;

      // Lava that came up since the seas went has buried their bed.
      if (dried && (covered < 1 || lavaAge > dried.age)) {
        const under = bedLevel - before;
        const bed = coverOf(under, bedMargin);
        // Its ledges lie one above the other round the shore, paler and darker by turns.
        let ledge = 0;
        if (under > 0)
          for (const s of stands) ledge += Math.exp(-(((before - s) / (0.022 * scale)) ** 2));
        const stain = 1 - shows + 0.35 * ledge + 0.5 * speckle + 0.4 * patch;
        // Old and worn, it is only patches.
        const kept = bed * smoothstep(-0.5, -0.1, shows - 0.75 + 1.2 * patch + 0.6 * mottle);
        layOver(out, UNIT['sea-bed'], stain, Math.min(most, Math.max(0.5 * bed, kept)));
        saltAt!({ ground: before, patch, mottle, streak }, salt);
        layOver(out, UNIT.salt, salt.mix, Math.min(most, salt.cover));
      }

      if (lag > 0) {
        // What the ice held in it is left where it lay deepest, blown off the heights; and on lava as old as that.
        const lies = 1.3 * patch - 0.6 * coarse + 0.6 * mottle + 0.4 * fine - 0.5 * crater.fresh;
        layOver(
          out,
          UNIT['dark-dust'],
          0.05 + 0.5 * mottle + 0.3 * patch,
          Math.min(
            most,
            lag * smoothstep(-0.55, 0.45, lies) * (lava ? 0.5 * old * (1 - newest) : 1),
          ),
        );
      }

      if (dunes > 0) {
        const within = duneLevel - duneOrder(place.elevation, sandAt(x, y, z), patch);
        // Ridges side by side along the wind, too fine to see but as a grain.
        if (within > -0.05)
          layOver(
            out,
            UNIT.dunes,
            0.25 + 0.6 * (cratering?.lavaCover ?? 0) + 0.7 * mottle,
            Math.min(most, coverOf(within, 0.05)),
          );
      }

      if (rift.much > 0.05 && !lava) {
        // Fresh rock in the walls that the faults have cut, here and there.
        const cut =
          rift.much * Math.exp(-((rift.off / 0.45) ** 2)) * (0.3 + 1.6 * fine + 0.6 * rift.fault);
        layOver(out, UNIT['bare-rock'], 0.6 + 0.8 * mottle, Math.min(0.7, cut));
      }

      const ash = eruption.ash;
      if (ash > 0.03) {
        // Thinner, it only darkens; and new lava has run over it since.
        const lies = ash * (newest > 0.9 && lava ? 0.35 : 1);
        layOver(
          out,
          UNIT.ash,
          0.35 + 0.7 * ash + speckle,
          Math.min(most, coverOf(lies - 0.42, 0.42)),
        );
      }

      if (sulfur > 0) {
        // Yellow plains and pale frost, orange to brown-red near the vents and where it lies old; none where lava is
        // still warm.
        // What a vent threw lies under the flows that ran from it after.
        const ring = eruption.ring * (1 - flowCover);
        const lies =
          sulfur +
          0.9 * patch +
          0.25 * mottle +
          0.5 * ring -
          0.75 * newest * (lava ? 1 : 0) -
          0.45 * ash;
        const cold = smoothstep(150, 100, world.temperature);
        const red =
          0.36 -
          0.25 * cold +
          0.7 * ring +
          0.75 * kind +
          0.5 * mottle +
          0.25 * smoothstep(0.75, 1, Math.abs(z));
        layOver(out, UNIT.sulfur, red, coverOf(lies - 0.45, 0.3));
      }

      if (seas > 0) {
        const wet = coverOf(seaLevel - place.elevation, 1e-4);
        if (wet >= 0.5) {
          out.elevation = seaLevel;
          layOver(out, UNIT.water, 0.93, wet);
        } else {
          shoreSalt((place.elevation - seaLevel) / scale, patch, mottle, salt);
          layOver(out, UNIT.salt, salt.mix, Math.min(most, salt.cover));
        }
      }

      const fresh = lava
        ? both(crater.freshAbove, crater.bareAbove)
        : both(Math.max(crater.fresh, basin.fresh), Math.max(crater.bare, basin.bare));
      // Lava froze as solid rock. What little soil it has was made grain by grain, each darkened as it came, so but for what
      // craters throw out it is never bright for being new.
      out.wear = clamp((lava ? 1 : wear) * (1 - fresh));

      if (eruption.open > 0) {
        layOver(out, UNIT.melt, 0.5, eruption.open);
        if (out.unit === UNIT.melt || out.other === UNIT.melt) out.melt = eruption.heat;
      }
      if (coats) {
        const newer = Math.max(lava ? crater.freshAbove : crater.fresh, newest * covered);
        coats(out, x, y, z, { crest: crater.crest, lean: crater.lean, fresh: clamp(newer) });
      }
      layOver(out, UNIT['water-ice'], 0.12, iced(x, y, z, patch, fine));
      if (frost) {
        const within = frostLevel - warmth(x, y, z, patch, fine);
        layOver(out, UNIT['volatile-ice'], 0.15 + 0.5 * mottle, 0.95 * coverOf(within, 0.03));
      }
    },
  };
};
