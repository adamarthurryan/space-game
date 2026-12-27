/**
 * The generator's history of the current game's system, for the developer view (S15-37, S15-38
 * in planning/sprint-15.md; decision 637). A save doesn't keep the history (S15-3), so it is made
 * again by running the generator on the scenario's seed: once per game, kept here beside the
 * world, and only while Settings → Developer → Show generator history is on. A save made by
 * another `GENERATOR_VERSION` would get another system's history, so none is made for it (S15-5).
 */

import type { ScenarioParams } from '../../generation/scenarios/scenario';
import { generateSystem } from '../../generation/systems/generate';
import {
  GENERATOR_VERSION,
  type HistoryEntry,
  type InteriorHeat,
  type SystemSummary,
  type LifeUnderIce,
} from '../../generation/systems/types';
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

/**
 * The one system's history kept, with its star's lost mass and its bodies' interior heat: the last
 * game's, by seed and epoch.
 */
let kept: {
  key: string;
  history: GeneratedHistory;
  massLost: number | null;
  heat: Readonly<Record<BodyId, InteriorHeat>>;
  hidden: SystemSummary['hidden'];
} | null = null;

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
    const { history, summary } = generateSystem({ seed: params.seed, epochJd: params.epochJd });
    const { mass, late } = summary.star;
    kept = {
      key,
      history: { status: 'ready', history },
      massLost: late ? mass - late.mass : null,
      heat: summary.heat,
      hidden: summary.hidden,
    };
  }
  return kept.history;
}

/**
 * Solar masses the main star has shed since it left the main sequence (S16b-53 in
 * planning/sprint-16b.md), for everyone. A save keeps only today's mass, so it comes from the same
 * run of the generator as the history; null for a star that hasn't, and where none can be run.
 */
export function massLostOf(params: ScenarioParams): number | null {
  return historyOf(params).status === 'ready' ? (kept?.massLost ?? null) : null;
}

/**
 * A body's interior heat today (S16b-68), for everyone. A save doesn't keep it, so it comes from the
 * same run; null for a giant or small body, and where no run can be made.
 */
export function interiorHeatOf(params: ScenarioParams, id: BodyId): InteriorHeat | null {
  return historyOf(params).status === 'ready' ? (kept?.heat[id] ?? null) : null;
}

/** How far life under a body's ice has come (S16b-67, S16c-34), from the same run; null if none can be made. */
export function lifeUnderIceOf(params: ScenarioParams, id: BodyId): LifeUnderIce | null {
  if (historyOf(params).status !== 'ready') return null;
  return kept?.hidden[id]?.lifeUnderIce ?? 'none';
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
