import { beforeEach, describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { defaultPorkchopParams } from '../../gameplay/planning/porkchop';
import { setTarget } from '../../model/sim/target';
import { cancelPorkchop, porkchopKey, requestPorkchop, usePorkchop } from './porkchop';
import { computeDraft } from './toolDraft';

const until = async (f: () => boolean, ms = 20_000) => {
  const t0 = Date.now();
  while (!f()) {
    if (Date.now() - t0 > ms) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 5));
  }
};

function marsWorld() {
  const w = createSandboxWorld();
  setTarget(w, 'ship-1', { kind: 'body', id: 'mars' });
  return w;
}

beforeEach(() => cancelPorkchop());

describe('the porkchop job state (S8-18)', () => {
  it('computes the grid as a job, with progress, and keeps it while the key is the same', async () => {
    const w = marsWorld();
    const p = defaultPorkchopParams(w, 'ship-1');
    const progress: number[] = [];
    const unsub = usePorkchop.subscribe((s) => s.state && progress.push(s.state.progress));
    requestPorkchop(w, 'ship-1', p);
    await until(() => !!usePorkchop.getState().state?.grid);
    unsub();
    const done = usePorkchop.getState().state!;
    expect(done.grid!.min).not.toBeNull();
    expect(progress.at(-1)).toBe(1);
    expect(new Set(progress).size).toBeGreaterThan(3);
    // The same inputs, and a pick: no new job.
    requestPorkchop(w, 'ship-1', { ...p, pick: { tDep: p.depFrom, tArr: p.depFrom + p.tofMin } });
    expect(usePorkchop.getState().state).toBe(done);
    expect(porkchopKey(w, 'ship-1', p)).toBe(done.key);
  });

  it('a changed range restarts it, cancelling the first; cancel forgets it', async () => {
    const w = marsWorld();
    const p = defaultPorkchopParams(w, 'ship-1');
    requestPorkchop(w, 'ship-1', p);
    const first = usePorkchop.getState().state!.key;
    requestPorkchop(w, 'ship-1', { ...p, tofMax: p.tofMax * 1.1 });
    expect(usePorkchop.getState().state!.key).not.toBe(first);
    await until(() => !!usePorkchop.getState().state?.grid);
    cancelPorkchop();
    expect(usePorkchop.getState().state).toBeNull();
  });

  it('reports why there is no grid', () => {
    const w = createSandboxWorld();
    requestPorkchop(w, 'ship-1', defaultPorkchopParams(w, 'ship-1'));
    expect(usePorkchop.getState().state!.error).toBe('Needs a target');
  });

  it('a porkchop draft has no nodes and no path until a cell is picked', () => {
    const w = marsWorld();
    const params = defaultPorkchopParams(w, 'ship-1');
    const d = computeDraft(w, { shipId: 'ship-1', params });
    expect(d.result.ok).toBe(true);
    expect(d.nodes).toEqual([]);
    expect(d.trajectory).toBeNull();
  });
});
