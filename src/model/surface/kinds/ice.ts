/**
 * Old ice: a Callisto, a Rhea, an Umbriel (sprint 16d's step 3). Ground battered to its age, with basins
 * that have sunk to pale scars where they are wide for the world's gravity (S16d-7). What tells two of
 * them apart is what is in the ice: how much rock (density, and whether it ever separated), frozen
 * nitrogen and carbon dioxide, methane that sunlight has turned to red tholins, and, where it is warm
 * enough, ice that has moved from the dark hollows to the bright crests.
 */

import { createRng, fork } from '../../../foundation/math/rng';
import type { WorldFacts } from '../../system/body';
import {
  CRATER_CAP,
  craterField,
  createStamp,
  drawCraters,
  stampCraters,
  cellOf,
  wornBy,
} from '../craters';
import type { SurfaceInput } from '../input';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { baseRelief } from '../relief';
import { climateOf } from '../climate';
import { smoothstep } from '../sphere';
import { UNIT } from '../units';
import { basinCraters, coverOf, lay, layOver, leastCrater, levelFor, type Prepare } from './ground';

/** km from the coarse relief's middle to about its ends, at Callisto's gravity: ice holds up little. */
const CALLISTO_RELIEF = 2.5;
const CALLISTO_GRAVITY = 1.24;
const MOST_RELIEF = 0.012;

/** kg/m³: ice, and the rock in it, for the share of rock by mass. */
const ICE_DENSITY = 930;
const ROCK_DENSITY = 3300;

/** The share of a body's mass that is rock, by its density: 0 for ice alone, 1 for rock alone. */
export const rockShare = (density: number): number =>
  Math.max(0, Math.min(1, (1 / ICE_DENSITY - 1 / density) / (1 / ICE_DENSITY - 1 / ROCK_DENSITY)));

/**
 * How much dark rock and dust lies in the top of the ice, 0 to 1, before place and weather. A body that
 * separated has clean ice outside, dirtied only by what fell on it; one that never did shows the
 * mixture it formed from. The values are set by where Rhea (clean), Ganymede's dark ground and Callisto
 * fall, by eye; the order between them is the physics.
 */
export function dirtOf({ world, density }: Pick<SurfaceInput, 'world' | 'density'>): number {
  // Years of falling dust, to about the Solar System's age.
  const gathered = 0.16 * Math.min(1, world.surfaceAge / 4.5e9);
  // A sheet over a rocky world: frozen seas, with no rock from within.
  if (world.water) return 0.14 + gathered;
  const has = (t: WorldFacts['traits'][number]) => world.traits.includes(t);
  const apart = has('layered') ? 0.04 : has('unlayered') ? 0.55 : 0.27;
  return Math.min(0.85, apart + gathered + 0.45 * (rockShare(density) - 0.35));
}

/**
 * K, the world's mean: from about here warm noons drive ice off the dark ground onto bright crests, which
 * grow brighter as the hollows darken (Moore et al. 1999 on Callisto, 134 K here; read about in later
 * papers, not itself), and well under it the ice stays put. The two ends are judged from Callisto,
 * where it has run its course, and Saturn's moons at 80 to 100 K, where it hardly has.
 */
const ICE_MOVES = [95, 130] as const;

/**
 * How far either side of its edge red tholin thins out, in units of the field that places it: it falls from the
 * air or is made in the frost where it lies, so nothing cuts it off, and frost comes and goes over its margins.
 */
const RED_MARGIN = 0.07;
/**
 * Nitrogen and carbon dioxide ice flow, slowly, and lie level: a smooth margin against the higher ground, with
 * a thin feather of frost past it.
 */
const FROST_MARGIN = 0.02;

export const oldIce: Prepare = (input, features, width) => {
  const { world, radius, gravity, deposits } = input;
  const relief = baseRelief(input);
  const detail = relief.detail(width);
  const root = createRng(world.seed);
  const bend = createNoise(fork(root, 'outlines'));
  const crust = createNoise(fork(root, 'crust'));
  const red = createNoise(fork(root, 'tholin'));
  const wobbleAt = octavesOf(bend, 5, 3);
  const crustAt = octavesOf(crust, 1.5, Math.min(6, octavesFor(1.5, width)), 0.62);
  const redAt = octavesOf(red, 1.1, 3, 0.55);

  const basins = craterField(input, basinCraters(features));
  const craters = craterField(input, drawCraters(input, leastCrater(input, width), 0));
  const basin = createStamp();
  const crater = createStamp();

  const frozen = (material: string) =>
    deposits.find((d) => d.setting === 'surface-ice' && d.material === material);
  // The frost that lies over the ice: nitrogen, or carbon dioxide that fell from the air. A
  // deposit's rarity is the share of the ground that holds it.
  const nitrogen = frozen('nitrogen');
  const carbon = frozen('carbon-dioxide');
  const frost = nitrogen ?? (carbon && carbon.concentration >= 0.5 ? carbon : undefined);
  const poolOrder = (x: number, y: number, z: number, wobble: number, flood: number) =>
    relief.coarse(x, y, z) + 0.12 * wobble - (flood > 0 ? 0.3 * (flood - 1) : 0);
  const frostLevel = levelFor(frost?.rarity ?? 0, (x, y, z) => {
    const cell = cellOf(Math.asin(z), Math.atan2(y, x));
    const wobble = wobbleAt(x, y, z);
    stampCraters(basins, cell, x, y, z, Infinity, wobble, basin);
    return poolOrder(x, y, z, wobble, basin.flood);
  });
  const methane = frozen('methane');
  // It gathers in low ground more than on the heights.
  const redOrder = (x: number, y: number, z: number) =>
    redAt(x, y, z) + 0.4 * relief.hills(x, y, z);
  const redLevel = levelFor(methane?.rarity ?? 0, redOrder);
  /** From a trace (0.1%) to a tenth of the ice: how much there is to redden. */
  const redness = methane
    ? Math.max(0.25, Math.min(1, 0.4 + 0.3 * Math.log10(methane.concentration / 0.001)))
    : 0;

  const scale = Math.min((CALLISTO_RELIEF * CALLISTO_GRAVITY) / gravity, MOST_RELIEF * radius);
  const battered = Math.min(1, ((world.cratering?.density ?? 0) / CRATER_CAP) ** 0.25);
  const wear = wornBy(world.cratering?.density ?? 0, world.surfaceAge);
  const dirt = dirtOf(input) - 0.35 * (carbon?.concentration ?? 0);
  const climate = climateOf(input);
  // New ground is hummocks and ridges; craters wear it to rubble. Only where little has worn it.
  const ridged = createNoise(fork(root, 'ridges'));
  const lineAt = octavesOf(ridged, 4, 2, 0.45);
  const hummocksAt = octavesOf(ridged, 18, Math.min(3, octavesFor(18, width)), 0.7);
  const ridges = Math.max(0, 1 - 1.3 * battered);
  const moved = smoothstep(ICE_MOVES[0], ICE_MOVES[1], world.temperature);

  return {
    at(cell, x, y, z, out) {
      const wobble = wobbleAt(x, y, z);
      const coarse = relief.coarse(x, y, z);
      const fine = detail(x, y, z);
      const kind = crustAt(x, y, z);
      stampCraters(basins, cell, x, y, z, Infinity, wobble, basin);
      stampCraters(craters, cell, x, y, z, basin.renewed, 0.6 * wobble, crater, basin.partly);
      out.elevation = scale * (coarse + fine) + basin.height + crater.height;
      let ridge = 0;
      if (ridges > 0) {
        // Narrow ridges along the lines where a field is zero, strong here and lost there.
        const line = Math.abs(lineAt(x, y, z)) + 0.01;
        ridge = Math.max(0, 1 - line / 0.05) * smoothstep(-0.15, 0.25, kind);
        out.elevation += scale * ridges * (0.45 * ridge + 0.5 * hummocksAt(x, y, z));
      }

      const crest = crater.crest + 0.5 * basin.crest;
      const fresh = Math.max(crater.fresh, basin.fresh);
      const pale = basin.pale;
      let mix = dirt + 0.45 * kind;
      // Moved ice: dark hollows, bright crests.
      // They gather most on slopes that face the pole.
      const cold = 0.6 - 0.5 * crater.lean;
      mix += moved * (0.12 - 0.55 * Math.max(0, crest) * cold - 0.8 * fine - 0.35 * coarse);
      // …and to the cold poles (or a tilted world's equator), as Ganymede's frosted caps.
      if (moved > 0) {
        const colder = 1 - climate.at(x, y, z) / world.temperature;
        mix -= 0.32 * moved * smoothstep(0.02, 0.35, colder + 0.35 * kind);
      }
      mix -= (1 - moved) * 0.1 * crest + 0.2 * ridges * ridge;
      mix *= (1 - 0.8 * pale) * (1 - 0.6 * fresh);

      lay(out, UNIT['water-ice'], mix);
      out.wear = Math.max(0, wear * (1 - Math.max(fresh, 0.5 * pale, 0)));
      if (methane) {
        // Craters dig through it to clean ice.
        const over = redLevel - redOrder(x, y, z);
        const red =
          (redness + 0.3 * kind) * (1 - 0.6 * Math.max(fresh, pale, 0)) * coverOf(over, 0.25);
        layOver(out, UNIT.tholin, red, coverOf(over, RED_MARGIN));
      }
      if (frost) {
        const pooled = frostLevel - poolOrder(x, y, z, wobble, basin.flood);
        layOver(
          out,
          UNIT['volatile-ice'],
          0.5 * (1 - frost.concentration) + 0.3 * dirt + 0.5 * kind - 0.12 * ridges * ridge,
          coverOf(pooled, FROST_MARGIN),
        );
      }
    },
  };
};
