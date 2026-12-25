/**
 * The porkchop job's state (decision S8-18 in planning/archive/sprint-8.md). The grid is not part of the
 * draft: `requestPorkchop` builds the spec from the world and the panel's params, and starts the
 * job when the spec's inputs changed (never when only the pick or the clock moved), cancelling
 * the one before; `cancelPorkchop` stops it when the tool closes.
 */

import { create } from 'zustand';
import {
  porkchopSpec,
  type PorkchopGrid,
  type PorkchopParams,
  type PorkchopSpec,
} from '../../gameplay/planning/porkchop';
import type { ShipId } from '../../model/sim/ship';
import { trajectoryKey } from '../../model/sim/trajectory';
import { stackStats } from '../../model/sim/stack';
import type { World } from '../../model/sim/world';
import { abortAllJobs, runJob } from './jobs';
import { onWorldReplaced } from './useWorld';

export interface PorkchopState {
  /** The inputs the spec was built from, written exactly. */
  key: string;
  spec: PorkchopSpec | null;
  /** 0–1. */
  progress: number;
  grid: PorkchopGrid | null;
  /** The clock's t when it was requested (for the "computed … ago" line). */
  computedAt: number;
  error?: string;
}

export const usePorkchop = create<{ state: PorkchopState | null }>()(() => ({ state: null }));

let abort: AbortController | null = null;

/** The key of what a grid depends on: the ship's path and target, and the params but the pick. */
export function porkchopKey(world: World, shipId: ShipId, p: PorkchopParams): string {
  const ship = world.ships[shipId];
  if (!ship) return '';
  const ref = ship.target;
  const targetPath =
    ref?.kind === 'ship' && world.ships[ref.id]
      ? trajectoryKey(world.ships[ref.id]!, stackStats(world, ref.id).dv)
      : '';
  return JSON.stringify([
    shipId,
    trajectoryKey(ship, stackStats(world, shipId).dv),
    ship.plan.map((n) => [n.id, n.t, n.enabled]),
    ref,
    targetPath,
    p.depFrom,
    p.depTo,
    p.tofMin,
    p.tofMax,
    p.capture,
    p.periapsis,
  ]);
}

/** Starts the grid for these params unless it is already computed or running (S8-18). */
export function requestPorkchop(world: World, shipId: ShipId, p: PorkchopParams): void {
  const key = porkchopKey(world, shipId, p);
  if (usePorkchop.getState().state?.key === key) return;
  abort?.abort();
  abort = null;
  const spec = porkchopSpec(world, shipId, p);
  if ('error' in spec) {
    usePorkchop.setState({
      state: {
        key,
        spec: null,
        progress: 0,
        grid: null,
        computedAt: world.clock.t,
        error: spec.error,
      },
    });
    return;
  }
  const ctl = new AbortController();
  abort = ctl;
  usePorkchop.setState({
    state: { key, spec, progress: 0, grid: null, computedAt: world.clock.t },
  });
  const update = (patch: Partial<PorkchopState>) => {
    const cur = usePorkchop.getState().state;
    if (cur?.key === key) usePorkchop.setState({ state: { ...cur, ...patch } });
  };
  runJob('porkchop', spec, {
    signal: ctl.signal,
    onProgress: (done, total) => update({ progress: done / total }),
  }).then(
    (grid) => {
      if (abort === ctl) abort = null;
      update({ grid, progress: 1 });
    },
    (e: unknown) => {
      if (abort === ctl) abort = null;
      if (e instanceof DOMException && e.name === 'AbortError') return;
      update({ error: e instanceof Error ? e.message : String(e) });
    },
  );
}

/** Stops the running grid and forgets the state (the tool closed). */
export function cancelPorkchop(): void {
  abort?.abort();
  abort = null;
  usePorkchop.setState({ state: null });
}

// A load or a new game cancels the grid and every running job (S10-9 in planning/archive/sprint-10.md).
onWorldReplaced(() => {
  cancelPorkchop();
  abortAllJobs();
});
