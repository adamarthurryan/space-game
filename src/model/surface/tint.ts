/**
 * A world's mean colour, near enough, from its facts alone (S16d-24 in planning/sprint-16d.md): what its
 * sphere wears until its first map comes, so that it doesn't change shade then. No ground is made: each kind of
 * ground is given the share of the world the facts say, and the colour it has on the mean.
 */

import { oldestGround, wornBy } from './craters';
import { frozenWater } from './frozen';
import type { SurfaceInput } from './input';
import { dirtOf } from './kinds/ice';
import { bandsOf, cloudsOf, giantFacts } from './kinds/giantFacts';
import { landOf, nightIceFrom } from './kinds/wet';
import { seaShare } from './kinds/wetGround';
import { familyOf } from './layers';
import { rampAt, rampsOf, type Rgb } from './paint';
import { srgbByte, type Reflectance } from './palette';
import { smoothstep } from './sphere';
import { UNIT, type SurfaceUnit } from './units';

/** Lays one more kind of ground over a share of what is there, as the kinds of world do. */
type Cover = (unit: SurfaceUnit, share: number, mix: number, young?: number) => void;

/** The mean colour of a world's own map; null for a kind that isn't drawn. */
export function meanTint(input: SurfaceInput): Rgb | null {
  const family = familyOf(input.world);
  if (!family) return null;
  const ramps = rampsOf(input);
  let sum: Reflectance = [0, 0, 0];
  const cover: Cover = (unit, share, mix, young = 0) => {
    const ramp = ramps[UNIT[unit]]!;
    const colour = rampAt(ramp, Math.max(0, Math.min(1, mix)));
    const much = share * (1 + ramp.fresh * young);
    sum = sum.map((c, p) => c * (1 - share) + much * colour[p]!) as never;
  };
  MEANS[family](input, cover);
  return sum.map((c) => Math.round(srgbByte(c))) as never;
}

const MEANS: Record<
  NonNullable<ReturnType<typeof familyOf>>,
  (i: SurfaceInput, c: Cover) => void
> = {
  'old-ice': (input, cover) => {
    const { world, deposits } = input;
    const frozen = (material: string) =>
      deposits.find((d) => d.setting === 'surface-ice' && d.material === material);
    const carbon = frozen('carbon-dioxide');
    const dirt = dirtOf(input) - 0.35 * (carbon?.concentration ?? 0);
    cover('water-ice', 1, dirt, 1 - wornBy(world.cratering?.density ?? 0, world.surfaceAge));
    const methane = frozen('methane');
    if (methane) {
      const much = 0.4 + 0.3 * Math.log10(methane.concentration / 0.001);
      // Thinnest at its margins, and there are more of them the less it covers.
      const thick = 0.5 + 0.5 * methane.rarity;
      cover('tholin', methane.rarity, thick * Math.max(0.25, Math.min(1, much)));
    }
    const frost =
      frozen('nitrogen') ?? (carbon && carbon.concentration >= 0.5 ? carbon : undefined);
    if (frost) cover('volatile-ice', frost.rarity, 0.5 * (1 - frost.concentration) + 0.3 * dirt);
  },

  'cratered-rock': (input, cover) => {
    const { world, deposits } = input;
    const oldest = oldestGround(input);
    const density = world.cratering?.density ?? 0;
    const young = 1 - wornBy(density, oldest);
    const rich = (setting: string) =>
      deposits.find(
        (d) => d.setting === setting && d.material === 'light-metal-ore' && d.grade === 'rich',
      )?.rarity;
    const pale = rich('crust');
    cover('regolith', 1, pale === undefined ? 0.4 : 0.6 - 0.5 * pale, young);
    const titanium = rich('lava-plains');
    const lava = world.ice.global ? 0 : (world.cratering?.lavaCover ?? 0);
    cover('lava', lava, titanium === undefined ? 0.35 : 0.25 + 0.65 * titanium, young);
    const ice = frozenWater(input);
    if (ice?.kind === 'everywhere') cover('water-ice', 1, 0.12);
    else if (ice && ice.kind !== 'polar-craters') cover('water-ice', world.water!.cover, 0.12);
  },

  wet: (input, cover) => {
    const { world } = input;
    const sea = seaShare(input);
    const { dryness, newness } = landOf(input);
    cover('soil', 1, 1 - dryness);
    cover('lava', world.cratering?.lavaCover ?? 0, 0.5 + 0.3 * newness - 0.3 * (dryness - 0.6));
    cover('water', sea, 0.92);
    const night = nightIceFrom(input);
    const edge = world.ice.capEdge;
    const iced =
      edge !== undefined
        ? 1 - Math.sin((edge * Math.PI) / 180)
        : night !== null
          ? (1 + night) / 2
          : 0;
    cover('sea-ice', iced * sea, 0.2);
    cover('water-ice', iced * (1 - sea), 0.05);
  },

  giant: (input, cover) => {
    const facts = giantFacts(input);
    let tone = 0;
    for (const b of bandsOf(input, facts))
      tone += (b.tone * (Math.sin(b.to) - Math.sin(b.from))) / 2;
    const { usual, shows, hood, hoodTone, hoodShows } = cloudsOf(input, facts);
    tone += hoodShows * (1 - Math.sin(hood)) * (hoodTone - tone);
    const mix = tone * (1 - 0.45 * facts.daily) + 0.39 * facts.daily;
    cover('cloud-tops', 1, usual + (mix - 0.42) * shows);
    // The hot side, where it shines.
    const shine = facts.daily * smoothstep(1250, 1900, facts.balance);
    if (shine > 0) cover('glowing-gas', 0.45 * shine, 0.6);
  },
};
