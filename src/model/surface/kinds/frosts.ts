/**
 * What lies over water ice where it is cold: nitrogen and carbon dioxide frost, and the red tholins that sunlight makes of
 * methane (sprint 16d's steps 3 and 8). Each covers the share of the ground its deposit says.
 */

import { fork, type Rng } from '../../../foundation/math/rng';
import { cellOf, createStamp, stampCraters, type CraterField } from '../craters';
import type { SurfaceInput } from '../input';
import { createNoise, octavesOf, type Field } from '../noise';
import type { Relief } from '../relief';
import { smoothstep } from '../sphere';
import { UNIT } from '../units';
import { coverOf, layOver, levelFor, type Place } from './ground';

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
/**
 * …where it is deep enough to flow: in a basin. Over the rest it is a frost that the seasons lay and take away, and thins out over
 * a wide margin. There it goes by the lesser ground as well: it lasts in hollows and on slopes turned from the sun, and the
 * crests and warmer slopes stand out of it first, as on Pluto (Bertrand et al. 2018 for the hollows; quoted from memory; how much
 * each counts is judged).
 */
const THIN_MARGIN = 0.1;
const HOLLOWS = 1.6;
const SHADE = 0.07;
/** The size of map whose lesser ground the frost's level goes by, on every map. */
const LEVEL_WIDTH = 512;

/** What a place is like, for the frost on it. */
export interface FrostPlace {
  wobble: number;
  /** The ice's own provinces, about −0.6 to 0.6. */
  kind: number;
  /** From the basins there (`Stamp.flood`). */
  flood: number;
  /** 0 as the ground is to 1 where craters have dug to clean ice. */
  dug: number;
  /** How much darker than usual the ground under it is, where it is new enough to show through. */
  under?: number;
  /** How far cracks newer than the frost have broken it open there, 0 to 1. */
  torn?: number;
  /** The lesser ground's height there (`Relief.detail`), and how far its slope turns to the sun, −1 to 1. */
  fine: number;
  lean?: number;
  /** `frayed` there, where it is given; and `pooled` there, if it is known. */
  fray?: number;
  pooled?: number;
}

export function frostsOf(
  input: SurfaceInput,
  root: Rng,
  relief: Relief,
  basins: CraterField,
  wobbleAt: Field,
  /** What frays their edges besides, on ground new enough to be rough; none on old ice. */
  frayed?: Field,
) {
  const { deposits } = input;
  const redAt = octavesOf(createNoise(fork(root, 'tholin')), 1.1, 3, 0.55);
  const basin = createStamp();
  const frozen = (material: string) =>
    deposits.find((d) => d.setting === 'surface-ice' && d.material === material);
  // The frost that lies over the ice: nitrogen, or carbon dioxide that fell from the air. A
  // deposit's rarity is the share of the ground that holds it.
  const nitrogen = frozen('nitrogen');
  const carbon = frozen('carbon-dioxide');
  const frost = nitrogen ?? (carbon && carbon.concentration >= 0.5 ? carbon : undefined);
  const poolOrder = (
    x: number,
    y: number,
    z: number,
    wobble: number,
    flood: number,
    fray: number,
  ) => relief.coarse(x, y, z) + 0.12 * wobble - (flood > 0 ? 0.3 * (flood - 1) : 0) + 0.13 * fray;
  const lesser = relief.detail(LEVEL_WIDTH);
  const frostLevel = levelFor(frost?.rarity ?? 0, (x, y, z) => {
    const cell = cellOf(Math.asin(z), Math.atan2(y, x));
    const wobble = wobbleAt(x, y, z);
    stampCraters(basins, cell, x, y, z, Infinity, wobble, basin);
    const thin = 1 - smoothstep(0, 1, basin.flood);
    return (
      poolOrder(x, y, z, wobble, basin.flood, frayed ? frayed(x, y, z) : 0) +
      thin * HOLLOWS * lesser(x, y, z)
    );
  });
  const methane = frozen('methane');
  // It gathers in low ground more than on the heights.
  const redOrder = (x: number, y: number, z: number, fray: number) =>
    redAt(x, y, z) + 0.4 * relief.hills(x, y, z) + 0.16 * fray;
  const redLevel = levelFor(methane?.rarity ?? 0, (x, y, z) =>
    redOrder(x, y, z, frayed ? frayed(x, y, z) : 0),
  );
  /** From a trace (0.1%) to a tenth of the ice: how much there is to redden. */
  const redness = methane
    ? Math.max(0.25, Math.min(1, 0.4 + 0.3 * Math.log10(methane.concentration / 0.001)))
    : 0;
  return {
    /** How much of its carbon dioxide's paleness the ice takes. */
    carbon: carbon?.concentration ?? 0,
    /** How far under the frost's level a place lies, by its own order; −Infinity with none. */
    pooled: (x: number, y: number, z: number, wobble: number, flood: number, fray = 0): number =>
      frost ? frostLevel - poolOrder(x, y, z, wobble, flood, fray) : -Infinity,
    /** `darker` is what the ice's dirt and texture add to the frost's own tone. */
    lay(out: Place, x: number, y: number, z: number, p: FrostPlace, darker: number): void {
      if (methane) {
        // Craters dig through it to clean ice.
        const over = redLevel - redOrder(x, y, z, p.fray ?? 0);
        const red =
          (redness + 0.3 * p.kind + (p.under ?? 0)) * (1 - 0.6 * p.dug) * coverOf(over, 0.25);
        layOver(out, UNIT.tholin, red, coverOf(over, RED_MARGIN) * (1 - 0.7 * (p.torn ?? 0)));
      }
      if (frost) {
        const pooled = p.pooled ?? frostLevel - poolOrder(x, y, z, p.wobble, p.flood, p.fray ?? 0);
        const thin = 1 - smoothstep(0, 1, p.flood);
        const lies = pooled - thin * (HOLLOWS * p.fine + SHADE * (p.lean ?? 0));
        const margin = FROST_MARGIN + thin * (THIN_MARGIN - FROST_MARGIN);
        layOver(
          out,
          UNIT['volatile-ice'],
          0.5 * (1 - frost.concentration) + 0.5 * p.kind + darker,
          coverOf(lies, margin) * (1 - (p.torn ?? 0)),
        );
      }
    },
  };
}
