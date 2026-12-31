/**
 * Molten worlds (sprint 16d's step 7): a skin of cooled rock on melt. It breaks into plates, some of which
 * break again and some again after that, while others stay whole; where it is pulled apart they are rafts with
 * open melt between; and there are lakes, whose own thin skin drifts and tears. How much of it is open
 * goes by the heat: a skin all over with glowing cracks a little over the melting point, hardly any raft on
 * an ocean of melt a thousand degrees above it. Volcanoes stand in it, their ash drawn out down the wind.
 *
 * Every such world has air of a hundred bar or more, which carries heat round it, so its day and night sides
 * differ only as much as `climate.ts` says; the open melt follows that. Bare ground for now: the clouds and
 * the glow through them are sprint 16d's step 9.
 */

import { createRng, fork, range } from '../../../foundation/math/rng';
import { climateOf } from '../climate';
import { createNoise, fbm, octavesFor, octavesOf } from '../noise';
import { cellAt, createPlateAt, createPlates } from '../plates';
import { baseRelief } from '../relief';
import { smoothstep } from '../sphere';
import { UNIT } from '../units';
import { createEruption, volcanoesOf, volcanoField } from '../volcanoes';
import { clamp, lay, layOver, type Prepare } from './ground';

/**
 * K: rock of a mantle's make begins to melt at about 1,400 at the surface and is all liquid by some 2,000 (from
 * general knowledge); its last scum, rich in lime and alumina, by about 2,600.
 */
const MELTS = 1400;
const ALL_LIQUID = 2600;

/** The share of a molten world's ground that is open melt, by the temperature there, K. */
export const openAt = (kelvin: number): number =>
  0.05 + 0.8 * smoothstep(MELTS, ALL_LIQUID, kelvin);

/** K: how much hotter the melt that comes up is than the skin, which has cooled to the air's heat. */
const HOTTER = 260;
/** K, at the least: no cooler rock flows. */
const FLOWS = 1420;

/** km for one unit of the coarse relief: rock this near melting holds up little. */
const SOFT_RELIEF = 0.35;
const EARTH_GRAVITY = 9.8;

export const molten: Prepare = (input, _features, width) => {
  const { world, frame, gravity } = input;
  const root = createRng(world.seed);
  const pixel = (2 * Math.PI) / width;
  const relief = baseRelief(input);
  const climate = climateOf(input);
  const rng = fork(root, 'plates');
  // Each world its own: few great plates or many, and how readily they broke again.
  const big = createPlates(rng, Math.round(range(rng, 14, 60)));
  const middle = createPlates(rng, Math.round(range(rng, 260, 700)));
  const small = createPlates(rng, Math.round(range(rng, 3200, 5200)));
  const brittle = range(rng, -0.15, 0.2);
  const [p1, p2, p3] = [createPlateAt(), createPlateAt(), createPlateAt()];
  const bendAt = [1, 2, 3].map((k) => octavesOf(createNoise(fork(root, `bend-${k}`)), 3.2, 3, 0.6));
  const tornAt = [1, 2].map((k) =>
    octavesOf(createNoise(fork(root, `torn-${k}`)), 24, Math.min(3, octavesFor(24, width)), 0.6),
  );
  const pullAt = octavesOf(createNoise(fork(root, 'pull')), range(rng, 1.3, 2.4), 4, 0.55);
  const patchAt = octavesOf(createNoise(fork(root, 'patches')), 3, 4, 0.6);
  const grain = createNoise(fork(root, 'mottle'));
  const grainAt = octavesOf(grain, 11, Math.min(4, octavesFor(11, width)), 0.7);
  // Asked where it is bent, so in no order, and only on open melt.
  const swirls = createNoise(fork(root, 'swirl'));
  const swirlOctaves = Math.min(4, octavesFor(7, width));
  const scale = (SOFT_RELIEF * EARTH_GRAVITY) / gravity;
  const volcanoes = volcanoesOf(input);
  const erupt = volcanoField(volcanoes, pixel);
  const eruption = createEruption();
  const turned = frame.dayside === true;

  let rowZ = NaN;
  let there = 0;
  return {
    shared: true,
    at(cell, x, y, z, out) {
      if (turned || z !== rowZ) {
        rowZ = z;
        there = climate.at(x, y, z);
      }
      const kelvin = there;
      const open = openAt(kelvin);

      const pull = pullAt(x, y, z);
      const patch = patchAt(x, y, z);
      const grit = grainAt(x, y, z);
      const wobble = bendAt[0]!(x, y, z);
      // The breaks wander, broadly and then finely, so that none is straight.
      const bx = x + 0.1 * wobble + 0.012 * tornAt[0]!(x, y, z);
      const by = y + 0.1 * bendAt[1]!(x, y, z) + 0.012 * tornAt[1]!(x, y, z);
      const bz = z + 0.1 * bendAt[2]!(x, y, z);
      const long = Math.sqrt(bx * bx + by * by + bz * bz);
      const [ux, uy, uz] = [bx / long, by / long, bz / long];
      const at = cellAt(ux, uy, uz);
      big.find(at, ux, uy, uz, p1);
      middle.find(at, ux, uy, uz, p2);
      const lot1 = big.lots[p1.plate]!;
      const lot2 = middle.lots[p2.plate]!;

      /** 0 where the skin is pressed whole to 1 where it is torn to rafts, most by the great cracks. */
      const torn = clamp(
        0.5 * smoothstep(-0.3, 0.4, pull + brittle) + 0.85 * Math.sqrt(open) - 0.1 + 0.3 * patch,
      );
      // Whether this plate broke again, and this part of it after that.
      const twice = smoothstep(0.62, 0.38, lot1 - 0.75 * torn + 0.5 * patch);
      const thrice = twice * smoothstep(0.62, 0.4, lot2 - 0.8 * torn + 0.45 * grit + 0.12);
      const rough = clamp(0.65 + 1.5 * grit + 0.8 * patch);
      const gone = 1.25 * open + 0.55 * (torn - 0.55) + 0.25 * patch;
      const lake = smoothstep(0.02, 0.05, pull + 0.35 * patch + 0.22 * grit - 0.62 + 0.45 * open);
      // The smallest plates, only where they tell: most of a cool world has none broken so far.
      let lot3 = 0.5;
      p3.gap = 1;
      if (thrice > 0 || lake > 0 || gone + 0.06 > 0.55 * lot2 + 0.1) {
        small.find(at, ux, uy, uz, p3);
        lot3 = small.lots[p3.plate]!;
      }
      const wide1 = (0.0022 + 0.016 * torn * torn) * rough * smoothstep(-0.35, 0.15, pull + 0.3);
      const wide2 = (0.0008 + 0.011 * torn ** 3) * rough * twice;
      const wide3 = (0.0003 + 0.007 * torn ** 4) * rough * thrice;
      const crack = (gap: number, wide: number): number =>
        // Narrower than a pixel, it is a share of one.
        clamp((wide - gap) / pixel + 0.5) * Math.min(1, (2 * wide) / pixel);
      let melt = Math.max(crack(p1.gap, wide1), crack(p2.gap, wide2), crack(p3.gap, wide3));

      // Rafts that have gone, more of the small ones, where it is torn most.
      const left = Math.max(
        smoothstep(gone - 0.06, gone + 0.06, 0.55 * lot2 + 0.45 * lot3 + 0.1),
        0,
      );
      melt = Math.max(melt, 1 - left);
      // Lakes, with a ragged shore and rafts adrift.
      melt = Math.max(melt, lake * (lot3 > 0.12 ? 1 : 0.2));

      const tone = 0.42 * lot1 + 0.38 * lot2 * twice + 0.2 * lot3 * thrice;
      // Where a crack is shut its seam still shows, dark.
      const seam = Math.max(
        Math.exp(-((p1.gap / 0.0045) ** 2)),
        0.8 * twice * Math.exp(-((p2.gap / 0.003) ** 2)),
        0.6 * thrice * Math.exp(-((p3.gap / 0.0022) ** 2)),
      );
      lay(
        out,
        UNIT.crust,
        1.05 * tone - 0.12 + 0.5 * grit + 0.35 * patch + 0.15 * torn + 0.5 * seam,
      );
      // Each plate rides at its own height, tilted up at the edges that press together.
      const edge = Math.exp(-p1.gap / 0.012) * (1 - torn);
      let high =
        relief.coarse(x, y, z) +
        0.5 * (lot1 - 0.5) * smoothstep(0, 0.03, p1.gap) +
        0.35 * (lot2 - 0.5) * twice * smoothstep(0, 0.012, p2.gap) +
        0.6 * edge +
        0.25 * grit;

      erupt(cell, x, y, z, 0.7 * wobble, 0.4 * grit, eruption);
      const { ash, flow } = eruption;
      const mountain = eruption.height;
      if (mountain > 0) melt *= smoothstep(0.5, 0.05, mountain / Math.max(0.2, 6 * scale));
      if (flow < 1) {
        // New rock over the cracks.
        melt *= 0.25 + 0.75 * smoothstep(0.7, 1, flow);
        layOver(
          out,
          UNIT['new-lava'],
          0.4 + 0.5 * eruption.recent + 0.5 * grit,
          0.85 * smoothstep(1, 0.75, flow),
        );
      }
      // Ash cools and chokes the cracks it falls on.
      melt *= 1 - 0.8 * ash;
      layOver(out, UNIT.ash, 0.45 + 0.6 * ash + 0.3 * grit, 0.95 * smoothstep(0.05, 0.42, ash));
      melt = Math.max(melt, eruption.open);

      high -= 0.4 * melt * (0.5 + lake);
      out.elevation = scale * high * (1 - 0.7 * smoothstep(0.3, 0.9, open)) + mountain;
      out.wear = 1;
      if (melt > 0.004) {
        // A skin forms on open melt as it drifts from where it welled up: cooler, and torn in swirls.
        const swirl = fbm(
          swirls,
          x + 0.35 * patch,
          y - 0.35 * pull,
          z + 0.25 * wobble,
          7,
          swirlOctaves,
          0.6,
        );
        const skin = clamp(0.5 + 1.6 * swirl - 0.5 * grit) * Math.max(lake, 1 - left, 0.3);
        layOver(out, UNIT.melt, skin, melt);
        const upwelling = Math.max(FLOWS, kelvin + HOTTER);
        out.melt = upwelling - 0.72 * HOTTER * skin + 110 * pull + 60 * patch;
      }
    },
  };
};
