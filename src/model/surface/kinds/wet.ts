/**
 * Worlds with open water: continents, dry worlds with a few small seas, and worlds of sea alone
 * (sprint 16d's steps 4 and 7b). The sea lies over exactly the share the facts give it, in the lowest ground. The
 * land goes by its crust, its rivers and its rain (`wetGround.ts`), by what lava has covered, by whether its air
 * holds oxygen to rust it (`paint.ts`), and by what grows there. Clouds come with a later step.
 */

import { createRng, fork } from '../../../foundation/math/rng';
import { climateOf } from '../climate';
import { CRATER_CAP, craterField, createStamp, drawCraters, stampCraters } from '../craters';
import { createSeaIce, eddiesOf, floesOf, LAST_ICE, SOLID, stirredCold } from '../floes';
import type { SurfaceInput } from '../input';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { PLANKTON, planktonOf } from '../plankton';
import { beltsOf } from '../rain';
import { smoothstep } from '../sphere';
import { UNIT } from '../units';
import { EARTH_SPIN } from '../winds';
import { coldEdgeOf } from './coldEdge';
import {
  basinCraters,
  clamp,
  coverOf,
  lay,
  layOver,
  leastCrater,
  LEVEL_POINTS,
  type Prepare,
} from './ground';
import { createWetPlace, erosionOf, HARD, landOf, PAN, RISING, WET, wetGround } from './wetGround';

/** K: the sea freezes, a little under water's own point for its salt (the Earth's, at 3.5%). */
const SEA_FREEZES = 271.35;

/**
 * km of depth by which what the sea floor sends back falls to a third. The clearest ocean dims blue light by
 * some 2 to 3% a metre, and it goes down and up again: about 20 m (from general knowledge; no source read for it). So
 * a floor shows only on banks and at the very edge of the land, never through an ocean.
 */
const SEA_CLEAR = 0.02;
/** How much of the floor's own light comes up through this many km of sea, 0 to 1. */
export const floorShows = (deep: number): number => Math.exp(-deep / SEA_CLEAR);
/**
 * km: the depth at which the shelf round a continent breaks off to the deep, about 130 m on the Earth, where the sea
 * stood in its ice ages. Banks on it lie shallower.
 */
const SHELF_BREAK = 0.13;
/** km by which the green and brown of rivers' mud and of stirred shelves falls to a third. */
const MURKY = 0.05;
/** km for a unit of height on the floor of a sea with no land, about the Earth's from ridge to plain. */
const SEA_FLOOR = 6;

/**
 * On a world locked to its star: the height of the star at which the ground is just frozen, as the cosine of the
 * angle from the point under it; past that the night side is ice. Null where the night stays above freezing.
 */
export function nightIceFrom(input: SurfaceInput): number | null {
  if (!input.frame.dayside) return null;
  const { at } = climateOf(input);
  const facing = input.frame.facing ?? 0;
  const across = (d: number) => {
    const s = Math.sqrt(1 - d * d);
    return at(d * Math.cos(facing), d * Math.sin(facing), s);
  };
  if (across(-1) >= SEA_FREEZES) return null;
  if (across(1) < SEA_FREEZES) return 1;
  let cold = -1;
  let warm = 1;
  for (let k = 0; k < 40; k++) {
    const middle = (cold + warm) / 2;
    if (across(middle) < SEA_FREEZES) cold = middle;
    else warm = middle;
  }
  return cold;
}

/**
 * How far life has greened the land, 0 to 1 (the user's rule at look 1: only worlds whose facts have life): forests
 * and grass once it is complex; where it has only begun to make oxygen, thin mats by the water. Simple life leaves
 * the land bare, under a star's ultraviolet with no oxygen to stop it.
 */
export function greenOf({ world: { life } }: Pick<SurfaceInput, 'world'>): number {
  return life === 'complex' || life === 'sentient' ? 1 : life === 'oxygen-making' ? 0.4 : 0;
}

/** K: nothing much grows on ground colder than this on the mean. */
const TOO_COLD = 262;

export const wet: Prepare = (input, features, width) => {
  const { world, frame, radius } = input;
  const ground = wetGround(input, basinCraters(features), width);
  const { seaLevel, lavaLevel, scale, drowned } = ground;
  const erosion = erosionOf(input);
  const root = createRng(world.seed);
  const octaves = (name: string, frequency: number, most: number, gain: number) =>
    octavesOf(
      createNoise(fork(root, name)),
      frequency,
      Math.min(most, octavesFor(frequency, width)),
      gain,
    );
  // Provinces of rock and soil, each its own shade, with ragged edges.
  const toneAt = octaves('mottle', 2.6, 4, 0.62);
  // How wet the ground is, from hill to hill.
  const damp = octaves('moisture', 9, 3, 0.68);
  const drawn = drawCraters(input, leastCrater(input, width), 0);
  const craters = drawn.length > 0 ? craterField(input, drawn) : null;
  const crater = createStamp();
  const wear = Math.min(1, ((world.cratering?.density ?? 0) / CRATER_CAP) ** 0.25);

  const water = world.water!;
  const { newness } = landOf(input);
  const green = greenOf(input);
  const beltAt = beltsOf(input);
  const climate = climateOf(input);
  const fx = Math.cos(frame.facing ?? 0);
  const fy = Math.sin(frame.facing ?? 0);

  // km of sea over the ground here: the facts' mean where there is sea, the relief stretched to fit it. The cover
  // rule makes that 3.8 km on any world with land; under a deeper sea the floor keeps its own relief.
  const mean = water.depth / water.cover;
  const kmDeep = drowned ? SEA_FLOOR : mean / Math.max(1e-6, ground.seaDepth);
  const shoal = drowned ? mean - SEA_FLOOR * ground.seaDepth : 0;

  // Currents: eddies as wide as the spin lets them be, so many on a fast world and a few great ones
  // on a slow one.
  const swirls = Math.max(1.5, Math.min(9, 5 * Math.sqrt(radius / input.dayHours / EARTH_SPIN)));
  const flow = createNoise(fork(root, 'currents'));
  const flowAt = octavesOf(flow, swirls, Math.min(4, octavesFor(swirls, width)), 0.6);
  const shelfAt = octavesOf(createNoise(fork(root, 'shelves')), 3, 2);

  const km = (height: number): number => scale * Math.max(0, height - seaLevel);
  const edge = coldEdgeOf(
    input,
    nightIceFrom(input),
    drowned ? new Float64Array(LEVEL_POINTS.length) : ground.heights.map(km),
  );
  const eddies = eddiesOf(input);
  const stirred = stirredCold(input, eddies, width);
  const floes = floesOf(input, width);
  const seaIce = createSeaIce();
  const plankton = planktonOf(input, eddies, width);
  // Over green water only the pale, chalky kinds stand out.
  const rusting = world.life === 'oxygen-making';
  const alive = PLANKTON[world.life] > 0;
  // A shelf is the sediment the land has shed: as wide as the weather has been busy.
  const shelfWidth = 0.006 + 0.045 * erosion;
  // Weather creeps soil over a flow's margin.
  const lavaMargin = 0.015 + 0.06 * erosion;

  const place = createWetPlace();
  const { fields } = place.river;
  let rowZ = NaN;
  let belt = 0;

  return {
    at(cell, x, y, z, out) {
      ground.at(cell, x, y, z, place);
      const { height, wobble, broad, fine, river } = place;
      const sea = drowned || height < seaLevel;
      const above = height - seaLevel;
      const light = x * fx + y * fy;

      if (sea) {
        out.elevation = scale * seaLevel;
        out.wear = 0;
        const under = -above;
        // The ice first, as nothing shows under a whole sheet, nor life where ice holds most of a pixel. Water by a shore
        // is still and shallow, and freezes soonest.
        const inshore = drowned || !edge ? 0 : Math.exp(-under / (0.5 * shelfWidth));
        const cold = edge ? stirred(x, y, z, edge.at(x, y, z, 0) + 0.35 * inshore) : -Infinity;
        let covered = 0;
        if (cold > LAST_ICE) {
          floes(cell, x, y, z, cold, seaIce);
          covered = seaIce.cover;
          if (covered >= 1) {
            lay(out, UNIT['sea-ice'], seaIce.thin);
            return;
          }
        }
        const rock = drowned ? 0 : Math.min(1, fields[HARD]! + fields[RISING]!);
        let deep: number;
        if (drowned) deep = Math.max(0, shoal + kmDeep * under);
        else {
          // Down over the shelf, slowly, then off its edge. Banks on wide, soft shelves; none under a steep shore.
          const banks = shelfAt(x, y, z);
          const shelf = shelfWidth * Math.max(0.08, 1 - rock + 1.4 * banks);
          const breaks = SHELF_BREAK * Math.max(0.12, 0.75 - 1.6 * banks);
          deep =
            under < shelf ? breaks * (under / shelf) ** 1.2 : breaks + kmDeep * (under - shelf);
        }
        const bend = 0.15 * wobble;
        const current = flowAt(x + bend, y - bend, z);
        if (z !== rowZ) {
          rowZ = z;
          belt = beltAt(z);
        }
        // The open sea is nearly one colour: a little darker where dry winds sink and nothing stirs the water, a
        // little greener where it wells up and feeds what lives there.
        const dry = frame.dayside ? 0.4 - 1.1 * Math.max(0, light) ** 2 : belt;
        let mix = 0.94 + 0.1 * current + 0.03 * dry;
        const mud = drowned ? 0 : Math.max(fields[PAN]!, river.flow);
        mix -= (0.12 * erosion + 0.45 * mud) * Math.exp(-deep / MURKY);
        mix -= 0.95 * floorShows(deep);
        lay(out, UNIT.water, mix);
        if (alive && cold < SOLID && covered < 0.5) {
          const coast = drowned ? 0 : Math.exp(-under / (1.6 * shelfWidth + 0.02));
          const green = plankton(x, y, z, coast, cold);
          if (green > 0.01)
            layOver(out, UNIT.plankton, (rusting ? 0.25 : 0.75) - 0.9 * current, green);
        }
        layOver(out, UNIT['sea-ice'], seaIce.thin, covered);
        return;
      }

      const patch = damp(x, y, z);
      let ice = 0;
      let cold = -Infinity;
      if (edge) {
        // Not floes but snow: first on the heights and in cold hollows, and glaciers that carry it down the valleys past
        // where it falls.
        const lies = edge.at(x, y, z, km(broad));
        if (lies > -3) {
          const tongue =
            smoothstep(0.004, 0.035, river.valley) *
            smoothstep(-1.7, -0.3, lies) *
            smoothstep(0.05, 0.4, broad - seaLevel);
          cold = lies + 0.75 * patch + 0.3 * wobble + 0.6 * fine + 1.1 * tongue;
          ice = coverOf(cold, 0.3);
        }
      }

      // A sheet of ice fills the ground's hollows and hides most of its roughness.
      out.elevation = scale * (seaLevel + above * (1 - 0.65 * ice));
      out.wear = wear;
      if (craters) {
        stampCraters(craters, cell, x, y, z, Infinity, 0.6 * wobble, crater);
        out.elevation += crater.height;
        out.wear = clamp(wear * (1 - crater.fresh));
      }

      const hard = fields[HARD]!;
      const rising = fields[RISING]!;
      const { flow: stream, valley, gully } = river;
      const tone = toneAt(x, y, z);
      const wetness = fields[WET]! + 0.55 * stream + 0.32 * patch - 0.12 * above;
      const dry = 1 - Math.min(1, Math.max(0, wetness));

      // Dry ground goes by its rock: pale beds and red shields side by side; wet ground is darker, and more alike.
      lay(
        out,
        UNIT.soil,
        0.1 + 0.5 * wetness + (0.4 + 0.9 * dry) * tone + 0.3 * hard + 0.12 * patch + 0.1 * fine,
      );
      // Sand gathers on low, soft, dry ground, smooth and even.
      const sandy =
        0.62 * dry + 0.7 * tone - 0.75 * hard - 1.2 * rising - 0.35 * above + 0.12 * patch;
      layOver(
        out,
        UNIT.dunes,
        0.08 + 0.3 * tone + 0.25 * wobble + 0.1 * patch,
        coverOf(sandy - 0.36, 0.16),
      );
      // Rock where the soil can't stay: along mountain belts, on their crests more than in their valleys, and on the
      // hardest uplands, dark with varnish where it is dry.
      const crest = 0.9 * fine - 0.08 * gully - 2 * valley;
      const bare =
        1.5 * rising +
        0.42 * hard +
        0.12 * above +
        0.14 * crest +
        0.12 * patch -
        0.3 * wetness -
        0.6 * tone;
      layOver(
        out,
        UNIT['bare-rock'],
        0.74 + 0.6 * tone + 0.3 * patch + 0.1 * rising - 0.24 * crest,
        coverOf(bare - 0.62, 0.38),
      );
      // What rivers drop on their beds: pale silt where the ground is dry, whether or not water still comes.
      const bed = smoothstep(0.015, 0.07, valley) * smoothstep(0.35, 0.75, dry + 0.3 * tone);
      if (bed > 0)
        layOver(
          out,
          UNIT['sea-bed'],
          0.45 + 0.5 * tone + 0.6 * hard,
          0.85 * bed * (0.6 + 0.8 * patch),
        );

      const flows = lavaLevel - place.lavaOrder;
      const under = coverOf(flows, lavaMargin);
      if (under > 0) {
        // Wet ground rots lava to soil and dry wind buries it in dust, given time; what is dark is new.
        layOver(
          out,
          UNIT.lava,
          // One flow beside another, each its own age: dust-pale to dark, with an edge between.
          0.5 +
            0.3 * newness -
            0.35 * dry * (1 - hard) +
            0.42 * (smoothstep(-0.1, 0.1, tone + 0.3 * patch + 0.25 * fine) - 0.5) +
            0.5 * tone +
            0.2 * fine -
            2.2 * valley +
            0.25 * (rising + 0.3 * hard),
          under,
        );
      }
      const pan = fields[PAN]!;
      if (pan > 0.2) {
        // Salt and clay where water ends. On lava only a crust of it, so that the lava keeps its share; plants, too, find little soil on it.
        const salt = coverOf(pan + 0.45 * patch + 0.25 * fine - 0.42, 0.14) * dry;
        layOver(
          out,
          UNIT.salt,
          0.55 + 0.9 * patch + 0.5 * wetness + 0.5 * wobble,
          Math.min(salt, 1 - 0.75 * under),
        );
      }

      if (green > 0 && wetness > 0.2 && ice < 1) {
        const day = frame.dayside ? smoothstep(0, 0.22, light) : 1;
        const warm = smoothstep(
          TOO_COLD,
          TOO_COLD + 14,
          climate.at(x, y, z) - 9 * Math.max(0, above),
        );
        // By degrees from bare ground to steppe to forest, and never quite closed.
        const grows =
          Math.min(green, smoothstep(0.24, 0.78, wetness + 0.2 * patch) ** 0.9) *
          day *
          warm *
          (1 - 0.45 * Math.min(1, hard * hard + rising));
        layOver(
          out,
          UNIT.plants,
          0.9 * smoothstep(0.3, 1.1, wetness - 0.1 * tone) +
            0.4 * patch +
            0.3 * tone +
            0.15 * gully * hard -
            0.06,
          0.93 * grows * (1 - 0.8 * under),
        );
      }
      // The greatest rivers are a few km wide, far less than a pixel: a thin dark line in their green.
      if (stream > 0.7) layOver(out, UNIT.water, 0.95, 0.24 * smoothstep(0.7, 1, stream));
      // Snow stays on heights where the air is cold enough: some 6.5 K less for each km up. In patches, always less
      // than half of a pixel, so that the caps the facts give stay the only ice sheets.
      const snow =
        ice >= 1 || above < 0.8 || rising < 0.2
          ? 0
          : 0.48 *
            smoothstep(
              269,
              261,
              climate.at(x, y, z) - 6.5 * (scale * above + 0.5 * crest + 1.2 * patch),
            );
      // A thick sheet is smooth and white, but where the wind has swept it to old blue ice; peaks stand out of it.
      const peak =
        ice > 0.5
          ? 0.45 * smoothstep(0.25, 0.75, rising + 0.5 * crest) * smoothstep(3.5, 0.5, cold)
          : 0;
      layOver(
        out,
        UNIT['water-ice'],
        0.04 + 0.05 * tone + 0.06 * Math.max(0, patch) + 0.16 * rising,
        Math.max(Math.min(ice, 1 - peak), snow),
      );
    },
  };
};
