import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useWorld } from '../../store/useWorld';
import type { World } from '../../../model/sim/world';
import { clipBounds, fitMenu } from './menuFit';
import styles from './Popover.module.css';

export interface PopoverProps {
  /** The button's content, e.g. "Drop to ×1 on ▾". */
  label: ReactNode;
  /** The button's accessible name, when its content isn't enough. */
  ariaLabel?: string | undefined;
  title?: string | undefined;
  disabled?: boolean | undefined;
  /** Classes for the wrapper, the button and the panel. */
  className?: string | undefined;
  buttonClassName?: string | undefined;
  panelClassName?: string | undefined;
  /** Called whenever the panel closes, however it closed. */
  onClose?: (() => void) | undefined;
  /**
   * Opens the panel whenever it changes to a value other than 0, and moves the focus to its first
   * enabled item (N opening Add node ▾, S10-25).
   */
  openSeq?: number | undefined;
  /** The panel's content; `close` closes it (call it after a menu item is chosen). */
  children: (close: () => void) => ReactNode;
}

type Side = { v: 'below' | 'above'; h: 'start' | 'end'; maxHeight?: number };

/**
 * A button and the panel it opens (S5b-21 in planning/archive/sprint-5b.md), shared by Drop to ×1 on ▾,
 * Add node ▾ and Frame ▾. The panel closes on a press outside it, on Esc (which is consumed,
 * so it doesn't also end a preview or clear the selection), and when its content calls
 * `close`. It opens below the button, or above it when it doesn't fit below and there is more
 * room above, no taller than the room there (it scrolls inside; S12-23 in planning/archive/sprint-12.md).
 * A load or a new game closes it (S10-9 in planning/archive/sprint-10.md): it is open only in the world
 * it was opened in.
 */
export function Popover(props: PopoverProps) {
  const world = useWorld((s) => s.world);
  const [openIn, setOpenIn] = useState<World | null>(null);
  const open = openIn !== null && openIn === world;
  const setOpen = useCallback((on: boolean) => setOpenIn(on ? world : null), [world]);
  const [side, setSide] = useState<Side>({ v: 'below', h: 'start' });
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { onClose } = props;
  const close = useCallback(() => {
    setOpen(false);
    onClose?.();
  }, [onClose, setOpen]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) close();
    };
    // Capture on the window: this runs before every other key listener.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open, close]);

  // A new open request opens the panel, adjusted while rendering (no effect, no extra commit).
  const { openSeq = 0 } = props;
  const [seenSeq, setSeenSeq] = useState(0);
  if (openSeq !== 0 && openSeq !== seenSeq) {
    setSeenSeq(openSeq);
    setOpenIn(world);
  }
  const focusedSeq = useRef(0);
  useEffect(() => {
    if (!open || seenSeq === focusedSeq.current) return;
    focusedSeq.current = seenSeq;
    panel.current
      ?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled), button:not(:disabled)')
      ?.focus();
  }, [open, seenSeq]);

  useLayoutEffect(() => {
    if (!open || !root.current || !panel.current) return;
    const b = root.current.getBoundingClientRect();
    const p = panel.current.getBoundingClientRect();
    // Fit to the viewport, or the scroll area that clips it (S12-23): flip, and scroll inside.
    const bounds = clipBounds(root.current);
    const height = Math.max(p.height, panel.current.scrollHeight);
    const fit = fitMenu(b.top, b.bottom, bounds.top, bounds.bottom, height);
    const right = window.innerWidth - b.left;
    setSide({
      v: fit.side,
      h: right >= p.width || right >= b.right ? 'start' : 'end',
      maxHeight: fit.maxHeight,
    });
  }, [open]);

  return (
    <div ref={root} className={`${styles['popover']} ${props.className ?? ''}`}>
      <button
        type="button"
        className={props.buttonClassName}
        aria-label={props.ariaLabel}
        title={props.title}
        disabled={props.disabled}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => (open ? close() : setOpen(true))}
      >
        {props.label}
      </button>
      {open && (
        <div
          ref={panel}
          className={`${styles['panel']} ${props.panelClassName ?? ''}`}
          data-side={side.v}
          data-align={side.h}
          style={side.maxHeight !== undefined ? { maxHeight: side.maxHeight } : undefined}
        >
          {props.children(close)}
        </div>
      )}
    </div>
  );
}
