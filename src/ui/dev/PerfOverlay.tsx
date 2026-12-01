import { useEffect, useState } from 'react';
import { mapPerf, type PerfSummary } from '../../render/perfStats';
import styles from './PerfOverlay.module.css';

/** How often the overlay reads the statistics, ms. */
const REFRESH_MS = 500;

/** Whether a key event comes from a text field, where the backquote is typed. */
const inTextField = (e: KeyboardEvent) => {
  const el = e.target as HTMLElement | null;
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
};

const fmt = (x: number) => (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2));

/**
 * The dev-only performance overlay (S10-18): the median and p95 (and max) of each frame stage,
 * layer and counter over the last 600 frames, from `mapPerf`. Toggled with the backquote key;
 * mounted only in dev builds.
 */
export function PerfOverlay() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<[string, PerfSummary][]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '`' || e.ctrlKey || e.metaKey || e.altKey || inTextField(e)) return;
      e.preventDefault();
      setOpen((o) => !o);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const update = () => setRows(Object.entries(mapPerf.summary()));
    update();
    const id = setInterval(update, REFRESH_MS);
    return () => clearInterval(id);
  }, [open]);

  if (!open) return null;
  return (
    <div className={styles['overlay']} role="region" aria-label="Performance">
      <table>
        <thead>
          <tr>
            <th>{mapPerf.frames()} frames</th>
            <th>median</th>
            <th>p95</th>
            <th>max</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, s]) => (
            <tr key={name}>
              <td>{name}</td>
              <td>{fmt(s.median)}</td>
              <td>{fmt(s.p95)}</td>
              <td>{fmt(s.max)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
