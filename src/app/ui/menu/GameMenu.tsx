import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  generatedParams,
  SANDBOX_PARAMS,
  STRESS_PARAMS,
  type ScenarioParams,
} from '../../../generation/scenarios/scenario';
import { hasUnsavedChanges, useSaves } from '../../store/saves';
import { useView, type MenuPage } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { About } from '../about/About';
import { Popover } from '../layout/Popover';
import { SystemBrowser } from '../systems/SystemBrowser';
import styles from './GameMenu.module.css';
import { GeneratedForm } from './GeneratedForm';
import { SaveAsForm } from './SaveAsForm';
import { SaveList } from './SaveList';
import { SettingsPanel } from './SettingsPanel';
import { ShortcutsSheet } from './ShortcutsSheet';

/**
 * The game menu (S10-5 in planning/archive/sprint-10.md): the true pause. A full-screen overlay beside the
 * app root, which is inert while it is open, so nothing behind it can be clicked, focused or
 * reached by key handlers; the clock stage doesn't run (S10-1), and the map keeps drawing the
 * frozen world. Opened by Esc at the end of the Esc chain and by the top bar's ≡; closed by Esc
 * (from a page or the Save as form, Esc goes back first) and Resume.
 *
 * It holds the saves (S10-13 to S10-15): Save (the current slot), Save as…, the save list,
 * Import… and New game ▾, whose Generated system… opens a seed form (S13-27 in
 * planning/sprint-13.md); a generated game's seed is shown under the title, to copy. Loading or starting a game leaves the menu open. Settings (the units,
 * S10-22), Keyboard shortcuts (S10-24), About and the System browser (S14-28 in
 * planning/sprint-14.md, a wide page) are pages with a Back button, which gives the focus back to
 * the page's button. `?` opens the menu
 * on the shortcuts page, and Esc there closes it.
 */
export function GameMenu() {
  const open = useView((s) => s.menu);
  if (!open) return null;
  return <GameMenuPanel />;
}

function GameMenuPanel() {
  const closeMenu = useView((s) => s.closeMenu);
  const naming = useSaves((s) => s.naming);
  const error = useSaves((s) => s.error);
  const currentId = useSaves((s) => s.currentId);
  const current = useSaves((s) => s.list.find((m) => m.id === s.currentId) ?? null);
  // `?` opens the menu on the shortcuts sheet (S10-24); Esc there closes the menu, Back goes to
  // the main page.
  const [page, setPageState] = useState<MenuPage>(() => useView.getState().menuPage);
  const [direct, setDirect] = useState(() => useView.getState().menuPage !== 'main');
  const setPage = (p: MenuPage) => {
    setDirect(false);
    setPageState(p);
  };
  const [newGame, setNewGame] = useState<ScenarioParams | null>(null);
  const [generating, setGenerating] = useState(false);
  const scenario = useWorld((s) => s.scenario.params);
  const panel = useRef<HTMLDivElement>(null);
  const lastPage = useRef<MenuPage | null>(null);
  const importInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // On the window, bubbling: an open popover (New game ▾) takes Esc first, in its capture
    // listener; nothing behind the inert root sees the key, and the map keys ignore it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (page !== 'main' && !direct) setPageState('main');
      else if (page !== 'main') closeMenu();
      else if (useSaves.getState().naming) useSaves.getState().setNaming(false);
      else if (generating) setGenerating(false);
      else closeMenu();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page, direct, closeMenu, generating]);

  useEffect(() => {
    // Back from a page, its button on the main page; otherwise the first button.
    const from = page === 'main' ? lastPage.current : null;
    lastPage.current = page;
    const opener = from && panel.current?.querySelector<HTMLElement>(`[data-opens="${from}"]`);
    (opener || panel.current?.querySelector<HTMLElement>('button'))?.focus();
  }, [page]);

  // Closing the menu drops a Save as form left open.
  useEffect(() => () => useSaves.getState().setNaming(false), []);

  const startNew = (params: ScenarioParams) => {
    if (hasUnsavedChanges() && newGame === null) {
      setNewGame(params);
      return;
    }
    setNewGame(null);
    void useSaves.getState().newGame(params);
  };
  const onImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (file) void useSaves.getState().importFile(file);
  };

  return (
    <div className={styles['overlay']}>
      <div
        ref={panel}
        className={styles['panel']}
        data-wide={page === 'systems' ? 'true' : undefined}
        role="dialog"
        aria-modal="true"
        aria-label="Game menu"
      >
        <h2 className={styles['title']}>{page === 'systems' ? 'System browser' : 'Paused'}</h2>
        {scenario.kind === 'generated' && page !== 'systems' && (
          <p className={styles['seed']}>
            Generated system, seed{' '}
            <span className={styles['seedText']} title="The seed, to copy">
              {scenario.seed}
            </span>
          </p>
        )}
        {page === 'main' ? (
          <>
            <nav className={styles['items']} aria-label="Game menu">
              <button type="button" className={styles['item']} onClick={closeMenu}>
                Resume
              </button>
              <div className={styles['row']}>
                <button
                  type="button"
                  className={styles['item']}
                  title={current ? `Overwrite “${current.name}” (Ctrl+S)` : 'Save as… (Ctrl+S)'}
                  onClick={() => void useSaves.getState().save()}
                >
                  Save
                </button>
                <button
                  type="button"
                  className={styles['item']}
                  aria-pressed={naming}
                  onClick={() => useSaves.getState().setNaming(!naming)}
                >
                  Save as…
                </button>
                <button
                  type="button"
                  className={styles['item']}
                  title="Add an exported .json save to the list"
                  onClick={() => importInput.current?.click()}
                >
                  Import…
                </button>
                <Popover
                  label="New game ▾"
                  buttonClassName={styles['item']}
                  panelClassName={styles['popover']}
                >
                  {(close) => (
                    <div role="menu" aria-label="New game">
                      <button
                        type="button"
                        role="menuitem"
                        className={styles['item']}
                        onClick={() => {
                          close();
                          startNew(SANDBOX_PARAMS);
                        }}
                      >
                        Sandbox
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className={styles['item']}
                        title="100 ships and every asteroid, for checking performance"
                        onClick={() => {
                          close();
                          startNew(STRESS_PARAMS);
                        }}
                      >
                        Stress test (100 ships)
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className={styles['item']}
                        title="A new star and planets from a seed"
                        onClick={() => {
                          close();
                          setGenerating(true);
                        }}
                      >
                        Generated system…
                      </button>
                    </div>
                  )}
                </Popover>
              </div>
              <input
                ref={importInput}
                type="file"
                accept=".json,application/json"
                hidden
                aria-label="Import a save file"
                onChange={onImport}
              />
            </nav>
            {newGame && (
              <div className={styles['row']} role="group" aria-label="Confirm new game">
                <span className={styles['warn']}>Unsaved changes will be lost.</span>
                <button type="button" className={styles['small']} onClick={() => startNew(newGame)}>
                  New game
                </button>
                <button type="button" className={styles['small']} onClick={() => setNewGame(null)}>
                  Cancel
                </button>
              </div>
            )}
            {generating && (
              <GeneratedForm
                onCreate={(seed) => {
                  setGenerating(false);
                  startNew(generatedParams(seed));
                }}
                onCancel={() => setGenerating(false)}
              />
            )}
            {naming && <SaveAsForm key={currentId ?? 'new'} />}
            {error && (
              <p className={styles['error']} role="alert">
                {error}
              </p>
            )}
            <h3 className={styles['subtitle']}>Saved games</h3>
            <SaveList />
            <nav className={styles['items']} aria-label="More">
              <button
                type="button"
                className={styles['item']}
                data-opens="systems"
                title="Make many systems from seeds, compare them and open one"
                onClick={() => setPage('systems')}
              >
                System browser…
              </button>
              <button
                type="button"
                className={styles['item']}
                data-opens="settings"
                onClick={() => setPage('settings')}
              >
                Settings
              </button>
              <button
                type="button"
                className={styles['item']}
                data-opens="shortcuts"
                title="Keyboard shortcuts (?)"
                onClick={() => setPage('shortcuts')}
              >
                Keyboard shortcuts
              </button>
              <button
                type="button"
                className={styles['item']}
                data-opens="about"
                onClick={() => setPage('about')}
              >
                About and credits
              </button>
            </nav>
          </>
        ) : (
          <>
            <button type="button" className={styles['back']} onClick={() => setPage('main')}>
              ◂ Back
            </button>
            {page === 'settings' ? (
              <SettingsPanel />
            ) : page === 'shortcuts' ? (
              <ShortcutsSheet />
            ) : page === 'systems' ? (
              <SystemBrowser />
            ) : (
              <About />
            )}
          </>
        )}
      </div>
    </div>
  );
}
