// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTO_UNITS, loadSettings, sanitizeSettings, SETTINGS_KEY, useSettings } from './settings';

afterEach(() => {
  useSettings.getState().reset();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('settings (S10-22)', () => {
  it('defaults to auto units', () => {
    expect(useSettings.getState().units).toEqual(AUTO_UNITS);
    expect(loadSettings().units).toEqual(AUTO_UNITS);
  });

  it('persists a unit change to localStorage, and reads it back', () => {
    useSettings.getState().setUnit('distance', 'AU');
    useSettings.getState().setUnit('mass', 't');
    expect(useSettings.getState().units).toEqual({ distance: 'AU', speed: 'auto', mass: 't' });
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toEqual({
      units: { distance: 'AU', speed: 'auto', mass: 't' },
    });
    expect(loadSettings().units).toEqual({ distance: 'AU', speed: 'auto', mass: 't' });
  });

  it('a change makes a new units object (bound formatters follow it)', () => {
    const before = useSettings.getState().units;
    useSettings.getState().setUnit('speed', 'km/s');
    expect(useSettings.getState().units).not.toBe(before);
  });

  it('falls back to the defaults for corrupt or unknown values', () => {
    localStorage.setItem(SETTINGS_KEY, '{not json');
    expect(loadSettings().units).toEqual(AUTO_UNITS);
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ units: { distance: 'ly', speed: 'km/s', mass: 3 }, other: 1 }),
    );
    expect(loadSettings().units).toEqual({ distance: 'auto', speed: 'km/s', mass: 'auto' });
    expect(sanitizeSettings(null).units).toEqual(AUTO_UNITS);
    expect(sanitizeSettings([1, 2]).units).toEqual(AUTO_UNITS);
  });

  it('survives a storage that throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(loadSettings().units).toEqual(AUTO_UNITS);
    expect(() => useSettings.getState().setUnit('speed', 'm/s')).not.toThrow();
    expect(useSettings.getState().units.speed).toBe('m/s');
  });
});
