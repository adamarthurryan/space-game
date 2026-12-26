/**
 * The generator's history of the current game's system, for the developer view (S15-37, S15-38
 * in planning/sprint-15.md; decision 637). A save doesn't keep the history (S15-3), so it is made
 * again by running the generator on the scenario's seed: once per game, kept here beside the
 * world, and only while Settings → Developer → Show generator history is on. A save made by
 * another `GENERATOR_VERSION` would get another system's history, so none is made for it (S15-5).
 */

import type { ScenarioParams } from '../../generation/scenarios/scenario';
import { generateSystem } from '../../generation/systems/generate';
import { GENERATOR_VERSION, type HistoryEntry } from '../../generation/systems/types';
import type { BodyId } from '../../model/system/body';
import { useSettings } from './settings';
import { useWorld } from './useWorld';

export type GeneratedHistory =
  /** Not a generated world (the sandbox, the stress scene): there is no history to show. */
  | { status: 'none' }
  /** A generated world made by another version of the generator. */
  | { status: 'changed'; saved: number; current: number }
  /** Per body, oldest first. Bodies removed during generation are kept too. */
  | { status: 'ready'; history: Readonly<Record<BodyId, readonly HistoryEntry[]>> };

const NONE: GeneratedHistory = Object.freeze({ status: 'none' });

/** The one system's history kept: the last game's, by its seed and epoch. */
let kept: { key: string; history: GeneratedHistory } | null = null;

/**
 * The history of the system `params` makes. The generator runs only for a generated scenario of
 * today's `GENERATOR_VERSION`, and only when the seed differs from the last one asked for, so
 * rendering asks freely.
 */
export function historyOf(params: ScenarioParams): GeneratedHistory {
  if (params.kind !== 'generated') return NONE;
  if (params.generator !== GENERATOR_VERSION) {
    return { status: 'changed', saved: params.generator, current: GENERATOR_VERSION };
  }
  const key = `${params.seed}\n${params.epochJd}`;
  if (kept?.key !== key) {
    const { history } = generateSystem({ seed: params.seed, epochJd: params.epochJd });
    kept = { key, history: { status: 'ready', history } };
  }
  return kept.history;
}

/** Forgets the kept history (tests). */
export function forgetHistory(): void {
  kept = null;
}

/**
 * The current game's history for the developer view, or null while the setting is off (then the
 * generator isn't run at all).
 */
export function useGeneratedHistory(): GeneratedHistory | null {
  const on = useSettings((s) => s.developer.generatorHistory);
  const params = useWorld((s) => s.scenario.params);
  return on ? historyOf(params) : null;
}
