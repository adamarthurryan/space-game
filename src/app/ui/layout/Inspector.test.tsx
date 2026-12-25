// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useSettings } from '../../store/settings';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { resetStores, runUntilBurning } from '../panels/testStores';
import { defaultParams } from '../planner/toolFields';
import { KEY_HANDLERS } from '../useMapKeys';
import { Inspector } from './Inspector';

beforeEach(resetStores);
afterEach(cleanup);

const sections = () =>
  [...document.querySelectorAll('[data-tabpanel] section[data-section-id]')].map((s) =>
    s.getAttribute('data-section-id'),
  );
const tab = (name: string | RegExp) => screen.getByRole('tab', { name });
const kestrel = () => useWorld.getState().world.ships['ship-1']!.name;

describe('the inspector tabs (S12-1 to S12-6 in planning/archive/sprint-12.md)', () => {
  it('shows only the Selection tab without an active ship', () => {
    act(() => useView.getState().select({ kind: 'body', id: 'moon' }));
    render(<Inspector />);
    expect((tab('No active ship') as HTMLButtonElement).disabled).toBe(true);
    expect(tab('Moon').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Moon' })).toBeTruthy();
  });

  it('the ★ tab has Plan and Target and nothing else, whatever is selected', () => {
    act(() => {
      useView.getState().activate('ship-1');
      useView.getState().select({ kind: 'body', id: 'moon' });
    });
    render(<Inspector />);
    expect(tab(`★ ${kestrel()}`).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: `★ ${kestrel()}` })).toBeTruthy();
    expect(screen.getByLabelText('Δv left')).toBeTruthy();
    expect(sections()).toEqual(['ship.plan', 'ship.target']);
    // Selecting never switches by itself (S12-4).
    act(() => useView.getState().select({ kind: 'ship', id: 'ship-2' }));
    expect(sections()).toEqual(['ship.plan', 'ship.target']);
    expect(tab(useWorld.getState().world.ships['ship-2']!.name)).toBeTruthy();
  });

  it('the Selection tab shows the active ship without Plan and Target, and a line to ★', () => {
    act(() => {
      useView.getState().activate('ship-1');
      useView.getState().select({ kind: 'ship', id: 'ship-1' });
    });
    render(<Inspector />);
    fireEvent.click(tab(kestrel()));
    expect(sections()).not.toContain('ship.plan');
    expect(sections()).not.toContain('ship.target');
    expect(sections()).toContain('ship.orbit');
    fireEvent.click(screen.getByRole('button', { name: 'Plan and Target are on the ★ tab' }));
    expect(sections()).toEqual(['ship.plan', 'ship.target']);
  });

  it('a non-active ship keeps its read-only Plan in the Selection tab', () => {
    act(() => {
      useView.getState().activate('ship-1');
      useView.getState().select({ kind: 'ship', id: 'ship-2' });
      useView.getState().setInspectorTab('selection');
    });
    render(<Inspector />);
    expect(sections()).toContain('ship.plan');
    expect(screen.getByText('Read-only: fly this ship to edit (A)')).toBeTruthy();
  });

  it('V toggles the tabs', () => {
    act(() => useView.getState().activate('ship-1'));
    render(<Inspector />);
    act(() => void KEY_HANDLERS['inspector-tab'](new KeyboardEvent('keydown', { key: 'v' })));
    expect(screen.getByRole('tabpanel').getAttribute('data-tabpanel')).toBe('selection');
    act(() => void KEY_HANDLERS['inspector-tab'](new KeyboardEvent('keydown', { key: 'v' })));
    expect(screen.getByRole('tabpanel').getAttribute('data-tabpanel')).toBe('active');
  });

  it('opening a tool from the Selection tab switches to ★ and shows it', () => {
    act(() => {
      useView.getState().activate('ship-1');
      useView.getState().setInspectorTab('selection');
      useSettings.getState().setSectionOpen('ship.plan', false);
    });
    render(<Inspector />);
    const w = useWorld.getState().world;
    act(() => useView.getState().openTool('ship-1', defaultParams(w, 'ship-1', 'circularise')));
    const panel = screen.getByRole('tabpanel');
    expect(panel.getAttribute('data-tabpanel')).toBe('active');
    expect(within(panel).getByRole('region', { name: / tool$/ })).toBeTruthy();
    expect(panel.querySelector('[data-section="ship.plan"]')!.getAttribute('aria-expanded')).toBe(
      'true',
    );
  });

  it("shows a running burn in the ★ tab, unless its node's editor shows it", () => {
    const s = useWorld.getState();
    const n = s.addNode('ship-1', { t: 600, dv: { prograde: 50, normal: 0, radial: 0 } });
    if (!n.ok) throw new Error(n.error);
    act(() => {
      useView.getState().activate('ship-1');
      runUntilBurning('ship-1');
    });
    render(<Inspector />);
    expect(sections()).toEqual(['ship.plan', 'ship.burn', 'ship.target']);
    expect(screen.getByRole('button', { name: 'Stop burn' })).toBeTruthy();
    act(() => useView.getState().select({ kind: 'node', shipId: 'ship-1', id: n.value }));
    expect(sections()).toEqual(['ship.plan', 'ship.target']);
    expect(screen.getAllByRole('group', { name: 'Burn' })).toHaveLength(1);
  });

  it("flashes the Selection tab's label when the selection changes", () => {
    render(<Inspector />);
    const label = () => document.querySelector('[data-tab="selection"] span')!;
    expect(label().className).toBe('');
    act(() => useView.getState().select({ kind: 'body', id: 'moon' }));
    expect(label().className).toMatch(/flash/);
  });
});
