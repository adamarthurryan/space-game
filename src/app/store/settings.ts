/**
 * The player's settings (S10-22 in planning/archive/sprint-10.md): a zustand store persisted to
 * localStorage under `space-game.settings`, apart from saved games. It holds the units, which
 * of the inspector's sections are open (S10-27), the graphics settings (S16d-24 in
 * planning/sprint-16d.md) and the developer settings (S15-36 in planning/sprint-15.md).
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

/**
 * How finely generated worlds' own surfaces are drawn (S16d-24 in planning/sprint-16d.md, S16e-5): not at all, but
 * by the few shared maps (Low); or each by its own maps, in three sizes, with slopes that catch the light (Medium, the
 * default). A choice once made is kept. A High with larger maps waits until systems are made ahead.
 */
export const SURFACE_DETAILS = ['low', 'medium'] as const;
export type SurfaceDetail = (typeof SURFACE_DETAILS)[number];

/** Settings → Graphics: for a machine that can't keep up, or can do more (decision 640). */
export interface GraphicsPrefs {
  surfaceDetail: SurfaceDetail;
}

export const DEFAULT_GRAPHICS: Readonly<GraphicsPrefs> = Object.freeze({
  surfaceDetail: 'medium',
});

/** Settings → Developer (S15-36 in planning/sprint-15.md): views for whoever builds the game. */
export interface DeveloperPrefs {
  /** A generated body's history in the inspector (S15-37, decision 637). Off by default. */
  generatorHistory: boolean;
  /** Nothing drawn above the ground of generated worlds: no clouds, haze, air or aurorae (S16d-3). Off by default. */
  bareGround: boolean;
}

export const DEFAULT_DEVELOPER: Readonly<DeveloperPrefs> = Object.freeze({
  generatorHistory: false,
  bareGround: false,
});

/** What is persisted. New keys get a default and a sanitiser in `sanitizeSettings`. */
export interface Settings {
  units: UnitPrefs;
  /**
   * The inspector's sections the player opened (true) or closed (false), by section ID
   * (`ship.plan`, `body.orbit`, …; S10-27). A section not listed takes its own default.
   */
  sections: Readonly<Record<string, boolean>>;
  graphics: GraphicsPrefs;
  developer: DeveloperPrefs;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  units: AUTO_UNITS,
  sections: Object.freeze({}),
  graphics: DEFAULT_GRAPHICS,
  developer: DEFAULT_DEVELOPER,
});

/** A section ID: lower-case words joined by dots, as `ship.plan`. */
const SECTION_ID = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)*$/;

export const SETTINGS_KEY = 'space-game.settings';

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

/** The names that were stored until sprint 16e, and what each became (S16e-5). */
const OLD_DETAILS: Readonly<Record<string, SurfaceDetail>> = {
  generic: 'low',
  standard: 'medium',
  high: 'medium',
};

function pick<T>(value: unknown, choices: readonly T[], fallback: T): T {
  return choices.includes(value as T) ? (value as T) : fallback;
}

/** Settings from stored data of any shape: unknown or invalid values take their defaults. */
export function sanitizeSettings(raw: unknown): Settings {
  const u = isRecord(raw) && isRecord(raw['units']) ? raw['units'] : {};
  const sec = isRecord(raw) && isRecord(raw['sections']) ? raw['sections'] : {};
  const gfx = isRecord(raw) && isRecord(raw['graphics']) ? raw['graphics'] : {};
  const dev = isRecord(raw) && isRecord(raw['developer']) ? raw['developer'] : {};
  const flag = (key: keyof DeveloperPrefs): boolean =>
    typeof dev[key] === 'boolean' ? dev[key] : DEFAULT_DEVELOPER[key];
  const sections: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(sec)) {
    if (SECTION_ID.test(k) && typeof v === 'boolean') sections[k] = v;
  }
  return {
    units: {
      distance: pick(u['distance'], UNIT_CHOICES.distance, AUTO_UNITS.distance),
      speed: pick(u['speed'], UNIT_CHOICES.speed, AUTO_UNITS.speed),
      mass: pick(u['mass'], UNIT_CHOICES.mass, AUTO_UNITS.mass),
    },
    sections,
    graphics: {
      surfaceDetail: pick(
        OLD_DETAILS[String(gfx['surfaceDetail'])] ?? gfx['surfaceDetail'],
        SURFACE_DETAILS,
        DEFAULT_GRAPHICS.surfaceDetail,
      ),
    },
    developer: { generatorHistory: flag('generatorHistory'), bareGround: flag('bareGround') },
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
  /** Opens or closes an inspector section (S10-27), remembered across sessions. */
  setSectionOpen(id: string, open: boolean): void;
  setGraphics<K extends keyof GraphicsPrefs>(key: K, value: GraphicsPrefs[K]): void;
  /** Changes a developer setting (S15-36). */
  setDeveloper<K extends keyof DeveloperPrefs>(key: K, value: DeveloperPrefs[K]): void;
  /** Back to the defaults (tests). */
  reset(): void;
}

export const useSettings = create<SettingsState>()((set, get) => {
  const commit = (s: Partial<Settings>) => {
    set(s);
    const { units, sections, graphics, developer } = get();
    saveSettings({ units, sections, graphics, developer });
  };
  return {
    ...loadSettings(),
    setUnit: (key, value) => commit({ units: { ...get().units, [key]: value } }),
    setSectionOpen: (id, open) => {
      if (get().sections[id] === open) return;
      commit({ sections: { ...get().sections, [id]: open } });
    },
    setGraphics: (key, value) => commit({ graphics: { ...get().graphics, [key]: value } }),
    setDeveloper: (key, value) => commit({ developer: { ...get().developer, [key]: value } }),
    reset: () => commit({ ...DEFAULT_SETTINGS }),
  };
});
