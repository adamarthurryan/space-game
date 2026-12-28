/**
 * Worlds with open water: continents, dry worlds with a few small seas, and worlds of sea alone
 * (sprint 16d's step 4). The sea lies over exactly the share the facts give it, in the lowest ground. The
 * land goes by what makes ground differ where nothing grows: how wet it is, how warm, what lava has
 * covered, and whether its air holds oxygen to rust it (`paint.ts`). Life's own tint, dried seas and
 * clouds come with later steps.
 */

import { createRng, fork } from '../../../foundation/math/rng';
import { climateOf } from '../climate';
import { CRATER_CAP, craterField, createStamp, drawCraters, stampCraters } from '../craters';
import type { SurfaceInput } from '../input';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { smoothstep } from '../sphere';
import { UNIT } from '../units';
import { basinCraters, clamp, coverOf, lay, layOver, leastCrater, type Prepare } from './ground';
import { createWetPlace, erosionOf, wetGround } from './wetGround';

/** K: the sea freezes, a little under water's own point for its salt (the Earth's, at 3.5%). */
const SEA_FREEZES = 271.35;

/** rad and h: where the Earth's dry belts lie, at its spin and size. */
const EARTH_BELT = (28 * Math.PI) / 180;
const EARTH_SPIN = 6371 / 23.93;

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
 * How dry the winds make each latitude, −1 to 1, on a world that turns freely: rain where air rises, at
 * the equator, and deserts where it sinks. The belt nears the equator as spin and size grow; the power of a half
 * lies between a fixed belt and the 1 / (spin × radius) of Held & Hou (1980), who leave out the storms
 * outside it. A slow world has one great cell from equator to pole, and no belt. Tilted worlds'
 * seasons carry the rain back and forth, which evens it out.
 */
function beltsOf({ radius, dayHours, tilt }: SurfaceInput): (z: number) => number {
  const edge = EARTH_BELT * Math.sqrt(EARTH_SPIN / (radius / dayHours));
  const strength = Math.max(0, (3 * Math.cos(tilt) ** 2 - 1) / 2);
  return (z) => {
    const latitude = Math.asin(Math.min(1, Math.abs(z)));
    const dry = Math.exp(-(((latitude - edge) / (0.42 * edge)) ** 2));
    const wet = Math.exp(-((latitude / (0.5 * edge)) ** 2));
    return strength * (dry - 0.8 * wet);
  };
}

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

/** What the land's colours go by on the whole, before place. */
export function landOf({ world }: Pick<SurfaceInput, 'world'>): {
  /** The less sea there is to rain from, the drier the land; heat dries it too. */
  dryness: number;
  /** Lava still new and dark, 1, to lava buried in dust and rotted to soil, −1, by its age. */
  newness: number;
} {
  return {
    dryness:
      0.78 -
      0.5 * Math.sqrt(world.water?.cover ?? 0) +
      0.22 * smoothstep(305, 400, world.temperature),
    newness: 1 - 2 * smoothstep(6.5, 9.3, Math.log10(Math.max(1, world.surfaceAge))),
  };
}

export const wet: Prepare = (input, features, width) => {
  const { world, frame, radius } = input;
  const ground = wetGround(input, basinCraters(features), width);
  const { seaLevel, lavaLevel, scale, drowned } = ground;
  const erosion = erosionOf(input);
  const root = createRng(world.seed);
  const moist = createNoise(fork(root, 'moisture'));
  const moistAt = octavesOf(moist, 2.1, 3, 0.55);
  const mottle = createNoise(fork(root, 'mottle'));
  const mottleAt = octavesOf(mottle, 14, Math.min(4, octavesFor(14, width)), 0.7);
  const drawn = drawCraters(input, leastCrater(input, width), 0);
  const craters = drawn.length > 0 ? craterField(input, drawn) : null;
  const crater = createStamp();
  const wear = Math.min(1, ((world.cratering?.density ?? 0) / CRATER_CAP) ** 0.25);

  const water = world.water!;
  const { dryness, newness } = landOf(input);
  const beltAt = beltsOf(input);
  const fx = Math.cos(frame.facing ?? 0);
  const fy = Math.sin(frame.facing ?? 0);

  // km of sea over the ground here: the facts' mean where there is sea, the relief stretched to fit it. The cover
  // rule makes that 3.8 km on any world with land; under a deeper sea the floor keeps its own relief.
  const mean = water.depth / water.cover;
  const kmDeep = ground.drowned ? SEA_FLOOR : mean / Math.max(1e-6, ground.seaDepth);
  const shoal = ground.drowned ? mean - SEA_FLOOR * ground.seaDepth : 0;

  // Currents: eddies as wide as the spin lets them be, so many on a fast world and a few great ones
  // on a slow one.
  const eddies = Math.max(1.5, Math.min(9, 5 * Math.sqrt(radius / input.dayHours / EARTH_SPIN)));
  const flow = createNoise(fork(root, 'currents'));
  const flowAt = octavesOf(flow, eddies, Math.min(4, octavesFor(eddies, width)), 0.6);
  const bendAt = octavesOf(flow, eddies / 2, 2);

  const cap =
    world.ice.capEdge === undefined ? null : Math.sin((world.ice.capEdge * Math.PI) / 180);
  const night = nightIceFrom(input);

  const place = createWetPlace();
  let rowZ = NaN;
  let belt = 0;

  // Under a star that never moves the rain falls beneath it, where the warm air rises.
  const windsAt = (x: number, y: number, z: number): number => {
    if (frame.dayside) return 0.4 - 1.1 * Math.max(0, x * fx + y * fy) ** 2;
    if (z !== rowZ) {
      rowZ = z;
      belt = beltAt(z);
    }
    return belt;
  };
  const venting = world.volcanic;
  // A shelf is the sediment the land has shed: as wide as the weather has been busy.
  const shelfWidth = 0.008 + 0.05 * erosion;
  // Weather creeps soil over a flow's margin.
  const lavaMargin = 0.01 + 0.05 * erosion;
  // The ice's edge comes and goes with the seasons, so it thins over some of its reach.
  const capThins = cap === null ? 0 : 0.18 * (1 - cap);

  return {
    at(cell, x, y, z, out) {
      ground.at(cell, x, y, z, place);
      const { height, wobble, chain, broad, worn } = place;
      const sea = drowned || height < seaLevel;
      const fine = mottleAt(x, y, z);
      const above = height - seaLevel;

      let ice = 0;
      // High ground is colder, and open water slower to freeze. By the broad lie of the land, as ice flows.
      const lift = sea ? -0.12 : Math.min(0.5, 1.2 * Math.max(0, broad - seaLevel));
      if (cap !== null) {
        const edge = (1 - cap) * (1 + 0.4 * wobble + 0.25 * lift + 0.2 * fine);
        ice = coverOf(edge - (1 - Math.abs(z)), capThins);
      } else if (night !== null) {
        const edge = night + 0.17 * wobble + 0.15 * lift + 0.05 * fine;
        ice = coverOf(edge - (x * fx + y * fy), 0.08);
      }

      if (sea) {
        out.elevation = scale * seaLevel;
        out.wear = 0;
        const under = -above;
        let deep: number;
        if (drowned) deep = Math.max(0, shoal + kmDeep * under);
        else {
          // Down over the shelf, slowly, then off its edge.
          const shelf = shelfWidth * Math.max(0.15, 1 - chain + 1.5 * wobble);
          const breaks = SHELF_BREAK * Math.max(0.12, 0.8 + 2 * moistAt(z, x, y));
          deep =
            under < shelf ? breaks * (under / shelf) ** 1.5 : breaks + kmDeep * (under - shelf);
        }
        const bend = 0.12 * bendAt(x, y, z);
        const current = flowAt(x + bend, y - bend, z);
        // The open sea is nearly one colour: a little darker where dry winds sink and nothing stirs the water, a
        // little greener where it wells up and feeds what lives there.
        let mix = 0.94 + 0.1 * current + 0.03 * windsAt(x, y, z);
        mix -= 0.2 * erosion * Math.exp(-deep / MURKY);
        // Gas and mineral from a volcano whose top is near the surface stain the water over it.
        if (venting && chain > 0) mix -= 0.12 * chain * Math.exp(-deep / 0.3);
        mix -= 0.95 * floorShows(deep);
        lay(out, UNIT.water, mix);
        // Floes and leads, thinner towards the open water.
        layOver(out, UNIT['sea-ice'], 0.55 - 0.35 * ice + 0.6 * wobble + 0.7 * fine, ice);
        return;
      }

      out.elevation = scale * height;
      out.wear = wear;
      if (craters) {
        stampCraters(craters, cell, x, y, z, Infinity, 0.6 * wobble, crater);
        out.elevation += crater.height;
        out.wear = clamp(wear * (1 - crater.fresh));
      }
      const winds = windsAt(x, y, z);
      const dry =
        dryness + 0.42 * winds + 0.5 * Math.min(0.5, above) - 0.12 + 1.5 * moistAt(x, y, z);
      // Soil or sand, wetter on the filled lowlands by the shore; bare rock on the heights, broken by the finer
      // relief and thinning out downhill.
      lay(out, UNIT.soil, 1 - dry + 0.25 * fine + 0.12 * worn);
      const bare = chain * (1 + 0.6 * fine) + 0.3 * above;
      layOver(
        out,
        UNIT['bare-rock'],
        0.35 + 0.5 * (1 - dry) + 0.45 * fine,
        coverOf(bare - 0.55, 0.35),
      );
      const flows = lavaLevel - place.lavaOrder;
      if (flows > -lavaMargin) {
        // Wet ground rots lava to soil and dry wind buries it in dust, given time; what is dark is new.
        const dusty = 0.3 * winds + 0.3 * (dryness - 0.6) - 0.35 * Math.min(0.5, above);
        layOver(
          out,
          UNIT.lava,
          0.5 + 0.3 * newness - dusty - 1.5 * moistAt(y, z, x) + 0.3 * fine + 0.3 * chain,
          coverOf(flows, lavaMargin),
        );
      }
      layOver(out, UNIT['water-ice'], 0.05 + 0.12 * fine + 0.3 * chain, ice);
    },
  };
};
