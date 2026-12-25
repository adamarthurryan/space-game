import { activeKeymap, CONTEXT_NOTES, KEY_GROUPS, keyLabels } from '../keymap';
import styles from './GameMenu.module.css';

/**
 * The Keyboard shortcuts sheet (S10-24 in planning/archive/sprint-10.md): every binding of the keymap,
 * by group, with its keys and when it works. A page of the game menu, opened from the menu and
 * with `?`. It lists the keymap itself, so it can't drift from what the keys do.
 */
export function ShortcutsSheet() {
  const keymap = activeKeymap();
  return (
    <section aria-label="Keyboard shortcuts">
      <h3 className={styles['subtitle']}>Keyboard shortcuts</h3>
      {KEY_GROUPS.map((group) => {
        const rows = keymap.filter((b) => b.group === group);
        if (rows.length === 0) return null;
        return (
          <div key={group}>
            <h4 className={styles['keyGroup']}>{group}</h4>
            <dl className={styles['keys']}>
              {rows.map((b) => {
                const note = CONTEXT_NOTES[b.when];
                return (
                  <div key={b.id} className={styles['keyRow']} data-key-id={b.id}>
                    <dt>
                      {keyLabels(b).map((k) => (
                        <kbd key={k} className={styles['kbd']}>
                          {k}
                        </kbd>
                      ))}
                    </dt>
                    <dd>
                      {b.label}
                      {note && <span className={styles['keyNote']}> ({note})</span>}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        );
      })}
      <p className={styles['hint']}>
        Keys other than Ctrl+S do nothing while a text field has focus; arrows and Space stay with
        the lists, tabs and menus that use them.
      </p>
    </section>
  );
}
