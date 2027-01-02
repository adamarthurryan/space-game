// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TELESCOPES } from '../../../foundation/content/telescopes';
import { histogramOf } from '../../../model/sensing';
import { settingsOf, shownView, targetOf, useSensors, viewOf } from '../../store/useSensors';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { KEYMAP } from '../keymap';
import { KEY_HANDLERS } from '../useMapKeys';
import { AppShell } from '../layout/AppShell';
import { resetStores } from '../panels/testStores';

// jsdom has no WebGL, so the map canvas is replaced with a stub.
vi.mock('../../render/Scene', () => ({ Scene: () => <div data-testid="scene-stub" /> }));
vi.mock('../../render/sensor/SensorScene', () => ({
  SensorScene: () => <div data-testid="picture-stub" />,
}));

const V = () => useView.getState();
const S = () => useSensors.getState();
const initial = S();

beforeEach(() => {
  resetStores();
  useSensors.setState(initial, true);
  act(() => V().activate('ship-1'));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const key = (k: string) => fireEvent.keyDown(window, { key: k });
const tab = (name: string) => screen.getByRole('tab', { name });
const panel = () => screen.getByRole('complementary', { name: 'Telescope' });
const group = (name: string) => within(panel()).getByRole('radiogroup', { name });
const pick = (g: string, name: string | RegExp) =>
  fireEvent.click(within(group(g)).getByRole('radio', { name }));

describe('the tab bar and the keys (S16e-10 in planning/sprint-16e.md)', () => {
  it('swaps the map and the inspector for the picture and its panel, and back', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    const scene = screen.getByTestId('scene-stub');
    expect(tab('Map').getAttribute('aria-selected')).toBe('true');
    await user.click(tab('Sensors'));
    expect(screen.getByRole('main', { name: 'Sensors view' })).toBeTruthy();
    expect(screen.queryByRole('complementary', { name: 'Inspector' })).toBeNull();
    expect(panel()).toBeTruthy();
    // The map stays mounted, out of reach.
    expect(screen.getByTestId('scene-stub')).toBe(scene);
    expect(scene.closest('main')!.hasAttribute('inert')).toBe(true);
    expect(screen.queryByRole('main', { name: 'System map' })).toBeNull();
    // The left sidebar, the top bar and the timeline stay.
    expect(screen.getByRole('navigation', { name: 'Sidebar' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Time controls' })).toBeTruthy();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('main', { name: 'System map' })).toBeTruthy();
    expect(document.activeElement).toBe(tab('Map'));
    expect(screen.getByTestId('scene-stub')).toBe(scene);
  });

  it('goes by S and M, and by Esc back, leaving the tool, the preview and the selection', () => {
    render(<AppShell />);
    act(() => {
      V().select({ kind: 'body', id: 'mars' });
      V().startPreview(5000, true);
    });
    const left = { ...V() };
    key('s');
    expect(V().mainView).toBe('sensors');
    // What was in the focus is gone with the map: the view takes it.
    expect(document.activeElement).toBe(screen.getByRole('main'));
    key('m');
    expect(V()).toEqual(left);
    key('S');
    key('Escape');
    expect(V()).toEqual(left);
    expect(screen.getByText('Mars', { selector: 'h3, [role="tab"] *' })).toBeTruthy();
  });

  it('does nothing there on a key that only the map has a use for', () => {
    render(<AppShell />);
    act(() => void key('s'));
    const spies = KEYMAP.map(
      (b) => [b, vi.spyOn(KEY_HANDLERS, b.id).mockReturnValue(true)] as const,
    );
    for (const b of KEYMAP) if (!b.keys[0]!.startsWith('Ctrl')) key(b.keys[0]!);
    const used = spies.filter(([, spy]) => spy.mock.calls.length > 0).map(([b]) => b.id);
    expect(used.sort()).toEqual(
      [
        'view-map',
        'view-sensors',
        'toggle-x1',
        'warp-down',
        'warp-up',
        'warp-next-event',
        'warp-next-node',
        'tab-system',
        'tab-fleets',
        'side-panels',
        'fullscreen',
        'escape',
        'shortcuts',
        'perf-overlay',
      ].sort(),
    );
  });

  it('needs a ship: the tab says so and S does nothing', () => {
    for (const s of Object.values(useWorld.getState().world.ships)) s.status = 'destroyed';
    render(<AppShell />);
    expect((tab('Sensors') as HTMLButtonElement).disabled).toBe(true);
    expect(tab('Sensors').title).toBe('There is no ship to look from');
    key('s');
    expect(V().mainView).toBe('map');
  });

  it('says so when its ship is destroyed', () => {
    render(<AppShell />);
    act(() => void key('s'));
    act(() => {
      useWorld.getState().world.ships['ship-1']!.status = 'destroyed';
      useWorld.getState().bumpVersion();
    });
    expect(screen.getByTestId('sensor-placeholder').textContent).toContain('no ship to look from');
    expect(panel().textContent).toContain('no ship to look from');
  });
});

describe("the left sidebar's clicks (S16e-11)", () => {
  it('a body becomes the target at once, by click and by key, and the map stays as it was', () => {
    render(<AppShell />);
    act(() => V().focusOn({ kind: 'body', id: 'venus' }));
    act(() => void key('s'));
    const left = { ...V() };
    const row = screen.getByRole('treeitem', { name: 'Mars' });
    fireEvent.click(row.firstElementChild!);
    fireEvent.doubleClick(row.firstElementChild!);
    expect(targetOf(S())).toBe('mars');
    expect(row.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('treeitem', { name: 'Venus' }).getAttribute('aria-selected')).toBe(
      'false',
    );
    // The arrows only move, as each new target starts its zoom again; Enter and Space choose.
    fireEvent.keyDown(row, { key: 'ArrowDown' });
    expect(targetOf(S())).toBe('mars');
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    const next = targetOf(S());
    expect(next).not.toBe('mars');
    expect(V()).toEqual({ ...left, expanded: V().expanded });
    act(() => void key('m'));
    fireEvent.click(screen.getByRole('treeitem', { name: 'Mars' }).firstElementChild!);
    expect(V().selected).toEqual({ kind: 'body', id: 'mars' });
    expect(targetOf(S())).toBe(next);
  });

  it('a ship becomes the one looked from', () => {
    render(<AppShell />);
    act(() => {
      V().setLeftTab('fleets');
      V().select({ kind: 'body', id: 'mars' });
    });
    act(() => void key('s'));
    const left = { ...V() };
    const row = screen.getByRole('option', { name: 'Tern' });
    fireEvent.click(row);
    fireEvent.doubleClick(row);
    expect(S().ship).toBe('ship-2');
    expect(row.getAttribute('aria-selected')).toBe('true');
    expect(within(panel()).getByRole('heading', { name: 'Tern' })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('listbox', { name: 'Ships' }), { key: 'ArrowUp' });
    expect(S().ship).toBe('ship-1');
    expect(V()).toEqual(left);
  });
});

describe('the ways in (S16e-10)', () => {
  it('the inspector and the active ship have a button each', () => {
    render(<AppShell />);
    act(() => {
      V().select({ kind: 'body', id: 'mars' });
      V().setInspectorTab('selection');
    });
    fireEvent.click(screen.getByRole('button', { name: 'View through telescope' }));
    expect(V().mainView).toBe('sensors');
    expect([S().ship, targetOf(S())]).toEqual(['ship-1', 'mars']);
    act(() => {
      S().selectShip('ship-2');
      V().setMainView('map');
      V().setInspectorTab('active');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Telescope' }));
    expect([V().mainView, S().ship, targetOf(S())]).toEqual(['sensors', 'ship-1', 'mars']);
  });

  it("the body's menu too, and in the view its items for the map say so", () => {
    render(<AppShell />);
    const menu = (name: string) => {
      fireEvent.contextMenu(screen.getByRole('treeitem', { name }).firstElementChild!);
      return within(screen.getByRole('menu'));
    };
    fireEvent.click(menu('Mars').getByRole('menuitem', { name: 'View through telescope' }));
    expect([V().mainView, targetOf(S())]).toEqual(['sensors', 'mars']);
    const items = menu('Mars').getAllByRole('menuitem');
    expect(items.map((i) => i.textContent)).toEqual([
      'Focus on the map',
      'Inspect on the map',
      'View through telescope',
      expect.stringContaining('arget'),
    ]);
    expect((items[2] as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(items[1]!);
    expect(V()).toMatchObject({ mainView: 'map', selected: { kind: 'body', id: 'mars' } });
  });
});

describe('the panel', () => {
  const open = () => {
    render(<AppShell />);
    act(() => void key('s'));
  };

  it('chooses a telescope and its sensor, others greyed with the reason', () => {
    open();
    expect(within(group('Telescope')).getAllByRole('radio')).toHaveLength(9);
    const thermal = () =>
      within(group('Sensor')).getByRole('radio', { name: 'Thermal' }) as HTMLButtonElement;
    expect(thermal().disabled).toBe(true);
    expect(thermal().title).toContain('optics under 120 K');
    pick('Telescope', /^Webb class/);
    expect(thermal().disabled).toBe(false);
    fireEvent.click(thermal());
    expect(S().sensor).toBe('thermal');
    expect(within(panel()).getByText('Band')).toBeTruthy();
    // The arrows change the choice, and pass over what can't be chosen.
    pick('Telescope', /^Hubble/);
    fireEvent.keyDown(within(group('Sensor')).getByRole('radio', { name: 'CCD' }), {
      key: 'ArrowRight',
    });
    expect(S().sensor).toBe('eye');
  });

  it('has an exposure, a stretch and a balance for the CCD, and for the eye only a magnification', () => {
    open();
    pick('Filter', 'Red');
    expect(within(panel()).queryByRole('radiogroup', { name: 'Colour balance' })).toBeNull();
    pick('Filter', 'Colour');
    pick('Colour balance', 'As counted');
    expect(settingsOf(S())).toMatchObject({ filter: 'colour', balance: 'counted' });
    pick('Sensor', 'Eye');
    for (const g of ['Integration', 'Stretch', 'Colour balance', 'Filter']) {
      expect(within(panel()).queryByRole('radiogroup', { name: g }), g).toBeNull();
    }
    expect(within(panel()).getByText('Magnification')).toBeTruthy();
    expect(within(panel()).queryByText('Light in view')).toBeNull();
    act(() => S().setEye({ light: 0.02, condition: 'blind' }));
    expect(within(panel()).getByText('Blind, until it is used to the dark')).toBeTruthy();
    expect(within(panel()).getByText('Some 20% of it')).toBeTruthy();
    pick('Sensor', 'CCD');
    expect(settingsOf(S()).balance).toBe('counted');
  });

  it('sets a time from the camera’s shortest to an hour, and dark filters', async () => {
    const user = userEvent.setup();
    open();
    act(() => S().setTelescope('hubble-class'));
    // The Hubble class's shortest, which is longer than what one starts from without a picture.
    pick('Integration', 'Set');
    expect(settingsOf(S()).exposure).toEqual({ seconds: 0.5 });
    act(() => S().setTelescope('refractor-100mm'));
    pick('Integration', 'Set');
    expect(settingsOf(S()).exposure).toEqual({ seconds: 0.01 });
    const dark = (more: string) =>
      within(panel()).getByRole('button', { name: `One dark filter ${more}` });
    expect((dark('fewer') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(dark('more'));
    fireEvent.click(dark('more'));
    expect(settingsOf(S()).exposure).toEqual({ seconds: 0.01, darkFilters: 2 });
    expect(panel().textContent).toContain('2, which pass 1/100 of the light');
    const field = () => within(panel()).getByLabelText('Time') as HTMLInputElement;
    await user.clear(field());
    await user.type(field(), '250 us{Enter}');
    expect(field().value).toBe('250 µs');
    fireEvent.click(within(panel()).getByRole('button', { name: 'Longer' }));
    expect(field().value).toBe('500 µs');
    expect(settingsOf(S()).exposure).toMatchObject({ darkFilters: 2 });
    await user.clear(field());
    await user.type(field(), '1 us{Enter}');
    expect(within(panel()).getByRole('alert').textContent).toContain('At least 32.0 µs');
    await user.clear(field());
    await user.type(field(), '2 h{Enter}');
    expect(within(panel()).getByRole('alert').textContent).toBe('At most 1 h 00 min');
    await user.clear(field());
    await user.type(field(), '1 h{Enter}');
    expect(field().value).toBe('1 h 00 min');
    expect(
      (within(panel()).getByRole('button', { name: 'Longer' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    pick('Integration', 'Auto');
    expect(settingsOf(S()).exposure).toBe('auto');
  });

  it('goes by a marked part while Auto is on, outlined, and by the whole picture again', () => {
    open();
    expect(panel().textContent).toContain('Click on the picture to mark the part it goes by');
    expect(screen.queryByTestId('sensor-region')).toBeNull();
    const { field } = shownView(S());
    act(() => S().setRegion({ offset: [field / 4, 0], size: field / 10 }));
    const mark = screen.getByTestId('sensor-region').style;
    expect(parseFloat(mark.bottom)).toBeCloseTo(45, 1);
    expect(parseFloat(mark.height)).toBeCloseTo(10, 1);
    expect(panel().textContent).toContain('the brightest of the marked part');
    pick('Integration', 'Set');
    expect(screen.queryByTestId('sensor-region')).toBeNull();
    pick('Integration', 'Auto');
    fireEvent.click(within(panel()).getByRole('button', { name: 'Go by the whole picture' }));
    expect(screen.queryByTestId('sensor-region')).toBeNull();
  });

  it('has a length for the subframes, a switch for one exposure after another, and a button for one more', () => {
    open();
    act(() =>
      S().setReading({
        exposure: { seconds: 50 },
        stack: { exposure: { seconds: 50 }, subframes: 4, filters: 3 },
        stretch: { black: 0, white: 1000, curve: 'linear' },
        histograms: [],
      }),
    );
    expect(panel().textContent).toContain('3 colours × 4 × 50.0 s = 10 min 00 s');
    pick('Subframes', 'Set');
    expect(settingsOf(S())).toMatchObject({ subframe: 50, exposure: 'auto' });
    pick('Integration', 'Set');
    expect(settingsOf(S()).exposure).toEqual({ seconds: 200 });
    // A long one stays, until it is chosen otherwise.
    const repeat = within(panel()).getByRole('checkbox', { name: 'Repeat' }) as HTMLInputElement;
    expect([repeat.checked, settingsOf(S()).repeat]).toEqual([false, null]);
    fireEvent.click(repeat);
    expect([repeat.checked, settingsOf(S()).repeat]).toEqual([true, true]);
    const { asked } = S();
    fireEvent.click(within(panel()).getByRole('button', { name: 'Expose again' }));
    expect(S().asked).toBe(asked + 1);
  });

  it('starts what is set by hand from what Auto came to, and shows the histogram in words', () => {
    open();
    const h = histogramOf([0, 100, 32_500], 65_000);
    act(() =>
      S().setReading({
        exposure: { seconds: 0.52, darkFilters: 3 },
        stack: { exposure: { seconds: 0.52, darkFilters: 3 }, subframes: 1, filters: 1 },
        auto: { end: 'full', burns: null },
        stretch: { black: 3, white: 32_500, curve: 'linear' },
        histograms: [h, h, h],
      }),
    );
    expect(panel().textContent).toContain('520 ms, for the brightest part');
    expect(panel().textContent).toContain('3, which pass 1/1000 of the light');
    expect(within(panel()).getAllByRole('img', { name: /^Histogram/ })).toHaveLength(3);
    expect(
      within(panel()).getByRole('img', {
        name: /^Histogram, green: .*brightest 32500 e⁻, 50% full/,
      }),
    ).toBeTruthy();
    pick('Integration', 'Set');
    pick('Stretch', 'Set');
    pick('Curve', 'Log');
    expect(settingsOf(S())).toMatchObject({
      exposure: { seconds: 0.52, darkFilters: 3 },
      stretch: { black: 3, white: 32_500, curve: 'log' },
    });
  });

  it('zooms by its buttons and its field, within the limits, and frames the target again', async () => {
    const user = userEvent.setup();
    open();
    act(() => S().setTarget('mars'));
    const first = viewOf(S()).view.field;
    fireEvent.click(within(panel()).getByRole('button', { name: 'Zoom out' }));
    expect(viewOf(S()).view.field).toBeGreaterThan(first);
    const field = within(panel()).getByLabelText('Height of the view');
    await user.clear(field);
    await user.type(field, '50°{Enter}');
    expect(within(panel()).getByRole('alert').textContent).toMatch(/^At most/);
    fireEvent.click(within(panel()).getByRole('button', { name: 'Frame Mars' }));
    expect(viewOf(S()).view.field).toBeCloseTo(first, 12);
  });
});

it('shows how far the maps are in the sensors view too, and the alarms', () => {
  render(<AppShell />);
  act(() => void key('s'));
  act(() => {
    useWorld.getState().world.notifications.push({
      id: 'n1',
      t: 0,
      text: 'Kestrel: impact',
      shipId: 'ship-1',
      dismissed: false,
    } as never);
    useWorld.getState().bumpVersion();
  });
  expect(within(screen.getByRole('main')).getByText(/Kestrel: impact/)).toBeTruthy();
});

describe('the picture (sprint 16e)', () => {
  it("is the CCD's, the eye's or the thermal sensor's", () => {
    render(<AppShell />);
    act(() => void key('s'));
    expect(screen.getByTestId('picture-stub')).toBeTruthy();
    act(() => S().setSensor('eye'));
    expect(screen.getByTestId('picture-stub')).toBeTruthy();
    act(() => {
      S().setTelescope('webb-class');
      S().setSensor('thermal');
    });
    expect(screen.getByTestId('picture-stub')).toBeTruthy();
    expect(screen.queryByTestId('sensor-placeholder')).toBeNull();
  });

  it('says how far an exposure is, with a bar, and then what it was', () => {
    render(<AppShell />);
    act(() => void key('s'));
    const stack = { exposure: { seconds: 50 }, subframes: 4, filters: 3 };
    const t = useWorld.getState().world.clock.t;
    act(() => S().setTaking({ stack, began: t - 210, ended: null }));
    const bar = screen.getByRole('progressbar', { name: 'Exposure' });
    expect(bar.getAttribute('aria-valuenow')).toBe('35');
    expect(screen.getByTestId('sensor-exposure').textContent).toContain('subframe 2 of 4, green');
    act(() => S().setTaking({ stack, began: t - 600, ended: t }));
    expect(screen.queryByRole('progressbar', { name: 'Exposure' })).toBeNull();
    expect(screen.getByTestId('sensor-exposure').textContent).toMatch(
      /^Exposure of 3 colours × 4 × 50\.0 s = 10 min 00 s, ended \d{4}-/,
    );
  });

  it('of heat has a legend, and a scale that can be set in kelvin', async () => {
    const user = userEvent.setup();
    render(<AppShell />);
    act(() => void key('s'));
    expect(screen.queryByTestId('heat-legend')).toBeNull();
    act(() => {
      S().setTelescope('webb-class');
      S().setSensor('thermal');
    });
    // None until there is a picture to go by.
    expect(screen.queryByTestId('heat-legend')).toBeNull();
    const heat = { from: 101.4, to: 384.6, coldest: 101.4, hottest: 384.6, least: 80, most: 400 };
    act(() =>
      S().setReading({
        exposure: { seconds: 1e-9 },
        stack: { exposure: { seconds: 1e-9 }, subframes: 1, filters: 1 },
        stretch: { black: 0, white: 1000, curve: 'linear' },
        histograms: [histogramOf([0, 10, 20], 200_000)],
        heat,
      }),
    );
    expect(screen.getByTestId('heat-legend').textContent).toContain('200300');
    expect(panel().textContent).toContain('Coldest101 K');
    expect(panel().textContent).toContain('Counts from80 K to 400 K');
    expect(within(panel()).queryByRole('radiogroup', { name: 'Stretch' })).toBeNull();
    // By hand it starts from what is shown.
    pick('Temperature scale', 'Set');
    expect(settingsOf(S()).scale).toEqual({ from: 101, to: 385 });
    const from = within(panel()).getByLabelText('From');
    await user.clear(from);
    await user.type(from, '200{Enter}');
    expect(settingsOf(S()).scale).toEqual({ from: 200, to: 385 });
    await user.clear(from);
    await user.type(from, '500{Enter}');
    expect(settingsOf(S()).scale).toEqual({ from: 200, to: 385 });
    expect(panel().textContent).toContain('The coldest has to be under the hottest');
  });

  it('outlines each frame that the picture is put together from, and says how many there are', () => {
    render(<AppShell />);
    act(() => void key('s'));
    const { field } = TELESCOPES.find((t) => t.id === 'hubble-class')!.cameras.ccd;
    const show = (frames: number) =>
      act(() => S().setView({ field: frames * field.height, offset: [0, 0] }));
    act(() => {
      S().setTarget('moon');
      S().setTelescope('hubble-class');
    });
    show(4);
    const frames = () => screen.getByTestId('sensor-frames');
    // Five of them cover the height of four.
    expect(frames().getAttribute('viewBox')).toBe('0 0 5 5');
    expect(parseFloat(frames().style.height)).toBeCloseTo(125, 3);
    expect(screen.getByTestId('sensor-mosaic').textContent).toContain('5 × 5 = 25 frames');
    // They are the camera's, and no eye's.
    act(() => S().setSensor('eye'));
    expect(screen.queryByTestId('sensor-frames')).toBeNull();
    act(() => S().setSensor('ccd'));
    show(0.9);
    expect(screen.queryByTestId('sensor-frames')).toBeNull();
    expect(screen.queryByTestId('sensor-mosaic')).toBeNull();
  });
});
