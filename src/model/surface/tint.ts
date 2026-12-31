/**
 * A world's mean colour, near enough, from its facts alone (S16d-24 in planning/sprint-16d.md): what its
 * sphere wears until its first map comes, so that it doesn't change shade then. No ground is made: each kind of
 * ground is given the share of the world the facts say, and the colour it has on the mean.
 */

import { runawayOf, veilOn } from './coatings';
import { oldestGround, wornBy } from './craters';
import { frozenWater } from './frozen';
import type { SurfaceInput } from './input';
import { shellOf } from './kinds/freshIce';
import { dirtOf } from './kinds/ice';
import { bandsOf, cloudsOf, giantFacts } from './kinds/giantFacts';
import { openAt } from './kinds/molten';
import { dunesOf, isWindy, lavaTone, paleCrustOf, sulfurOf } from './kinds/rocky';
import { bedShows } from './kinds/salt';
import { greenOf, nightIceFrom } from './kinds/wet';
import { landOf, seaShare } from './kinds/wetGround';
import { familyOf } from './layers';
import { makeupOf } from './makeup';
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
  const ramps = rampsOf(makeupOf(input));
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

/** Dry rock of every kind, as `kinds/rocky.ts` lays it, one thing on another. */
function dryRock(input: SurfaceInput, cover: Cover): void {
  const { world, deposits } = input;
  // Ground that froze as rock is never bright for being new, nor is lava (`kinds/rocky.ts`).
  const young = world.traits.includes('overturned')
    ? 0
    : 1 - wornBy(world.cratering?.density ?? 0, oldestGround(input));
  const rich = (setting: string) =>
    deposits.find(
      (d) => d.setting === setting && d.material === 'light-metal-ore' && d.grade === 'rich',
    )?.rarity;
  const pale = paleCrustOf(input);
  const highlands = pale === 0 ? 0.55 : 0.68;
  const windy = isWindy(world);
  if (windy) {
    cover('soil', 1, 0.42);
    cover('pale-crust', 0.45 * pale, 0.25);
    cover('bare-rock', 0.2, 0.4);
  } else {
    cover('regolith', 1, highlands, young);
    cover('pale-crust', pale, 0.25, young);
  }

  const titanium = rich('lava-plains');
  const lava = world.ice.global ? 0 : (world.cratering?.lavaCover ?? 0);
  cover('lava', lava, titanium === undefined ? lavaTone(input) : 0.34 + 0.6 * titanium);

  if (world.traits.includes('ice-stripped')) cover('dark-dust', 0.27 * (1 - lava), 0.05);
  else if (world.traits.includes('thawed')) cover('dark-dust', 0.17 * (1 - lava), 0.05);

  // What lies on lava holds less than half of it.
  const { dried } = world;
  if (dried) cover('sea-bed', Math.max(0, dried.cover - lava) * 0.8, 1 - bedShows(dried.age));
  const dunes = dunesOf(input);
  if (dunes > 0) cover('dunes', dunes * (1 - 0.5 * lava), 0.25 + 0.6 * lava);
  const sulfur = sulfurOf(input);
  if (sulfur > 0)
    cover('sulfur', Math.max(0, Math.min(1, (sulfur - 0.15) / 0.6)) * (1 - 0.5 * lava), 0.45);
  const seas = world.water && world.ocean !== 'none' ? world.water.cover : 0;
  cover('water', seas, 0.93);

  coated(input, cover);

  const ice = frozenWater(input);
  if (ice?.kind === 'everywhere') cover('water-ice', 1, 0.12);
  else if (ice && ice.kind !== 'polar-craters') cover('water-ice', world.water?.cover ?? 0, 0.12);
}

/** Methane's tholins, and nitrogen's or carbon dioxide's frost, as `kinds/frosts.ts` lays them. */
function frosted({ deposits }: SurfaceInput, cover: Cover, darker: number): void {
  const frozen = (material: string) =>
    deposits.find((d) => d.setting === 'surface-ice' && d.material === material);
  const carbon = frozen('carbon-dioxide');
  const methane = frozen('methane');
  if (methane) {
    const much = 0.4 + 0.3 * Math.log10(methane.concentration / 0.001);
    // Thinnest at its margins, and there are more of them the less it covers.
    const thick = 0.5 + 0.5 * methane.rarity;
    cover('tholin', methane.rarity, thick * Math.max(0.25, Math.min(1, much)));
  }
  const frost = frozen('nitrogen') ?? (carbon && carbon.concentration >= 0.5 ? carbon : undefined);
  if (frost) cover('volatile-ice', frost.rarity, 0.5 * (1 - frost.concentration) + darker);
}

/** …and a locked moon's coats (`coatings.ts`). */
function coated(input: SurfaceInput, cover: Cover): void {
  const {
    world: { traits, surface },
    frame,
  } = input;
  if (frame.leading === undefined) return;
  const icy = surface === 'icy' || surface === 'cratered-ice';
  if (!icy) {
    if (traits.includes('dark-leading')) cover('dark-dust', 0.15, 0.3);
    return;
  }
  if (traits.includes('dark-trailing')) cover('brine-ice', 0.1, 0.9);
  if (traits.includes('dark-leading')) {
    const runaway = runawayOf(input);
    cover(
      'dark-dust',
      0.34 * runaway + 0.45 * veilOn(dirtOf(input)) * (1 - runaway),
      0.2 + 0.42 * runaway,
    );
  }
}

const MEANS: Record<
  NonNullable<ReturnType<typeof familyOf>>,
  (i: SurfaceInput, c: Cover) => void
> = {
  'old-ice': (input, cover) => {
    const { world, deposits } = input;
    const carbon = deposits.find(
      (d) => d.setting === 'surface-ice' && d.material === 'carbon-dioxide',
    );
    const dirt = dirtOf(input) - 0.35 * (carbon?.concentration ?? 0);
    cover('water-ice', 1, dirt, 1 - wornBy(world.cratering?.density ?? 0, world.surfaceAge));
    frosted(input, cover, 0.3 * dirt);
    coated(input, cover);
  },

  'fresh-ice': (input, cover) => {
    const { world } = input;
    if (world.water) {
      cover('new-ice', 1, 0.17);
      cover('water-ice', 0.6 * wornBy(world.cratering?.density ?? 0, world.surfaceAge), 0.35);
      frosted(input, cover, 0);
      return;
    }
    const { salt, left, dirt, worked } = shellOf(input);
    const stain = 0.13 + 0.12 * worked;
    if (salt > 0.3) cover('brine-ice', 1, 1.15 * salt * stain);
    else {
      cover('new-ice', 1, 0.14);
      cover('brine-ice', 0.9 * salt * stain, 0.75);
    }
    cover('water-ice', 0.75 * left, dirt + 0.14);
    frosted(input, cover, 0);
    coated(input, cover);
  },

  'cratered-rock': dryRock,
  volcanic: dryRock,
  desert: dryRock,

  molten: (input, cover) => {
    cover('crust', 1, 0.55);
    cover('melt', openAt(input.world.temperature), 0.5);
  },

  wet: (input, cover) => {
    const { world } = input;
    const sea = seaShare(input);
    const { dryness, newness } = landOf(input);
    const wetness = 1 - dryness;
    cover('soil', 1, 0.15 + 0.5 * wetness);
    cover('dunes', 0.35 * smoothstep(0.35, 0.75, dryness), 0.05);
    cover('bare-rock', 0.15, 0.6);
    const lava = world.cratering?.lavaCover ?? 0;
    cover('lava', lava, 0.5 + 0.3 * newness - 0.3 * (dryness - 0.6));
    const grown = greenOf(input) * smoothstep(0.1, 0.75, wetness) * (1 - 0.8 * lava);
    cover('plants', world.temperature > 262 ? 0.8 * grown : 0, 0.5);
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

  hycean: (_input, cover) => cover('cloud-tops', 1, 0.57),
};
