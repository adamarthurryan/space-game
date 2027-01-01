import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  generatedParams,
  SANDBOX_EPOCH_JD,
  SANDBOX_PARAMS,
  startScenario,
  type ScenarioParams,
} from '../../generation/scenarios/scenario';
import * as generate from '../../generation/systems/generate';
import { GENERATOR_VERSION } from '../../generation/systems/types';
import './porkchop'; // Its listener cancels every job on a load, as in the game.
import { memoryBackend } from './saveDb';
import { setSaveBackend, useSaves } from './saves';
import { useSettings } from './settings';
import { forgetRecord, keepRecord, systemRecord } from './systemRecord';
import { useWorld } from './useWorld';

/** Replaces the world as a load does: without a record. */
const open = (params: ScenarioParams) =>
  useWorld.getState().replaceWorld(startScenario(params).world, { seed: 0, params });
/** The current record once it is there. */
const ready = () =>
  vi.waitFor(() => {
    const state = systemRecord();
    if (state.status !== 'ready') throw new Error(state.status);
    return state.record;
  });

afterEach(() => {
  open(SANDBOX_PARAMS);
  forgetRecord();
  useSettings.getState().reset();
  vi.restoreAllMocks();
});

describe('the current system’s record (S16e-7)', () => {
  it('a new game keeps the record that made its world', async () => {
    setSaveBackend(memoryBackend());
    const spy = vi.spyOn(generate, 'generateSystem');
    expect((await useSaves.getState().newGame(generatedParams('Tavira'))).ok).toBe(true);
    const state = systemRecord();
    expect(state.status).toBe('ready');
    if (state.status !== 'ready') return;
    expect(state.record).toBe(spy.mock.results[0]!.value.record);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('a load makes it again from the seed, off the frame, whatever the developer setting', async () => {
    expect(useSettings.getState().developer.generatorHistory).toBe(false);
    open(generatedParams('Tavira'));
    expect(systemRecord()).toEqual({ status: 'making' });
    const record = await ready();
    expect(record).toEqual(
      generate.generateSystem({ seed: 'Tavira', epochJd: SANDBOX_EPOCH_JD }).record,
    );
    // Another load of the same system needs no run.
    open(generatedParams('Tavira'));
    expect(systemRecord()).toEqual({ status: 'ready', record });
  });

  it('gives the last system opened, when one is opened while another is being made', async () => {
    open(generatedParams('Tavira'));
    open(generatedParams('Goka'));
    expect((await ready()).seed).toBe('Goka');
    open(generatedParams('Tavira'));
    open(SANDBOX_PARAMS);
    await new Promise((r) => setTimeout(r, 200));
    expect(systemRecord()).toEqual({ status: 'none' });
  });

  it('makes none for the sandbox, or for a save of another generator', () => {
    const { record } = startScenario(generatedParams('Tavira'));
    keepRecord(record!);
    open(SANDBOX_PARAMS);
    expect(systemRecord()).toEqual({ status: 'none' });
    const saved = GENERATOR_VERSION - 1;
    open({ kind: 'generated', seed: 'Tavira', epochJd: SANDBOX_EPOCH_JD, generator: saved });
    expect(systemRecord()).toEqual({ status: 'changed', saved, current: GENERATOR_VERSION });
  });

  it('says so when it can’t be made', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { world } = startScenario(generatedParams('Tavira'));
    vi.spyOn(generate, 'generateSystem').mockImplementation(() => {
      throw new Error('no');
    });
    useWorld.getState().replaceWorld(world, { seed: 0, params: generatedParams('Tavira') });
    await vi.waitFor(() => expect(systemRecord()).toEqual({ status: 'failed' }));
    expect(error).toHaveBeenCalledTimes(1);
  });
});
