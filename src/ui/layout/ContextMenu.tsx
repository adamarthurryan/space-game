import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useView, type ContextMenuState } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { contextItems, type ContextItem } from './contextItems';
import styles from './ContextMenu.module.css';

function Items({
  items,
  onDone,
  onError,
}: {
  items: ContextItem[];
  onDone(): void;
  onError(e: string): void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      {items.map((it) => (
        <li key={it.label} role="none">
          <button
            type="button"
            role="menuitem"
            className={styles['item']}
            disabled={!!it.disabled}
            title={it.disabled}
            aria-haspopup={it.submenu ? 'menu' : undefined}
            aria-expanded={it.submenu ? open === it.label : undefined}
            onClick={() => {
              if (it.submenu) {
                setOpen(it.label);
                return;
              }
              const err = it.run?.();
              if (err) onError(err);
              else onDone();
            }}
            onMouseEnter={() => it.submenu && setOpen(it.label)}
          >
            <span className={styles['label']}>
              {it.label}
              {it.submenu ? ' ▸' : ''}
            </span>
            {it.key && <span className={styles['key']}>{it.key}</span>}
          </button>
          {it.submenu && open === it.label && (
            <ul role="menu" aria-label={it.label} className={styles['sub']}>
              <Items items={it.submenu} onDone={onDone} onError={onError} />
            </ul>
          )}
        </li>
      ))}
    </>
  );
}

/**
 * The context menu (S6-19 in planning/sprint-6.md), from `useView.contextMenu`: at the pointer,
 * kept inside the window, closed by Esc, a press outside, or choosing an item. An item's error
 * keeps it open and is shown under the items.
 */
export function ContextMenu() {
  const menu = useView((s) => s.contextMenu);
  // A new menu is a new panel: its position and error start afresh.
  return menu ? <MenuPanel key={JSON.stringify(menu)} menu={menu} /> : null;
}

function MenuPanel({ menu }: { menu: ContextMenuState }) {
  const { closeContextMenu } = useView.getState();
  const ref = useRef<HTMLUListElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) closeContextMenu();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      closeContextMenu();
    };
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [menu, closeContextMenu]);

  // Kept inside the window, and again whenever its size changes (a submenu opening).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = () => {
      const r = el.getBoundingClientRect();
      const x = Math.max(0, Math.min(menu.x, window.innerWidth - r.width - 4));
      const y = Math.max(0, Math.min(menu.y, window.innerHeight - r.height - 4));
      setPos((p) => (p && p.x === x && p.y === y ? p : { x, y }));
    };
    place();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [menu]);

  const items = contextItems(menu.target, {
    world: useWorld.getState().world,
    view: useView.getState(),
    acts: useWorld.getState(),
    x: menu.x,
    y: menu.y,
  });
  if (items.length === 0) return null;
  return (
    <ul
      ref={ref}
      role="menu"
      aria-label="Context menu"
      className={styles['menu']}
      style={{ left: pos?.x ?? menu.x, top: pos?.y ?? menu.y }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Items items={items} onDone={closeContextMenu} onError={setError} />
      {error && (
        <li role="alert" className={styles['error']}>
          {error}
        </li>
      )}
    </ul>
  );
}
