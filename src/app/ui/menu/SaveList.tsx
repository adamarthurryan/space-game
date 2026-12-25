import { useEffect, useState } from 'react';
import { versionRefusal } from '../../../gameplay/game/save';
import type { SaveMeta } from '../../store/saveDb';
import { exportFileName, hasUnsavedChanges, loadable, useSaves } from '../../store/saves';
import styles from './GameMenu.module.css';
import { downloadBlob, savedAgo, saveSimDate, scenarioName } from './saveText';

type Confirm = { id: string; kind: 'load' | 'delete' } | null;

/**
 * The save list (S10-15 in planning/archive/sprint-10.md): each save's name, sim date, ship count, how
 * long ago it was saved and its scenario, with Load (or a double-click; "Unsaved changes will be
 * lost" first when the world changed), Delete (confirmed) and Export. The autosave is first,
 * marked "auto". A save from another version is greyed, with Delete only (S10-7).
 */
export function SaveList() {
  const list = useSaves((s) => s.list);
  const currentId = useSaves((s) => s.currentId);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    void useSaves.getState().refresh();
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const load = (m: SaveMeta) => {
    if (!loadable(m)) return;
    if (hasUnsavedChanges() && confirm?.id !== m.id) {
      setConfirm({ id: m.id, kind: 'load' });
      return;
    }
    setConfirm(null);
    void useSaves.getState().load(m.id);
  };
  const remove = (m: SaveMeta) => {
    setConfirm(null);
    void useSaves.getState().remove(m.id);
  };
  const exportSave = async (m: SaveMeta) => {
    const r = await useSaves.getState().exportFile(m.id);
    if (r.ok) downloadBlob(r.value, exportFileName(m.name));
  };

  if (list.length === 0) {
    return <p className={styles['empty']}>No saved games yet.</p>;
  }
  return (
    <ul className={styles['saves']} aria-label="Saved games">
      {list.map((m) => {
        const ok = loadable(m);
        const asking = confirm?.id === m.id ? confirm.kind : null;
        return (
          <li
            key={m.id}
            className={styles['save']}
            data-save={m.id}
            data-stale={ok ? undefined : 'true'}
            aria-current={m.id === currentId ? 'true' : undefined}
            title={ok ? undefined : versionRefusal(m.version)}
            onDoubleClick={() => load(m)}
          >
            <div className={styles['saveHead']}>
              <span className={styles['saveName']}>{m.name}</span>
              {m.auto && <span className={styles['chip']}>auto</span>}
              {!ok && <span className={styles['chip']}>v{m.version}</span>}
            </div>
            <div className={styles['saveInfo']}>
              <span>{saveSimDate(m.epochJd, m.simT)}</span>
              <span>
                {m.ships} {m.ships === 1 ? 'ship' : 'ships'}
              </span>
              <span>{scenarioName(m.scenario)}</span>
              <span>{savedAgo(m.savedAt, now)}</span>
            </div>
            {asking ? (
              <div className={styles['row']} role="group" aria-label="Confirm">
                <span className={styles['warn']}>
                  {asking === 'load' ? 'Unsaved changes will be lost.' : `Delete “${m.name}”?`}
                </span>
                <button
                  type="button"
                  className={styles['small']}
                  onClick={() => (asking === 'load' ? load(m) : remove(m))}
                >
                  {asking === 'load' ? 'Load' : 'Delete'}
                </button>
                <button type="button" className={styles['small']} onClick={() => setConfirm(null)}>
                  Cancel
                </button>
              </div>
            ) : (
              <div className={styles['row']}>
                {ok && (
                  <button
                    type="button"
                    className={styles['small']}
                    aria-label={`Load ${m.name}`}
                    onClick={() => load(m)}
                  >
                    Load
                  </button>
                )}
                <button
                  type="button"
                  className={styles['small']}
                  aria-label={`Delete ${m.name}`}
                  onClick={() => setConfirm({ id: m.id, kind: 'delete' })}
                >
                  Delete
                </button>
                {ok && (
                  <button
                    type="button"
                    className={styles['small']}
                    aria-label={`Export ${m.name}`}
                    title={`Download ${exportFileName(m.name)}`}
                    onClick={() => void exportSave(m)}
                  >
                    Export
                  </button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
