/**
 * Volcanoes and rifts (sprint 16d's step 7): where they stand, their shape, the lava that ran from them, and
 * what they threw out: round about where there is no air, and drawn out down the wind where there is.
 *
 * Their numbers and sizes are judged from Venus, Mars and Io, on general knowledge; no source was read for
 * them. The facts say only that a world is volcanic, how much lava covers it, and what its air is.
 */

import { createRng, fork, next, range, type Rng } from '../../foundation/math/rng';
import { cross, normalize, type Vec3 } from '../../foundation/math/vec3';
import { drawPlace, gridOf, oldestGround, streakAt, type ByCell } from './craters';
import type { SurfaceInput } from './input';
import { flowLooks, GREY, groundYears, type FlowLook } from './lavaWear';
import { createNoise, octavesOf } from './noise';
import { evenPoints, smoothstep } from './sphere';
import { windOf } from './winds';

/** Directions round a volcano that its flows are kept ready for. */
const AROUND = 256;
/** Flows of three ages, the newest last. */
const AGES = 3;
/** Steps of `AROUND` over which a tongue's side thins out, either way: some 20 to 30 km on a great shield. */
const SIDES = 2.5;
/** How far noise bends a tongue aside, turns at a foot's distance from its vent: some 30° where it bends most (a judgement). */
const BENDS = 0.09;
/** …and the tongues that lie on it, each with its own years: of its later life, one over another, and of its last eruption. */
const LATE = 4;

export interface Volcano {
  at: Vec3;
  /** Rad: of the mountain's foot; of a flood-basalt province, about a third of how far its lava ran. */
  foot: number;
  /** km. */
  height: number;
  /** Rad across half, and km deep. */
  caldera: number;
  pit: number;
  /** How far lava ran, in feet, by age and direction: all it ever covered. */
  flows: Float32Array;
  /**
   * How far its later tongues ran, by age and direction, within that; null where eruptions follow
   * hard on each other, and each age covers all it reached.
   */
  tongues: Float32Array | null;
  /** What each age of flow looks like: of `flows`, or its shield and then each of `tongues`. */
  looks: readonly (FlowLook & { frayed: number })[];
  /** How rich in iron its rock is beside the world's own lava, as a `mix`: its own, as each fed on its own melt. */
  rock: number;
  /** Years since it last erupted; 0 for one that still does. */
  rested: number;
  /** Ash: rad to its edge with no air, and how far down the wind with some. */
  halo: number;
  plume: { down: Vec3; across: Vec3; length: number; bend: number } | null;
  /** K: of the lava open in it today; 0 for one at rest. */
  heat: number;
  /** A fissure's half length, rad, along `along`: a province's lava comes up in a line, and some volcanoes' last lava. */
  fissure: number;
  /** A flood-basalt province, running today. */
  province: boolean;
  along: Vec3;
  own: number;
}

/** m/s²: Mars, whose Olympus Mons stands about 22 km high: as high as a mountain gets, which goes as 1 / gravity. */
const MARS_GRAVITY = 3.71;
const HIGHEST = 22;
/** km: the least drawn one by one, and the widest but for a province. */
const LEAST = 110;
const WIDEST = 900;
/** Fresh basalt comes up at about 1,400 to 1,500 K. */
const LAVA_HEAT = 1450;

/**
 * How many of a world's great volcanoes have lava so new that nothing has dulled it. The Earth has some forty to fifty eruptions
 * going on at any time, among about 1,300 volcanoes that have erupted in 10,000 years (Smithsonian Global Volcanism
 * Program, quoted from memory), and flows stay black far longer than they run. That is for the least of them: the wider one
 * is, the longer it has been fed, and the likelier it still is (a judgement). Under tides, as on Io, most are at it.
 */
const ACTIVE = 0.08;
/** How many shields' last lava came out of a crack along a rift in their side, as Hawaii's does: a judgement. */
const CRACKS = 0.4;
/**
 * How far either side of its end a flow thins out, as a share of its length: just run, and as old as any that shows. The newest has no
 * line for an edge either: a field of flows ends in many single ones, a few km wide, with older ground between, over some tens of km.
 */
const CRISP = 0.2;
const WORN = 0.4;
/** How much darker or paler one volcano's rock is than the world's lava, either way, as `mix`: as one flow of a plain than another. */
const OWN_ROCK = 0.3;

/**
 * How ragged a world's oldest lava has grown at its shores, 0 to 1: on a young world even the first is not so old. Where the facts date
 * nothing, as on most volcanic planets, it may be as old as any.
 */
export function dulledBy(input: SurfaceInput): number {
  const { surfaceAge, cratering } = input.world;
  const dated = surfaceAge > 0 || (cratering?.dated ?? []).length > 0;
  return dated ? Math.min(1, oldestGround(input) / GREY) : 1;
}

/** Whether this much air, bar, carries ash along rather than letting it fly: about a hundredth of the Earth's. */
const CARRIES = 0.01;

/** Whether the crust is pulled apart anywhere: by the heat that drives volcanoes, or by tides. */
export const hasRifts = ({ world }: Pick<SurfaceInput, 'world'>): boolean =>
  world.volcanic || world.traits.includes('tidally-heated');

/** One place's part of a rift; reused. */
export interface Rift {
  /** Across it, in halves of its width, from its middle; signed. */
  off: number;
  /** 0 to 1: how much of a rift there is here. */
  much: number;
  /** About ±0.5: which of its faults cut here, and where along each. */
  fault: number;
}

/** Rad: half the width of a belt of faults: Venus's and the Earth's are some hundreds of km across, trough and all. */
const RIFT = 0.045;

/** Rifts run where a slow field is zero, and die out along their length. */
export function riftsOf(
  input: SurfaceInput,
): ((x: number, y: number, z: number, out: Rift) => void) | null {
  if (!hasRifts(input)) return null;
  const rng = fork(createRng(input.world.seed), 'rifts');
  const frequency = range(rng, 0.9, 1.7);
  const lines = octavesOf(createNoise(rng), frequency, 5, 0.42);
  const lengths = octavesOf(createNoise(rng), 2.6, 3);
  const faults = octavesOf(createNoise(rng), 6, 3, 0.6);
  // Some worlds are torn all over, and some hardly.
  const from = range(rng, -0.05, 0.2);
  return (x, y, z, out) => {
    out.much = 0;
    const f = lines(x, y, z) / (1.25 * frequency * RIFT);
    if (Math.abs(f) > 1.6) return;
    const along = lengths(x, y, z);
    // Narrower towards its ends.
    const much = smoothstep(from, from + 0.22, along);
    if (much === 0) return;
    out.off = f / (0.35 + 0.65 * much);
    out.much = much * (1 - smoothstep(0.7, 1.5, Math.abs(out.off)));
    out.fault = faults(x, y, z);
  };
}

/** km up or down at a place in a rift: a broad trough, stepped by faults that begin and end alongside each other. */
export function riftRelief({ off, much, fault }: Rift, deep: number): number {
  if (much === 0) return 0;
  const trough =
    0.3 * Math.exp(-(((Math.abs(off) - 0.75) / 0.3) ** 2)) - 0.8 * Math.exp(-((off / 0.4) ** 2));
  // Blocks tilted between faults: each a long slope one way and a short one the other.
  const block = 2.6 * off + 1.6 * fault + 40;
  const n = Math.floor(block);
  const t = block - n;
  const step = t < 0.78 ? t / 0.78 : (1 - t) / 0.22;
  // Some faults have moved far more than others, and none all along.
  const moved = smoothstep(-0.25, 0.35, Math.sin(12.9 * n + 1.7) * 0.3 + (n % 2 ? fault : -fault));
  return deep * much * (trough + 0.75 * step * moved);
}

function drawFlows(rng: Rng, province: boolean): Float32Array {
  const out = new Float32Array(AGES * AROUND);
  for (let age = 0; age < AGES; age++) {
    const count = [8, 6, 4][age]! + Math.floor(4 * next(rng));
    const lobes = Array.from({ length: count }, () => ({
      at: 2 * Math.PI * next(rng),
      // A few run far past the rest.
      length: 1.2 + ([3.6, 2.8, 2.4][age]! + (province ? 0.4 : 0)) * next(rng) ** 1.6,
      wide: range(rng, 0.22, [0.75, 0.55, 0.4][age]!) * (province ? 1.3 : 1),
    }));
    const least = [1.25, 0.6, 0.1][age]!;
    const row = age * AROUND;
    out.fill(least, row, row + AROUND);
    for (const { at, length, wide } of lobes) {
      // Twice its width to either side; past that nothing is left of it.
      const step = (2 * Math.PI) / AROUND;
      const first = Math.ceil((at - 2 * wide) / step);
      const last = Math.min(first + AROUND - 1, Math.floor((at + 2 * wide) / step));
      for (let k = first; k <= last; k++) {
        const across = ((k * step - at) / wide) ** 2;
        const into = row + ((k + AROUND) % AROUND);
        // Blunt at its end, as a flow is.
        out[into] = Math.max(out[into]!, length * Math.exp(-across * across));
      }
    }
  }
  return out;
}

/**
 * A great shield is the sum of thin flows from all of its life, most of them long as grey as each other. One eruption is
 * only a tongue or two, long and narrow, down one side of it, as Mauna Loa's are and those on Venus's shields. They keep to
 * the ground its flows have covered, where these ran farthest.
 */
function drawTongues(rng: Rng, flows: Float32Array): Float32Array {
  const out = new Float32Array(LATE * AROUND);
  let longest = 0;
  for (let k = 0; k < AROUND; k++) if (flows[k]! > flows[longest]!) longest = k;
  const step = (2 * Math.PI) / AROUND;
  for (let age = 0; age < LATE; age++) {
    const last = age === LATE - 1;
    const count = last ? 1 + Math.floor(2.5 * next(rng)) : 2 + Math.floor(2.5 * next(rng));
    const row = age * AROUND;
    out.fill(0.08, row, row + AROUND);
    const side = last ? longest * step : 0;
    for (let n = 0; n < count; n++) {
      const at = last ? side + range(rng, -0.6, 0.6) : 2 * Math.PI * next(rng);
      const wide = last ? range(rng, 0.09, 0.2) : range(rng, 0.1, 0.34);
      const reach = last ? range(rng, 0.6, 0.95) : range(rng, 0.45, 0.95);
      // As far as the field runs hereabouts. Were it to follow the field's every lobe, its sides would be as sharp as theirs.
      let sum = 0;
      let met = 0;
      for (let k = Math.ceil((at - wide) / step); k <= (at + wide) / step; k++, met++) {
        sum += flows[((k % AROUND) + AROUND) % AROUND]!;
      }
      const length = (reach * sum) / met;
      const first = Math.ceil((at - 2 * wide) / step);
      for (let k = first; k <= (at + 2 * wide) / step; k++) {
        const across = ((k * step - at) / wide) ** 2;
        const around = ((k % AROUND) + AROUND) % AROUND;
        const into = row + around;
        out[into] = Math.max(out[into]!, length * Math.exp(-across * across));
      }
    }
  }
  return out;
}

/**
 * `streakAt`, so many `times` round a vent, by `turn` (1 is once round). The last of them runs into the first: without that every field of flows
 * would be cut along a straight line due west of its vent.
 */
function fingersAt(times: number, turn: number, start: number, outward: number): number {
  const w = (turn - Math.floor(turn)) * times;
  const here = streakAt(w + start, outward);
  const last = w - (times - 1);
  return last <= 0 ? here : here + last * (streakAt(w - times + start, outward) - here);
}

/**
 * Where eruptions never let up, under tides or in a flood that runs today, a flow's look goes by how lately it was covered again, not by
 * years: `tone` 0 to 1 for the oldest that still shows to the last.
 */
const keptNew = (tone: number): FlowLook & { frayed: number } => ({
  skin: smoothstep(0.25, 1, tone),
  strewn: 0.6 * (1 - tone),
  recent: tone,
  frayed: CRISP + (WORN - CRISP) * (1 - tone) ** 2,
});

/** Each world's, as its features and every size of its map ask for them. Only a saving of time. */
const known = new WeakMap<SurfaceInput, Volcano[]>();

/** A volcanic world's volcanoes, largest first after its provinces; none on any other. */
export function volcanoesOf(input: SurfaceInput): readonly Volcano[] {
  const { world, radius, gravity } = input;
  if (!world.volcanic) return [];
  const kept = known.get(input);
  if (kept) return kept;
  const root = createRng(world.seed);
  const rng = fork(root, 'volcanoes');
  const tides = world.traits.includes('tidally-heated');
  const pressure = world.atmosphere.pressure ?? 0;
  const wind = windOf(input);
  const lookAt = flowLooks(input);
  const oldest = groundYears(input);
  const rifts = riftsOf(input);
  const found: Rift = { off: 0, much: 0, fault: 0 };
  const onRift = rifts
    ? evenPoints(6000).filter((p) => {
        rifts(p.x, p.y, p.z, found);
        return found.much > 0.6 && Math.abs(found.off) < 0.5;
      })
    : [];
  // They gather over a few hot places, as on Tharsis, and along rifts; the rest stand anywhere.
  const rises = Array.from({ length: 1 + Math.floor(3 * next(rng)) }, () => drawPlace(rng));
  const placed = (): Vec3 => {
    const u = next(rng);
    if (u < 0.3 && onRift.length > 0) return onRift[Math.floor(next(rng) * onRift.length)]!;
    const free = drawPlace(rng);
    if (u > 0.65) return free;
    const rise = rises[Math.floor(next(rng) * rises.length)]!;
    const near = 0.45;
    return normalize({
      x: rise.x + near * free.x,
      y: rise.y + near * free.y,
      z: rise.z + near * free.z,
    });
  };

  const make = (at: Vec3, km: number, province: boolean): Volcano => {
    const own = fork(rng, `volcano-${out.length}`);
    const foot = km / 2 / radius;
    // Shields, as Venus's: a kilometre or three high and hundreds across, seen by their flows, not their height.
    const steep = range(own, 0.008, 0.035) * (tides ? 0.35 : 1) * (province ? 0.12 : 1);
    const height = Math.min(steep * (km / 2), (HIGHEST * MARS_GRAVITY) / gravity);
    const caldera = foot * (tides ? range(own, 0.16, 0.34) : range(own, 0.09, 0.2));
    const active = province || next(own) < (tides ? 0.6 : (ACTIVE * km) / LEAST);
    // Thrown at some hundreds of m/s, as from the Moon's old vents and Io's: v² / g to where it lands.
    const thrown = range(own, 400, tides ? 1000 : 800) ** 2 / gravity / 1000;
    const down = wind(at);
    // The wind isn't the same all the time.
    const swing = range(own, -0.35, 0.35);
    const side = cross(at, down);
    const turned = (a: number, b: number): Vec3 => ({
      x: a * down.x + b * side.x,
      y: a * down.y + b * side.y,
      z: a * down.z + b * side.z,
    });
    const line = range(own, 0, Math.PI);
    const steady = province || tides;
    const flows = drawFlows(own, province);
    const looks = fork(own, 'looks');
    // It has been at rest since any time at all, and before that was fed for some part of the time the ground has stood.
    const rested = active ? 0 : next(looks) * oldest;
    const fed = (oldest - rested) * range(looks, 0.3, 1);
    // What one sees of a shield is flows from all through that; its later tongues lie on it, newer and newer.
    const years = [0.5, 0.3, 0.17, 0.07, 0].map((s) => rested + fed * s * range(looks, 0.7, 1.3));
    const crack = !steady && next(looks) < CRACKS;
    return {
      at,
      foot,
      height,
      caldera: province ? 0 : caldera,
      pit: Math.min(0.45 * height, (3 * MARS_GRAVITY) / gravity),
      flows,
      tongues: steady ? null : drawTongues(looks, flows),
      looks: steady
        ? (province
            ? [0.75, 0.9, 1]
            : [range(own, 0, 0.45), range(own, 0.3, 0.75), active ? 1 : range(own, 0.5, 0.95)]
          ).map(keptNew)
        : years.map((y) => ({
            ...lookAt(y),
            frayed: CRISP + (WORN - CRISP) * Math.sqrt(Math.min(1, y / oldest)),
          })),
      rock: steady ? 0 : range(looks, -OWN_ROCK, OWN_ROCK),
      rested,
      halo: Math.min(0.35, thrown / radius),
      plume:
        pressure >= CARRIES
          ? {
              down: turned(Math.cos(swing), Math.sin(swing)),
              across: turned(-Math.sin(swing), Math.cos(swing)),
              length: Math.min(0.5, (range(own, 250, 1100) * (km / 400) ** 0.4) / radius),
              bend: range(own, -0.6, 0.6),
            }
          : null,
      heat: active ? LAVA_HEAT + range(own, -60, 80) : 0,
      fissure: province ? 0.75 * foot : crack ? range(looks, 0.4, 0.9) * foot : 0,
      province,
      along: turned(Math.cos(line), Math.sin(line)),
      own: 97 * next(own),
    };
  };

  const out: Volcano[] = [];
  if (world.ongoing.includes('flood-basalt')) {
    // One great outpouring today: the Siberian Traps ran over some 3,000 km.
    out.push(make(drawPlace(rng), Math.min(1100, 0.45 * radius), true));
  }
  // Venus has some 160 of 100 km or more: the most for its ground here, and more under tides.
  const count = Math.round(
    Math.max(8, Math.min(200, range(rng, 40, 160) * (radius / 6052) ** 2 * (tides ? 3 : 1))),
  );
  const widest = Math.min(WIDEST, 0.3 * radius);
  const least = Math.min(LEAST, 0.4 * widest);
  const sizes = Array.from({ length: count }, () =>
    Math.min(widest, least * (1 - next(rng)) ** (-1 / 1.8)),
  ).sort((a, b) => b - a);
  for (const km of sizes) out.push(make(placed(), km, false));
  known.set(input, out);
  return out;
}

/** What the volcanoes leave at a place; reused. */
export interface Eruption {
  /** km. */
  height: number;
  /** 0 at a vent to 1 at the end of its flows; over 1 past them, where an old one's worn edge still shows a little. */
  flow: number;
  /** How far either side of its end the flow there thins out, in the same measure: the older, the wider. */
  frayed: number;
  /**
   * The flows there, each over those before it, by how much each covers: their mean look (`FlowLook`), and how rich in iron their
   * rock is beside the world's own lava.
   */
  skin: number;
  strewn: number;
  recent: number;
  rock: number;
  /** How much ash lies there, 0 to 1. */
  ash: number;
  /** 0 to 1: how much of a ring of what fell farthest from an airless one, for sulfur. */
  ring: number;
  /** How much of the ground is open lava, 0 to 1, and K. */
  open: number;
  heat: number;
}

export const createEruption = (): Eruption => ({
  height: 0,
  flow: 2,
  frayed: 0,
  skin: 0,
  strewn: 0,
  recent: 0,
  rock: 0,
  ash: 0,
  ring: 0,
  open: 0,
  heat: 0,
});

/** Makes them ready for a map: `pixel` is its width at the equator, rad. */
export function volcanoField(
  all: readonly Volcano[],
  pixel: number,
): (
  cell: number,
  x: number,
  y: number,
  z: number,
  wobble: number,
  fine: number,
  out: Eruption,
) => void {
  // The longest at rest first, so that where two volcanoes' flows meet the newer lie on top.
  const volcanoes = all.slice().sort((a, b) => b.rested - a.rested);
  /** Lays a flow over those already there: `laid` is how much of the place they cover. */
  const lay = (
    out: Eruption,
    look: FlowLook,
    rock: number,
    cover: number,
    laid: number,
  ): number => {
    const both = cover + laid * (1 - cover);
    const w = cover / both;
    out.skin += w * (look.skin - out.skin);
    out.strewn += w * (look.strewn - out.strewn);
    out.recent += w * (look.recent - out.recent);
    out.rock += w * (rock - out.rock);
    return both;
  };
  const reaches = volcanoes.map(({ foot, halo, plume, fissure }) =>
    Math.max(5.4 * foot, 1.3 * halo, plume ? 2.4 * plume.length : 0, 1.5 * fissure),
  );
  const grid: ByCell = gridOf(volcanoes.map(({ at }, k) => ({ at, reach: reaches[k]! })));
  const cosines = reaches.map((r) => Math.cos(Math.min(Math.PI, r)));
  const frames = volcanoes.map(({ at }) => {
    const east = normalize(
      Math.abs(at.z) > 0.999 ? { x: 1, y: 0, z: 0 } : { x: -at.y, y: at.x, z: 0 },
    );
    return { east, north: cross(at, east) };
  });
  return (cell, x, y, z, wobble, fine, out) => {
    out.height = 0;
    out.flow = 2;
    out.frayed = 0;
    out.skin = 0;
    out.strewn = 0;
    out.recent = 0;
    out.rock = 0;
    let laid = 0;
    out.ash = 0;
    out.ring = 0;
    out.open = 0;
    out.heat = 0;
    const end = grid.starts[cell + 1]!;
    for (let n = grid.starts[cell]!; n < end; n++) {
      const k = grid.items[n]!;
      const v = volcanoes[k]!;
      const near = x * v.at.x + y * v.at.y + z * v.at.z;
      if (near <= cosines[k]!) continue;
      const { east, north } = frames[k]!;
      const e = x * east.x + y * east.y + z * east.z;
      const m = x * north.x + y * north.y + z * north.z;
      const away = Math.sqrt(Math.max(0, 2 - 2 * near));
      const r = away / v.foot;
      if (r < 5.4) {
        const round = r * (1 + 0.25 * wobble);
        let own = round < 1 ? v.height * (1 - round) ** 1.4 * (1 + 0.4 * round) : 0;
        const c = v.caldera > 0 ? (away / v.caldera) * (1 + 0.3 * wobble + 0.1 * fine) : 9;
        if (c < 1.15) {
          // Its wall is steep, and a second, younger floor lies off to one side in it.
          const ox = Math.cos(v.own) * 0.35 * v.caldera;
          const oy = Math.sin(v.own) * 0.35 * v.caldera;
          const inner = Math.hypot(e - ox, m - oy) / (0.5 * v.caldera);
          own = Math.min(
            own,
            v.height -
              v.pit * (1 - smoothstep(0.72, 1.12, c)) -
              0.4 * v.pit * (1 - smoothstep(0.75, 1.1, inner)),
          );
          if (v.heat > 0) {
            const lake = smoothstep(-0.02, 0.12, 0.9 - inner + 1.1 * fine);
            if (lake > out.open) {
              out.open = lake;
              out.heat = v.heat;
            }
          }
        }
        out.height += own;
        // Lava wanders on its way, more the farther it goes.
        const turn =
          Math.atan2(m, e) / (2 * Math.PI) + 0.5 + 0.16 * wobble * Math.min(2, r) + 0.09 * fine;
        const at = (turn - Math.floor(turn)) * AROUND;
        const a = Math.floor(at);
        const b = (a + 1) % AROUND;
        const part = at - a;
        const edge = r * (1 + 0.6 * wobble + 0.9 * fine);
        // How far within all that it ever covered.
        let within = 0;
        for (let age = 0; age < AGES; age++) {
          const row = age * AROUND;
          const far = v.flows[row + (a % AROUND)]! * (1 - part) + v.flows[row + b]! * part;
          if (edge >= (1 + WORN) * far) continue;
          // Frayed into fingers, the more the farther out.
          const frays =
            0.34 * smoothstep(0.3, 1.6, r) * (0.5 + fingersAt(46, turn, v.own + 7 * age, 0.9 * r));
          const u = edge / (far * (1 - frays));
          // Of a shield all three are one, but for its tongues.
          const look = v.looks[v.tongues ? 0 : age]!;
          const { frayed } = look;
          if (u >= 1 + frayed) continue;
          const cover = smoothstep(1 + frayed, 1 - frayed, u);
          // The nearest to its own middle says how the ground is shared at the edge of them all.
          if (u < out.flow) {
            out.flow = u;
            out.frayed = frayed;
          }
          if (!v.tongues) laid = lay(out, look, v.rock, cover, laid);
          else if (cover > within) within = cover;
          // A flood that is running now is open along its channels and where it breaks out at its ends, under a crust elsewhere.
          if (age === AGES - 1 && v.province && u < 1) {
            const runs = Math.abs(fingersAt(58, turn, v.own + 31, 2.1 * r) - 0.5);
            const breaks = fingersAt(17, turn, v.own + 7, 3.4 * r);
            const open =
              0.8 *
              smoothstep(0.09, 0.02, runs) *
              smoothstep(0.42, 0.62, breaks) *
              smoothstep(1, 0.85, u);
            if (open > out.open) {
              out.open = open;
              out.heat = v.heat - 60 * u;
            }
          }
        }
        if (within > 0) {
          laid = lay(out, v.looks[0]!, v.rock, within, laid);
          // Its tongues, from the vent, or the nearest place on the crack they rose in, which gave less towards its ends.
          let q = edge;
          // One eruption's flow bends but keeps on down the slope: bent as far as the field's lobes are, it would close on itself in a blob.
          let p =
            Math.atan2(m, e) / (2 * Math.PI) + 0.5 + BENDS * wobble * Math.min(2, r) + 0.02 * fine;
          if (v.fissure > 0) {
            const { along } = v;
            const by = x * along.x + y * along.y + z * along.z;
            const to = Math.max(-v.fissure, Math.min(v.fissure, by));
            const de = e - to * (along.x * east.x + along.y * east.y + along.z * east.z);
            const dm = m - to * (along.x * north.x + along.y * north.y + along.z * north.z);
            const s = Math.hypot(de, dm) / v.foot;
            q = s * (1 + 0.6 * wobble + 0.9 * fine) + 0.4 * (by / v.fissure) ** 2;
            p =
              Math.atan2(dm, de) / (2 * Math.PI) +
              0.5 +
              BENDS * wobble * Math.min(2, s) +
              0.02 * fine;
          }
          const w = (p - Math.floor(p)) * AROUND;
          const i = Math.floor(w) % AROUND;
          const j = (i + 1) % AROUND;
          const part = w - Math.floor(w);
          for (let late = 0; late < LATE; late++) {
            const start = late * AROUND;
            const at = v.tongues![start + i]!;
            const next = v.tongues![start + j]!;
            const run = at * (1 - part) + next * part;
            // Its sides thin out over some tens of km as its end does: over `SIDES` steps round the vent, by how much it shortens in each.
            const before = v.tongues![start + ((i + AROUND - 1) % AROUND)]!;
            const after = v.tongues![start + ((j + 1) % AROUND)]!;
            const falls =
              0.5 * SIDES * (Math.abs(next - before) * (1 - part) + Math.abs(after - at) * part);
            const look = v.looks[late + 1]!;
            if (q >= run + look.frayed * Math.max(run, 0.6) + falls) continue;
            // It ends in fingers too, with older ground between.
            const frays =
              0.4 *
              smoothstep(0.1, 0.7, q) *
              fingersAt(52, p, v.own + 13 * late + 60, 1.4 * q + late);
            const end = run * (1 - frays);
            // Over as much ground at a short one's sides as at a long one's.
            const blur = look.frayed * Math.max(end, 0.6) + falls;
            const cover = within * smoothstep(end + blur, end - blur, q);
            if (cover > 0) laid = lay(out, look, v.rock, cover, laid);
          }
        }
        if (v.fissure > 0 && v.heat > 0) {
          const lengthways = x * v.along.x + y * v.along.y + z * v.along.z;
          const off = Math.abs(
            Math.sqrt(Math.max(0, away * away - lengthways ** 2)) + 0.05 * v.foot * wobble,
          );
          const wide =
            (v.province ? 0.004 : 0.0015) * (1 - Math.min(1, Math.abs(lengthways) / v.fissure));
          const open = Math.min(1, wide / pixel) * smoothstep(1.6 * wide + pixel, 0, off);
          if (open > out.open) {
            out.open = open;
            out.heat = v.heat;
          }
        }
      }
      if (v.plume) {
        const { down, across, length, bend } = v.plume;
        const along = (x * down.x + y * down.y + z * down.z) / length;
        const over = (x * across.x + y * across.y + z * across.z) / length - bend * along * along;
        if (along > -0.25 && along < 2.4) {
          const wide = 0.1 + 0.2 * Math.max(0, along);
          const s = over / wide;
          if (Math.abs(s) < 2.6) {
            // Drawn out along the wind: streaks far longer than they are wide.
            const streak =
              streakAt(6 * s + v.own, 2.2 * along + v.own) +
              0.5 * streakAt(15 * s + v.own, 4 * along);
            const much =
              Math.exp(-s * s * (0.7 + 0.8 * streak)) *
              Math.exp(-Math.max(0, along) * 1.7) *
              smoothstep(-0.2, 0.05, along + 0.2 * wobble) *
              (0.45 + 0.75 * streak);
            if (much > out.ash) out.ash = Math.min(1, much);
          }
        }
      } else {
        const h = (away / v.halo) * (1 + 0.3 * wobble + 0.15 * fine);
        if (h < 1.3) {
          out.ash = Math.max(out.ash, (1 - smoothstep(0.15, 1, h)) * 0.95);
          out.ring = Math.max(out.ring, Math.exp(-(((h - 1) / 0.16) ** 2)));
        }
      }
    }
  };
}
