import { describe, expect, it } from 'vitest';
import type { Segment } from '../../model/sim/trajectory';
import { draftPieces, draftStart } from './draftPath';

const seg = (tStart: number, tEnd: number) =>
  ({
    tStart,
    tEnd,
    kind: 'conic',
    parentId: 'p',
    r0: {},
    v0: {},
    endEvent: 'horizon',
  }) as unknown as Segment;

describe('draftPieces (S7-23)', () => {
  it('starts at the first draft node, or the view time if later', () => {
    const segs = [seg(0, 100), seg(100, 200), seg(200, 300)];
    expect(draftPieces(segs, 150, 0)).toEqual([
      { index: 1, tFrom: 150, tTo: 200 },
      { index: 2, tFrom: 200, tTo: 300 },
    ]);
    expect(draftPieces(segs, 50, 250)).toEqual([{ index: 2, tFrom: 250, tTo: 300 }]);
    expect(draftPieces(segs, 400, 0)).toEqual([]);
  });
});

describe('draftStart (S11-23)', () => {
  it('is the first draft burn’s start, or the node’s time if it isn’t flown', () => {
    const segs = [
      seg(0, 90),
      { kind: 'thrust', nodeId: 'draft-0', tStart: 90, tEnd: 110, burnStart: 90, burnEnd: 110 },
      seg(110, 300),
    ] as unknown as Segment[];
    expect(draftStart(segs, { id: 'draft-0', t: 100 })).toBe(90);
    expect(draftStart(segs, { id: 'draft-1', t: 200 })).toBe(200);
    expect(draftPieces(segs, draftStart(segs, { id: 'draft-0', t: 100 }), 0)[0]).toEqual({
      index: 1,
      tFrom: 90,
      tTo: 110,
    });
  });
});

describe('draft markers are not picked (S7-23)', () => {
  it('pickTrajectoryMarker skips them', async () => {
    const { pickTrajectoryMarker } = await import('./picking');
    const m = {
      shipId: 's',
      kind: 'impact' as const,
      text: '',
      x: 10,
      y: 10,
      textShown: true,
      dimmed: false,
      t: 5,
    };
    expect(pickTrajectoryMarker([m], 10, 10)).toBe(m);
    expect(pickTrajectoryMarker([{ ...m, draft: true as const }], 10, 10)).toBeNull();
  });
});
