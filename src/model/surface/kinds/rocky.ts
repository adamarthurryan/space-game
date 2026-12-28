/**
 * Old, airless, cratered rock: a Moon, a Mercury (sprint 16d's step 3). Highlands battered to their age, lava
 * plains in the low ground and the flooded basins over exactly `lavaCover` of it, and ice where
 * `frozenWater` puts it.
 */

import { createRng, fork } from '../../../foundation/math/rng';
import {
  cellOf,
  craterField,
  createStamp,
  drawCraters,
  oldestGround,
  stampCraters,
  wornBy,
  renew,
} from '../craters';
import { frozenWater } from '../frozen';
import type { SurfaceInput } from '../input';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { baseRelief } from '../relief';
import { smoothstep } from '../sphere';
import { UNIT } from '../units';
import {
  basinCraters,
  clamp,
  coverOf,
  lay,
  layOver,
  leastCrater,
  levelFor,
  type Prepare,
} from './ground';

/**
 * km from the coarse relief's middle to about its ends, at the Moon's gravity: its highlands and lowlands
 * lie within some ±4 km but for the largest basins. Rock holds up relief that goes as 1 / gravity.
 */
const MOON_RELIEF = 6;
const MOON_GRAVITY = 1.62;
/** No more than this share of the radius: small worlds are lumpy, but these are round. */
const MOST_RELIEF = 0.012;

/** Craters ≥ 1 km per km² per year of the steady rain (as `craters.ts`). */
const STEADY_RAIN = 8.38e-13;

/**
 * How wide lava's margin is, either side of its edge, in the units its order goes by: a narrow one, as a flow
 * ends in a step, but impacts have since mixed the ground on either side over a few km.
 */
const LAVA_MARGIN = 0.006;

/** Rad, the latitude past which a crater's floor may never see the sun, on a world with `ice.polar`. */
const SHADOWED = (78 * Math.PI) / 180;

const oreOf = (input: SurfaceInput, setting: string, material: string) =>
  input.deposits.find(
    (d) => d.setting === setting && d.material === material && d.grade === 'rich',
  );

export const crateredRock: Prepare = (input, features, width) => {
  const { world, radius, gravity } = input;
  const relief = baseRelief(input);
  const detail = relief.detail(width);
  const root = createRng(world.seed);
  const bend = createNoise(fork(root, 'outlines'));
  const crust = createNoise(fork(root, 'crust'));
  const wobbleAt = octavesOf(bend, 5, 3);
  const crustAt = octavesOf(crust, 1.3, 3, 0.6);
  const mottle = createNoise(fork(root, 'mottle'));
  const mottleAt = octavesOf(mottle, 9, Math.min(4, octavesFor(9, width)), 0.7);

  const cover = world.ice.global ? 0 : (world.cratering?.lavaCover ?? 0);
  const basins = craterField(input, basinCraters(features));
  const craters = craterField(input, drawCraters(input, leastCrater(input, width), cover));
  const basin = createStamp();
  const crater = createStamp();

  // Lava fills the flooded basins from the middle out, then the low ground; dry basins last of all.
  const lavaOrder = (x: number, y: number, z: number, wobble: number, flood: number) =>
    flood === 0 ? relief.coarse(x, y, z) + 0.35 * wobble : 10 * flood;
  const lavaLevel = levelFor(cover, (x, y, z) => {
    const cell = cellOf(Math.asin(z), Math.atan2(y, x));
    const wobble = wobbleAt(x, y, z);
    stampCraters(basins, cell, x, y, z, Infinity, wobble, basin);
    return lavaOrder(x, y, z, wobble, basin.flood);
  });
  const oldest = oldestGround(input);
  const lavaSpan = 0.5 * (oldest - world.surfaceAge);

  // Pale, aluminium-rich highlands over the share that holds their ore; dark titanium lava likewise.
  const highland = oreOf(input, 'crust', 'light-metal-ore');
  const highlandLevel = levelFor(highland?.rarity ?? 0, crustAt);
  const titanium = oreOf(input, 'lava-plains', 'light-metal-ore');
  const titaniumLevel = levelFor(titanium?.rarity ?? 0, (x, y, z) => -crustAt(x, y, z));

  const scale = Math.min((MOON_RELIEF * MOON_GRAVITY) / gravity, MOST_RELIEF * radius);
  const wear = wornBy(world.cratering?.density ?? 0, oldest);

  const ice = frozenWater(input);
  const facing = input.frame.facing ?? 0;
  const nightX = -Math.cos(facing);
  const nightY = -Math.sin(facing);
  /** The share of the polar craters that hold ice, by the deposit's own. */
  const shadowed = input.deposits.find((d) => d.setting === 'polar')?.rarity ?? 0.5;
  /** The ice's edge wanders by this share of its own distance from its middle, and thins over that much. */
  const ragged = 0.3;
  const thins = 0.16;
  /** How much of the ground ice covers, 0 to 1. */
  const iced = (x: number, y: number, z: number, wobble: number, fine: number): number => {
    if (!ice) return 0;
    const bent = 1 + ragged * 2 * wobble + 0.3 * fine;
    const within = (from: number, edge: number) => coverOf(edge * bent - from, thins * edge);
    switch (ice.kind) {
      case 'everywhere':
        return 1;
      case 'caps':
        return within(1 - Math.abs(z), 1 - Math.sin(ice.edge));
      case 'belt':
        return within(Math.abs(z), Math.sin(ice.edge));
      case 'night-side':
        return within(1 - (x * nightX + y * nightY), 1 - Math.cos(ice.radius));
      case 'polar-craters': {
        const at = Math.abs(crater.centre);
        // Each crater wholly or not at all: by the digits of its own latitude.
        return at > Math.sin(SHADOWED) && crater.crest < -0.6 && (at * 1e5) % 1 < shadowed ? 1 : 0;
      }
    }
  };

  return {
    at(cell, x, y, z, out) {
      const wobble = wobbleAt(x, y, z);
      const coarse = relief.coarse(x, y, z);
      const fine = detail(x, y, z);
      const kind = crustAt(x, y, z);
      stampCraters(basins, cell, x, y, z, Infinity, wobble, basin);
      const order = basin.flood === 0 ? coarse + 0.35 * wobble : 10 * basin.flood;
      const covered = coverOf(lavaLevel - order, LAVA_MARGIN);
      const lava = covered >= 0.5;
      /** How far it has filled the ground: at a basin's edge it only laps against the rim. */
      const filled = covered * basin.shore;
      let { renewed } = basin;
      if (covered > 0) {
        // Province by province, some long before the last of it.
        const age = world.surfaceAge + lavaSpan * smoothstep(-0.3, 0.3, kind);
        renew(basin.partly, age, 1 - filled, 0.1 * lavaSpan);
        if (lava && age < renewed) renewed = age;
      }
      stampCraters(craters, cell, x, y, z, basin.renewed, 0.6 * wobble, crater, basin.partly);

      const speckle = 0.3 * mottleAt(x, y, z);
      const highlands = highland
        ? 0.6 - 0.5 * smoothstep(-0.1, 0.1, highlandLevel - kind)
        : 0.4 + 0.7 * kind;
      lay(out, UNIT.regolith, highlands + speckle);
      if (covered > 0) {
        const plains = titanium
          ? 0.25 + 0.65 * smoothstep(-0.09, 0.09, titaniumLevel + kind)
          : 0.35 + 1.1 * kind;
        layOver(out, UNIT.lava, plains + speckle, covered);
      }
      // Lava lies lower and smoother, and half fills a basin.
      const lost = scale * (0.12 + 0.88 * fine) + 0.4 * basin.height;
      out.elevation = scale * (coarse + fine) + basin.height + crater.height - filled * lost;
      const ground = lava ? Math.min(wear, wornBy(STEADY_RAIN * renewed, renewed)) : wear;
      const fresh = Math.max(crater.fresh, lava ? 0 : basin.fresh);
      out.wear = clamp(ground * (1 - fresh));
      layOver(out, UNIT['water-ice'], 0.12, iced(x, y, z, wobble, fine));
    },
  };
};
