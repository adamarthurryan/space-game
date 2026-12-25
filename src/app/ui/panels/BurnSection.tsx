import { useState } from 'react';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { formatDuration } from '../format';
import { SubHeading } from '../layout/Section';
import { useFormat } from '../useFormat';
import styles from './Plan.module.css';
import { Rows } from './Rows';
import { burnDetails, lateText, relativeText } from './planDetails';

/**
 * The node's burn inside the node editor (S11-25 in planning/archive/sprint-11.md): its start, end and
 * duration from the inspector's time (the preview time while previewing), "Starts late" with its
 * reason (S11-11); while the burn is under way at that time, a progress bar and the Δv still to
 * come; and while the engines are lit, Stop burn (S11-14). Nothing for a node with no burn.
 */
export function BurnSection({
  shipId,
  nodeId,
  t,
  now,
  previewing,
  readOnly,
  heading = true,
}: {
  shipId: string;
  nodeId: string;
  /** The inspector's time: now, or the preview time. */
  t: number;
  now: number;
  previewing: boolean;
  readOnly: boolean;
  /** Its own "Burn" sub-heading; off in the ★ tab's Burn section, which has a title (S12-2). */
  heading?: boolean;
}) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const f = useFormat();
  const [error, setError] = useState<string | null>(null);
  const b = burnDetails(world, shipId, nodeId, t);
  if (!b) return null;
  const rows: [string, string][] = [
    ['Burn start', relativeText(b.tStart - t)],
    ['Burn end', relativeText(b.tEnd - t)],
    ['Duration', formatDuration(b.duration)],
  ];
  if (b.progress) rows.push(['Δv left in burn', f.dv(b.progress.dvLeft)]);

  return (
    <div className={styles['burn']} role="group" aria-label="Burn">
      {heading && <SubHeading title="Burn" previewT={previewing ? t : null} now={now} />}
      <Rows rows={rows} previewed={previewing} />
      {b.progress && (
        <progress
          className={styles['progress']}
          aria-label="Burn progress"
          value={b.progress.fraction}
          max={1}
        />
      )}
      {b.late && <p className={styles['warning']}>{lateText(b.late)}</p>}
      {b.running && (
        <div className={styles['actions']}>
          <button
            type="button"
            className={styles['action']}
            disabled={readOnly}
            title={readOnly ? 'Fly this ship to edit its plan (A)' : 'Stop the burn now (Delete)'}
            onClick={() => {
              const r = useWorld.getState().stopBurn(shipId);
              if (r.ok) useView.getState().select({ kind: 'ship', id: shipId });
              else setError(r.error);
            }}
          >
            Stop burn
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className={styles['error']}>
          {error}
        </p>
      )}
    </div>
  );
}
