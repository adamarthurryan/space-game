/**
 * What a surface is made from (S16d-18 in planning/sprint-16d.md): plain data read from the
 * `BodySystem` alone, never from the generator or a body's history, so that a save holds all of it.
 */

import { M_PER_KM, SECONDS_PER_HOUR, TWO_PI } from '../../foundation/math/units';
import {
  bodyDensity,
  getBody,
  type Body,
  type BodyId,
  type BodySystem,
  type Deposit,
  type WorldFacts,
} from '../system/body';
import { starTilt } from '../system/orientation';
import { surfaceFrameOf } from './frame';
import { SURFACE_VERSION } from './version';

/** All a surface is made from: plain data taken from the saved system, sent to the worker as it is. */
export interface SurfaceInput {
  id: BodyId;
  /** km. */
  radius: number;
  /** m/s², for relief and crater shapes. */
  gravity: number;
  /** kg/m³. */
  density: number;
  world: WorldFacts;
  deposits: readonly Deposit[];
  /** The light's colour: the star's surface temperature, K. */
  star: { temperature: number };
  frame: SurfaceFrame;
  /** A giant's bands go by its spin. */
  dayHours: number;
  /** It turns to the west about the pole its map has as north, so its winds and storms go the other way; absent on the rest. */
  backwards?: true;
  /**
   * Rad, the pole against that of the orbit round the star (a moon's: its planet's orbit), as the
   * sunlight by latitude goes by it.
   */
  tilt: number;
}

/** Fixed directions on a body locked to what it orbits (S16d-16); all absent on a free spinner. */
export interface SurfaceFrame {
  /** East longitude, rad, of the point facing the parent (a moon's planet, a locked planet's star). */
  facing?: number;
  /** East longitude, rad, of the point leading along the orbit. */
  leading?: number;
  /** The locked planet's facing point always has the star overhead. */
  dayside?: boolean;
}

/** K: the Sun's, for a star that doesn't give its own. */
const SUN_TEMPERATURE = 5772;
/** Hours, for a body without a spin: only hand-made ones. */
const DAY_WITHOUT_SPIN = 24;

/** The star a body is under: the nearest one up the tree. */
export function starOf(system: BodySystem, body: Body): Body {
  let at = body;
  while (at.class !== 'star' && at.parentId !== null) at = getBody(system, at.parentId);
  return at;
}

/** Null for a body that keeps a generic or real map: no `world`, or not generated. */
export function surfaceInputOf(system: BodySystem, id: BodyId): SurfaceInput | null {
  const body = getBody(system, id);
  if (!body.world) return null;
  return {
    id,
    radius: body.radius,
    gravity: (body.mu / body.radius ** 2) * M_PER_KM,
    density: bodyDensity(body),
    world: body.world,
    deposits: body.deposits ?? [],
    star: { temperature: starOf(system, body).star?.temperature ?? SUN_TEMPERATURE },
    frame: surfaceFrameOf(system, id),
    dayHours: body.rotation
      ? TWO_PI / Math.abs(body.rotation.wRate) / SECONDS_PER_HOUR
      : DAY_WITHOUT_SPIN,
    ...(body.rotation && body.rotation.wRate < 0 ? { backwards: true } : {}),
    tilt: starTilt(system, id) ?? 0,
  };
}

/** Plain data as text, its keys in order, so that the same facts always read the same. */
function ordered(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(ordered).join()}]`;
  if (typeof x !== 'object' || x === null) return JSON.stringify(x);
  const o = x as Record<string, unknown>;
  const keys = Object.keys(o).filter((k) => o[k] !== undefined);
  return `{${keys
    .sort()
    .map((k) => `${k}:${ordered(o[k])}`)
    .join()}}`;
}

/** A 32-bit hash (FNV-1a, then MurmurHash3's finaliser), from a start value. */
function hash32(text: string, start: number): string {
  let h = start;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0).toString(16).padStart(8, '0');
}

/** A short hash of the input and `SURFACE_VERSION`: the key maps are kept under. */
export function surfaceKey(input: SurfaceInput): string {
  const text = `${SURFACE_VERSION}:${ordered(input)}`;
  return hash32(text, 0x811c9dc5) + hash32(text, 0x2f0b4c47);
}

/** How many worlds `sameWorld` remembers: the most that wear their largest map at once (`app/render/surfaceTextures.ts`). */
const REMEMBERED = 2;
const lately = new Map<string, SurfaceInput>();

/**
 * The input that stood for this world before, if it was among the last few asked about, else this one. What is worked out
 * once for a world (`WeakMap`s by input: the lie of its land, its levels) is then found again by each size of its map and by its
 * clouds, although a worker is sent a new copy of the input each time. Only a saving of time.
 */
export function sameWorld(input: SurfaceInput): SurfaceInput {
  const key = surfaceKey(input);
  const same = lately.get(key) ?? input;
  lately.delete(key);
  lately.set(key, same);
  if (lately.size > REMEMBERED) lately.delete(lately.keys().next().value!);
  return same;
}
