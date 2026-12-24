// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { ContextMenu } from '../layout/ContextMenu';
import { TopBar } from '../layout/TopBar';
import { ShipInspector } from '../panels/ShipInspector';
import { resetStores } from '../panels/testStores';
import { AlarmForm } from './AlarmForm';
import { Notifications } from './Notifications';

beforeEach(resetStores);
afterEach(cleanup);

const world = () => useWorld.getState().world;

describe('AlarmForm (S6-21)', () => {
  it('adds a ship alarm from the fields', async () => {
    const user = userEvent.setup();
    act(() =>
      useView.getState().openAlarmForm({ x: 0, y: 0, scope: { kind: 'ship', shipId: 'ship-1' } }),
    );
    render(<AlarmForm />);
    const form = screen.getByRole('dialog', { name: 'Add alarm' });
    await user.selectOptions(within(form).getByLabelText('When'), 'SOI entry');
    await user.selectOptions(within(form).getByLabelText('Body'), 'Moon');
    await user.click(within(form).getByLabelText('Only the next one'));
    const lead = within(form).getByLabelText('Lead time');
    await user.clear(lead);
    await user.type(lead, '1h 30m');
    // Every alarm drops to ×1: the form has no action to choose (S10-3).
    expect(within(form).queryByRole('radiogroup', { name: 'Then' })).toBeNull();
    await user.click(within(form).getByRole('button', { name: 'Add' }));
    expect(Object.values(world().alarms).at(-1)).toMatchObject({
      scope: { kind: 'ship', shipId: 'ship-1' },
      trigger: { kind: 'event-type', type: 'soi-enter', targetId: 'moon', once: true },
      leadTime: 5400,
    });
    expect(useView.getState().alarmForm).toBeNull();
  });

  it('shows errors inline, and edits an existing alarm', async () => {
    const user = userEvent.setup();
    act(() =>
      useView
        .getState()
        .openAlarmForm({ x: 0, y: 0, scope: { kind: 'global' }, editId: 'alarm-1' }),
    );
    render(<AlarmForm />);
    const form = screen.getByRole('dialog', { name: 'Edit alarm' });
    const lead = within(form).getByLabelText('Lead time');
    expect((lead as HTMLInputElement).value).toBe('1 h');
    await user.clear(lead);
    await user.type(lead, 'soon');
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    expect(within(form).getByRole('alert').textContent).toBe('Can’t read “soon”'.replace('’', "'"));
    await user.clear(lead);
    await user.type(lead, '2 h');
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    expect(world().alarms['alarm-1']!.leadTime).toBe(7200);
  });
});

describe('the alarm list and counts (S6-22, S6-24)', () => {
  it('lists every alarm from ⏰, with enable and delete', async () => {
    const user = userEvent.setup();
    render(<TopBar />);
    await user.click(screen.getByRole('button', { name: 'Alarms: 1 enabled' }));
    const row = screen.getByRole('listitem', { name: 'Impact · 1 h before' });
    expect(row.textContent).toContain('All ships');
    expect(row.textContent).toContain('default');
    await user.click(within(row).getByRole('checkbox', { name: 'Enabled' }));
    expect(world().alarms['alarm-1']!.enabled).toBe(false);
    expect(screen.getByRole('button', { name: 'Alarms: 0 enabled' })).toBeTruthy();
    await user.click(within(row).getByRole('button', { name: /^Delete alarm/ }));
    expect(world().alarms['alarm-1']).toBeUndefined();
  });

  it('⚠ counts ships in trouble and opens the filtered Fleets tab', async () => {
    const user = userEvent.setup();
    act(
      () =>
        void useWorld
          .getState()
          .addNode('ship-1', { t: 1000, dv: { prograde: 40, normal: 0, radial: 0 } }),
    );
    render(<TopBar />);
    await user.click(screen.getByRole('button', { name: 'Ships in trouble: 1' }));
    expect(useView.getState()).toMatchObject({ leftTab: 'fleets', fleetsFilter: 'trouble' });
  });
});

describe('Notifications (S6-24)', () => {
  const note = (id: string, shipId: string | null, text: string) => ({
    id,
    alarmId: 'a',
    shipId,
    t: 0,
    eventT: 0,
    text,
    dismissed: false,
  });

  it('shows the newest first, at most four; Go to flies and focuses; × dismisses', async () => {
    const user = userEvent.setup();
    act(() => {
      world().notifications.push(
        ...[1, 2, 3, 4, 5].map((i) => note(`note-${i}`, i === 5 ? 'ship-2' : null, `N${i}`)),
      );
      useWorld.getState().bumpVersion();
    });
    render(<Notifications />);
    const items = screen.getAllByText(/^⏰ N\d$/).map((e) => e.textContent);
    expect(items).toEqual(['⏰ N5', '⏰ N4', '⏰ N3', '⏰ N2']);
    expect(screen.getByText('+1 more')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Go to' }));
    expect(useView.getState()).toMatchObject({
      activeShipId: 'ship-2',
      focus: { kind: 'ship', id: 'ship-2' },
    });
    await user.click(screen.getAllByRole('button', { name: 'Dismiss' })[0]!);
    expect(world().notifications.find((n) => n.id === 'note-5')!.dismissed).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Dismiss all' }));
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('right-click menus (S6-19)', () => {
  it('a ship inspector event row opens the event menu; Set alarm ▸ 10 min before', async () => {
    const user = userEvent.setup();
    const s = useWorld.getState();
    act(() => void s.addNode('ship-1', { t: 7200 }));
    render(
      <>
        <ShipInspector id="ship-1" />
        <ContextMenu />
      </>,
    );
    const events = screen.getByRole('list', { name: 'Upcoming events' });
    fireEvent.contextMenu(within(events).getAllByRole('listitem')[0]!);
    const menu = screen.getByRole('menu', { name: 'Context menu' });
    await user.click(within(menu).getByRole('menuitem', { name: 'Set alarm ▸' }));
    await user.click(within(menu).getByRole('menuitem', { name: '10 min before' }));
    expect(useView.getState().contextMenu).toBeNull();
    const alarm = Object.values(world().alarms).at(-1)!;
    expect(alarm.trigger).toEqual({
      kind: 'plan-item',
      itemId: world().ships['ship-1']!.plan[0]!.id,
    });
    expect(within(events).getByRole('img', { name: 'Alarm set' })).toBeTruthy();
  });

  it('closes on Esc and on a press outside', () => {
    render(<ContextMenu />);
    act(() => useView.getState().openContextMenu(5, 5, { kind: 'body', id: 'moon' }));
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    act(() => useView.getState().openContextMenu(5, 5, { kind: 'body', id: 'moon' }));
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
