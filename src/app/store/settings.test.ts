// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AUTO_UNITS,
  DEFAULT_GRAPHICS,
  loadSettings,
  sanitizeSettings,
  SETTINGS_KEY,
  useSettings,
} from './settings';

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
      sections: {},
      graphics: { surfaceDetail: 'medium' },
      developer: { generatorHistory: false, bareGround: false },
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

  it("remembers the inspector's open sections, beside the units (S10-27)", () => {
    useSettings.getState().setSectionOpen('ship.details', true);
    useSettings.getState().setSectionOpen('ship.plan', false);
    useSettings.getState().setUnit('mass', 'kg');
    expect(useSettings.getState().sections).toEqual({ 'ship.details': true, 'ship.plan': false });
    expect(loadSettings()).toEqual({
      units: { distance: 'auto', speed: 'auto', mass: 'kg' },
      sections: { 'ship.details': true, 'ship.plan': false },
      graphics: { surfaceDetail: 'medium' },
      developer: { generatorHistory: false, bareGround: false },
    });
    // Setting the same value again writes nothing new.
    const before = useSettings.getState().sections;
    useSettings.getState().setSectionOpen('ship.plan', false);
    expect(useSettings.getState().sections).toBe(before);
  });

  it('drops invalid section entries', () => {
    expect(
      sanitizeSettings({
        sections: {
          'ship.plan': true,
          'body.orbit': 'yes',
          'Bad ID': false,
          'fleet.alarms': false,
        },
      }).sections,
    ).toEqual({ 'ship.plan': true, 'fleet.alarms': false });
    expect(sanitizeSettings({ sections: [true] }).sections).toEqual({});
  });

  it('keeps the developer setting, off by default, and sanitises it (S15-36)', () => {
    expect(useSettings.getState().developer.generatorHistory).toBe(false);
    useSettings.getState().setDeveloper('generatorHistory', true);
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).developer).toEqual({
      generatorHistory: true,
      bareGround: false,
    });
    expect(loadSettings().developer.generatorHistory).toBe(true);
    expect(sanitizeSettings({ developer: { generatorHistory: 'yes' } }).developer).toEqual({
      generatorHistory: false,
      bareGround: false,
    });
    expect(sanitizeSettings({ developer: [true] }).developer.generatorHistory).toBe(false);
  });

  it('the surface detail is High until one is saved, which is kept, and sanitised (S16d-24)', () => {
    expect(loadSettings().graphics).toEqual({ surfaceDetail: 'medium' });
    for (const saved of ['low', 'medium'] as const) {
      useSettings.getState().setGraphics('surfaceDetail', saved);
      expect(loadSettings().graphics).toEqual({ surfaceDetail: saved });
    }
    // What was stored before sprint 16e (S16e-5).
    for (const [old, now] of [
      ['generic', 'low'],
      ['standard', 'medium'],
      ['high', 'medium'],
    ])
      expect(sanitizeSettings({ graphics: { surfaceDetail: old } }).graphics).toEqual({
        surfaceDetail: now,
      });
    expect(sanitizeSettings({ graphics: { surfaceDetail: 'ultra' } }).graphics).toEqual(
      DEFAULT_GRAPHICS,
    );
    expect(sanitizeSettings({ graphics: 3 }).graphics).toEqual(DEFAULT_GRAPHICS);
  });
});
