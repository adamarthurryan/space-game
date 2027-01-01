/**
 * The background fill (S16e-3, S16e-4 in planning/sprint-16e.md): when a generated system is opened, the maps of all
 * its worlds that aren't on disk yet are made and put there, while the game is played. So each is made once, and a
 * world has its maps at once when it is next looked at, in this session or a later one.
 *
 * **Order.** Every world's least map, then every world's middle one, then the largest, and in each the largest worlds
 * first, ground before clouds. As many are made at a time as there are workers. What the view wants goes before all of it
 * (`surfaceCache.ts`), and takes a map over that the fill is making.
 *
 * **Nothing stays in memory:** the view reads from the disk what it needs.
 *
 * There is no fill for a world that isn't cached, with Surface detail on Low, or where nothing can be written; and it
 * ends when writing does. What was done by then stays, and the next fill goes on from there.
 */

import { create } from 'zustand';
import { skyOf } from '../../model/surface/clouds';
import { surfaceInputOf, surfaceKey } from '../../model/surface/input';
import { familyOf } from '../../model/surface/layers';
import type { BodySystem } from '../../model/system/body';
import { MAP_WORKERS } from './jobs';
import { useSettings } from './settings';
import { fillSurface, keptMaps, mapName } from './surfaceCache';
import { surfaceSpec, type SurfaceArgs, type SurfaceLevel } from './surfaceJob';
// The record's module tells the cache which system is open.
import './systemRecord';
import { onWorldReplaced, useWorld } from './useWorld';

interface Count {
  done: number;
  total: number;
}
export interface SurfaceFill {
  /** Worlds with all their maps on disk, of all that have any. */
  worlds: Count;
  maps: Count;
  /** How much of the work is done, 0 to 1: a map counts by its pixels, which is about what it takes to make. */
  share: number;
  running: boolean;
}

const IDLE: SurfaceFill = {
  worlds: { done: 0, total: 0 },
  maps: { done: 0, total: 0 },
  share: 0,
  running: false,
};

interface FillMap {
  /** Its name on disk. */
  name: string;
  args: SurfaceArgs;
}
const LEVELS: readonly SurfaceLevel[] = [0, 1, 2];

/** Every map of a system's worlds, in the order they are made. */
export function mapsOf(system: BodySystem): FillMap[] {
  const worlds = Object.keys(system.bodies)
    .map((id) => surfaceInputOf(system, id))
    .filter((input) => input !== null)
    .filter((input) => familyOf(input.world))
    .sort((a, b) => b.radius - a.radius)
    .map((input) => ({
      input,
      key: surfaceKey(input),
      skies: skyOf(input) ? [false, true] : [false],
    }));
  return LEVELS.flatMap((level) =>
    worlds.flatMap(({ input, key, skies }) =>
      skies.map((clouds) => ({
        name: mapName(key, level, clouds),
        args: { input, level, ...(clouds && { clouds }) },
      })),
    ),
  );
}

/** What a fill works with (stand-ins, in tests). */
export interface FillWork {
  /** The maps on disk, or null if none can be added. */
  kept(): Promise<ReadonlySet<string> | null>;
  /** Puts one there; false if nothing more can be. */
  make(args: SurfaceArgs, signal: AbortSignal): Promise<boolean>;
  /** How many are made at a time. */
  workers: number;
}

/** Fills the cache for one system after another; `show` is told how far it is. */
export function createSurfaceFill(
  { kept, make, workers }: FillWork,
  show: (state: SurfaceFill) => void,
) {
  let run: AbortController | null = null;

  function stop(): void {
    run?.abort();
    run = null;
    show(IDLE);
  }

  /** Starts over, for this system. Ends when it is done, or is stopped. Never rejects. */
  async function start(system: BodySystem): Promise<void> {
    stop();
    const mine = new AbortController();
    run = mine;
    const { signal } = mine;
    const had = await kept();
    if (signal.aborted || !had) return;
    const maps = mapsOf(system);
    const left = maps.filter((m) => !had.has(m.name));
    if (left.length === 0) return;

    /** Maps to come, by world. */
    const missing = new Map<string, number>();
    for (const { args } of maps) missing.set(args.input.id, 0);
    for (const { args } of left) missing.set(args.input.id, missing.get(args.input.id)! + 1);
    const workOf = ({ args }: FillMap) => surfaceSpec(args.level).width ** 2;
    const all = maps.reduce((sum, m) => sum + workOf(m), 0);
    let toDo = left.reduce((sum, m) => sum + workOf(m), 0);
    let done = maps.length - left.length;
    const tell = (): void =>
      show({
        worlds: { done: [...missing.values()].filter((n) => n === 0).length, total: missing.size },
        maps: { done, total: maps.length },
        share: 1 - toDo / all,
        running: true,
      });
    tell();

    const serve = async (): Promise<void> => {
      for (let next = left.shift(); next && !signal.aborted; next = left.shift()) {
        const { input, level } = next.args;
        try {
          if (!(await make(next.args, signal))) return mine.abort();
        } catch (e) {
          if (signal.aborted) return;
          // A bug: the others can still be made.
          console.error(`The map of ${input.id} failed in the background (level ${level})`, e);
        }
        if (signal.aborted) return;
        missing.set(input.id, missing.get(input.id)! - 1);
        toDo -= workOf(next);
        done++;
        tell();
      }
    };
    await Promise.all(Array.from({ length: workers }, serve));
    if (run === mine) stop();
  }

  return { start, stop };
}

const useFill = create<SurfaceFill>()(() => IDLE);
const fill = createSurfaceFill({ kept: keptMaps, make: fillSurface, workers: MAP_WORKERS }, (s) =>
  useFill.setState(s, true),
);
/** Held back by a smoke test that counts the view's own maps. */
let held = false;

function refill(): void {
  const { world, scenario } = useWorld.getState();
  const wanted = scenario.params.kind === 'generated' && !held;
  if (wanted && useSettings.getState().graphics.surfaceDetail !== 'low')
    void fill.start(world.system);
  else fill.stop();
}

/** How far the background fill is; `running` is false when there is none, or nothing to make. */
export const useSurfaceFill = (): SurfaceFill => useFill();
/** The same, outside React. */
export const surfaceFill = (): SurfaceFill => useFill.getState();
/** For the debug handle: holds the fill back, or lets it go on. */
export function holdFill(on: boolean): void {
  held = on;
  refill();
}

// After the cache has heard of the new system, which is when the world's own subscribers are called.
onWorldReplaced(refill);
useSettings.subscribe((s, before) => {
  if (s.graphics.surfaceDetail !== before.graphics.surfaceDetail) refill();
});
