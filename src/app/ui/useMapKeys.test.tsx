// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setGhostSource } from '../render/input/pointerInput';
import { useSaves } from '../store/saves';
import { Inspector } from './layout/Inspector';
import { useView } from '../store/useView';
import { useWorld } from '../store/useWorld';
import { resetStores, spawnPartner } from './panels/testStores';
import { ignoredFor, useMapKeys } from './useMapKeys';
import { ARROW_FINE_FACTOR, ARROW_ORBIT_RATE, arrowDrag, clearArrows } from '../store/orbitKeys';

beforeEach(resetStores);
afterEach(cleanup);

function Harness() {
  useMapKeys();
  return null;
}
const key = (k: string) => fireEvent.keyDown(window, { key: k });

describe('cycling keys (S6-8)', () => {
  it('] and [ activate, select and focus the next and previous ship', () => {
    render(<Harness />);
    key(']');
    expect(useView.getState()).toMatchObject({
      activeShipId: 'ship-1',
      selected: { kind: 'ship', id: 'ship-1' },
      focus: { kind: 'ship', id: 'ship-1' },
      frame: { kind: 'ship-parent', shipId: 'ship-1' },
    });
    key(']');
    expect(useView.getState().activeShipId).toBe('ship-2');
    key('[');
    key('[');
    expect(useView.getState().activeShipId).toBe('ship-3');
  });

  it('} stays in the fleet; I picks the next idle ship', () => {
    act(() => {
      const s = useWorld.getState();
      s.createFleet('A');
      s.assignShip('ship-1', 'fleet-1');
      s.assignShip('ship-3', 'fleet-1');
      s.addNode('ship-3', { t: 5000 });
      useView.getState().activate('ship-1');
    });
    render(<Harness />);
    key('}');
    expect(useView.getState().activeShipId).toBe('ship-3');
    key('}');
    expect(useView.getState().activeShipId).toBe('ship-1');
    key('I');
    expect(useView.getState().activeShipId).toBe('ship-2');
  });

  it('ignores a fleet selection for F, A and P', () => {
    act(() => {
      useWorld.getState().createFleet('A');
      useView.getState().select({ kind: 'fleet', id: 'fleet-1' });
    });
    render(<Harness />);
    const seq = useView.getState().focusSeq;
    key('f');
    key('a');
    key('p');
    expect(useView.getState().focusSeq).toBe(seq);
    expect(useView.getState().activeShipId).toBeNull();
    expect(useView.getState().snapRequest).toBeNull();
  });
});

describe('T sets the target (S7-4)', () => {
  it('targets the hovered object, else the selection, and toggles off', () => {
    act(() => {
      useView.getState().activate('ship-1');
      useView.getState().select({ kind: 'body', id: 'moon' });
    });
    render(<Harness />);
    const target = () => useWorld.getState().world.ships['ship-1']!.target;
    key('t');
    expect(target()).toEqual({ kind: 'body', id: 'moon' });
    act(() => useView.getState().setHovered({ kind: 'node', shipId: 'ship-2', id: 'x' }));
    key('t');
    expect(target()).toEqual({ kind: 'ship', id: 'ship-2' });
    key('T');
    expect(target()).toBeNull();
  });

  it('does nothing without an active ship, or in a text field', () => {
    act(() => useView.getState().select({ kind: 'body', id: 'moon' }));
    render(<Harness />);
    key('t');
    act(() => useView.getState().activate('ship-1'));
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 't' });
    expect(useWorld.getState().world.ships['ship-1']!.target).toBeNull();
    input.remove();
  });
});

describe('arrow keys (S8b-17, S8b-18)', () => {
  afterEach(clearArrows);

  it('a held arrow stands for a drag in its direction; keyup and blur release it', () => {
    render(<Harness />);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(arrowDrag()).toEqual({ x: -ARROW_ORBIT_RATE, y: 0 });
    fireEvent.keyDown(window, { key: 'ArrowUp', shiftKey: true });
    expect(arrowDrag()).toEqual({
      x: -ARROW_ORBIT_RATE * ARROW_FINE_FACTOR,
      y: -ARROW_ORBIT_RATE * ARROW_FINE_FACTOR,
    });
    fireEvent.keyUp(window, { key: 'ArrowLeft' });
    fireEvent.keyUp(window, { key: 'ArrowUp' });
    expect(arrowDrag()).toEqual({ x: 0, y: 0 });
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    fireEvent.blur(window);
    expect(arrowDrag()).toEqual({ x: 0, y: 0 });
  });

  it('ignores arrows in text fields, the System tree, the Fleets list and the tabs', () => {
    render(
      <>
        <Harness />
        <input aria-label="field" />
        <ul role="tree">
          <li role="treeitem" tabIndex={0} aria-selected={false}>
            row
          </li>
        </ul>
        <div role="tablist">
          <button role="tab" aria-selected={true}>
            System
          </button>
        </div>
        <ul role="listbox">
          <li role="option" aria-selected={false} tabIndex={0}>
            ship
          </li>
        </ul>
      </>,
    );
    for (const sel of ['input', '[role="treeitem"]', '[role="option"]', '[role="tab"]']) {
      const el = document.querySelector<HTMLElement>(sel)!;
      fireEvent.keyDown(el, { key: 'ArrowRight' });
      expect(arrowDrag(), sel).toEqual({ x: 0, y: 0 });
    }
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(arrowDrag().x).toBe(ARROW_ORBIT_RATE);
  });

  it('keeps Space for buttons but not arrows (the guard)', () => {
    const b = document.createElement('button');
    document.body.append(b);
    expect(ignoredFor(b, ' ')).toBe(true);
    expect(ignoredFor(b, 'ArrowLeft')).toBe(false);
    b.remove();
  });
});

describe('D docks (S9-21)', () => {
  it('docks the active ship with what it is in rendezvous with; nothing otherwise', () => {
    render(<Harness />);
    key('d');
    const id = spawnPartner();
    key('d');
    expect(useWorld.getState().world.ships[id]!.dockedTo).toBeNull();
    act(() => useView.getState().activate('ship-1'));
    key('D');
    expect(useWorld.getState().world.ships[id]!.dockedTo).toBe('ship-1');
  });
});

describe('the sprint 10 keys (S10-25 in planning/archive/sprint-10.md, test 20)', () => {
  afterEach(() => setGhostSource(null));
  const view = () => useView.getState();
  const world = () => useWorld.getState().world;

  it('N adds a node at the ghost under the pointer, and selects it', () => {
    act(() => view().activate('ship-1'));
    const t = world().clock.t + 3600;
    setGhostSource(() => ({ shipId: 'ship-1', segmentIndex: 0, t, x: 10, y: 10 }));
    render(<Harness />);
    key('n');
    const plan = world().ships['ship-1']!.plan;
    expect(plan.map((n) => n.t)).toEqual([t]);
    expect(view().selected).toEqual({ kind: 'node', shipId: 'ship-1', id: plan[0]!.id });
  });

  it("N without a ghost opens Add node ▾ in the active ship's inspector", () => {
    act(() => {
      view().activate('ship-1');
      view().select({ kind: 'body', id: 'moon' });
      view().toggleRightPanel();
    });
    render(
      <>
        <Harness />
        <Inspector />
      </>,
    );
    key('N');
    expect(view().selected).toEqual({ kind: 'ship', id: 'ship-1' });
    expect(view().rightPanelOpen).toBe(true);
    expect(screen.getByRole('button', { name: 'Add node ▾' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    // The first enabled item has the focus (Kestrel's orbit is circular: no Pe or Ap).
    const focused = document.activeElement as HTMLButtonElement;
    expect(focused.getAttribute('role')).toBe('menuitem');
    expect(focused.disabled).toBe(false);
    expect(view().addNodeRequest).toBeNull();
    expect(world().ships['ship-1']!.plan).toHaveLength(0);
  });

  it("N does nothing without an active ship, in a preview, or with another ship's ghost", () => {
    setGhostSource(() => ({ shipId: 'ship-2', segmentIndex: 0, t: 5000, x: 0, y: 0 }));
    render(<Harness />);
    key('n');
    expect(view().addNodeRequest).toBeNull();
    act(() => {
      view().activate('ship-1');
      view().startPreview(world().clock.t + 1000, true);
    });
    key('n');
    expect(view().addNodeRequest).toBeNull();
    act(() => view().endPreview());
    key('n');
    // ship-2's ghost isn't the active ship's path: the menu opens instead.
    expect(world().ships['ship-2']!.plan).toHaveLength(0);
    expect(view().addNodeRequest?.shipId).toBe('ship-1');
  });

  it("> warps to the next event of the shown ships; G to the active ship's next node", () => {
    act(() => {
      useWorld.getState().addNode('ship-2', { t: world().clock.t + 5000 });
      useWorld.getState().addNode('ship-1', { t: world().clock.t + 9000 });
    });
    render(<Harness />);
    key('G');
    expect(world().clock.warpTo).toBeNull();
    key('>');
    // No active ship: every ship's events, so ship-2's node first.
    expect(world().clock.warpTo).toMatchObject({ kind: 'node', shipId: 'ship-2' });
    act(() => view().activate('ship-1'));
    key('g');
    const node = world().ships['ship-1']!.plan[0]!;
    expect(world().clock.warpTo).toMatchObject({ kind: 'node', shipId: 'ship-1', t: node.t - 60 });
  });

  it('1 and 2 show the System and Fleets tabs, opening the sidebar', () => {
    act(() => view().toggleLeftPanel());
    render(<Harness />);
    key('2');
    expect(view()).toMatchObject({ leftTab: 'fleets', leftPanelOpen: true });
    key('1');
    expect(view().leftTab).toBe('system');
  });

  it('L and O toggle labels and orbit lines', () => {
    render(<Harness />);
    key('l');
    key('O');
    expect(view().filters.layers).toMatchObject({ labels: false, orbits: false });
    key('L');
    key('o');
    expect(view().filters.layers).toMatchObject({ labels: true, orbits: true });
  });

  it('\\ hides both side panels, and shows both once both are hidden', () => {
    render(<Harness />);
    key('\\');
    expect(view()).toMatchObject({ leftPanelOpen: false, rightPanelOpen: false });
    key('\\');
    expect(view()).toMatchObject({ leftPanelOpen: true, rightPanelOpen: true });
    act(() => view().toggleRightPanel());
    key('\\');
    expect(view()).toMatchObject({ leftPanelOpen: false, rightPanelOpen: false });
  });

  it('Ctrl+S calls save, in a text field too; ? opens the shortcuts sheet', () => {
    const save = vi.fn(async () => ({ ok: true as const, value: undefined }));
    useSaves.setState({ save } as never);
    render(<Harness />);
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'S', metaKey: true, shiftKey: true });
    input.remove();
    expect(save).toHaveBeenCalledTimes(2);
    key('?');
    expect(view()).toMatchObject({ menu: true, menuPage: 'shortcuts' });
  });
});
