// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_VERSION, toSave } from '../../../gameplay/game/save';
import {
  createSandboxWorld,
  generatedParams,
  SANDBOX_EPOCH_JD,
  SANDBOX_PARAMS,
} from '../../../generation/scenarios/scenario';
import { seedProblem } from '../../../generation/systems/seed';
import { memoryBackend, type SaveBackend } from '../../store/saveDb';
import { setSaveBackend, useSaves } from '../../store/saves';
import { clockStage } from '../../render/stages';
import { SETTINGS_KEY, useSettings } from '../../store/settings';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { AppShell } from '../layout/AppShell';
import { defaultSaveName, randomSeed, scenarioName } from './saveText';

// jsdom has no WebGL, so the map canvas is replaced with a stub.
vi.mock('../../render/Scene', () => ({
  Scene: () => <div data-testid="scene-stub" />,
}));

const initialView = useView.getState();
let backend: SaveBackend;

beforeEach(() => {
  useView.setState(initialView, true);
  useWorld.setState({
    world: createSandboxWorld(),
    version: 0,
    scenario: { seed: 0, params: SANDBOX_PARAMS },
  });
  backend = memoryBackend();
  setSaveBackend(backend);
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

describe('the game menu (S10-5 in planning/archive/sprint-10.md)', () => {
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

function rowByText(name: string): HTMLElement {
  const rows = within(screen.getByRole('list', { name: 'Saved games' })).getAllByRole('listitem');
  const row = rows.find((r) => r.textContent?.startsWith(name));
  if (!row) throw new Error(`no save row ${name}`);
  return row;
}
const change = () => act(() => void useWorld.getState().setWarpIndex(2));

describe('the saves in the game menu (S10-13 to S10-15)', () => {
  it('Save as… names the save (by default the scenario and the date) and lists it', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    expect(screen.getByText('No saved games yet.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Save as…' }));
    const form = screen.getByRole('form', { name: 'Save as' });
    const input = within(form).getByRole('textbox');
    expect((input as HTMLInputElement).value).toBe('Sandbox 2030-01-01');
    await user.clear(input);
    await user.type(input, 'Mars run');
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    const row = await screen.findByText('Mars run');
    expect(row).toBeTruthy();
    expect(screen.queryByRole('form', { name: 'Save as' })).toBeNull();
    expect(screen.getByText('Saved “Mars run”').getAttribute('role')).toBe('status');
    const li = rowByText('Mars run');
    expect(li.getAttribute('aria-current')).toBe('true');
    expect(li.textContent).toContain('2030-01-01 00:00');
    expect(li.textContent).toContain('3 ships');
    expect(li.textContent).toContain('Sandbox');
    expect(li.textContent).toContain('just now');
  });

  it('Load asks first when there are unsaved changes, and keeps the menu open', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    await act(async () => void (await useSaves.getState().saveAs('Start')));
    const before = useWorld.getState().world;
    change();
    await user.click(within(rowByText('Start')).getByRole('button', { name: 'Load Start' }));
    const ask = within(rowByText('Start')).getByRole('group', { name: 'Confirm' });
    expect(ask.textContent).toContain('Unsaved changes will be lost.');
    expect(useWorld.getState().world).toBe(before);
    await user.click(within(ask).getByRole('button', { name: 'Load' }));
    await screen.findByText('Loaded “Start”');
    expect(useWorld.getState().world).not.toBe(before);
    expect(menu()).not.toBeNull();
  });

  it('loads at once without unsaved changes, by the button or a double-click', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    await act(async () => void (await useSaves.getState().saveAs('Start')));
    const before = useWorld.getState().world;
    await user.dblClick(rowByText('Start'));
    await screen.findByText('Loaded “Start”');
    expect(useWorld.getState().world).not.toBe(before);
  });

  it('Delete asks to confirm', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    await act(async () => void (await useSaves.getState().saveAs('Old')));
    await user.click(within(rowByText('Old')).getByRole('button', { name: 'Delete Old' }));
    const ask = within(rowByText('Old')).getByRole('group', { name: 'Confirm' });
    expect(ask.textContent).toContain('Delete “Old”?');
    await user.click(within(ask).getByRole('button', { name: 'Delete' }));
    await screen.findByText('No saved games yet.');
  });

  // A newer save, and an older one: version 4 saves (before `deposits`, S16-9) among them, as
  // version 3 saves (before `world`, S15-4) were.
  for (const [version, name, which] of [
    [SAVE_VERSION + 1, 'Future', 'newer'],
    [SAVE_VERSION - 1, 'Past', 'older'],
  ] as const) {
    it(`lists a save of ${which === 'newer' ? 'a newer' : 'an older'} version greyed, with Delete only`, async () => {
      const file = {
        ...toSave(createSandboxWorld(), { seed: 0, params: SANDBOX_PARAMS }, null),
        version,
      };
      await backend.put(
        {
          id: 'x',
          name,
          version,
          savedAt: new Date().toISOString(),
          simT: 0,
          epochJd: file.world.system.epochJd,
          ships: 3,
          scenario: 'sandbox',
          auto: false,
        },
        file,
      );
      render(<AppShell />);
      act(() => useView.getState().openMenu());
      await screen.findByText(name);
      const row = rowByText(name);
      expect(row.dataset['stale']).toBe('true');
      expect(row.title).toMatch(new RegExp(`${which} version of the game`));
      const buttons = within(row)
        .getAllByRole('button')
        .map((b) => b.textContent);
      expect(buttons).toEqual(['Delete']);
    });
  }

  it('Export downloads <name>.space-save.json', async () => {
    const user = userEvent.setup();
    const created: Blob[] = [];
    const names: string[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => {
      created.push(b);
      return 'blob:x';
    });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    await act(async () => void (await useSaves.getState().saveAs('Mars run')));
    await user.click(
      within(rowByText('Mars run')).getByRole('button', { name: 'Export Mars run' }),
    );
    await vi.waitFor(() => expect(names).toEqual(['Mars run.space-save.json']));
    expect(JSON.parse(await created[0]!.text())).toMatchObject({ version: SAVE_VERSION });
    click.mockRestore();
  });

  it('Import… adds a file to the list without loading it', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    await act(async () => void (await useSaves.getState().saveAs('A')));
    const r = await useSaves.getState().exportFile(useSaves.getState().currentId!);
    if (!r.ok) throw new Error(r.error);
    const file = new File([await r.value.text()], 'Copy.space-save.json', {
      type: 'application/json',
    });
    const before = useWorld.getState().world;
    await user.upload(screen.getByLabelText('Import a save file'), file);
    await screen.findByText('Copy');
    expect(useWorld.getState().world).toBe(before);
  });

  it('Ctrl+S saves to the current slot, or opens the menu with Save as', async () => {
    render(<AppShell />);
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    await screen.findByRole('form', { name: 'Save as' });
    expect(menu()).not.toBeNull();
    await act(async () => void (await useSaves.getState().saveAs('Quick')));
    act(() => useView.getState().closeMenu());
    change();
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    await vi.waitFor(() =>
      expect(useSaves.getState().savedVersion).toBe(useWorld.getState().version),
    );
    expect(menu()).toBeNull();
    expect(screen.getByText('Saved “Quick”').getAttribute('role')).toBe('status');
  });

  it('New game ▾: Sandbox starts a new game (asking first)', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    await user.click(screen.getByRole('button', { name: 'New game ▾' }));
    const stress = screen.getByRole('menuitem', { name: 'Stress test (100 ships)' });
    expect((stress as HTMLButtonElement).disabled).toBe(false);
    expect(stress.title).not.toBe('');
    const before = useWorld.getState().world;
    change();
    await user.click(screen.getByRole('menuitem', { name: 'Sandbox' }));
    const ask = screen.getByRole('group', { name: 'Confirm new game' });
    await user.click(within(ask).getByRole('button', { name: 'New game' }));
    await vi.waitFor(() => expect(useWorld.getState().world).not.toBe(before));
    expect(menu()).not.toBeNull();
  });

  it('New game ▾ → Generated system…: refuses a bad seed with a reason, then creates (S13-27)', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    expect(screen.queryByText(/Generated system, seed/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'New game ▾' }));
    await user.click(screen.getByRole('menuitem', { name: 'Generated system…' }));
    const form = within(screen.getByRole('form', { name: 'Generated system' }));
    const seed = form.getByLabelText('Seed') as HTMLInputElement;
    // A random seed to start with; the dice draws another.
    expect(seedProblem(seed.value)).toBeNull();
    const create = form.getByRole('button', { name: 'Create' }) as HTMLButtonElement;
    await user.clear(seed);
    expect(form.getByRole('alert').textContent).toBe('A seed must not be empty');
    expect(create.disabled).toBe(true);
    await user.type(seed, 'a/b');
    expect(form.getByRole('alert').textContent).toBe('A seed must not contain "/"');
    expect(create.disabled).toBe(true);
    await user.click(form.getByRole('button', { name: 'Random seed' }));
    expect(seedProblem(seed.value)).toBeNull();
    await user.clear(seed);
    await user.type(seed, ' Tavira ');
    const before = useWorld.getState().world;
    await user.click(create);
    await vi.waitFor(() => expect(useWorld.getState().world).not.toBe(before));
    expect(useWorld.getState().scenario.params).toEqual(generatedParams('Tavira'));
    expect(useWorld.getState().world.system.bodies['earth']).toBeUndefined();
    expect(useView.getState().activeShipId).toBe('ship-1');
    expect(menu()).not.toBeNull();
    // The seed is shown, to copy.
    expect(screen.getByText('Tavira').closest('p')!.textContent).toBe(
      'Generated system, seed Tavira',
    );
    expect(screen.queryByRole('form', { name: 'Generated system' })).toBeNull();
  });

  it('Esc closes the generated-system form before the menu', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    await user.click(screen.getByRole('button', { name: 'New game ▾' }));
    await user.click(screen.getByRole('menuitem', { name: 'Generated system…' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('form', { name: 'Generated system' })).toBeNull();
    expect(menu()).not.toBeNull();
  });

  it('names saves and draws seeds for generated systems', () => {
    expect(scenarioName('generated')).toBe('Generated');
    expect(defaultSaveName('generated', SANDBOX_EPOCH_JD, 0, 'Tavira')).toBe('Tavira 2030-01-01');
    expect(defaultSaveName('sandbox', SANDBOX_EPOCH_JD, 0, 'Sun')).toBe('Sandbox 2030-01-01');
    expect(randomSeed(() => 0.123456789)).toBe('123456789');
    expect(randomSeed(() => 0)).toBe('0');
  });

  it('Esc closes the Save as form before the menu', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    await user.click(screen.getByRole('button', { name: 'Save as…' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('form', { name: 'Save as' })).toBeNull();
    expect(menu()).not.toBeNull();
    await user.keyboard('{Escape}');
    expect(menu()).toBeNull();
  });
});

describe('Settings: units (S10-22, S10-23)', () => {
  afterEach(() => useSettings.getState().reset());

  /** The body inspector's value for a row label. */
  const row = (label: string) =>
    screen.getAllByText(label, { selector: 'dt' })[0]!.nextElementSibling!.textContent;

  it('switches the units with segmented controls, and the readouts follow', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().select({ kind: 'body', id: 'mars' }));
    expect(row('Semi-major axis')).toMatch(/^1\.52\d AU$/);
    expect(row('Radius')).toBe('3389.5 km');
    act(() => useView.getState().openMenu());
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const distance = screen.getByRole('group', { name: 'Distance' });
    expect(
      within(distance).getByRole('button', { name: 'Auto' }).getAttribute('aria-pressed'),
    ).toBe('true');
    await user.click(within(distance).getByRole('button', { name: 'km' }));
    expect(useSettings.getState().units.distance).toBe('km');
    expect(within(distance).getByRole('button', { name: 'km' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    await user.click(
      within(screen.getByRole('group', { name: 'Speed' })).getByRole('button', { name: 'm/s' }),
    );
    expect(useSettings.getState().units.speed).toBe('m/s');
    // Esc goes back to the main page, then closes the menu.
    await user.keyboard('{Escape}');
    await user.keyboard('{Escape}');
    expect(menu()).toBeNull();
    expect(row('Semi-major axis')).toMatch(/^2279\d{5}\.\d km$/);
    expect(row('Escape speed')).toMatch(/^50\d\d m\/s$/);
    act(() => useSettings.getState().setUnit('distance', 'AU'));
    expect(row('Radius')).toBe('0.00002266 AU');
  });
});

describe('Settings: graphics (S16d-24)', () => {
  afterEach(() => useSettings.getState().reset());

  it('Surface detail is High by default, and can be Generic or Standard', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const group = within(screen.getByRole('group', { name: 'Surface detail' }));
    const pressed = () =>
      group
        .getAllByRole('button')
        .filter((b) => b.getAttribute('aria-pressed') === 'true')
        .map((b) => b.textContent);
    expect(group.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Generic',
      'Standard',
      'High',
    ]);
    expect(pressed()).toEqual(['High']);
    await user.click(group.getByRole('button', { name: 'Generic' }));
    expect(useSettings.getState().graphics.surfaceDetail).toBe('generic');
    expect(pressed()).toEqual(['Generic']);
  });
});

describe('Settings: developer (S15-36)', () => {
  afterEach(() => {
    useSettings.getState().reset();
    localStorage.clear();
  });

  it('Show generator history is off by default, and is kept with the other settings', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const box = screen.getByRole('checkbox', { name: 'Show generator history' });
    expect((box as HTMLInputElement).checked).toBe(false);
    await user.click(box);
    expect(useSettings.getState().developer.generatorHistory).toBe(true);
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).developer.generatorHistory).toBe(true);
  });

  it('Hide clouds and air is off by default, and is kept (sprint 16d)', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const box = screen.getByRole('checkbox', { name: 'Hide clouds and air' });
    expect((box as HTMLInputElement).checked).toBe(false);
    await user.click(box);
    expect(useSettings.getState().developer.bareGround).toBe(true);
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).developer.bareGround).toBe(true);
  });
});

describe('the Keyboard shortcuts sheet (S10-24)', () => {
  it('? opens the menu on the sheet, and Esc closes the menu', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    await user.keyboard('?');
    expect(menu()).not.toBeNull();
    expect(screen.getByRole('region', { name: 'Keyboard shortcuts' })).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(menu()).toBeNull();
  });

  it('opens from the menu, and Esc goes back to the main page', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => useView.getState().openMenu());
    await user.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    expect(screen.getByRole('region', { name: 'Keyboard shortcuts' })).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(menu()).not.toBeNull();
    expect(screen.queryByRole('region', { name: 'Keyboard shortcuts' })).toBeNull();
  });
});
