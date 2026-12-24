// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { presetOrbit } from '../../../generation/scenarios/sandboxShips';
import { resetStores, runUntilBurning } from '../panels/testStores';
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
    // One item per burn (S11-24): the TLI's 4-min burn an hour ahead is too small for a bar.
    expect(g.filter((e) => e.dataset['stripGlyph'] === 'burn-end')).toEqual([]);
    expect(g[0]!.dataset['burnBar']).toBeUndefined();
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

describe('TimelineStrip burns (S11-24)', () => {
  /** A Heavy Tanker (S11-26) flown, with a 3 km/s burn soon and a small one 30 days ahead. */
  function tanker() {
    const s = useWorld.getState();
    const r = s.spawnShip({
      designId: 'heavy-tanker',
      orbit: presetOrbit(s.world.system, 'heavy-tanker', 0),
    });
    if (!r.ok) throw new Error(r.error);
    const add = (t: number, dv: number) => {
      const n = useWorld
        .getState()
        .addNode(r.value, { t, dv: { prograde: dv, normal: 0, radial: 0 } });
      if (!n.ok) throw new Error(n.error);
      return n.value;
    };
    const near = add(900, 3);
    const far = add(30 * 86_400, 0.01);
    act(() => useView.getState().activate(r.value));
    return { shipId: r.value, near, far };
  }
  const burns = () => glyphs().filter((e) => e.dataset['stripGlyph']?.startsWith('burn-'));

  it('a near burn is a bar with both bookends and the ◆; a far one the single ◆', () => {
    const { shipId, near } = tanker();
    render(<TimelineStrip />);
    const [bar, far] = burns();
    expect(burns()).toHaveLength(2);
    expect(bar!.dataset['burnBar']).toBe('');
    expect(bar!.querySelector('[data-bookend="start"]')!.textContent).toBe('▸');
    expect(bar!.querySelector('[data-bookend="end"]')!.textContent).toBe('◂');
    expect(bar!.querySelector('[data-node-glyph]')!.textContent).toBe('◆');
    const seg = burnStartOf(shipId, near);
    expect(Number(bar!.dataset['t'])).toBe(seg);
    expect(parseFloat(bar!.style.width)).toBeGreaterThanOrEqual(36);
    expect(far!.dataset['burnBar']).toBeUndefined();
    expect(far!.textContent).toBe('◆');
  });

  it("clicking a burn selects its node and previews the node's time", () => {
    const { shipId, near } = tanker();
    render(<TimelineStrip />);
    fireEvent.click(burns()[0]!);
    expect(useView.getState().selected).toEqual({ kind: 'node', shipId, id: near });
    expect(preview()).toEqual({ t: 900, sticky: true });
  });

  it('a running burn is clipped at now: no start bookend', () => {
    const { shipId } = tanker();
    act(() => {
      runUntilBurning(shipId);
      // A minute into the burn (the clock stops at its start).
      useWorld.getState().world.clock.t += 60;
    });
    render(<TimelineStrip />);
    const [bar] = burns();
    expect(bar!.dataset['stripGlyph']).toBe('burn-end');
    expect(bar!.style.left).toBe('0px');
    expect(bar!.querySelector('[data-bookend="start"]')).toBeNull();
    expect(bar!.querySelector('[data-bookend="end"]')).not.toBeNull();
    expect(burns()).toHaveLength(2);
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
