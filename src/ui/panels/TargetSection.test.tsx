// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { BodyInspector } from './BodyInspector';
import { ShipInspector } from './ShipInspector';
import { resetStores } from './testStores';

beforeEach(resetStores);
afterEach(cleanup);

const row = (label: string) => screen.getByText(label).nextElementSibling?.textContent;

describe('targets in the inspectors (S7-4, S7-6, S7-8)', () => {
  it('Set as target from the body inspector, then the Target section', () => {
    act(() => {
      useView.getState().activate('ship-1');
      useView.getState().select({ kind: 'body', id: 'moon' });
    });
    render(<BodyInspector />);
    fireEvent.click(screen.getByRole('button', { name: 'Set as target' }));
    expect(useWorld.getState().world.ships['ship-1']!.target).toEqual({ kind: 'body', id: 'moon' });
    expect(screen.getByText(/Target of ★ Kestrel/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Clear target' })).toBeTruthy();
    cleanup();
    render(<ShipInspector id="ship-1" />);
    expect(screen.getByText('◎ Moon')).toBeTruthy();
    const target = within(screen.getByLabelText('Target'));
    expect(target.getByText('Distance').nextElementSibling?.textContent).toMatch(/ km$/);
    expect(row('Relative speed')).toMatch(/km\/s, (closing|separating)$/);
    expect(screen.queryByText('Phase angle')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear target' }));
    expect(useWorld.getState().world.ships['ship-1']!.target).toBeNull();
    expect(screen.getByText(/No target/)).toBeTruthy();
  });

  it('is disabled without an active ship, and read-only for other ships', () => {
    act(() => useView.getState().select({ kind: 'body', id: 'moon' }));
    render(<BodyInspector />);
    expect(
      (screen.getByRole('button', { name: 'Set as target' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    cleanup();
    act(() => {
      useWorld.getState().setTarget('ship-2', { kind: 'body', id: 'moon' });
      useView.getState().activate('ship-1');
    });
    render(<ShipInspector id="ship-2" />);
    expect(screen.getByText('◎ Moon')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clear target' })).toBeNull();
  });
});
