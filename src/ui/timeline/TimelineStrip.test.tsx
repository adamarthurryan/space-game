// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { resetStores } from '../panels/testStores';
import { burnStartOf, setUpLunar } from './testLunar';
import { TimelineStrip } from './TimelineStrip';

beforeEach(resetStores);
afterEach(cleanup);

const glyphs = () => Array.from(document.querySelectorAll<HTMLElement>('[data-strip-glyph]'));
const strip = () => screen.getByRole('group', { name: 'Timeline strip' });
const preview = () => useView.getState().preview;

describe('TimelineStrip', () => {
  it('shows nothing without an active ship', () => {
    render(<TimelineStrip />);
    expect(glyphs()).toEqual([]);
  });

  it("shows the active ship's node and Moon SOI entry, in time order", () => {
    const { shipId, nodeId } = setUpLunar();
    render(<TimelineStrip />);
    const g = glyphs();
    expect(g.map((e) => e.dataset['stripGlyph'])).toEqual(
      expect.arrayContaining(['burn-start', 'soi-enter']),
    );
    // One glyph per burn, at its start until the bars of S11-24.
    expect(g.filter((e) => e.dataset['stripGlyph'] === 'burn-end')).toEqual([]);
    expect(g[0]!.dataset['stripGlyph']).toBe('burn-start');
    expect(Number(g[0]!.dataset['t'])).toBe(burnStartOf(shipId, nodeId));
    const lefts = g.map((e) => parseFloat(e.style.left));
    expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
  });

  it('shows the hover details', () => {
    setUpLunar();
    render(<TimelineStrip />);
    const entry = glyphs().find((e) => e.dataset['stripGlyph'] === 'soi-enter')!;
    fireEvent.pointerEnter(entry);
    expect(screen.getByRole('tooltip').textContent).toMatch(/^Moon SOI entry · .* · in 3 d/);
    fireEvent.pointerLeave(entry);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('previews while the strip is pressed, and returns on release', () => {
    setUpLunar();
    render(<TimelineStrip />);
    fireEvent.pointerDown(strip(), { button: 0, pointerId: 1, clientX: 300 });
    const p = preview()!;
    expect(p.sticky).toBe(false);
    expect(p.t).toBeGreaterThan(0);
    fireEvent.pointerMove(strip(), { pointerId: 1, clientX: 400 });
    expect(preview()!.t).toBeGreaterThan(p.t);
    expect(document.querySelector('[data-sticky]')).not.toBeNull();
    fireEvent.pointerUp(strip(), { pointerId: 1, clientX: 400 });
    expect(preview()).toBeNull();
  });

  it('keeps a sticky preview where the strip is clicked, anywhere (S6-30)', () => {
    setUpLunar();
    render(<TimelineStrip />);
    fireEvent.pointerDown(strip(), { button: 0, pointerId: 1, clientX: 300 });
    const t = preview()!.t;
    fireEvent.pointerMove(strip(), { pointerId: 1, clientX: 302 });
    fireEvent.pointerUp(strip(), { pointerId: 1, clientX: 302 });
    expect(preview()).toEqual({ t, sticky: true });
  });

  it('shows several ships with Show ▾, and ⏰ at alarm fire times (S6-25)', () => {
    const { shipId } = setUpLunar();
    act(() => {
      const s = useWorld.getState();
      s.addNode('ship-1', { t: 9000 });
      s.addAlarm({
        scope: { kind: 'ship', shipId: 'ship-1' },
        trigger: { kind: 'event-type', type: 'node' },
        leadTime: 600,
      });
      useView.getState().setShow({ kind: 'all' });
    });
    render(<TimelineStrip />);
    const ships = new Set(glyphs().map((g) => g.dataset['ship']));
    expect(ships).toEqual(new Set([shipId, 'ship-1']));
    const marks = Array.from(document.querySelectorAll<HTMLElement>('[data-alarm-marker]'));
    expect(marks.map((m) => Number(m.dataset['t']))).toContain(9000 - 600);
    act(() => useView.getState().setShow({ kind: 'active' }));
    expect(new Set(glyphs().map((g) => g.dataset['ship']))).toEqual(new Set([shipId]));
  });

  it('keeps a sticky preview at a clicked event, after release', () => {
    setUpLunar();
    render(<TimelineStrip />);
    const entry = glyphs().find((e) => e.dataset['stripGlyph'] === 'soi-enter')!;
    fireEvent.click(entry);
    expect(preview()).toEqual({ t: Number(entry.dataset['t']), sticky: true });
    expect(useWorld.getState().world.clock.t).toBe(0);
  });

  it('shows the playhead only in a preview', () => {
    setUpLunar();
    render(<TimelineStrip />);
    expect(document.querySelector('[data-sticky]')).toBeNull();
    act(() => useView.getState().startPreview(5000, true));
    expect(document.querySelector('[data-sticky="true"]')).not.toBeNull();
  });

  it('shades the strip past the end of the prediction (S5b-24)', () => {
    setUpLunar();
    render(<TimelineStrip />);
    const beyond = screen.getByTestId('beyond-prediction');
    const horizon = screen.getByTitle('End of prediction');
    expect(beyond.style.left).toBe(horizon.style.left);
  });
});

describe('TimelineStrip right-click (S8b-14)', () => {
  it('opens the strip-time menu away from glyphs, and starts no preview', () => {
    setUpLunar();
    render(<TimelineStrip />);
    fireEvent.pointerDown(strip(), { button: 2, pointerId: 1, clientX: 300 });
    fireEvent.contextMenu(strip(), { clientX: 300, clientY: 5 });
    expect(preview()).toBeNull();
    const menu = useView.getState().contextMenu;
    expect(menu?.target.kind).toBe('strip-time');
    if (menu?.target.kind === 'strip-time') {
      expect(menu.target.t).toBeGreaterThan(useWorld.getState().world.clock.t);
    }
  });

  it("keeps a glyph's own menu", () => {
    setUpLunar();
    render(<TimelineStrip />);
    fireEvent.contextMenu(glyphs()[0]!, { clientX: 10, clientY: 5 });
    expect(useView.getState().contextMenu?.target.kind).toBe('event');
  });

  it('marks the stop of a warp to a time', () => {
    setUpLunar();
    render(<TimelineStrip />);
    expect(document.querySelector('[data-warp-stop]')).toBeNull();
    act(() => {
      const s = useWorld.getState();
      s.warpToTime(s.world.clock.t + 5 * 86400);
    });
    expect(document.querySelector('[data-warp-stop]')).not.toBeNull();
  });
});
