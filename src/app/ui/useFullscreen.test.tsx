// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FullscreenButton } from './layout/FullscreenButton';
import {
  FULLSCREEN_BLOCKED,
  FULLSCREEN_MISSING,
  fullscreenUnavailable,
  resetFullscreenRefusal,
  toggleFullscreen,
  useFullscreen,
  type FullscreenDoc,
} from './useFullscreen';

afterEach(() => {
  cleanup();
  resetFullscreenRefusal();
});

/** A document with the Fullscreen API; `refuse` makes requests fail. */
function fakeDoc(refuse = false) {
  const listeners = new Set<() => void>();
  const doc: FullscreenDoc & { fire(): void } = {
    fullscreenEnabled: true,
    fullscreenElement: null,
    documentElement: {
      requestFullscreen: () => {
        if (refuse) return Promise.reject(new Error('no gesture'));
        doc.fullscreenElement = document.body;
        doc.fire();
        return Promise.resolve();
      },
    },
    exitFullscreen: () => {
      doc.fullscreenElement = null;
      doc.fire();
      return Promise.resolve();
    },
    addEventListener: (_t, fn) => listeners.add(fn),
    removeEventListener: (_t, fn) => listeners.delete(fn),
    fire: () => listeners.forEach((fn) => fn()),
  };
  return doc;
}

describe('full screen (S12-29)', () => {
  it('is unavailable without the API or when the page may not use it', () => {
    expect(fullscreenUnavailable({ ...fakeDoc(), documentElement: {} })).toBe(FULLSCREEN_MISSING);
    expect(fullscreenUnavailable({ ...fakeDoc(), fullscreenEnabled: false })).toBe(
      FULLSCREEN_BLOCKED,
    );
    expect(fullscreenUnavailable(fakeDoc())).toBeNull();
  });

  it('toggles, and the state follows fullscreenchange (the browser’s own exit too)', async () => {
    const doc = fakeDoc();
    const { result } = renderHook(() => useFullscreen(doc));
    expect(result.current).toEqual({ active: false, unavailable: null });
    await act(() => toggleFullscreen(doc));
    expect(result.current.active).toBe(true);
    // The browser leaves full screen on its own (Esc, F11).
    act(() => {
      doc.fullscreenElement = null;
      doc.fire();
    });
    expect(result.current.active).toBe(false);
    await act(() => toggleFullscreen(doc));
    await act(() => toggleFullscreen(doc));
    expect(result.current.active).toBe(false);
  });

  it('remembers a refusal as the reason', async () => {
    const doc = fakeDoc(true);
    const { result } = renderHook(() => useFullscreen(doc));
    let reason: string | null = null;
    await act(async () => {
      reason = await toggleFullscreen(doc);
    });
    expect(reason).toBe('Full screen refused: no gesture');
    expect(result.current.unavailable).toBe(reason);
  });

  it('the ⛶ button is disabled with the reason where the API is missing (jsdom)', () => {
    render(<FullscreenButton />);
    const b = screen.getByRole('button', { name: 'Full screen' }) as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    expect(b.title).toBe(FULLSCREEN_MISSING);
    expect(b.getAttribute('aria-pressed')).toBe('false');
  });
});
