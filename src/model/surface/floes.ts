/**
 * The sea's ice, and where any world with seas is frozen (sprint 16d's step 8, from the blind artist's half-frozen
 * world, `planning/notes/blind-artist-16d/w2.py`).
 *
 * One smooth field says how cold a place is against the ice's edge, bent by the eddies that stir the sea there.
 * Everything comes from it: open water, brash, loose floes, pack and solid sheet are one gradation. The sea is cut
 * into floes of three sizes, each kept or dropped by its own number against the field.
 */

import { createRng, fork, type Rng } from '../../foundation/math/rng';
import { cellsOf, createCellAt } from './cells';
import { cracksOf } from './cracks';
import type { SurfaceInput } from './input';
import { bendBy, createNoise, fbm, octavesFor, octavesOf } from './noise';
import { smoothstep } from './sphere';

/**
 * km across the floes, on the mean, each size 2.5 times smaller than the last; the same on every world, whatever its
 * width. Single floes on the Earth's seas are at most some tens of km wide, and its largest icebergs 300. What is
 * drawn is the pack's own pieces: floes frozen together that drift as one, between leads some km wide, which on
 * the Arctic's winter sea are 100 km and more across (from general knowledge; no source read for it). Smaller
 * ones are brash here: texture.
 */
export const FLOE_KM = [400, 160, 64] as const;
/** km: the few long leads of a solid sheet, by their length and half their width, least and greatest. */
const LEADS = { long: [500, 5000], half: [6, 26], apart: 1500 } as const;
/** Pixels a floe must span to be drawn by itself: smaller ones show as their share of the sea. */
const FLOE_PIXELS = 3;

/** What lies on a place of sea. */
export interface SeaIce {
  /** The share of it under ice of any kind, 0 to 1. */
  cover: number;
  /** How thin and dark that ice is on the mean, 0 for snow on thick floes to 1 for ice hours old. */
  thin: number;
}

export const createSeaIce = (): SeaIce => ({ cover: 0, thin: 0 });

/** At this and above, nothing is left open but leads; under `LAST_ICE`, nothing is frozen. */
export const SOLID = 1.1;
export const LAST_ICE = -1.1;

/** Of the cold a place has, how much is past where the rules below cover half of it: measured, over whole worlds. */
const HALF_ICE = 0.12;

/** The sea's eddies: a direction carried along them, for any field that they stir. */
export interface Eddies {
  /** Writes the place the water here came from. */
  carry(x: number, y: number, z: number, out: Float64Array): void;
}

/** Round a world: broad swirls, and lesser ones on their edges. */
export function eddiesOf(input: SurfaceInput): Eddies {
  const rng = fork(createRng(input.world.seed), 'eddies');
  const [wide, fine, least] = [createNoise(rng), createNoise(rng), createNoise(rng)];
  // The ice and the life of one place both ask, one after the other.
  const last = new Float64Array(3).fill(NaN);
  const kept = new Float64Array(3);
  return {
    carry(x, y, z, out) {
      if (x === last[0] && y === last[1] && z === last[2]) {
        out.set(kept);
        return;
      }
      // The great ones carry the lesser round with them, so theirs are taken off last.
      out[0] = x;
      out[1] = y;
      out[2] = z;
      bendBy(wide, 3.1, 0.2, out);
      bendBy(fine, 9.5, 0.1, out);
      bendBy(least, 21, 0.035, out);
      last[0] = x;
      last[1] = y;
      last[2] = z;
      kept.set(out);
    },
  };
}

/**
 * How cold a place of sea is against the edge, from `base`, the same without its eddies: 0 where half the sea is ice.
 */
export function stirredCold(input: SurfaceInput, eddies: Eddies, width: number) {
  const noise = createNoise(fork(createRng(input.world.seed), 'ice-edge'));
  const octaves = Math.min(6, octavesFor(2.5, width));
  const from = new Float64Array(3);
  return (x: number, y: number, z: number, base: number): number => {
    // Too far from the edge for any eddy to matter.
    if (base < LAST_ICE - 1.4 || base > SOLID + 1.6) return base;
    eddies.carry(x, y, z, from);
    return base + 1.4 * fbm(noise, from[0]!, from[1]!, from[2]!, 2.5, octaves, 0.62);
  };
}

/** Lays floes, brash and sheet on the sea: at a place, by how cold it is there (`stirredCold`). */
export function floesOf(input: SurfaceInput, width: number) {
  const { radius } = input;
  const root = createRng(input.world.seed);
  const stream = (name: string): Rng => fork(root, name);
  const pixel = (2 * Math.PI * radius) / width;
  const sizes = FLOE_KM.map((km, k) => ({
    find: cellsOf(stream(`floes-${k}`), radius / km),
    drawn: km > FLOE_PIXELS * pixel,
    // A crack's edge is soft over a pixel, in the cells' own units.
    soft: Math.min(0.16, pixel / km),
  }));
  const [short, long] = LEADS.long;
  const [narrow, wide] = LEADS.half;
  const across = (2 * Math.PI) / width;
  const leads = cracksOf(
    stream('leads'),
    3,
    [
      {
        count: Math.round((4 * Math.PI * radius ** 2) / LEADS.apart ** 2),
        long: [short / radius, Math.min(2, long / radius)],
        half: [narrow / radius, wide / radius],
        kind: 0,
        strays: 0.6,
      },
    ],
    [],
    0.55 * across,
  );
  let lead = 0;
  const seeLead = (c: number, off: number, open: number, half: number): void => {
    const own = half * open;
    const drawn = Math.max(own, 0.55 * across);
    // Some have frozen over again, and are only paler lines.
    const much =
      (own / drawn) *
      (0.5 + 0.5 * leads.lots[c]!) *
      (1 - smoothstep(0.6, 1.4, (Math.abs(off) * half) / drawn));
    if (much > lead) lead = much;
  };
  const grain = createNoise(stream('brash'));
  const wanders = stream('floe-edges');
  const wander = octavesOf(createNoise(wanders), radius / 130, 1);
  const wander2 = octavesOf(createNoise(wanders), radius / 130, 1);
  const broadAt = octavesOf(createNoise(stream('snow')), 4, 1);
  /** Features across a radius of the finest brash, about the least floes' size. */
  const brashAt = Math.min(radius / 90, 60);
  const brashOctaves = Math.max(0, Math.min(3, octavesFor(brashAt, width)));
  const floe = createCellAt();
  return (cell: number, x: number, y: number, z: number, against: number, out: SeaIce): void => {
    out.cover = 0;
    out.thin = 0;
    const cold = against - HALF_ICE;
    if (cold <= LAST_ICE) return;
    // Cracks are straight but for a little: a floe's edge is broken, not drawn with a ruler.
    const w = (18 / radius) * wander(x, y, z);
    const v = (18 / radius) * wander2(x, y, z);
    const [px, py, pz] = [x + w, y + v, z - w];
    const brash = brashOctaves > 0 ? fbm(grain, px, py, pz, brashAt, brashOctaves, 0.7) : 0;
    const broad = broadAt(x, y, z);

    // Thin new ice and broken bits, between everything and out past the last floe.
    const young =
      0.6 * smoothstep(-0.75, 0.75, cold + 0.75 * brash) * smoothstep(LAST_ICE, -0.35, cold);
    let open = 1 - young;
    /** Thick ice's share, and how thin it is on the mean. */
    let thick = 0;
    let tone = 0;
    for (let k = 0; k < sizes.length; k++) {
      const { find, drawn, soft } = sizes[k]!;
      // The widest hold together only deep in the pack; the least drift farthest out.
      const kept = k === 0 ? 0.92 * cold - 0.02 : k === 1 ? 0.95 * cold + 0.36 : 0.9 * cold + 0.52;
      if (kept <= 0) continue;
      let part: number;
      let own = 0.5;
      if (drawn) {
        find(px, py, pz, floe);
        if (floe.lot >= kept) continue;
        own = floe.lot / Math.max(1, kept);
        // Water between them, wider where there are fewer. One hardly cold enough to last has melted back to its heart.
        const between =
          0.012 +
          0.045 * Math.max(0, 1 - Math.max(0, cold)) +
          0.3 * Math.max(0, 1 - (kept - floe.lot) / 0.16);
        part = smoothstep(between - 0.5 * soft, between + 0.5 * soft + 0.012, floe.gap);
      } else part = 0.72 * Math.min(1, kept);
      if (part <= 0) continue;
      const left = part * (1 - thick);
      // Snow lies deepest on the widest and oldest.
      tone += left * (0.1 + 0.07 * k + 0.2 * own * own);
      thick += left;
      if (thick > 0.999) break;
    }
    const solid = smoothstep(0.75, SOLID, cold);
    if (solid > 0) {
      const left = solid * (1 - thick);
      tone += left * 0.14;
      thick += left;
    }
    if (thick > 0 && cold > 0.55) {
      // A sheet's leads: long, dark, few, and closed again farther in.
      lead = 0;
      leads.near(cell, x, y, z, seeLead);
      lead *= 1 - 0.7 * smoothstep(1.2, 5, cold);
      thick *= 1 - 0.85 * lead * smoothstep(0.55, 1, cold);
      tone *= 1 - 0.85 * lead * smoothstep(0.55, 1, cold);
      open = Math.min(open, 1 - 0.75 * lead);
    }
    const thin = (1 - open) * (1 - thick);
    const cover = thick + thin;
    if (cover <= 0) return;
    // Snowdrifts and ridges of broken ice pressed up between floes.
    const drift = 0.1 * broad + 0.07 * brash;
    out.cover = Math.min(1, cover);
    out.thin = Math.max(
      0,
      Math.min(1, (tone + thick * drift + thin * (0.82 - 0.25 * brash)) / cover),
    );
  };
}
