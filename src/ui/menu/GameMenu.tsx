import { useEffect, useRef, useState } from 'react';
import { useView } from '../../store/useView';
import { About } from '../about/About';
import styles from './GameMenu.module.css';

type Page = 'main' | 'about';

/**
 * The game menu (S10-5 in planning/sprint-10.md): the true pause. A full-screen overlay beside the
 * app root, which is inert while it is open, so nothing behind it can be clicked, focused or
 * reached by key handlers; the clock stage doesn't run (S10-1), and the map keeps drawing the
 * frozen world. Opened by Esc at the end of the Esc chain and by the top bar's ≡; closed by Esc
 * (from a page, Esc goes back first) and Resume. Saves, Settings and the shortcuts join it later
 * in the sprint.
 */
export function GameMenu() {
  const open = useView((s) => s.menu);
  if (!open) return null;
  return <GameMenuPanel />;
}

function GameMenuPanel() {
  const closeMenu = useView((s) => s.closeMenu);
  const [page, setPage] = useState<Page>('main');
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Capture on the window: the menu's keys run before (and instead of) every other listener.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (page !== 'main') setPage('main');
      else closeMenu();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [page, closeMenu]);

  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('button')?.focus();
  }, [page]);

  return (
    <div className={styles['overlay']}>
      <div
        ref={panel}
        className={styles['panel']}
        role="dialog"
        aria-modal="true"
        aria-label="Game menu"
      >
        <h2 className={styles['title']}>Paused</h2>
        {page === 'main' ? (
          <nav className={styles['items']} aria-label="Game menu">
            <button type="button" className={styles['item']} onClick={closeMenu}>
              Resume
            </button>
            <button type="button" className={styles['item']} onClick={() => setPage('about')}>
              About and credits
            </button>
          </nav>
        ) : (
          <>
            <button type="button" className={styles['back']} onClick={() => setPage('main')}>
              ◂ Back
            </button>
            <About />
          </>
        )}
      </div>
    </div>
  );
}
