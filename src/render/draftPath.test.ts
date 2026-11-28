import { describe, expect, it } from 'vitest';
import type { Segment } from '../sim/trajectory';
import { draftPieces } from './draftPath';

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
