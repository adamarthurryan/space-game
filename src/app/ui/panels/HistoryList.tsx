import type { HistoryEntry } from '../../../model/system/record';
import { withEarths } from '../layout/Readout';
import { changesText, entryLine, historyEntries, timeText, type NameOf } from '../historyText';
import styles from './HistoryList.module.css';

/**
 * A generated body's history (S15-37, S15-39 in planning/sprint-15.md): one line per entry,
 * oldest first (all stages together, one line per large impact), with its time and, in small text, the values it changed. Shared by the inspector's
 * History section and the system browser's History expanders.
 */
export function HistoryList({
  entries,
  nameOf,
  label = 'History',
}: {
  entries: readonly HistoryEntry[];
  nameOf: NameOf;
  label?: string;
}) {
  if (entries.length === 0) return <p className={styles['empty']}>No events recorded</p>;
  // In order of time, one line per large impact (`historyEntries`).
  const ordered = historyEntries(entries);
  return (
    <ol className={styles['list']} aria-label={label}>
      {ordered.map((entry, k) => {
        const changes = changesText(entry);
        return (
          <li key={k} className={styles['entry']}>
            <span className={styles['time']}>{timeText(entry.time)}</span>
            <span className={styles['line']}>{withEarths(entryLine(entry, nameOf))}</span>
            {changes !== '' && <span className={styles['changes']}>{changes}</span>}
          </li>
        );
      })}
    </ol>
  );
}
