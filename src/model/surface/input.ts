/**
 * What a surface is made from (S16d-18 in planning/sprint-16d.md): plain data read from the
 * `BodySystem` alone, never from the generator or a body's history, so that a save holds all of it.
 *
 * Only the types are here so far: the functions throw until sprint 16d's step 3.
 */

import type { BodyId, BodySystem, Deposit, WorldFacts } from '../system/body';
import { notBuilt } from './notBuilt';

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

/** Null for a body that keeps a generic or real map: no `world`, or not generated. */
export function surfaceInputOf(system: BodySystem, id: BodyId): SurfaceInput | null {
  return notBuilt('surfaceInputOf', 3, system, id);
}

/** A short hash of the input and `SURFACE_VERSION`: the key maps are kept under. */
export function surfaceKey(input: SurfaceInput): string {
  return notBuilt('surfaceKey', 3, input);
}
