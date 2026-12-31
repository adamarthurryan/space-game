/**
 * Young ice (sprint 16d's step 8): an Enceladus, a Europa, a Ganymede's bright half, a Triton. The shell has been made anew
 * within a billion years, so few craters show, and what does goes by what renewed it:
 *
 * - over an ocean, cracks: ridges in pairs, long bands where the shell pulled apart, more of both the harder tides
 *   work it (`tidally-heated`) or the more its ocean breaks out (`cryovolcanic`), which leaves broken, stained ground too;
 * - with jets (`plumes`), a few parallel stripes of clear blue ice near a pole, and their snow over the rest;
 * - with no ocean, ice that turns over slowly as it cools: cells, dimpled and ringed, as Triton's;
 * - where only part was renewed, older, darker ground left between bright lanes, as Ganymede's.
 *
 * Rock under a frozen sea is another ground (`frozenSea.ts`).
 */

import { createRng, fork, next, range } from '../../../foundation/math/rng';
import type { Vec3 } from '../../../foundation/math/vec3';
import { cellsOf, createCellAt } from '../cells';
import { coatsOf } from '../coatings';
import { cracksOf, type CrackLine, type CrackSet } from '../cracks';
import { craterField, createStamp, drawCraters, stampCraters, wornBy } from '../craters';
import type { SurfaceInput } from '../input';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { baseRelief } from '../relief';
import { directionOf, smoothstep } from '../sphere';
import { UNIT } from '../units';
import { frostsOf } from './frosts';
import { frozenSea } from './frozenSea';
import {
  basinCraters,
  clamp,
  lay,
  layOver,
  leastCrater,
  LEVEL_POINTS,
  levelFor,
  levelOf,
  type Prepare,
} from './ground';
import { dirtOf } from './ice';
import { wellSalt, type SaltPlace } from './salt';

/** What a line is drawn as. */
const RIDGE = 0;
const BAND = 1;
const STRIPE = 2;
/** Dark dust that jets of nitrogen have thrown down the wind over frost, as on Triton. */
const STREAK = 3;

/** Years: ground this old has been made anew only in part. */
const OLD_ICE = 1e9;
/** bar: under this much air, the star's ultraviolet and the ions round a planet never reach the ice to redden its salts. */
const SHELTERED = 0.01;

/** What a shell's facts say of it: shared with its tint. */
export interface ShellFacts {
  /** How hard it is worked, 0 to 1: how many cracks. */
  worked: number;
  /** How red-brown the salts in its cracks are, 0 to 1. */
  salt: number;
  /** Its jets' snow lies over all. */
  snowed: boolean;
  /** The share of it older and darker than the rest. */
  left: number;
  /** How dark its older ground is, 0 to 1. */
  dirt: number;
}

export function shellOf(input: Pick<SurfaceInput, 'world' | 'density' | 'deposits'>): ShellFacts {
  const { world, deposits } = input;
  const has = (t: (typeof world.traits)[number]) => world.traits.includes(t);
  const ocean = world.ocean === 'under-ice';
  const worked = has('tidally-heated') ? 1 : has('cryovolcanic') ? 0.7 : ocean ? 0.3 : 0.06;
  const snowed = world.ongoing.includes('plumes');
  const brine = deposits.find((d) => d.setting === 'brine' && d.material === 'salts');
  const lit = (world.atmosphere.pressure ?? 0) < SHELTERED ? 1 : 0.4;
  // Tens of percent of salt in the brine stain it as deep as Europa's.
  const strong = brine ? 0.45 + 0.55 * smoothstep(0.05, 0.3, brine.concentration) : 0;
  return {
    worked,
    snowed,
    salt: strong * lit * (snowed ? 0.3 : has('cryovolcanic') || has('tidally-heated') ? 1 : 0.55),
    left: 0.55 * smoothstep(3e6, OLD_ICE, world.surfaceAge),
    dirt: Math.max(0.1, 0.75 * dirtOf(input)),
  };
}

/** km from the coarse relief's middle to its ends, at Europa's gravity: ice this warm holds up very little. */
const RELIEF = 0.5;
const EUROPA_GRAVITY = 1.31;

/**
 * Europa's double ridges stand some 0.3 km over the plain with 1.5 km from crest to crest (NASA's PIA01664), and nearly all
 * of them slope less than loose ice can (Dameron & Burr 2018, read in summary), the older the less. A line on these
 * maps is wider than one pair, a bundle of them: it has the same ice in it, spread as wide.
 */
const PAIR = 1.5;
/** Height over half width: no steeper than about 6° as a map can show it. */
const STEEP = 0.07;
/**
 * How lines run: they turn with the ice's weak places, fade and pick up again, and half of them end against one that
 * stood open when they came (T-shaped meetings are how cracks' ages are told; the shares are judgements).
 */
const NATURAL = { wanders: 0.13, stops: 0.5, uneven: 0.75 } as const;

/** Four or five stripes side by side, near one pole, each a third or so of a radius long, bent a little. */
function stripesOf(input: SurfaceInput): CrackLine[] {
  const rng = fork(createRng(input.world.seed), 'stripes');
  const pole = next(rng) < 0.5 ? -1 : 1;
  const turn = range(rng, -Math.PI, Math.PI);
  const count = 4 + Math.floor(2 * next(rng));
  const off = range(rng, -0.12, 0.12);
  return Array.from({ length: count }, (_, k): CrackLine => {
    const across = off + (k - (count - 1) / 2) * range(rng, 0.12, 0.16);
    const long = range(rng, 0.22, 0.4) * (1 - 0.5 * Math.abs(across));
    const bend = range(rng, -0.35, 0.35);
    const slip = range(rng, -0.08, 0.08);
    const points: Vec3[] = [];
    for (let n = 0; n <= 32; n++) {
      const t = (n / 16 - 1) * long + slip;
      const u =
        across + bend * t * t + 0.012 * Math.sin(9 * t + 5 * k) + 0.005 * Math.sin(31 * t + 3 * k);
      const [x, y] = [
        t * Math.cos(turn) - u * Math.sin(turn),
        t * Math.sin(turn) + u * Math.cos(turn),
      ];
      const far = Math.min(1, Math.hypot(x, y));
      points.push(directionOf(pole * (Math.PI / 2 - far), Math.atan2(y, x)));
    }
    return { points, half: range(rng, 0.0038, 0.0062), kind: STRIPE };
  });
}

export const freshIce: Prepare = (input, features, width) => {
  const { world, radius, gravity } = input;
  if (world.water) return frozenSea(input, features, width);
  const facts = shellOf(input);
  const { worked, salt, snowed, left, dirt } = facts;
  const relief = baseRelief(input);
  const detail = relief.detail(width);
  const root = createRng(world.seed);
  const style = fork(root, 'shell');
  const wobbleAt = octavesOf(createNoise(fork(root, 'outlines')), 5, 3);
  const crustAt = octavesOf(
    createNoise(fork(root, 'crust')),
    1.6,
    Math.min(6, octavesFor(1.6, width)),
    0.6,
  );
  const basins = craterField(input, basinCraters(features), {
    pixel: (2 * Math.PI) / width,
    slopes: false,
  });
  const craters = craterField(input, drawCraters(input, leastCrater(input, width), 0), {
    pixel: (2 * Math.PI) / width,
    slopes: false,
  });
  const basin = createStamp();
  const crater = createStamp();
  const coats = coatsOf(input, width);
  const brine = wellSalt(input, width);
  const well: SaltPlace = { cover: 0, mix: 0 };
  /** How dark the brine that pools has dried: by how salty it is. */
  const stained = 0.4 + 0.45 * salt;

  // How many lines, how far they run and how often they are scalloped: by how hard the shell is worked, and the seed.
  const many = worked * range(style, 0.6, 1.35);
  const sets: CrackSet[] = [
    {
      count: 40 + 250 * many,
      long: [0.22, 1.7],
      half: [0.0028, 0.0085],
      kind: RIDGE,
      ...NATURAL,
      scalloped: world.traits.includes('tidally-heated') ? 0.16 : 0,
    },
    {
      count: 900 * many,
      long: [0.08, 0.45],
      half: [0.001, 0.002],
      kind: RIDGE,
      strays: 0.7,
      ...NATURAL,
    },
    {
      count: worked < 0.1 ? 0 : 5 + 26 * many + 60 * left,
      ...NATURAL,
      stops: 0.3,
      uneven: 0.4,
      long: [0.4, 1.7],
      half: [0.005, left > 0.1 ? 0.03 : 0.013],
      kind: BAND,
    },
  ];
  // Sunlight through clear nitrogen frost warms what lies under it until it bursts out.
  if (
    world.temperature < 63 &&
    input.deposits.some((d) => d.setting === 'surface-ice' && d.material === 'nitrogen')
  )
    sets.push({
      count: range(style, 60, 220),
      long: [0.05, 0.16],
      half: [0.003, 0.008],
      kind: STREAK,
      strays: 0.12,
    });
  const pixel = (2 * Math.PI) / width;
  const cracks = cracksOf(
    fork(root, 'cracks'),
    2 + Math.floor(3 * next(style)),
    sets,
    snowed ? stripesOf(input) : [],
    0.55 * pixel,
  );

  // Ground broken from below, and stained: Europa's mottled terrain, most of it at low latitudes.
  const mottleAt = octavesOf(
    createNoise(fork(root, 'mottle')),
    7.5,
    Math.min(5, octavesFor(7.5, width)),
    0.74,
  );
  const frosts = frostsOf(input, root, relief, basins, wobbleAt, mottleAt);
  const broken = world.traits.includes('cryovolcanic') ? range(style, 0.1, 0.32) : 0.03;
  const breaks = (x: number, y: number, z: number, mottle: number) =>
    -mottle - 0.6 * crustAt(x, y, z) + 0.25 * z * z;
  const brokenLevel = levelFor(broken, (x, y, z) => breaks(x, y, z, mottleAt(x, y, z)));

  // Ice that turns over.
  const turns = worked < 0.1 && left < 0.1 ? 1 : 0;
  const cells = cellsOf(fork(root, 'cells'), range(style, 7, 15));
  const cell2 = cellsOf(fork(root, 'cells-2'), range(style, 22, 32));
  const one = createCellAt();

  // What wasn't renewed: blocks between the lanes, each wholly old or new, and cut again more finely.
  const blocks = cellsOf(fork(root, 'blocks'), range(style, 2.6, 4.2));
  const blocks2 = cellsOf(fork(root, 'blocks-2'), range(style, 7, 10));
  // Each block's number mixes two even ones, so what share lies under a level is found, not taken for it.
  const leftLot = levelOf(
    left / 0.85,
    Float64Array.from(
      LEVEL_POINTS,
      (_, k) => 0.65 * ((k * 0.618034) % 1) + 0.35 * ((k * 0.754878) % 1),
    ),
  );
  const lanes = left > 0.1;
  const grooves = range(style, 90, 170);
  const holdsGrooves = smoothstep(4, 8, (2 * Math.PI) / grooves / pixel);

  const scale = Math.min((RELIEF * EUROPA_GRAVITY) / gravity, 0.004 * radius);
  const high = Math.min((0.25 * EUROPA_GRAVITY) / gravity, 0.00045 * radius);
  const wear = wornBy(world.cratering?.density ?? 0, world.surfaceAge);
  const hue = range(style, -0.08, 0.1);
  const plain = salt > 0.3 ? UNIT['brine-ice'] : UNIT['new-ice'];

  // Written by the visits below, for one place.
  let stain = 0;
  let blue = 0;
  let soot = 0;
  /** How far the newest lines have broken through what frost lies here. */
  let torn = 0;
  let height = 0;
  /** How much of the older ground's roughness and dirt is left. */
  let rough = 1;
  const visit = (c: number, off: number, open: number, half: number): void => {
    const kind = cracks.kinds[c]!;
    const lot = cracks.lots[c]!;
    const young = cracks.young[c]!;
    if (open <= 0) return;
    // Thinner than a pixel it is as wide as one, and as much fainter.
    // They thin to nothing at their ends, wide ones the most.
    const own = half * (kind === BAND ? open : 0.45 + 0.55 * open);
    const wide = Math.max(own, 0.55 * pixel);
    const thin = own / wide;
    const o = (off * half) / wide;
    const a = o < 0 ? -o : o;
    if (kind === STREAK) {
      if (a < 3)
        soot += thin * 0.75 * (0.4 + 0.6 * lot) * Math.exp(-1.2 * a * a) * open * (1 - soot);
      return;
    }
    // Slopes finer than the map can hold would only bead.
    const holds = smoothstep(1, 2.4, own / pixel);
    const km = own * radius;
    const tall = Math.min(high, STEEP * km) * Math.min(1, PAIR / km) * (0.35 + 0.65 * young);
    if (kind === BAND) {
      if (a > 1.6) return;
      const soft = Math.max(0.1, Math.min(0.5, (0.8 * pixel) / wide));
      const inside = thin * (1 - smoothstep(1 - soft, 1 + soft, a));
      // Pulled apart and filled with new ice from below: dark at first, and pale with age.
      const tone = lanes ? 0.04 + 0.12 * lot : (0.75 * lot + 0.2) * young ** 2;
      // Grooves along it, side by side.
      const seen = smoothstep(4, 7, wide / pixel);
      const groove = seen > 0 ? seen * Math.cos(14 * o + 6 * lot) : 0;
      stain += inside * (tone + 0.07 * groove - stain);
      blue *= 1 - inside;
      rough *= 1 - 0.92 * inside;
      height = height * (1 - inside) + holds * inside * tall * (0.36 * groove - 0.5);
      const lip = (a - 1) / 0.16;
      if (lip > -2 && lip < 2) {
        stain += thin * 0.3 * young * Math.exp(-lip * lip) * (0.9 - stain);
        height += holds * tall * Math.exp(-lip * lip);
      }
      return;
    }
    if (a > 3) return;
    const flank = Math.exp(-0.55 * a * a);
    const middle = Math.exp(-7 * a * a);
    if (kind === STRIPE) {
      const clear = thin * Math.exp(-0.9 * a * a);
      blue += clear * (0.95 - blue);
      if (clear > torn) torn = clear;
      height += holds * open * tall * (1.1 * Math.exp(-4 * (a - 1) * (a - 1)) - 1.6 * middle);
      return;
    }
    // The newest are the darkest; the oldest have bleached to pale lines.
    const deep = young > 0.25 ? (0.5 + 0.55 * lot) * smoothstep(0.25, 0.6, young) : 0;
    const much = thin * flank * (0.4 + 0.6 * deep) * open;
    stain += much * (deep - stain);
    if (much * deep > torn) torn = Math.min(0.9, much * deep);
    // A pale trough between the two ridges, where it is wide enough to be seen.
    stain -= 0.65 * stain * middle * thin * smoothstep(0.7, 1.6, own / pixel);
    blue += 0.35 * much * (0.6 - blue);
    // It is built over whatever it cuts.
    height *= 1 - thin * open * (1 - smoothstep(1.3, 2.3, a));
    height += holds * open * tall * (Math.exp(-3 * (a - 1) * (a - 1)) - 0.7 * middle);
  };

  return {
    soft: true,
    at(cell, x, y, z, out) {
      const wobble = wobbleAt(x, y, z);
      const coarse = relief.coarse(x, y, z);
      const fine = detail(x, y, z);
      const kind = crustAt(x, y, z);
      const mottle = mottleAt(x, y, z);
      stampCraters(basins, cell, x, y, z, Infinity, wobble, basin);
      stampCraters(craters, cell, x, y, z, basin.renewed, 0.6 * wobble, crater, basin.partly);
      const fresh = Math.max(crater.fresh, basin.fresh);

      stain = 0.11 + hue + 0.32 * kind + 0.12 * mottle;
      blue = 0.1 + 0.3 * kind + 0.1 * mottle;
      soot = 0;
      torn = 0;
      height = 0;
      rough = 1;
      if (broken > 0.05) {
        // Rafts of the old crust in a dark, lumpy matrix.
        const within = brokenLevel - breaks(x, y, z, mottle);
        const chaos = smoothstep(-0.2, 0.3, within);
        if (chaos > 0) {
          stain += chaos * (0.2 + 0.85 * mottle + 0.5 * fine);
          blue += 0.2 * chaos;
          height += 0.35 * high * chaos * mottle;
        }
      }
      let old = 0;
      let bumpy = 0;
      if (left > 0) {
        const [bx, by, bz] = [x + 0.07 * wobble, y + 0.07 * kind, z - 0.05 * wobble];
        blocks2(bx, by, bz, one);
        // The larger decides for most of the lesser in it.
        const lot2 = one.lot;
        const edge2 = one.gap;
        const past2 = one.past;
        blocks(bx, by, bz, one);
        const keeps = 0.65 * one.lot + 0.35 * lot2 < leftLot;
        const edge = Math.min(2 * one.gap, 0.035 + edge2 * (0.4 + 2.2 * lot2)) + 0.12 * mottle;
        bumpy = keeps ? smoothstep(0, 0.06, Math.min(2 * one.past, past2)) : 0;
        old = keeps ? smoothstep(0.015, 0.06, edge) : 0;
        if (lanes && bumpy < 1) {
          // New ground between them is in grooves, side by side, each block's its own way.
          const turn = 6.283 * lot2;
          const tip = 2 * one.lot - 1;
          const flat = Math.sqrt(1 - tip * tip);
          const phase = x * flat * Math.cos(turn) + y * flat * Math.sin(turn) + z * tip;
          const wave = Math.sin(grooves * phase + 3 * kind) * smoothstep(0.02, 0.12, past2);
          blue += 0.1 * wave + 0.16 * (lot2 - 0.5);
          stain += 0.08 * wave;
          height += (1 - bumpy) * 0.5 * high * wave * smoothstep(0, 0.05, one.past) * holdsGrooves;
        }
      }
      cracks.near(cell, x, y, z, visit);
      if (turns > 0) {
        // Rims of cells, two sizes, each fading in and out over the world.
        const [bx, by, bz] = [x + 0.03 * wobble, y - 0.03 * wobble, z + 0.03 * kind];
        cells(bx, by, bz, one);
        const rim = 1 - smoothstep(0, 0.16, one.past);
        const own = one.lot - 0.5;
        cell2(bx, by, bz, one);
        const rim2 = (1 - smoothstep(0, 0.2, one.past)) * smoothstep(-0.1, 0.3, kind + wobble);
        blue += 0.16 * own + 0.12 - 0.2 * rim - 0.14 * rim2;
        height += high * (0.9 * rim + 0.4 * rim2);
      }
      old *= rough;
      bumpy *= rough;
      out.elevation =
        scale * (coarse + (0.35 + 0.65 * bumpy) * rough * fine) +
        height +
        basin.height +
        crater.height;
      out.wear = Math.max(0, wear * (1 - fresh));

      const clean = 1 - 0.6 * fresh;
      if (plain === UNIT['brine-ice']) lay(out, plain, clamp(salt * 1.15 * stain * clean));
      else {
        lay(out, plain, clamp(blue * clean));
        if (salt > 0)
          layOver(out, UNIT['brine-ice'], 0.75, Math.min(0.49, 0.9 * salt * clamp(stain * clean)));
      }
      if (old > 0)
        layOver(
          out,
          UNIT['water-ice'],
          (dirt + 0.14 + 0.5 * kind - 0.5 * fine + 0.3 * mottle) * clean,
          Math.min(1, 1.05 * old),
        );
      const pooled = frosts.pooled(x, y, z, wobble, basin.flood, mottle);
      let seams = 0;
      if (pooled > 0.02) {
        // Deep frost turns over in cells too, small and many, with dark seams (Pluto's Sputnik plain).
        cell2(x + 0.012 * wobble, y, z + 0.012 * kind, one);
        const deepest = smoothstep(0.05, 0.3, pooled);
        seams = deepest * (0.16 * (1 - smoothstep(0, 0.07, one.gap)) - 0.12 * (one.lot - 0.5));
        out.elevation -= height * 0.7 * deepest;
      }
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
          dug: Math.max(0, fresh),
          under: 0.6 * (stain - 0.11),
          torn,
          fray: mottle,
          pooled,
        },
        // Thin, it takes the colour and the lines of what it lies on; thick, only their shape.
        0.9 * soot +
          (0.95 - 0.4 * smoothstep(0, 0.35, pooled)) * (stain - 0.11) +
          seams +
          0.16 * mottle,
      );
      if (brine) {
        brine(x, y, z, 0.6 * wobble + 0.5 * mottle, well);
        layOver(out, UNIT['brine-ice'], stained + 0.35 * mottle - 0.3 * well.mix, well.cover);
      }
      if (coats)
        coats(out, x, y, z, { crest: crater.crest, lean: crater.lean, fresh: 0.6 * fresh });
    },
  };
};
