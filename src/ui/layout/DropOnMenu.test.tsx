// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useWorld } from '../../store/useWorld';
import { resetStores } from '../panels/testStores';
import { DropOnMenu } from './DropOnMenu';

beforeEach(resetStores);
afterEach(cleanup);

const box = (name: string) => screen.getByRole('checkbox', { name }) as HTMLInputElement;
const dropOn = () => useWorld.getState().world.clock.dropOn;

describe('DropOnMenu', () => {
  it('drops to ×1 on node execution only by default', () => {
    render(<DropOnMenu />);
    fireEvent.click(screen.getByRole('button', { name: 'Drop to ×1 on ▾' }));
    expect(box('Node execution').checked).toBe(true);
    expect(box('SOI change').checked).toBe(false);
    expect(box('Impact').checked).toBe(false);
    expect(box('All events').checked).toBe(false);
    expect(box('All events').indeterminate).toBe(true);
  });

  it('ticks one type, and all of them', () => {
    render(<DropOnMenu />);
    fireEvent.click(screen.getByRole('button', { name: 'Drop to ×1 on ▾' }));
    fireEvent.click(box('Impact'));
    expect(dropOn().impact).toBe(true);
    fireEvent.click(box('All events'));
    expect(dropOn()).toEqual({ node: true, 'soi-change': true, impact: true });
    expect(box('All events').checked).toBe(true);
    fireEvent.click(box('All events'));
    expect(dropOn()).toEqual({ node: false, 'soi-change': false, impact: false });
  });
});
