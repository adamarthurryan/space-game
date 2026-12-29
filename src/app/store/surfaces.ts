/**
 * The maps of generated worlds (S16d-6 and S16d-23 to S16d-25 in planning/sprint-16d.md): asked for by the
 * map renderer, made one at a time by the surfaces' own worker, and kept in memory until the system
 * changes. Holds pixels, not three.js objects.
 *
 * **Order.** The least level first, then the largest disc. A request says how large its body's disc is
 * whenever it is asked, and one whose body has left the view is dropped, not made. A map being made is
 * paused, not lost, while one of a lesser level goes before it, so that a world's first map never waits for
 * another's largest.
 */

import { surfaceKey, type SurfaceInput } from '../../model/surface/input';
import { EARTH_WEATHER } from '../../model/surface/weather';
import { surfaceRunner } from './jobs';
import { hasSlopes } from '../../model/surface/slopes';
import {
  slopesAt,
  surfaceSpec,
  type SurfaceArgs,
  type SurfaceLevel,
  type SurfacePixels,
} from './surfaceJob';
import { onWorldReplaced } from './useWorld';

export type { SurfaceLevel } from './surfaceJob';

export interface SurfaceMap extends SurfacePixels {
  /** `surfaceKey` of what it was made from. */
  key: string;
  level: SurfaceLevel;
  width: number;
  height: number;
  /** Made to be worn with its slopes (`litAt`). */
  lit: boolean;
}

/** Whether a world's map of this level comes with slopes, where they are wanted (S16d-22). */
export const litAt = (input: SurfaceInput, level: SurfaceLevel, wanted: boolean): boolean =>
  wanted && slopesAt(level) && hasSlopes(input);

export interface SurfaceRequest {
  /** Its slopes are wanted too, if it has any (`litAt`). */
  lit?: boolean;
  /** Its clouds, not its ground (sprint 16d's step 9a). */
  clouds?: boolean;
  /** The body's disc on screen now, px; 0 when it is out of view. */
  size(): number;
  onReady(map: SurfaceMap): void;
  /** The body left the view before its map was begun, so it wasn't made. Ask again when it is back. */
  onDropped?(): void;
}

/** The most maps of level 2 kept, those last asked for, of ground and of clouds (4 MB each) apart: 12 MB each with slopes and 8 more with a glow, as against 3 MB for level 1. */
export const LARGEST_KEPT = 2;

interface Job {
  /** The key, the level and whether it is lit: one job for each, however many ask. */
  id: string;
  key: string;
  args: SurfaceArgs;
  asked: Set<SurfaceRequest>;
}

/** Makes a map. Asked for one of a lesser level while it makes another, it makes that first. */
type MakeMap = (args: SurfaceArgs, signal: AbortSignal) => Promise<SurfacePixels>;

interface Making {
  job: Job;
  abort: AbortController;
}

/** The store of maps over a way of making them (a stand-in, in tests). */
export function createSurfaceStore(make: MakeMap) {
  const kept = new Map<string, SurfaceMap>();
  const failed = new Set<string>();
  const waiting = new Map<string, Job>();
  /** Being made, the one worked on last: each before it is paused, and of a greater level than the next. */
  const making: Making[] = [];
  let scheduled = false;

  const sizeOf = (job: Job): number => Math.max(0, ...[...job.asked].map((r) => r.size()));
  const drop = (job: Job): void => {
    for (const r of job.asked) r.onDropped?.();
  };

  const keep = (id: string, map: SurfaceMap): void => {
    kept.set(id, map);
    if (map.level !== 2) return;
    const large = [...kept].filter(([, m]) => m.level === 2 && !m.clouds === !map.clouds);
    for (const [old] of large.slice(0, -LARGEST_KEPT)) kept.delete(old);
  };

  const startNext = (): void => {
    scheduled = false;
    let best: Job | null = null;
    let bestSize = 0;
    for (const job of [...waiting.values()]) {
      const size = sizeOf(job);
      if (!(size > 0)) {
        waiting.delete(job.id);
        drop(job);
      } else if (
        !best ||
        job.args.level < best.args.level ||
        (job.args.level === best.args.level && size > bestSize)
      ) {
        best = job;
        bestSize = size;
      }
    }
    const now = making.at(-1);
    if (best && (!now || best.args.level < now.job.args.level)) run(best);
  };
  /** After the caller's own work, so that all the requests of one frame are put in order together. */
  const schedule = (): void => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(startNext);
  };

  const run = (job: Job): void => {
    waiting.delete(job.id);
    const mine = { job, abort: new AbortController() };
    making.push(mine);
    const { level, lit } = job.args;
    make(job.args, mine.abort.signal)
      .then(
        (pixels) => {
          if (mine.abort.signal.aborted) return;
          const map = { key: job.key, level, lit, ...surfaceSpec(level), ...pixels };
          keep(job.id, map);
          for (const r of job.asked) r.onReady(map);
        },
        (e: unknown) => {
          if (mine.abort.signal.aborted) return;
          // A bug: said once, and not tried again. The body keeps what it wears.
          failed.add(job.id);
          console.error(`The map of ${job.args.input.id} failed (level ${level})`, e);
        },
      )
      .finally(() => {
        const at = making.indexOf(mine);
        if (at >= 0) making.splice(at, 1);
        schedule();
      });
  };

  /** Stops a map being made: the worker is free at its next chunk. */
  const stop = (m: Making): void => {
    making.splice(making.indexOf(m), 1);
    m.abort.abort();
  };

  /**
   * Asks for a body's map: `onReady` is called at once if it is kept, else when it is made. Returns a
   * function that takes the request back.
   */
  function request(input: SurfaceInput, level: SurfaceLevel, r: SurfaceRequest): () => void {
    const key = surfaceKey(input);
    const clouds = r.clouds ?? false;
    const lit = !clouds && litAt(input, level, r.lit ?? false);
    const id = `${key}:${level}${lit ? ':lit' : ''}${clouds ? ':clouds' : ''}`;
    const map = kept.get(id);
    if (map) {
      // The last asked for goes last, and stays longest.
      kept.delete(id);
      kept.set(id, map);
      r.onReady(map);
      return () => {};
    }
    if (failed.has(id)) return () => {};
    let job = making.find((m) => m.job.id === id)?.job ?? waiting.get(id);
    if (!job) {
      job = { id, key, args: { input, level, lit, ...(clouds && { clouds }) }, asked: new Set() };
      waiting.set(id, job);
      // Maps for bodies no longer seen give way.
      for (const m of making.filter((m) => !(sizeOf(m.job) > 0))) {
        stop(m);
        drop(m.job);
      }
      schedule();
    }
    const mine = job;
    mine.asked.add(r);
    return () => {
      mine.asked.delete(r);
      if (mine.asked.size > 0) return;
      if (waiting.get(id) === mine) waiting.delete(id);
      const made = making.find((m) => m.job === mine);
      if (made) {
        stop(made);
        schedule();
      }
    };
  }

  /** Forgets every map and stops what is being made: a load or a new game. */
  function dropAll(): void {
    for (const m of [...making]) stop(m);
    waiting.clear();
    kept.clear();
    failed.clear();
  }

  /** For the debug handle: the ids kept, waiting and being made. */
  const state = () => ({
    kept: [...kept.values()].map(({ key, level, lit, clouds }) => ({
      key,
      level,
      lit,
      clouds: clouds !== null,
    })),
    waiting: [...waiting.keys()],
    running: making.at(-1)?.job.id ?? null,
  });

  return { request, dropAll, state };
}

const store = createSurfaceStore((args, signal) =>
  surfaceRunner.runJob('surface', args, { signal, priority: -args.level }),
);

/** S16d-23: asks for a generated world's map from its own worker. */
export const requestSurface = store.request;
export type RequestSurface = typeof requestSurface;
/** The wind over the real Earth's seas, `GRID` wide: made once, when first asked for. */
let earthWind: Promise<Uint8Array<ArrayBuffer>> | null = null;
export function requestEarthWind(onReady: (wind: Uint8Array<ArrayBuffer>) => void): void {
  earthWind ??= surfaceRunner.runJob('wind', EARTH_WEATHER, { priority: 0 });
  earthWind.then(onReady, () => (earthWind = null));
}
export const dropSurfaces = store.dropAll;
export const surfacesState = store.state;

onWorldReplaced(dropSurfaces);
