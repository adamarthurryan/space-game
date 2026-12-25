import { describe, expect, it } from 'vitest';
import type { UpcomingEvent } from '../../../model/sim/upcoming';
import { dtOf, xOf } from './scale';
import {
  BURN_BAR_MIN_PX,
  BURN_NODE_MIN_PX,
  GLYPH_GAP_PX,
  GLYPH_WIDTH_PX,
  stripGlyphs,
} from './stripLayout';

const s = { span: 86_400 * 10, width: 500 };
const ev = (
  kind: UpcomingEvent['kind'],
  t: number,
  extra: Partial<UpcomingEvent> = {},
): UpcomingEvent => ({
  shipId: 'ship-1',
  kind,
  t,
  segmentIndex: 0,
  parentId: 'earth',
  enabled: true,
  ...extra,
});
const color = (id: string) => (id === 'ship-1' ? '#f00' : '#0f0');

describe('stripGlyphs (S5-7)', () => {
  it('gives each event its symbol and ship colour, and flags the selected node', () => {
    const { glyphs } = stripGlyphs(
      [
        ev('burn-start', 100, { nodeId: 'node-1' }),
        ev('burn-start', 1000, { nodeId: 'node-2', enabled: false }),
        ev('soi-exit', 1e4),
        ev('soi-enter', 1e5, { shipId: 'ship-2' }),
        ev('impact', 5e5),
      ],
      s,
      0,
      color,
      'node-1',
    );
    expect(glyphs.map((g) => g.glyph)).toEqual(['◆', '◇', '▼', '▲', '✕']);
    expect(glyphs[3]!.color).toBe('#0f0');
    expect(glyphs.map((g) => g.selected)).toEqual([true, false, false, false, false]);
  });

  it('stacks close glyphs into a second row, then folds into +n', () => {
    const t = dtOf(s, 200);
    const t2 = dtOf(s, 203);
    const t3 = dtOf(s, 204);
    const t4 = dtOf(s, 205);
    const { glyphs, overflow } = stripGlyphs(
      [
        ev('burn-start', t, { nodeId: 'a' }),
        ev('burn-start', t2, { nodeId: 'b' }),
        ev('burn-start', t3, { nodeId: 'c' }),
        ev('burn-start', t4, { nodeId: 'd' }),
      ],
      s,
      0,
      color,
      null,
    );
    expect(glyphs.map((g) => g.row)).toEqual([0, 1]);
    expect(overflow).toHaveLength(1);
    expect(overflow[0]!.count).toBe(2);
  });

  it('leaves out events past the span or before now', () => {
    const { glyphs } = stripGlyphs(
      [ev('impact', s.span + 200), ev('impact', 50)],
      s,
      100,
      color,
      null,
    );
    expect(glyphs).toEqual([]);
  });
});

describe('sprint 9 glyphs (S9-24)', () => {
  it('◎ approach, ⊕ dock, and a rendezvous bar from start to end, at least a glyph wide', () => {
    const { glyphs } = stripGlyphs(
      [
        ev('approach', 100),
        ev('rendezvous', 1000, { tEnd: 3e5 }),
        ev('rendezvous', 6e5, { tEnd: 6e5 + 1 }),
        ev('dock', 1e5),
      ],
      s,
      0,
      color,
      null,
    );
    const by = (k: string) => glyphs.filter((g) => g.event.kind === k);
    expect(by('approach')[0]!.glyph).toBe('◎');
    expect(by('dock')[0]!.glyph).toBe('⊕');
    const [long, short] = by('rendezvous');
    expect(long!.glyph).toBe('⊂⊃');
    expect(long!.barWidth).toBeGreaterThan(40);
    expect(short!.barWidth).toBe(GLYPH_WIDTH_PX);
    expect(by('approach')[0]!.barWidth).toBeUndefined();
    // The bar takes its row to its end: the docking inside it goes to the other row.
    expect(by('dock')[0]!.row).not.toBe(long!.row);
  });
});

describe('rendezvous bars (S12-27, S12-28)', () => {
  const strip = (events: UpcomingEvent[], now = 0) => stripGlyphs(events, s, now, color, null);

  it('a wide bar has ⊂ and ⊃ bookends; a narrow one keeps the single ⊂⊃', () => {
    const [wide, narrow] = strip([
      ev('rendezvous', 1000, { tEnd: 3e5 }),
      ev('rendezvous', 6e5, { tEnd: 6e5 + 1 }),
    ]).glyphs;
    expect(wide!.rendezvous).toEqual({ startShown: true });
    expect(narrow!.rendezvous).toBeUndefined();
    expect(narrow!.glyph).toBe('⊂⊃');
    // Just under and at the bookends' width.
    const dtMin = dtOf(s, BURN_BAR_MIN_PX);
    expect(
      strip([ev('rendezvous', 0, { tEnd: dtMin * 0.9 })]).glyphs[0]!.rendezvous,
    ).toBeUndefined();
    expect(strip([ev('rendezvous', 0, { tEnd: dtMin * 1.1 })]).glyphs[0]!.rendezvous).toBeDefined();
  });

  it('a running rendezvous is laid out from now, with no start bookend, until its end', () => {
    const e = ev('rendezvous', 1000, { tEnd: 3e5 });
    const [g] = strip([e], 5000).glyphs;
    expect(g!.x).toBe(xOf(s, 0));
    expect(g!.barWidth).toBe(xOf(s, 3e5 - 5000) - xOf(s, 0));
    expect(g!.rendezvous).toEqual({ startShown: false });
    expect(strip([e], 3e5).glyphs).toEqual([]);
  });
});

describe('burns (S11-24)', () => {
  /** A burn's two events, as `upcomingEvents` lists them. */
  const burn = (nodeId: string, tStart: number, tEnd: number, tNode: number) => {
    const b = { nodeId, nodeT: tNode, burnStart: tStart, burnEnd: tEnd, nodeNumber: 1 };
    return [ev('burn-start', tStart, b), ev('burn-end', tEnd, b)];
  };
  const strip = (events: UpcomingEvent[], now = 0) => stripGlyphs(events, s, now, color, null);

  it('is one item per burn, not two', () => {
    const { glyphs } = strip([...burn('a', 100, 400, 260), ...burn('b', 5e5, 5e5 + 60, 5e5 + 30)]);
    expect(glyphs.map((g) => g.event.kind)).toEqual(['burn-start', 'burn-start']);
    expect(glyphs.map((g) => g.event.nodeId)).toEqual(['a', 'b']);
  });

  it('near now, a bar from start to end with both bookends and the ◆ at node.t', () => {
    const [g] = strip(burn('a', 60, 1500, 800)).glyphs;
    const b = g!.burn!;
    expect(b.x0).toBe(xOf(s, 60));
    expect(b.x1).toBe(xOf(s, 1500));
    expect(b.x1 - b.x0).toBeGreaterThan(BURN_NODE_MIN_PX);
    expect(b.startShown).toBe(true);
    expect(b.nodeX).toBe(xOf(s, 800));
    expect(g!.x).toBe(b.x0);
    expect(g!.glyph).toBe('◆');
  });

  it('far ahead, the same burn falls back to the single ◆ at node.t', () => {
    const t0 = 8 * 86_400;
    const [g] = strip(burn('a', t0 + 60, t0 + 1500, t0 + 800)).glyphs;
    expect(g!.burn).toBeUndefined();
    expect(g!.x).toBe(xOf(s, t0 + 800));
    expect(g!.glyph).toBe('◆');
  });

  it('is a bar from exactly two glyphs and the gap; the ◆ from three glyphs', () => {
    expect(BURN_BAR_MIN_PX).toBe(2 * GLYPH_WIDTH_PX + GLYPH_GAP_PX);
    const x0 = 200;
    const t0 = dtOf(s, x0);
    const at = (px: number) => {
      const tEnd = dtOf(s, x0 + px);
      return strip(burn('a', t0, tEnd, (t0 + tEnd) / 2)).glyphs[0]!;
    };
    // dtOf and xOf round trip to about 1e-13 px here.
    expect(at(BURN_BAR_MIN_PX + 1e-9).burn).toBeDefined();
    expect(at(BURN_BAR_MIN_PX - 1e-9).burn).toBeUndefined();
    expect(at(BURN_BAR_MIN_PX + 1e-9).burn!.nodeX).toBeNull();
    expect(at(BURN_NODE_MIN_PX + 1e-9).burn!.nodeX).not.toBeNull();
    expect(at(BURN_NODE_MIN_PX - 1e-9).burn!.nodeX).toBeNull();
  });

  it('a running burn is clipped at now: no start bookend, and no ◆ once node.t has passed', () => {
    const [, end] = burn('a', 100, 3000, 1500);
    const now = 1000;
    const { glyphs } = strip([end!], now);
    const b = glyphs[0]!.burn!;
    expect(glyphs[0]!.event.kind).toBe('burn-end');
    expect(b.x0).toBe(0);
    expect(b.startShown).toBe(false);
    expect(b.nodeX).toBe(xOf(s, 500));
    expect(strip([end!], 2000).glyphs[0]!.burn!.nodeX).toBeNull();
  });

  it('bars take their row to their end: glyphs and bars inside one stack', () => {
    const wide = { ...s, width: 2000 };
    const { glyphs } = stripGlyphs(
      [...burn('a', 60, 3000, 1500), ev('soi-exit', 1200), ...burn('b', 2000, 2900, 2450)],
      wide,
      0,
      color,
      null,
    );
    const row = (k: string) => glyphs.find((g) => (g.event.nodeId ?? g.event.kind) === k)!.row;
    expect(row('a')).toBe(0);
    expect(row('soi-exit')).toBe(1);
    // Inside a's bar, and past the exit: the second row again.
    expect(row('b')).toBe(1);
    expect(glyphs.find((g) => g.event.nodeId === 'b')!.burn).toBeDefined();
  });

  it('a disabled node is the hollow ◇ at its time', () => {
    const [g] = strip([ev('burn-start', 900, { nodeId: 'a', nodeT: 900, enabled: false })]).glyphs;
    expect(g!.glyph).toBe('◇');
    expect(g!.burn).toBeUndefined();
    expect(g!.x).toBe(xOf(s, 900));
  });
});
