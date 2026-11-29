// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSandboxWorld } from '../../gen/scenario';
import { clockStage } from '../../render/stages';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { AppShell } from '../layout/AppShell';

// jsdom has no WebGL, so the map canvas is replaced with a stub.
vi.mock('../../render/Scene', () => ({
  Scene: () => <div data-testid="scene-stub" />,
}));

const initialView = useView.getState();

beforeEach(() => {
  useView.setState(initialView, true);
  useWorld.setState({ world: createSandboxWorld(), version: 0 });
});

afterEach(cleanup);

const root = () => screen.getByTestId('app-root');
const menu = () => screen.queryByRole('dialog', { name: 'Game menu' });
const clock = () => useWorld.getState().world.clock;
/** One frame of the clock stage as MapRenderer runs it: held while the menu is open. */
const frame = () => {
  const { world, events } = useWorld.getState();
  return clockStage(world, 0.25, events, useView.getState().menu);
};

describe('the game menu (S10-5 in planning/sprint-10.md)', () => {
  it('opens with Esc once the Esc chain has nothing left to close', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().select({ kind: 'body', id: 'mars' }));
    act(() => useView.getState().startPreview(clock().t + 1000, true));
    await user.keyboard('{Escape}');
    expect(useView.getState().preview).toBeNull();
    expect(menu()).toBeNull();
    await user.keyboard('{Escape}');
    expect(useView.getState().selected).toBeNull();
    expect(menu()).toBeNull();
    await user.keyboard('{Escape}');
    expect(menu()).not.toBeNull();
    expect(useView.getState().menu).toBe(true);
  });

  it('makes the app root inert, ignores the map keys and holds the clock while open', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    expect(root().hasAttribute('inert')).toBe(false);
    const t0 = clock().t;
    frame();
    expect(clock().t).toBeGreaterThan(t0);

    await user.keyboard('{Escape}');
    expect(root().hasAttribute('inert')).toBe(true);
    // Map keys: Space, the warp keys and E do nothing behind the menu. (Sent to the window: a
    // Space on the focused Resume button would press it.)
    for (const key of [' ', '.', '.', 'e']) fireEvent.keyDown(window, { key });
    expect(clock().warpIndex).toBe(0);
    expect(useView.getState().snapRequest).toBeNull();
    // The clock stage doesn't advance.
    const t1 = clock().t;
    expect(frame()).toBeNull();
    expect(clock().t).toBe(t1);

    await user.keyboard('{Escape}');
    expect(menu()).toBeNull();
    expect(root().hasAttribute('inert')).toBe(false);
    frame();
    expect(clock().t).toBeGreaterThan(t1);
  });

  it('opens from ≡ and closes with Resume', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const dialog = menu()!;
    expect(dialog).not.toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Resume' }));
    expect(menu()).toBeNull();
    expect(useView.getState().menu).toBe(false);
  });

  it('shows About and the texture credits; Esc goes back, then closes', () => {
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    fireEvent.click(screen.getByRole('button', { name: 'About and credits' }));
    const about = screen.getByRole('region', { name: 'About' });
    expect(about.textContent).toContain('Solar System Scope');
    expect(about.textContent).toContain('CC BY 4.0');
    expect(about.textContent).toContain('NASA 3D Resources');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'About' })).toBeNull();
    expect(menu()).not.toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(menu()).toBeNull();
  });
});
