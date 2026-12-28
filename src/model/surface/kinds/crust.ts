/**
 * The broad lie of a wet world's land (sprint 16d's step 7b): what its crust has been through puts its seas,
 * mountains and old uplands where they are. Plates that move raise long belts of mountains where they
 * close and open rifts where they part; those that stopped leave worn belts; a crust that never moved in plates has
 * swells, sags and lava provinces. What its rivers then make of it is `rivers.ts`'s.
 *
 * After the "plates and climate first" picture of `planning/notes/blind-artist-16d/round-2-plates/`, the user's
 * choice after look 1.
 */

import { createRng, fork, next, range, type Rng } from '../../../foundation/math/rng';
import { cross, type Vec3 } from '../../../foundation/math/vec3';
import { craterField, createStamp, drawPlace, stampCraters, type Crater } from '../craters';
import type { SurfaceInput } from '../input';
import { createNoise, octavesOf } from '../noise';
import { chordOf, smoothstep } from '../sphere';

/**
 * How a world's crust has moved, as far as its saved facts tell:
 *
 * - `moving`: plates today. The facts hold no word on plates, but only plates (or tides, which have a trait of their
 *   own) make ground anew everywhere at once: the lava of a crust in one piece buries its ground little by
 *   little and is counted, in `lavaCover`, as are the basins it hasn't reached. So a world with live volcanoes, no
 *   lava-buried ground and no basin renews its ground by plates.
 * - `stopped`: no basin is left, but lava has begun to bury the ground: something renewed it whole, once. Unless its
 *   crust overturned (a trait), that was plates.
 * - `lid`: basins as old as the ground, or a crust that overturned: no belts are to be seen.
 *
 * Held to the histories of the 266 wet worlds with land in seeds 1 to 1200: all 80 whose plates move today are
 * `moving` and no other is; all 107 that never had plates are `lid`; of the 79 whose plates have stopped, 45 are
 * `stopped`, and the 34 whose basins or overturn hide it are `lid`, which claims nothing.
 */
export type Crust = 'moving' | 'stopped' | 'lid';

export function crustOf({ world }: Pick<SurfaceInput, 'world'>): Crust {
  const { cratering, traits, volcanic, ongoing } = world;
  const { basins = 0, lavaCover = 0 } = cratering ?? {};
  if (basins > 0) return 'lid';
  if (lavaCover === 0) {
    return volcanic && !traits.includes('tidally-heated') && !ongoing.includes('overturn')
      ? 'moving'
      : 'lid';
  }
  return traits.includes('overturned') ? 'lid' : 'stopped';
}

/** One place's crust; reused. */
export interface CrustPlace {
  /** The height, about −1.5 to 2.5, in units of the world's relief. */
  height: number;
  /** 0 to 1: how fast mountains rise here, so how steep rivers can keep them. */
  rising: number;
  /** 0 to 1: how hard and rough the rock is, against soft, flat beds of sediment. */
  hard: number;
  /** Under 0 in a basin that lava has flooded, over 0 in a dry one: where lava runs first and last. */
  flood: number;
}

export const createCrustPlace = (): CrustPlace => ({ height: 0, rising: 0, hard: 0, flood: 0 });

interface Plate {
  at: Vec3;
  /** A lead over its neighbours, so that some are wider than others. */
  lead: number;
  /** The axis it turns about, as long as it is fast. */
  spin: Vec3;
  /** How high it rides: thick crust or thin. */
  level: number;
  own: number;
}

function drawPlates(rng: Rng, count: number): Plate[] {
  const spacing = Math.sqrt((4 * Math.PI) / count);
  const plates: Plate[] = [];
  while (plates.length < count) {
    const at = drawPlace(rng);
    // Not two middles side by side: their border would be all there is of them.
    const near = Math.cos(0.55 * spacing);
    if (plates.some((p) => p.at.x * at.x + p.at.y * at.y + p.at.z * at.z > near)) continue;
    const axis = drawPlace(rng);
    const speed = range(rng, 0.4, 1);
    plates.push({
      at,
      lead: 0.5 * spacing * spacing * next(rng) ** 1.5,
      spin: { x: axis.x * speed, y: axis.y * speed, z: axis.z * speed },
      level: range(rng, -0.42, 0.34),
      own: next(rng),
    });
  }
  return plates;
}

/** What two plates do to each other at a place on their border; module-level so that a place allocates nothing. */
const borders = { height: 0, rising: 0, hard: 0, level: 0 };

/** One set of plates: what its borders and its own levels give a place, into `borders`. */
function plateField(
  rng: Rng,
  count: number,
  /** `old` ones have only worn joins, which raise and part no more. */
  old: boolean,
): (x: number, y: number, z: number, along: number, rough: number) => void {
  const plates = drawPlates(rng, count);
  const n = plates.length;
  const apart = new Float64Array(n * n);
  /** How fast each pair closes at a place is this vector's part along it: (spin a − spin b) × place, along a to b. */
  const pull = new Float64Array(3 * n * n);
  plates.forEach((a, i) =>
    plates.forEach((b, j) => {
      if (i === j) return;
      const to = { x: b.at.x - a.at.x, y: b.at.y - a.at.y, z: b.at.z - a.at.z };
      const long = Math.hypot(to.x, to.y, to.z);
      apart[i * n + j] = long;
      const spin = { x: a.spin.x - b.spin.x, y: a.spin.y - b.spin.y, z: a.spin.z - b.spin.z };
      // (s × p)·t = (t × s)·p
      const c = cross(to, spin);
      pull.set([c.x / long, c.y / long, c.z / long], 3 * (i * n + j));
    }),
  );
  const away = new Float64Array(n);
  return (x, y, z, along, rough) => {
    let first = 0;
    for (let k = 0; k < n; k++) {
      const { at, lead } = plates[k]!;
      const d = 2 - 2 * (x * at.x + y * at.y + z * at.z) - lead;
      away[k] = d;
      if (d < away[first]!) first = k;
    }
    let height = 0;
    let rising = 0;
    let hard = 0;
    let level = 0;
    let weights = 0;
    // Every plate's own level, blended over some of the way round a border.
    for (let k = 0; k < n; k++) {
      const gap = k === first ? 0 : (away[k]! - away[first]!) / (2 * apart[first * n + k]!);
      const w = Math.max(0, 1 - gap / 0.16) ** 2;
      weights += w;
      level += w * plates[k]!.level;
    }
    for (let k = 0; k < n; k++) {
      if (k === first) continue;
      const gap = (away[k]! - away[first]!) / (2 * apart[first * n + k]!);
      if (gap > 0.45) continue;
      // Where a third plate is nearer than this pair's border, their doings fade out, so that nothing is cut off where
      // three meet.
      let own = 1;
      for (let j = 0; j < n; j++) {
        if (j === k || j === first) continue;
        const other = (away[j]! - away[first]!) / (2 * apart[first * n + j]!);
        if (other < 0.05 + gap) own *= smoothstep(-0.05, 0.05, other - gap);
      }
      if (own === 0) continue;
      const a = Math.min(first, k);
      const b = Math.max(first, k);
      const pair = 3 * (a * n + b);
      // On which side of the border: under 0 on the first of the pair.
      const side = first === a ? -gap : gap;
      const closing = pull[pair]! * x + pull[pair + 1]! * y + pull[pair + 2]! * z;
      const lot = (plates[a]!.own * 7.13 + plates[b]!.own * 3.71) % 1;
      if (old) {
        // A join long since worn down: broad, uneven, and lost here and there.
        const wide = 0.05 + 0.06 * lot + 0.05 * along;
        const s = (side - 0.05 * (lot - 0.5) - 0.05 * rough) / Math.max(0.03, wide);
        const much = own * smoothstep(-0.22, 0.25, along + 0.5 * (lot - 0.4)) * Math.exp(-s * s);
        height += 0.5 * much;
        rising += 0.22 * much;
        hard += much;
      } else if (closing > 0) {
        // The thinner plate dives, and the mountains stand on the other, back from the border.
        const over = plates[a]!.level > plates[b]!.level ? -1 : 1;
        const much = own * Math.min(1, 1.5 * closing) * smoothstep(-0.4, 0.05, along);
        const wide = 0.026 + 0.035 * lot + 0.03 * Math.max(0, along);
        const s = (side * over - 0.045 + 0.05 * rough) / wide;
        const belt = much * Math.exp(-(s < 0 ? 1.7 : 0.8) * s * s);
        height += (1.35 + 0.9 * lot) * belt;
        rising += belt;
        hard += belt;
        // In front of it the crust bends down under its weight, and behind it broad uplands may rise.
        const front = s + 2.6;
        height -= 0.5 * much * Math.exp(-front * front);
        const back = (s - 2.8) / 1.7;
        height += 0.35 * lot * much * Math.exp(-back * back);
      } else {
        // Parting: a trough with raised shoulders that begins at a point and widens with the speed.
        const open = own * Math.min(1, 1.6 * -closing);
        const wide = 0.012 + 0.1 * open * (0.55 + 1.3 * Math.max(-0.35, along)) * (0.5 + lot);
        const s = (side + 0.04 * rough) / wide;
        const trough = smoothstep(0.05, 0.4, open) * Math.exp(-(s * s) * s * s);
        height -= 1.25 * trough;
        const shoulder = (Math.abs(s) - 1.75) / 0.5;
        const raised = open * Math.exp(-shoulder * shoulder);
        height += 0.3 * raised;
        rising += 0.3 * raised;
        hard += 0.4 * raised;
      }
    }
    borders.height = height;
    borders.rising = rising;
    borders.hard = hard;
    borders.level = level / weights;
  };
}

/** A bowl or a swell: round only at heart, as noise bends its outline. */
interface Bowl {
  at: Vec3;
  inverse: number;
  high: number;
}

/** Rad: basins at least this far across half are part of the broad crust; `smallBasins` has the rest. */
const WIDE_BASIN = 0.07;

/** How deep an old basin still is, as a share: rivers and seas have been filling it. */
const FILLED = 0.55;

/** The impact basins, or those of one size, at a place. */
function basinField(
  input: SurfaceInput,
  basins: readonly Crater[],
  scale: number,
): ((cell: number, x: number, y: number, z: number, bend: number, out: CrustPlace) => void) | null {
  if (basins.length === 0) return null;
  const field = craterField(input, basins);
  const stamp = createStamp();
  return (cell, x, y, z, bend, out) => {
    stampCraters(field, cell, x, y, z, Infinity, bend, stamp);
    out.height += (FILLED * stamp.height) / scale;
    out.hard += 0.5 * Math.max(0, stamp.crest);
    // From its rim in: the middle first, or last of all.
    if (stamp.flood < 0) out.flood -= 2.5 * smoothstep(0, 0.2, -1.08 - stamp.flood);
    else if (stamp.flood > 0) out.flood += 2.5 * smoothstep(0, 0.2, stamp.flood - 0.98);
  };
}

export type CrustField = (cell: number, x: number, y: number, z: number, out: CrustPlace) => void;

const wide = (input: SurfaceInput) => (b: Crater) => b.diameter / 2 / input.radius >= WIDE_BASIN;

/** The basins too small for the broad crust, to be added where there is the detail for them; null with none. */
export const smallBasins = (input: SurfaceInput, basins: readonly Crater[], scale: number) =>
  basinField(
    input,
    basins.filter((b) => !wide(input)(b)),
    scale,
  );

/** `scale`: km for a unit of height. */
export function crustField(
  input: SurfaceInput,
  basins: readonly Crater[],
  scale: number,
): CrustField {
  const root = fork(createRng(input.world.seed), 'crust');
  const rng = fork(root, 'plates');
  const kind = crustOf(input);
  const swell = octavesOf(createNoise(fork(root, 'swells')), range(rng, 1.1, 1.9), 4, 0.52);
  const bend = createNoise(fork(root, 'bends'));
  const bendX = octavesOf(bend, 2.3, 3, 0.55);
  const bendY = octavesOf(createNoise(fork(root, 'bends-2')), 2.3, 3, 0.55);
  const alongAt = octavesOf(createNoise(fork(root, 'along')), 2.6, 2);
  const roughAt = octavesOf(createNoise(fork(root, 'rough')), 7, 2);
  const hardAt = octavesOf(createNoise(fork(root, 'provinces')), 2.2, 3, 0.6);
  const moving =
    kind === 'moving'
      ? plateField(fork(root, 'moving'), 9 + Math.floor(6 * next(rng)), false)
      : null;
  const joins =
    kind === 'lid' ? null : plateField(fork(root, 'joins'), 8 + Math.floor(4 * next(rng)), true);
  const joined = kind === 'stopped' ? range(rng, 1.3, 1.8) : 0.9;

  const bowls: Bowl[] = [];
  const bowl = (from: number, to: number, high: number) =>
    bowls.push({
      at: drawPlace(rng),
      inverse: 1 / chordOf(range(rng, from, to)),
      high,
    });
  // Ground that sags as the crust cools or fills with sediment…
  for (let k = 0; k < 7; k++) bowl(0.18, 0.5, -range(rng, 0.25, 0.75));
  // …and that swells over warm rock rising from below, the chief relief of a crust in one piece (Venus's, Mars's).
  const swells = kind === 'lid' ? 5 + Math.floor(5 * next(rng)) : 2;
  for (let k = 0; k < swells; k++)
    bowl(0.2, 0.5, range(rng, 0.35, 1) * (kind === 'lid' ? 1.2 : 0.6));

  const great = basinField(input, basins.filter(wide(input)), scale);

  return (cell, x, y, z, out) => {
    // Bent first, so that no border is an arc and no bowl a circle.
    const bx = bendX(x, y, z);
    const by = bendY(x, y, z);
    const px = x + 0.3 * bx;
    const py = y + 0.3 * by;
    const pz = z + 0.3 * (0.7 * bx - 0.7 * by);
    const long = Math.sqrt(px * px + py * py + pz * pz);
    const [qx, qy, qz] = [px / long, py / long, pz / long];
    const along = alongAt(x, y, z);
    const rough = roughAt(x, y, z);
    const province = hardAt(x, y, z);
    out.height = 0.95 * swell(x, y, z);
    out.rising = 0.06 + 0.2 * Math.max(0, province);
    out.hard = smoothstep(-0.3, 0.42, province);
    out.flood = 0;
    if (moving) {
      moving(qx, qy, qz, along, rough);
      out.height += borders.height + borders.level;
      out.rising += borders.rising;
      out.hard += borders.hard;
    }
    if (joins) {
      joins(qy, qz, qx, along, rough);
      out.height += joined * borders.height + 0.5 * borders.level;
      out.rising += joined * borders.rising;
      out.hard += borders.hard;
    }
    for (const { at, inverse, high } of bowls) {
      const r2 = Math.max(0, 2 - 2 * (qx * at.x + qy * at.y + qz * at.z)) * inverse * inverse;
      if (r2 >= 1) continue;
      const s = 1 - r2;
      out.height += high * s * s;
      if (high > 0) out.hard += 0.5 * s;
    }
    if (great) great(cell, x, y, z, 0.6 * rough, out);
    out.rising = Math.min(1, out.rising);
    out.hard = Math.min(1, out.hard);
  };
}
