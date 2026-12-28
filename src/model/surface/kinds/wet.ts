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
import { basinCraters, leastCrater, type Prepare } from './ground';
import { createWetPlace, wetGround } from './wetGround';

/** K: the sea freezes, a little under water's own point for its salt (the Earth's, at 3.5%). */
const SEA_FREEZES = 271.35;

/** rad and h: where the Earth's dry belts lie, at its spin and size. */
const EARTH_BELT = (28 * Math.PI) / 180;
const EARTH_SPIN = 6371 / 23.93;

/**
 * km of depth by which the sea floor's light falls to a third. In truth a few tens of metres; drawn out as
 * maps of the Earth with its sea floor are, so that shelves and ridges show (S16d-2's stretch).
 */
const SEA_CLEAR = 1.3;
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

export const wet: Prepare = (input, features, width) => {
  const { world, frame, radius } = input;
  const ground = wetGround(input, basinCraters(features), width);
  const { seaLevel, lavaLevel, scale, drowned } = ground;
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
  // The less sea there is to rain from, the drier the land; heat dries it too.
  const dryness =
    0.78 - 0.5 * Math.sqrt(water.cover) + 0.22 * smoothstep(305, 400, world.temperature);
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

  return {
    at(cell, x, y, z, out) {
      ground.at(cell, x, y, z, place);
      const { height, wobble, chain } = place;
      const sea = drowned || height < seaLevel;
      const fine = mottleAt(x, y, z);
      const above = height - seaLevel;

      let ice = false;
      // High ground is colder, and open water slower to freeze.
      const lift = sea ? -0.12 : Math.min(0.5, 1.2 * above);
      if (cap !== null) ice = 1 - Math.abs(z) < (1 - cap) * (1 + 0.8 * wobble + 0.25 * lift);
      else if (night !== null) ice = x * fx + y * fy < night + 0.45 * wobble + 0.15 * lift;

      if (sea) {
        out.elevation = scale * seaLevel;
        out.wear = 0;
        if (ice) {
          out.unit = UNIT['sea-ice'];
          // Floes and leads.
          out.mix = clamp(0.25 + 0.8 * wobble + 0.9 * fine);
          return;
        }
        out.unit = UNIT.water;
        const deep = shoal - kmDeep * above;
        const bend = 0.12 * bendAt(x, y, z);
        const current = flowAt(x + bend, y - bend, z);
        // Clear and dark where dry winds sink and nothing stirs the water; paler where it wells up.
        const winds = windsAt(x, y, z);
        // …and clouded along the ridges of a world whose sea floor still erupts.
        const vents = venting ? 0.55 * chain * (0.5 + current) : 0;
        out.mix = clamp(
          (1 - 0.95 * Math.exp(-deep / SEA_CLEAR)) * (0.76 + 0.55 * current + 0.16 * winds - vents),
        );
        return;
      }

      out.elevation = scale * height;
      out.wear = wear;
      if (craters) {
        stampCraters(craters, cell, x, y, z, Infinity, 0.6 * wobble, crater);
        out.elevation += crater.height;
        out.wear = wear * (1 - crater.fresh);
      }
      if (ice) {
        out.unit = UNIT['water-ice'];
        out.mix = clamp(0.05 + 0.12 * fine + 0.3 * chain);
        return;
      }
      const winds = windsAt(x, y, z);
      const dry =
        dryness + 0.42 * winds + 0.5 * Math.min(0.5, above) - 0.12 + 1.5 * moistAt(x, y, z);
      if (place.lavaOrder < lavaLevel) {
        out.unit = UNIT.lava;
        // Wet ground rots lava to soil and dry wind buries it in dust; what is dark is new.
        const dusty = 0.3 * winds + 0.3 * (dryness - 0.6) - 0.35 * Math.min(0.5, above);
        out.mix = clamp(0.5 - dusty - 1.5 * moistAt(y, z, x) + 0.3 * fine + 0.3 * chain);
        return;
      }
      // Bare rock on the heights, broken by the finer relief, and soil or sand below.
      const bare = chain * (1 + 1.4 * fine) + 0.3 * above;
      if (bare > 0.55) {
        out.unit = UNIT['bare-rock'];
        out.mix = clamp(0.35 + 0.5 * (1 - dry) + 0.8 * fine);
      } else {
        out.unit = UNIT.soil;
        out.mix = clamp(1 - dry + 0.25 * fine);
      }
    },
  };
};

const clamp = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
