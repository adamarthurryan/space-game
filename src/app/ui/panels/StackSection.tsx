import { useState } from 'react';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import styles from './BodyInspector.module.css';
import { Section } from '../layout/Section';
import { withUnits } from '../layout/Readout';
import { stackDetails } from './stackDetails';
import { useFormat } from '../useFormat';

/**
 * The ship inspector's Stack section (S9-22 in planning/archive/sprint-9.md), for any member of a stack:
 * the root (★ if active) and its members nested in docking order (click selects), the total
 * mass, the stack's Δv and acceleration, "Anchored to Bennu", and Undock, for the active ship
 * only. Nothing for a ship that isn't in a stack. A collapsible section (S10-27), with the
 * number of ships in the stack in its header.
 */
export function StackSection({ shipId }: { shipId: string }) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const activeShipId = useView((s) => s.activeShipId);
  const [error, setError] = useState<string | null>(null);
  const { units } = useFormat();
  const d = stackDetails(world, shipId, activeShipId, units);
  if (!d) return null;
  const { select, focusOn } = useView.getState();
  return (
    <Section id="ship.stack" title="Stack" badge={{ count: d.rows.length }}>
      <ul className={styles['stack']} aria-label="Stack members">
        {d.rows.map((r) => (
          <li key={r.id} data-depth={r.depth} aria-current={r.current || undefined}>
            <button
              type="button"
              className={styles['link']}
              onClick={() => select({ kind: 'ship', id: r.id })}
              onDoubleClick={() => focusOn({ kind: 'ship', id: r.id })}
            >
              {r.active ? '★ ' : ''}
              {r.name}
            </button>
            {r.depth === 0 && <span className={styles['hint']}> · flies the stack</span>}
          </li>
        ))}
      </ul>
      {d.anchored && <p className={styles['subtitle']}>⚓ {d.anchored}</p>}
      <dl className={styles['list']}>
        <dt>Total mass</dt>
        <dd>{withUnits(d.totalMass)}</dd>
        <dt>Stack Δv</dt>
        <dd>{withUnits(d.dv)}</dd>
        <dt>Stack acceleration</dt>
        <dd>{withUnits(d.acceleration)}</dd>
      </dl>
      <button
        type="button"
        className={styles['action']}
        disabled={d.undockRefusal !== null}
        title={d.undockRefusal ?? 'Leave the stack on the same path, with no push'}
        onClick={() => {
          const r = useWorld.getState().undockShip(shipId);
          setError(r.ok ? null : r.error);
        }}
      >
        Undock
      </button>
      {d.undockRefusal && <span className={styles['hint']}> {d.undockRefusal}</span>}
      {error && (
        <p role="alert" className={styles['error']}>
          {error}
        </p>
      )}
    </Section>
  );
}
