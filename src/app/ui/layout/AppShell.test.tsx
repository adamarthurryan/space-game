// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useView } from '../../store/useView';
import { AppShell } from './AppShell';
import { allowsBrowserMenu } from './browserMenu';

// jsdom has no WebGL, so the map canvas is replaced with a stub.
vi.mock('../../render/Scene', () => ({
  Scene: () => <div data-testid="scene-stub" />,
}));

const initialView = useView.getState();

beforeEach(() => {
  useView.setState(initialView, true);
});

afterEach(cleanup);

describe('AppShell', () => {
  it("prevents the browser's context menu but in text fields (S12-25)", () => {
    render(<AppShell />);
    const rightClick = (el: Element) => {
      const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(rightClick(screen.getByRole('banner'))).toBe(true);
    expect(rightClick(screen.getByRole('contentinfo'))).toBe(true);
    const input = document.createElement('input');
    const area = document.createElement('textarea');
    const box = document.createElement('input');
    box.type = 'checkbox';
    document.body.append(input, area, box);
    expect(rightClick(input)).toBe(false);
    expect(rightClick(area)).toBe(false);
    expect(rightClick(box)).toBe(true);
    expect(allowsBrowserMenu(null)).toBe(false);
    input.remove();
    area.remove();
    box.remove();
  });

  it('renders the five landmarks', () => {
    render(<AppShell />);
    expect(screen.getByRole('banner')).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Sidebar' })).toBeTruthy();
    expect(screen.getByRole('main')).toBeTruthy();
    expect(screen.getByRole('complementary', { name: 'Inspector' })).toBeTruthy();
    expect(screen.getByRole('contentinfo')).toBeTruthy();
  });

  it('puts the scene in the main landmark', () => {
    render(<AppShell />);
    expect(within(screen.getByRole('main')).getByTestId('scene-stub')).toBeTruthy();
  });

  it('toggles the left sidebar', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    const toggle = screen.getByRole('button', { name: 'Sidebar' });

    await user.click(toggle);
    expect(screen.queryByRole('navigation', { name: 'Sidebar' })).toBeNull();
    expect(toggle.getAttribute('aria-pressed')).toBe('false');

    await user.click(toggle);
    expect(screen.getByRole('navigation', { name: 'Sidebar' })).toBeTruthy();
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });

  it('toggles the inspector', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    const toggle = screen.getByRole('button', { name: 'Inspector' });

    await user.click(toggle);
    expect(screen.queryByRole('complementary', { name: 'Inspector' })).toBeNull();

    await user.click(toggle);
    expect(screen.getByRole('complementary', { name: 'Inspector' })).toBeTruthy();
  });

  it('selects the Fleets tab and shows the ship list', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    const fleets = screen.getByRole('tab', { name: 'Fleets' });
    expect(fleets.getAttribute('aria-selected')).toBe('false');

    await user.click(fleets);
    expect(fleets.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'System' }).getAttribute('aria-selected')).toBe('false');
    const panel = within(screen.getByRole('navigation', { name: 'Sidebar' })).getByRole('tabpanel');
    expect(within(panel).queryByText('No ships yet.')).toBeNull();
    expect(within(panel).getByRole('option', { name: 'Kestrel' })).toBeTruthy();
  });

  it('switches the inspector between a body and a ship', () => {
    render(<AppShell />);
    const inspector = screen.getByRole('complementary', { name: 'Inspector' });
    act(() => useView.getState().select({ kind: 'body', id: 'mars' }));
    expect(within(inspector).getByRole('heading', { name: 'Mars' })).toBeTruthy();
    act(() => useView.getState().select({ kind: 'ship', id: 'ship-2' }));
    expect(within(inspector).getByRole('heading', { name: 'Tern' })).toBeTruthy();
  });

  it('shows the body tree in the System tab', () => {
    render(<AppShell />);
    const panel = within(screen.getByRole('navigation', { name: 'Sidebar' })).getByRole('tabpanel');
    expect(within(panel).getByRole('tree', { name: 'System' })).toBeTruthy();
    expect(within(panel).getByRole('treeitem', { name: 'Sun' })).toBeTruthy();
    expect(within(panel).queryByText('No bodies yet.')).toBeNull();
  });

  it('shows no placeholders for missing features (S5b-22); ⏰, ⚠ and ≡ are back (S6-22, S6-24, S8b-1)', () => {
    render(<AppShell />);
    // The ≡ menu is back with About (S8b-1).
    expect(screen.getByRole('button', { name: 'Menu' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Alarms: 1 enabled' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ships in trouble: 0' })).toBeTruthy();
    const left = within(screen.getByRole('navigation', { name: 'Sidebar' }));
    expect(left.getAllByRole('tab').map((t) => t.textContent)).toEqual(['System', 'Fleets']);
    expect(screen.getByText('Filters')).toBeTruthy();
  });

  it('moves between tabs with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    await user.click(screen.getByRole('tab', { name: 'System' }));

    await user.keyboard('{ArrowLeft}');
    const fleets = screen.getByRole('tab', { name: 'Fleets' });
    expect(fleets.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(fleets);

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'System' }).getAttribute('aria-selected')).toBe('true');
  });

  it('Esc ends a sticky preview first, then clears the selection (S5-13)', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => {
      useView.getState().select({ kind: 'body', id: 'mars' });
      useView.getState().startPreview(5000, true);
    });
    expect(screen.getByRole('status', { name: 'Preview' })).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(useView.getState().preview).toBeNull();
    expect(useView.getState().selected).toEqual({ kind: 'body', id: 'mars' });
    expect(screen.queryByRole('status', { name: 'Preview' })).toBeNull();
    await user.keyboard('{Escape}');
    expect(useView.getState().selected).toBeNull();
  });
});
