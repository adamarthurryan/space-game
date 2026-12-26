import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  generatedParams,
  SANDBOX_EPOCH_JD,
  SANDBOX_PARAMS,
} from '../../generation/scenarios/scenario';
import * as generate from '../../generation/systems/generate';
import { GENERATOR_VERSION } from '../../generation/systems/types';
import { forgetHistory, historyOf } from './generatedHistory';

afterEach(() => {
  forgetHistory();
  vi.restoreAllMocks();
});

describe('the generated history (S15-38)', () => {
  it('runs the generator once per game, on the scenario seed', () => {
    const spy = vi.spyOn(generate, 'generateSystem');
    const params = generatedParams('Tavira');
    const first = historyOf(params);
    expect(first.status).toBe('ready');
    if (first.status !== 'ready') return;
    expect(first.history['gen-star']?.[0]?.event).toBe('collapsed');
    expect(historyOf(params)).toBe(first);
    // A load of the same game makes new params: still the one run.
    expect(historyOf({ ...params })).toBe(first);
    expect(spy).toHaveBeenCalledTimes(1);
    historyOf(generatedParams('Goka'));
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('makes none for the sandbox, or for a save of another generator', () => {
    const spy = vi.spyOn(generate, 'generateSystem');
    expect(historyOf(SANDBOX_PARAMS)).toEqual({ status: 'none' });
    expect(
      historyOf({
        kind: 'generated',
        seed: 'Tavira',
        epochJd: SANDBOX_EPOCH_JD,
        generator: GENERATOR_VERSION - 1,
      }),
    ).toEqual({
      status: 'changed',
      saved: GENERATOR_VERSION - 1,
      current: GENERATOR_VERSION,
    });
    expect(spy).not.toHaveBeenCalled();
  });
});
