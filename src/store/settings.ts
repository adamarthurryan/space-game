/**
 * The player's settings (S10-22 in planning/sprint-10.md): a zustand store persisted to
 * localStorage under `space-game.settings`, apart from saved games. Today it holds the units;
 * the inspector's open sections (S10-27) join it as another key of `Settings`.
 *
 * Reading tolerates a missing or broken localStorage (private mode, quota, corrupt JSON): each
 * key falls back to its default, and a failed write is ignored.
 */

import { create } from 'zustand';

export interface UnitPrefs {
  distance: 'auto' | 'km' | 'AU';
  speed: 'auto' | 'm/s' | 'km/s';
  mass: 'auto' | 'kg' | 't';
}

/** Today's behaviour (S10-22): km below 1e7 km and AU above, km/s from 1 km/s, t from 10 t. */
export const AUTO_UNITS: Readonly<UnitPrefs> = Object.freeze({
  distance: 'auto',
  speed: 'auto',
  mass: 'auto',
});

/** The choices of each unit setting, in the order the Settings panel shows them. */
export const UNIT_CHOICES: { readonly [K in keyof UnitPrefs]: readonly UnitPrefs[K][] } = {
  distance: ['auto', 'km', 'AU'],
  speed: ['auto', 'm/s', 'km/s'],
  mass: ['auto', 'kg', 't'],
};

/** What is persisted. New keys get a default and a sanitiser in `sanitizeSettings`. */
export interface Settings {
  units: UnitPrefs;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({ units: AUTO_UNITS });

export const SETTINGS_KEY = 'space-game.settings';

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

function pick<T>(value: unknown, choices: readonly T[], fallback: T): T {
  return choices.includes(value as T) ? (value as T) : fallback;
}

/** Settings from stored data of any shape: unknown or invalid values take their defaults. */
export function sanitizeSettings(raw: unknown): Settings {
  const u = isRecord(raw) && isRecord(raw['units']) ? raw['units'] : {};
  return {
    units: {
      distance: pick(u['distance'], UNIT_CHOICES.distance, AUTO_UNITS.distance),
      speed: pick(u['speed'], UNIT_CHOICES.speed, AUTO_UNITS.speed),
      mass: pick(u['mass'], UNIT_CHOICES.mass, AUTO_UNITS.mass),
    },
  };
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** The stored settings, or the defaults. */
export function loadSettings(): Settings {
  try {
    const text = storage()?.getItem(SETTINGS_KEY);
    return sanitizeSettings(text ? JSON.parse(text) : null);
  } catch {
    return sanitizeSettings(null);
  }
}

function saveSettings(s: Settings): void {
  try {
    storage()?.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Quota or private mode: the setting still holds for this session.
  }
}

export interface SettingsState extends Settings {
  setUnit<K extends keyof UnitPrefs>(key: K, value: UnitPrefs[K]): void;
  /** Back to the defaults (tests). */
  reset(): void;
}

export const useSettings = create<SettingsState>()((set, get) => {
  const commit = (s: Settings) => {
    set(s);
    saveSettings({ units: get().units });
  };
  return {
    ...loadSettings(),
    setUnit: (key, value) => commit({ units: { ...get().units, [key]: value } }),
    reset: () => commit({ ...DEFAULT_SETTINGS }),
  };
});
