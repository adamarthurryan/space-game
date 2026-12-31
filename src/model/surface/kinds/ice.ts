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
  wornBy,
} from '../craters';
import type { SurfaceInput } from '../input';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { baseRelief } from '../relief';
import { climateOf } from '../climate';
import { coatsOf } from '../coatings';
import { cracksOf } from '../cracks';
import { smoothstep } from '../sphere';
import { UNIT } from '../units';
import { frostsOf } from './frosts';
import { wellSalt, type SaltPlace } from './salt';
import { basinCraters, lay, layOver, leastCrater, type Prepare } from './ground';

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

/** Rad: zones of bright cliffs on an old moon's dark side, some 0.1 across as Dione's, by a quarter of their width. */
const CLIFFS = {
  count: 22,
  long: [0.25, 1.1],
  half: [0.009, 0.018],
  kind: 0,
  strays: 0.5,
} as const;

export const oldIce: Prepare = (input, features, width) => {
  const { world, radius, gravity, frame } = input;
  const relief = baseRelief(input);
  const detail = relief.detail(width);
  const root = createRng(world.seed);
  const bend = createNoise(fork(root, 'outlines'));
  const crust = createNoise(fork(root, 'crust'));
  const wobbleAt = octavesOf(bend, 5, 3);
  const crustAt = octavesOf(crust, 1.5, Math.min(6, octavesFor(1.5, width)), 0.62);

  const pixel = (2 * Math.PI) / width;
  const basins = craterField(input, basinCraters(features), { pixel });
  const craters = craterField(input, drawCraters(input, leastCrater(input, width), 0, true), {
    pixel,
  });
  const basin = createStamp();
  const crater = createStamp();

  const frosts = frostsOf(input, root, relief, basins, wobbleAt);

  const scale = Math.min((CALLISTO_RELIEF * CALLISTO_GRAVITY) / gravity, MOST_RELIEF * radius);
  const battered = Math.min(1, ((world.cratering?.density ?? 0) / CRATER_CAP) ** 0.25);
  const wear = wornBy(world.cratering?.density ?? 0, world.surfaceAge);
  const dirt = dirtOf(input) - 0.35 * frosts.carbon;
  const climate = climateOf(input);
  // New ground is hummocks and ridges; craters wear it to rubble. Only where little has worn it.
  const ridged = createNoise(fork(root, 'ridges'));
  const lineAt = octavesOf(ridged, 4, 2, 0.45);
  const hummocksAt = octavesOf(ridged, 18, Math.min(3, octavesFor(18, width)), 0.7);
  const ridges = Math.max(0, 1 - 1.3 * battered);
  const coats = coatsOf(input, width);
  const brine = wellSalt(input, width);
  const salt: SaltPlace = { cover: 0, mix: 0 };
  // Cliffs of clean ice, faulted through the dark side of a moon that once stretched: Dione's and Rhea's bright wisps.
  const split =
    frame.leading !== undefined &&
    world.traits.includes('dark-trailing') &&
    !world.traits.includes('unlayered');
  const cliffs = split ? cracksOf(fork(root, 'cliffs'), 2, [CLIFFS]) : null;
  const leadX = Math.cos(frame.leading ?? 0);
  const leadY = Math.sin(frame.leading ?? 0);
  let cliff = 0;
  /** How this place's noises pull each strand of a zone aside, half widths. */
  const pulled = new Float64Array(3);
  const seeCliff = (c: number, off: number, open: number, half: number): void => {
    // A zone of faults: strands of short scarps that wander, meet and part, each in pieces.
    const wide = Math.max(0.22 * half, 0.8 * pixel);
    for (let s = 0; s < 3; s++) {
      const from = (Math.abs(off - 1.2 * (s - 1) - pulled[s]!) * half) / wide;
      if (from >= 1) continue;
      const there = smoothstep(-0.7, 0.3, pulled[(s + 1) % 3]! + 0.8 * (cliffs!.lots[c]! - 0.5));
      const much = Math.min(1, (0.3 * half) / wide) * open * there * (1 - from);
      if (much > cliff) cliff = much;
    }
  };
  // The dirt that is left behind shows in clean ice; ice as dirty as Callisto's shows the clean frost instead.
  const hollows = 0.16 - 0.24 * smoothstep(0.2, 0.7, dirt);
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
      const dug = Math.max(crater.bare, 0.6 * basin.bare);
      const pale = basin.pale;
      let mix = dirt + (0.45 - 0.2 * battered) * kind;
      // Moved ice: dark hollows, bright crests.
      // They gather most on slopes that face the pole.
      const cold = 0.6 - 0.5 * crater.lean;
      mix += moved * (hollows - 0.55 * Math.max(0, crest) * cold - 2.2 * fine - 0.12 * coarse);
      mix += (0.12 + 0.12 * (1 - dirt)) * crater.dug;
      // …and to the cold poles (or a tilted world's equator), as Ganymede's frosted caps.
      if (moved > 0) {
        const colder = 1 - climate.at(x, y, z) / world.temperature;
        mix -= 0.32 * moved * smoothstep(0.02, 0.35, colder + 0.35 * kind);
      }
      mix -= (1 - moved) * 0.16 * Math.max(-0.4, crest) + 0.2 * ridges * ridge;
      mix *= (1 - 0.8 * pale) * (1 - 0.6 * Math.max(fresh, 0.75 * dug));

      lay(out, UNIT['water-ice'], mix);
      out.wear = Math.max(0, wear * (1 - Math.max(fresh, 0.5 * pale, 0)));
      frosts.lay(
        out,
        x,
        y,
        z,
        {
          wobble,
          kind,
          flood: basin.flood,
          fine,
          lean: crater.lean,
          dug: Math.max(fresh, pale, 0),
        },
        0.3 * dirt - 0.12 * ridges * ridge,
      );
      if (coats) {
        // Cliffs on the side that trails only, as Dione's and Rhea's.
        const behind = cliffs ? smoothstep(-0.1, 0.25, -(x * leadX + y * leadY)) : 0;
        const there = behind * smoothstep(0.05, 0.3, 0.3 + kind + 0.6 * wobble);
        cliff = 0;
        if (there > 0) {
          pulled[0] = Math.max(-2, Math.min(2, 4 * wobble + 8 * fine));
          pulled[1] = Math.max(-2, Math.min(2, 4 * kind - 8 * fine));
          pulled[2] = Math.max(-2, Math.min(2, 4 * coarse + 12 * fine));
          cliffs!.near(cell, x, y, z, seeCliff);
        }
        const bright = cliff * there;
        coats(out, x, y, z, { crest, lean: crater.lean, fresh: Math.max(fresh, bright) });
        layOver(out, UNIT['water-ice'], 0.06, 0.8 * bright);
      }
      if (brine) {
        brine(x, y, z, wobble + 2 * fine, salt);
        layOver(out, UNIT.salt, salt.mix, salt.cover);
      }
    },
  };
};
