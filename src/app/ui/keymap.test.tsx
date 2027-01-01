// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useView } from '../store/useView';
import { useWorld } from '../store/useWorld';
import {
  activeKeymap,
  bindingFor,
  contextsOverlap,
  eventKey,
  KEY_GROUPS,
  KEY_IDS,
  keyLabels,
  KEYMAP,
  type KeyBinding,
} from './keymap';
import { ShortcutsSheet } from './menu/ShortcutsSheet';
import { resetStores } from './panels/testStores';
import { KEY_HANDLERS, useMapKeys } from './useMapKeys';

beforeEach(resetStores);
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Harness() {
  useMapKeys();
  return null;
}

/** The keydown init that presses a binding's key. */
function press(key: string): KeyboardEventInit {
  return key.startsWith('Ctrl+') && key.length > 5
    ? { key: key.slice(5), ctrlKey: true }
    : { key, shiftKey: key.length === 1 && key !== key.toLowerCase() };
}

/** Replaces every handler with a spy that reports the key as used. */
function spyAll() {
  return Object.fromEntries(
    KEY_IDS.map((id) => [id, vi.spyOn(KEY_HANDLERS, id).mockReturnValue(true)]),
  ) as Record<string, ReturnType<typeof vi.fn>>;
}

/** Sets up every context: an active ship, no preview, the menu closed. */
const everyContext = () => act(() => useView.getState().activate('ship-1'));

describe('the keymap (S10-24 in planning/archive/sprint-10.md, test 19)', () => {
  it('has unique ids, known groups and a handler for every entry, and nothing else', () => {
    const ids = KEYMAP.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...KEY_IDS].sort());
    expect(Object.keys(KEY_HANDLERS).sort()).toEqual([...KEY_IDS].sort());
    for (const b of KEYMAP) {
      expect(KEY_GROUPS).toContain(b.group);
      expect(b.keys.length, b.id).toBeGreaterThan(0);
      expect(b.label, b.id).not.toBe('');
    }
  });

  it('binds no key twice in overlapping contexts', () => {
    const seen = new Map<string, KeyBinding>();
    for (const b of KEYMAP) {
      expect(new Set(b.keys).size, b.id).toBe(b.keys.length);
      for (const k of b.keys) {
        const other = seen.get(k);
        if (other)
          expect(contextsOverlap(other.when, b.when), `${k}: ${other.id}, ${b.id}`).toBe(false);
        seen.set(k, b);
      }
    }
  });

  it('keeps the bindings that existed before the keymap (nothing is rebound)', () => {
    const existing: Record<string, string> = {
      ' ': 'toggle-x1',
      ',': 'warp-down',
      '.': 'warp-up',
      f: 'focus',
      a: 'fly',
      e: 'snap-ecliptic',
      p: 'snap-orbit',
      Escape: 'escape',
      ']': 'next-ship',
      '[': 'previous-ship',
      '}': 'next-in-fleet',
      '{': 'previous-in-fleet',
      I: 'next-idle',
      t: 'target',
      d: 'dock',
      Delete: 'delete-node',
      Backspace: 'delete-node',
      ArrowLeft: 'orbit',
      'Ctrl+s': 'quick-save',
      '`': 'perf-overlay',
    };
    for (const [k, id] of Object.entries(existing)) expect(bindingFor(k)?.id, k).toBe(id);
  });

  it('reads Ctrl and ⌘ as Ctrl+, and nothing with Alt', () => {
    expect(eventKey({ key: 's', ctrlKey: true, metaKey: false, altKey: false })).toBe('Ctrl+s');
    expect(eventKey({ key: 's', ctrlKey: false, metaKey: true, altKey: false })).toBe('Ctrl+s');
    expect(eventKey({ key: 's', ctrlKey: true, metaKey: false, altKey: true })).toBeNull();
    expect(eventKey({ key: '>', ctrlKey: false, metaKey: false, altKey: false })).toBe('>');
  });

  it('handles every binding: each key fires its handler', () => {
    const spies = spyAll();
    everyContext();
    render(<Harness />);
    for (const b of KEYMAP) {
      for (const k of b.keys) {
        spies[b.id]!.mockClear();
        const ev = new KeyboardEvent('keydown', { ...press(k), bubbles: true, cancelable: true });
        window.dispatchEvent(ev);
        expect(spies[b.id], `${b.id}: ${k}`).toHaveBeenCalledTimes(1);
        expect(ev.defaultPrevented, `${b.id}: ${k}`).toBe(true);
        if (b.id === 'escape') act(() => useView.getState().closeMenu());
      }
    }
  });

  it('ignores map keys in text fields, with modifiers and while the menu is open; Ctrl+S works', () => {
    const spies = spyAll();
    everyContext();
    render(
      <>
        <Harness />
        <input aria-label="field" />
      </>,
    );
    const input = document.querySelector('input')!;
    for (const b of KEYMAP) {
      const k = b.keys[0]!;
      fireEvent.keyDown(input, press(k));
      if (!k.startsWith('Ctrl+')) {
        fireEvent.keyDown(window, { ...press(k), altKey: true });
        // ⌘S is the save's own.
        if (k.length === 1 && k !== 's') fireEvent.keyDown(window, { key: k, metaKey: true });
      }
    }
    act(() => useView.getState().openMenu());
    for (const b of KEYMAP) fireEvent.keyDown(window, press(b.keys[0]!));
    for (const b of KEYMAP) {
      expect(spies[b.id]!.mock.calls.length, b.id).toBe(b.when === 'always' ? 2 : 0);
    }
  });

  it('leaves Space to buttons and arrows to the System tree, the Fleets list, tabs and menus', () => {
    const spies = spyAll();
    render(
      <>
        <Harness />
        <button>b</button>
        <ul role="tree">
          <li role="treeitem" tabIndex={0} aria-selected={false}>
            row
          </li>
        </ul>
        <ul role="listbox">
          <li role="option" aria-selected={false} tabIndex={0}>
            ship
          </li>
        </ul>
        <div role="tablist">
          <button role="tab" aria-selected={true}>
            System
          </button>
        </div>
        <div role="menu">
          <button role="menuitem">x</button>
        </div>
      </>,
    );
    fireEvent.keyDown(document.querySelector('button')!, { key: ' ' });
    expect(spies['toggle-x1']).not.toHaveBeenCalled();
    for (const sel of [
      '[role="treeitem"]',
      '[role="option"]',
      '[role="tab"]',
      '[role="menuitem"]',
    ]) {
      fireEvent.keyDown(document.querySelector(sel)!, { key: 'ArrowUp' });
    }
    expect(spies['orbit']).not.toHaveBeenCalled();
    // Letter keys still work there: only Space and the arrows are kept.
    fireEvent.keyDown(document.querySelector('[role="option"]')!, { key: 'l' });
    expect(spies['labels']).toHaveBeenCalledTimes(1);
  });

  it('keeps active-ship keys to an active ship and not-preview keys out of a preview', () => {
    const spies = spyAll();
    render(<Harness />);
    const of = (when: string) => KEYMAP.filter((b) => b.when === when);
    for (const b of of('active-ship')) fireEvent.keyDown(window, press(b.keys[0]!));
    act(() => {
      useView.getState().activate('ship-1');
      useView.getState().startPreview(useWorld.getState().world.clock.t + 1000, true);
    });
    for (const b of of('not-preview')) fireEvent.keyDown(window, press(b.keys[0]!));
    for (const b of [...of('active-ship'), ...of('not-preview')]) {
      expect(spies[b.id], b.id).not.toHaveBeenCalled();
    }
  });

  it('a key that does nothing is not prevented', () => {
    render(<Harness />);
    const ev = new KeyboardEvent('keydown', { key: 'f', bubbles: true, cancelable: true });
    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });
});

describe('the Keyboard shortcuts sheet (S10-24)', () => {
  it('lists every binding with its keys and label, by group', () => {
    const { container } = render(<ShortcutsSheet />);
    const map = activeKeymap();
    expect(container.querySelectorAll('[data-key-id]')).toHaveLength(map.length);
    for (const b of map) {
      const row = container.querySelector(`[data-key-id="${b.id}"]`)!;
      expect(row, b.id).not.toBeNull();
      expect(row.textContent).toContain(b.label);
      const kbds = [...row.querySelectorAll('kbd')].map((k) => k.textContent);
      expect(kbds).toEqual(keyLabels(b));
    }
  });

  it('shows keys readably', () => {
    const labels = (id: string) => keyLabels(KEYMAP.find((b) => b.id === id)!);
    expect(labels('focus')).toEqual(['F']);
    expect(labels('toggle-x1')).toEqual(['Space']);
    expect(labels('quick-save')).toEqual(['Ctrl+S']);
    expect(labels('orbit')).toEqual(['←', '→', '↑', '↓']);
    expect(labels('side-panels')).toEqual(['\\']);
  });

  it('leaves the dev-only overlay key out of production builds', () => {
    expect(activeKeymap(false).some((b) => b.id === 'perf-overlay')).toBe(false);
    expect(activeKeymap(true).some((b) => b.id === 'perf-overlay')).toBe(true);
  });
});
