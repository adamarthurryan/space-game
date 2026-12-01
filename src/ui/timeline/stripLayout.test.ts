import { describe, expect, it } from 'vitest';
import type { UpcomingEvent } from '../../sim/upcoming';
import { dtOf } from './scale';
import { GLYPH_WIDTH_PX, stripGlyphs } from './stripLayout';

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
