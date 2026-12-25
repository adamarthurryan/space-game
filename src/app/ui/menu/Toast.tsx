import { useEffect, useState } from 'react';
import { useSaves } from '../../store/saves';
import styles from './GameMenu.module.css';

/** How long a toast shows, wall ms. */
export const TOAST_MS = 3000;

/**
 * The save toast (S10-14 in planning/archive/sprint-10.md): "Saved “Mars run”", or a storage failure in
 * the warning colour, for a few seconds. Beside the app root, so it shows over the menu and the
 * map alike.
 */
export function Toast() {
  const toast = useSaves((s) => s.toast);
  const [hiddenSeq, setHiddenSeq] = useState(0);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setHiddenSeq(toast.seq), TOAST_MS);
    return () => clearTimeout(id);
  }, [toast]);
  if (!toast || toast.seq === hiddenSeq) return null;
  return (
    <div
      className={styles['toast']}
      data-error={toast.error ? 'true' : undefined}
      role={toast.error ? 'alert' : 'status'}
    >
      {toast.text}
    </div>
  );
}
