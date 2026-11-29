// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useToolDraft } from '../../store/toolDraft';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { PlanSection } from '../panels/PlanSection';
import { resetStores } from '../panels/testStores';

beforeEach(() => {
  resetStores();
  useToolDraft.setState({ preview: null });
  act(() => useView.getState().activate('ship-1'));
});
afterEach(cleanup);

const plan = () => useWorld.getState().world.ships['ship-1']!.plan;
const openTool = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Plan ▾' }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
};

describe('Plan ▾ (S7-21)', () => {
  it('only for the active ship; groups; target tools disabled without a target', () => {
    const { unmount } = render(<PlanSection shipId="ship-2" readOnly />);
    expect(screen.queryByRole('button', { name: 'Plan ▾' })).toBeNull();
    unmount();
    render(<PlanSection shipId="ship-1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Plan ▾' }));
    const menu = screen.getByRole('menu', { name: 'Planning tools' });
    expect(
      within(menu)
        .getAllByRole('group')
        .map((g) => g.getAttribute('aria-label')),
    ).toEqual(['Orbit', 'Plane', 'Transfer']);
    const hohmann = screen.getByRole('menuitem', {
      name: 'Hohmann to target',
    }) as HTMLButtonElement;
    expect(hohmann.disabled).toBe(true);
    expect(hohmann.title).toMatch(/Needs a target/);
    const ret = screen.getByRole('menuitem', { name: 'Return from moon' }) as HTMLButtonElement;
    expect(ret.disabled).toBe(true);
    expect(ret.title).toBe('Needs an orbit around a moon');
  });
});

describe('the tool panel (S7-22)', () => {
  it('opens with defaults, shows the draft, applies and selects the first node', () => {
    render(<PlanSection shipId="ship-1" />);
    openTool('Change Ap');
    const panel = screen.getByRole('region', { name: 'Change Ap tool' });
    const ap = within(panel).getByLabelText('New Ap altitude') as HTMLInputElement;
    expect(ap.value).toBe('400 km');
    expect(within(panel).getByLabelText('When')).toHaveProperty('value', 'after');
    // Typing a new Ap updates the draft; the world's plan is unchanged.
    fireEvent.change(ap, { target: { value: '35786 km' } });
    fireEvent.keyDown(ap, { key: 'Enter' });
    expect(useView.getState().toolDraft!.params).toMatchObject({ altitude: 35_786 });
    expect(within(panel).getByRole('list', { name: 'Draft nodes' }).textContent).toMatch(
      /Burn · in \d+ min · \d+\.\d m\/s/,
    );
    expect(within(panel).getByText(/Earth orbit, Pe/)).toBeTruthy();
    expect(plan()).toEqual([]);
    fireEvent.click(within(panel).getByRole('button', { name: 'Apply' }));
    expect(plan()).toHaveLength(1);
    expect(useView.getState().toolDraft).toBeNull();
    expect(useView.getState().selected).toEqual({
      kind: 'node',
      shipId: 'ship-1',
      id: plan()[0]!.id,
    });
  });

  it('an error disables Apply; Esc and Cancel close without changing the plan', () => {
    render(<PlanSection shipId="ship-1" />);
    openTool('Change Pe');
    const panel = screen.getByRole('region', { name: 'Change Pe tool' });
    const pe = within(panel).getByLabelText('New Pe altitude');
    fireEvent.change(pe, { target: { value: '900 km' } });
    fireEvent.keyDown(pe, { key: 'Enter' });
    expect(within(panel).getByRole('alert').textContent).toMatch(/below the altitude at the burn/);
    expect(
      (within(panel).getByRole('button', { name: 'Apply' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.keyDown(within(panel).getByRole('button', { name: 'Apply' }), { key: 'Escape' });
    expect(useView.getState().toolDraft).toBeNull();
    openTool('Circularise');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(useView.getState().toolDraft).toBeNull();
    expect(plan()).toEqual([]);
  });

  it('Hohmann to the Moon shows its readouts, and Enter applies', () => {
    act(() => void useWorld.getState().setTarget('ship-1', { kind: 'body', id: 'moon' }));
    render(<PlanSection shipId="ship-1" />);
    openTool('Hohmann to target');
    const panel = screen.getByRole('region', { name: 'Hohmann to target tool' });
    expect(within(panel).getByText('Phase angle needed')).toBeTruthy();
    expect(within(panel).getByText('Departure').nextElementSibling!.textContent).toMatch(/\(in /);
    fireEvent.keyDown(within(panel).getByRole('button', { name: 'Cancel' }), { key: 'Enter' });
    expect(plan().length).toBeGreaterThanOrEqual(1);
  });

  it('Intercept at time to the Moon: departure and flight fields, the revolutions, Arrival Pe (S8-11)', () => {
    act(() => void useWorld.getState().setTarget('ship-1', { kind: 'body', id: 'moon' }));
    render(<PlanSection shipId="ship-1" />);
    openTool('Intercept at time');
    const panel = screen.getByRole('region', { name: 'Intercept at time tool' });
    expect((within(panel).getByLabelText('Depart in') as HTMLInputElement).value).not.toBe('');
    expect((within(panel).getByLabelText('Arrival Pe') as HTMLInputElement).value).toBe('300 km');
    const revs = within(panel).getByLabelText('Revolutions') as HTMLSelectElement;
    // The default flight is short of a full revolution's minimum: only the direct transfer.
    expect([...revs.options].map((o) => o.disabled)).toEqual([false, true, true, true]);
    expect(within(panel).getByRole('list', { name: 'Draft nodes' }).textContent).toMatch(
      /Departure.*Capture/,
    );
    const flight = within(panel).getByLabelText('Time of flight');
    fireEvent.change(flight, { target: { value: '30d' } });
    fireEvent.keyDown(flight, { key: 'Enter' });
    const p = useView.getState().toolDraft!.params;
    expect(p.tool === 'intercept' && p.tArr - p.tDep).toBe(30 * 86_400);
    expect([...revs.options].some((o, i) => i > 0 && !o.disabled)).toBe(true);
    fireEvent.change(revs, { target: { value: '1' } });
    expect(within(panel).getByLabelText('Branch')).toBeTruthy();
  });

  it('the porkchop planner: computes the plot, picks a window, and applies it (S8-17)', async () => {
    HTMLCanvasElement.prototype.getContext = (() => null) as never;
    act(() => void useWorld.getState().setTarget('ship-1', { kind: 'body', id: 'mars' }));
    render(<PlanSection shipId="ship-1" />);
    openTool('Porkchop planner');
    const panel = screen.getByRole('region', { name: 'Porkchop planner tool' });
    const apply = within(panel).getByRole('button', { name: 'Apply' }) as HTMLButtonElement;
    expect(apply.disabled).toBe(true);
    const plot = await within(panel).findByRole(
      'img',
      { name: /lowest Δv \d+\.\d m\/s/ },
      { timeout: 20_000 },
    );
    expect(plot).toBeTruthy();
    expect(within(panel).getByText(/Click a cell/)).toBeTruthy();
    const windows = within(panel).getAllByRole('button', { name: /· ≈/ });
    expect(windows.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(windows[0]!);
    const p = useView.getState().toolDraft!.params;
    expect(p.tool === 'porkchop' && p.pick).toBeTruthy();
    await within(panel).findByRole('list', { name: 'Draft nodes' });
    expect(within(panel).getByRole('list', { name: 'Draft nodes' }).textContent).toMatch(
      /Departure/,
    );
    // Arrow keys move the pick a cell at a time.
    fireEvent.keyDown(plot, { key: 'ArrowRight' });
    const q = useView.getState().toolDraft!.params;
    expect(q.tool === 'porkchop' && q.pick!.tDep).toBeGreaterThan(
      p.tool === 'porkchop' ? p.pick!.tDep : 0,
    );
    expect(apply.disabled).toBe(false);
  }, 30_000);
});
