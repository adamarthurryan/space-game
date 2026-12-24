// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../../generation/scenarios/scenario';
import { useWorld } from '../../store/useWorld';
import { setUpLunar } from '../timeline/testLunar';
import { Timeline } from './Timeline';

beforeEach(() => {
  useWorld.setState({ world: createSandboxWorld(), version: 0 });
});

afterEach(cleanup);

const clock = () => useWorld.getState().world.clock;
const warp = () => screen.getByRole('status', { name: 'Warp rate' }).textContent;

describe('Timeline', () => {
  it('shows the epoch and ×1 at start', () => {
    render(<Timeline />);
    expect(screen.getByRole('status', { name: 'Date' }).textContent).toBe('2030-01-01 00:00:00');
    expect(warp()).toBe('×1');
  });

  it('toggles ×1 and the last warp with the ×1 button (S10-4)', async () => {
    const user = userEvent.setup();
    render(<Timeline />);
    await user.click(screen.getByRole('button', { name: 'Resume ×10' }));
    expect(clock().warpIndex).toBe(1);
    useWorld.getState().setWarpIndex(6);
    await user.click(screen.getByRole('button', { name: 'Drop to ×1' }));
    expect(clock().warpIndex).toBe(0);
    expect(warp()).toBe('×1');
    await user.click(screen.getByRole('button', { name: 'Resume ×10⁶' }));
    expect(clock().warpIndex).toBe(6);
  });

  it('steps the warp, disabling Slower at ×1 and Faster at ×10⁷', async () => {
    const user = userEvent.setup();
    render(<Timeline />);
    const slower = screen.getByRole('button', { name: 'Slower' }) as HTMLButtonElement;
    const faster = screen.getByRole('button', { name: 'Faster' }) as HTMLButtonElement;
    expect(slower.disabled).toBe(true);

    for (let i = 0; i < 6; i++) await user.click(faster);
    expect(warp()).toBe('×10⁶');
    expect(slower.disabled).toBe(false);

    await user.click(faster);
    expect(warp()).toBe('×10⁷');
    expect(faster.disabled).toBe(true);

    await user.click(slower);
    expect(warp()).toBe('×10⁶');
    expect(clock().warpIndex).toBe(6);
  });

  it('cancels a warp-to with Drop to ×1 (S5-3, S10-4)', async () => {
    const user = userEvent.setup();
    setUpLunar();
    render(<Timeline />);
    await user.click(screen.getByRole('button', { name: 'Warp to next event' }));
    expect(clock().warpTo).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Drop to ×1' }));
    expect(clock().warpTo).toBeNull();
    expect(clock().warpIndex).toBe(0);
  });
});
