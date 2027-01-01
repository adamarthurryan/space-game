/**
 * The keymap (S10-24 in planning/archive/sprint-10.md): one table of every keyboard shortcut. It drives
 * `useMapKeys`, which handles each entry, and the Keyboard shortcuts sheet, which lists them, so
 * the two can't drift apart. Data only: the handlers are in `useMapKeys.ts`.
 */

import { ARROW_KEYS } from '../store/orbitKeys';

/**
 * Where a binding works:
 * - `always`: everywhere, text fields and the game menu included (Ctrl+S);
 * - `view`: on the map and in the sensors view (sprint 16e), while no text field has focus and the game menu is
 *   closed, with the exceptions of `ignoredFor` (Space on buttons, arrows in lists, tabs and menus, S8b-18);
 * - `map`: as `view`, and only on the map: in the sensors view the key does nothing (S16e-10);
 * - `active-ship`: as `map`, and only with an active ship (otherwise the key does nothing);
 * - `not-preview`: as `map`, and not while previewing (S5-11).
 */
export type KeyContext = 'always' | 'view' | 'map' | 'active-ship' | 'not-preview';

export type KeyGroup = 'Views' | 'Time' | 'Camera' | 'Ships' | 'Planning' | 'Panels' | 'Game';

export interface KeyBinding {
  id: KeyId;
  /** `KeyboardEvent.key` values; `Ctrl+` for Ctrl or ⌘ held. */
  keys: readonly string[];
  /** What the sheet shows, e.g. "Warp up". */
  label: string;
  group: KeyGroup;
  when: KeyContext;
  /** Bound only in dev builds (the performance overlay, S10-18). */
  dev?: boolean;
}

export const KEY_IDS = [
  'view-map',
  'view-sensors',
  'toggle-x1',
  'warp-down',
  'warp-up',
  'warp-next-event',
  'warp-next-node',
  'focus',
  'snap-ecliptic',
  'snap-orbit',
  'orbit',
  'fly',
  'next-ship',
  'previous-ship',
  'next-in-fleet',
  'previous-in-fleet',
  'next-idle',
  'target',
  'dock',
  'add-node',
  'delete-node',
  'tab-system',
  'tab-fleets',
  'labels',
  'orbit-lines',
  'side-panels',
  'inspector-tab',
  'fullscreen',
  'escape',
  'quick-save',
  'shortcuts',
  'perf-overlay',
] as const;

export type KeyId = (typeof KEY_IDS)[number];

export const KEYMAP: readonly KeyBinding[] = [
  // Views (S16e-10 in planning/sprint-16e.md)
  { id: 'view-map', keys: ['m', 'M'], label: 'Map', group: 'Views', when: 'view' },
  {
    id: 'view-sensors',
    keys: ['s', 'S'],
    label: 'Sensors: the picture through a telescope on a ship',
    group: 'Views',
    when: 'view',
  },
  // Time (S10-4, S2-20, S5-3 to S5-5)
  { id: 'toggle-x1', keys: [' '], label: '×1 ↔ the last warp', group: 'Time', when: 'view' },
  { id: 'warp-down', keys: [','], label: 'Warp down', group: 'Time', when: 'view' },
  { id: 'warp-up', keys: ['.'], label: 'Warp up', group: 'Time', when: 'view' },
  {
    id: 'warp-next-event',
    keys: ['>'],
    label: 'Warp to the next event of the shown ships',
    group: 'Time',
    when: 'view',
  },
  {
    id: 'warp-next-node',
    keys: ['g', 'G'],
    label: "Warp to the active ship's next node",
    group: 'Time',
    when: 'view',
  },
  // Camera (S2-12, S2-20, S8b-17)
  { id: 'focus', keys: ['f', 'F'], label: 'Focus the selection', group: 'Camera', when: 'map' },
  {
    id: 'snap-ecliptic',
    keys: ['e', 'E'],
    label: 'Snap to the ecliptic',
    group: 'Camera',
    when: 'map',
  },
  {
    id: 'snap-orbit',
    keys: ['p', 'P'],
    label: "Snap to the selection's orbit plane",
    group: 'Camera',
    when: 'map',
  },
  {
    id: 'orbit',
    keys: ARROW_KEYS,
    label: 'Orbit the camera while held (Shift: finer)',
    group: 'Camera',
    when: 'map',
  },
  // Ships (S5b-6, S6-8, S7-4, S9-21)
  { id: 'fly', keys: ['a', 'A'], label: 'Fly the selected ship', group: 'Ships', when: 'map' },
  { id: 'next-ship', keys: [']'], label: 'Next ship', group: 'Ships', when: 'map' },
  { id: 'previous-ship', keys: ['['], label: 'Previous ship', group: 'Ships', when: 'map' },
  {
    id: 'next-in-fleet',
    keys: ['}'],
    label: "Next ship in the active ship's fleet",
    group: 'Ships',
    when: 'map',
  },
  {
    id: 'previous-in-fleet',
    keys: ['{'],
    label: "Previous ship in the active ship's fleet",
    group: 'Ships',
    when: 'map',
  },
  { id: 'next-idle', keys: ['i', 'I'], label: 'Next idle ship', group: 'Ships', when: 'map' },
  {
    id: 'target',
    keys: ['t', 'T'],
    label: 'Target the hovered object or the selection (again: clear)',
    group: 'Ships',
    when: 'active-ship',
  },
  {
    id: 'dock',
    keys: ['d', 'D'],
    label: 'Dock with the target, in rendezvous',
    group: 'Ships',
    when: 'active-ship',
  },
  // Planning (S4-10, S4-12)
  {
    id: 'add-node',
    keys: ['n', 'N'],
    label: 'Add a node at the ghost under the pointer, else open Add node ▾',
    group: 'Planning',
    when: 'not-preview',
  },
  {
    id: 'delete-node',
    keys: ['Delete', 'Backspace'],
    label: "Delete the selected node (the active ship's); a running burn stops",
    group: 'Planning',
    when: 'active-ship',
  },
  // Panels
  { id: 'tab-system', keys: ['1'], label: 'System tab', group: 'Panels', when: 'view' },
  { id: 'tab-fleets', keys: ['2'], label: 'Fleets tab', group: 'Panels', when: 'view' },
  { id: 'labels', keys: ['l', 'L'], label: 'Labels on or off', group: 'Panels', when: 'map' },
  {
    id: 'orbit-lines',
    keys: ['o', 'O'],
    label: 'Orbit lines on or off',
    group: 'Panels',
    when: 'map',
  },
  {
    id: 'side-panels',
    keys: ['\\'],
    label: 'Hide or show both side panels',
    group: 'Panels',
    when: 'view',
  },
  // S12-5
  {
    id: 'inspector-tab',
    keys: ['v', 'V'],
    label: "Switch the inspector between the active ship's tab and the selection's",
    group: 'Panels',
    when: 'active-ship',
  },
  // S12-29
  {
    id: 'fullscreen',
    keys: ['z', 'Z'],
    label: 'Full screen on or off',
    group: 'Panels',
    when: 'view',
  },
  // Game (S7-22, S10-5, S10-14)
  {
    id: 'escape',
    keys: ['Escape'],
    label:
      'On the map: close the tool, end the preview, clear the selection, or open the menu. In the sensors view: back to the map (in full screen, the first Esc leaves it)',
    group: 'Game',
    when: 'view',
  },
  {
    id: 'quick-save',
    keys: ['Ctrl+s', 'Ctrl+S'],
    label: 'Save to the current slot',
    group: 'Game',
    when: 'always',
  },
  { id: 'shortcuts', keys: ['?'], label: 'Keyboard shortcuts', group: 'Game', when: 'view' },
  {
    id: 'perf-overlay',
    keys: ['`'],
    label: 'Performance overlay (dev builds)',
    group: 'Game',
    when: 'view',
    dev: true,
  },
];

export const KEY_GROUPS: readonly KeyGroup[] = [
  'Views',
  'Time',
  'Camera',
  'Ships',
  'Planning',
  'Panels',
  'Game',
];

/** The bindings of this build: the dev-only ones only in dev builds. */
export function activeKeymap(dev: boolean = import.meta.env.DEV): readonly KeyBinding[] {
  return KEYMAP.filter((b) => dev || !b.dev);
}

/**
 * The key string of an event, as written in `keys`: `Ctrl+s` with Ctrl or ⌘ (and not Alt) held,
 * the plain key with no modifier but Shift, or null with any other modifier.
 */
export function eventKey(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>) {
  if (e.altKey) return null;
  if (e.ctrlKey || e.metaKey) return `Ctrl+${e.key}`;
  return e.key;
}

/** The binding of a key string in a keymap, or null. */
export function bindingFor(
  key: string | null,
  map: readonly KeyBinding[] = KEYMAP,
): KeyBinding | null {
  if (key === null) return null;
  return map.find((b) => b.keys.includes(key)) ?? null;
}

/**
 * Pairs of contexts that can't hold at once, so a key may be bound in both. None yet: `always`
 * includes the rest, `view` includes `map`, and an active ship can be flown outside a preview.
 */
const EXCLUSIVE_CONTEXTS: readonly (readonly [KeyContext, KeyContext])[] = [];

/** Whether two contexts can hold at once, so the same key in both would clash. */
export function contextsOverlap(a: KeyContext, b: KeyContext): boolean {
  return !EXCLUSIVE_CONTEXTS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

const KEY_NAMES: Record<string, string> = {
  ' ': 'Space',
  Escape: 'Esc',
  Delete: 'Delete',
  Backspace: 'Backspace',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
};

/** The keys as the sheet shows them: `F`, not `f F`; `Ctrl+S`; `Space`; arrows as ← → ↑ ↓. */
export function keyLabels(b: KeyBinding): string[] {
  const out: string[] = [];
  for (const k of b.keys) {
    const ctrl = k.startsWith('Ctrl+') && k.length > 5;
    const base = ctrl ? k.slice(5) : k;
    const name = KEY_NAMES[base] ?? (base.length === 1 ? base.toUpperCase() : base);
    const label = ctrl ? `Ctrl+${name}` : name;
    if (!out.includes(label)) out.push(label);
  }
  return out;
}

/** What the sheet notes about a binding's context, or null. */
export const CONTEXT_NOTES: Record<KeyContext, string | null> = {
  always: 'also in text fields and the menu',
  view: null,
  map: 'map only',
  'active-ship': 'map only, needs an active ship',
  'not-preview': 'map only, not in a preview',
};
