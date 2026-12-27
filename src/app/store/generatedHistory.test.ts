import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  generatedParams,
  SANDBOX_EPOCH_JD,
  SANDBOX_PARAMS,
} from '../../generation/scenarios/scenario';
import * as generate from '../../generation/systems/generate';
import { GENERATOR_VERSION } from '../../generation/systems/types';
import { forgetHistory, historyOf, massLostOf } from './generatedHistory';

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

  it("gives an evolved star's lost mass, from the same run (S16b-53)", () => {
    const spy = vi.spyOn(generate, 'generateSystem');
    const giant = generatedParams('167');
    historyOf(giant);
    expect(massLostOf(giant)).toBeCloseTo(0.011, 3);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(massLostOf(generatedParams('42'))).toBeNull();
    expect(massLostOf(SANDBOX_PARAMS)).toBeNull();
    expect(massLostOf({ ...giant, generator: GENERATOR_VERSION - 1 } as typeof giant)).toBeNull();
  });
});
