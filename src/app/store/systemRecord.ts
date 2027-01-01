/**
 * The record of how the current game's system was made (S16e-7 in planning/sprint-16e.md): one way in
 * for everything that reads it. A save doesn't hold it. A new game hands over the record made with its
 * world (`keepRecord`); after a load it is read from the disk cache (`surfaceCache.ts`), or else made again by running the
 * generator on the seed, and either way the cache has it then. A save made by another `GENERATOR_VERSION` would get another system's, so none is made for it (S15-5).
 *
 * That run is in the job worker, as the first in a page, with the generator's code still cold, takes
 * some 45 to 80 ms, and a load may spend 50 on it. Later ones take some 8 ms, at most 35, but a load
 * is most often a page's first run.
 *
 * It is there whatever the settings are: Settings → Developer → Show generator history only says
 * whether the inspector shows the histories.
 */

import { create } from 'zustand';
import { J2000_JD } from '../../foundation/math/time';
import type { ScenarioParams } from '../../generation/scenarios/scenario';
import { generateSystem } from '../../generation/systems/generate';
import { normaliseSeed } from '../../generation/systems/seed';
import { GENERATOR_VERSION, type GeneratedSystem } from '../../generation/systems/types';
import type { SystemRecord } from '../../model/system/record';
import { runJob } from './jobs';
import { keepCachedRecord, openCachedSystem } from './surfaceCache';
import { useWorld } from './useWorld';

export type RecordState =
  /** Not a generated world (the sandbox, the stress scene). */
  | { status: 'none' }
  /** A generated world made by another version of the generator. */
  | { status: 'changed'; saved: number; current: number }
  /** Being read or made again, after a load: some 50 ms, or 0.3 s where it is a page's first to be made, as the worker starts. */
  | { status: 'making' }
  /** It couldn't be made; the reason is in the console. */
  | { status: 'failed' }
  | { status: 'ready'; record: SystemRecord };

const useRecord = create<RecordState>()(() => ({ status: 'none' }));
const show = (state: RecordState) => useRecord.setState(state, true);

/** The last record had: a new game's, or the last one made. Loading the same system needs no run. */
let kept: SystemRecord | null = null;
/** Calls off the run going on. */
let making: AbortController | null = null;

const fits = (record: SystemRecord, seed: string): boolean =>
  record.seed === seed && record.generator === GENERATOR_VERSION;

/** The record of a seed's system, for a load: from the disk, by `cached`, or made and then kept there. */
async function obtain(
  seed: string,
  cached: Promise<SystemRecord | null>,
  signal: AbortSignal,
): Promise<SystemRecord> {
  // A load's listeners cancel every job. So the run waits, at least for this, until they have all been called.
  const record = await cached;
  if (record && fits(record, seed)) return record;
  const made = await runJob('systemRecord', seed, { signal, priority: 1 });
  void keepCachedRecord(made);
  return made;
}

/** Brings the record in line with the current game. */
function follow(params: ScenarioParams): void {
  making?.abort();
  making = null;
  if (params.kind !== 'generated') {
    void openCachedSystem(null);
    return show({ status: 'none' });
  }
  if (params.generator !== GENERATOR_VERSION) {
    // Another system than the one the cache would keep under this seed.
    void openCachedSystem(null);
    return show({ status: 'changed', saved: params.generator, current: GENERATOR_VERSION });
  }
  const seed = normaliseSeed(params.seed);
  const cached = openCachedSystem(seed);
  if (kept && fits(kept, seed)) {
    const record = kept;
    void cached.then((had) => (had ? undefined : keepCachedRecord(record)));
    return show({ status: 'ready', record });
  }
  show({ status: 'making' });
  const run = new AbortController();
  making = run;
  obtain(seed, cached, run.signal).then(
    (record) => {
      if (making !== run) return;
      making = null;
      kept = record;
      show({ status: 'ready', record });
    },
    (e: unknown) => {
      if (making !== run) return;
      making = null;
      console.error(`The record of ${seed} couldn't be made:`, e);
      show({ status: 'failed' });
    },
  );
}

/** Keeps the record made with a new game's world. Called before the world is replaced. */
export function keepRecord(record: SystemRecord): void {
  kept = record;
}

/** Forgets the kept record (tests). */
export function forgetRecord(): void {
  kept = null;
}

/** The current game's record, or why there is none yet or at all. */
export const useSystemRecord = (): RecordState => useRecord();

/** The same, outside React. */
export const systemRecord = (): RecordState => useRecord.getState();

/**
 * Any seed's system and its record, for the system browser, which has no game to read them from. Run
 * on the spot, as the pane shows the whole system at once. The epoch only places the bodies, and no
 * place is shown.
 */
export const browsedSystem = (seed: string): GeneratedSystem =>
  generateSystem({ seed, epochJd: J2000_JD });

useWorld.subscribe((s, before) => {
  if (s.scenario !== before.scenario) follow(s.scenario.params);
});
follow(useWorld.getState().scenario.params);
