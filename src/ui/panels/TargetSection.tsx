import type { TargetRef } from '../../sim/target';
import { resolveActiveShip, useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { targetChoice } from '../targeting';
import styles from './BodyInspector.module.css';
import { targetDetails } from './targetDetails';
import { SectionHeading } from './PreviewChip';

/**
 * The ship inspector's Target section (S7-6 in planning/sprint-7.md): the target's name (click
 * selects, double-click focuses), distance, relative speed and phase angle, at time t. ✕ clears
 * it, for the active ship only.
 */
export function TargetSection({
  shipId,
  t,
  now,
  previewing,
  editable,
}: {
  shipId: string;
  /** The inspector's time: the preview time while previewing (S7-9). */
  t: number;
  now: number;
  previewing: boolean;
  editable: boolean;
}) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const ref = world.ships[shipId]?.target ?? null;
  const d = targetDetails(world, shipId, t);
  const { select, focusOn } = useView.getState();
  return (
    <>
      <SectionHeading title="Target" previewT={previewing && ref ? t : null} now={now} />
      {!ref || !d ? (
        <p className={styles['empty']}>
          No target
          {editable && (
            <span className={styles['hint']}> · Right-click a body or ship, or press T</span>
          )}
        </p>
      ) : (
        <dl
          className={`${styles['list']}${previewing ? ` ${styles['previewed']}` : ''}`}
          aria-label="Target"
        >
          <dt>Target</dt>
          <dd>
            <button
              type="button"
              className={styles['link']}
              onClick={() => select(ref)}
              onDoubleClick={() => focusOn(ref)}
            >
              ◎ {d.name}
            </button>
            {editable && (
              <button
                type="button"
                className={`${styles['link']} ${styles['clear']}`}
                aria-label="Clear target"
                title="Clear target (T on the target)"
                onClick={() => useWorld.getState().setTarget(shipId, null)}
              >
                ✕
              </button>
            )}
          </dd>
          {d.unavailable ? (
            <>
              <dt>Distance</dt>
              <dd>{d.unavailable}</dd>
            </>
          ) : (
            <>
              <dt>Distance</dt>
              <dd>{d.distance}</dd>
              {d.altitude !== undefined && (
                <>
                  <dt>Altitude</dt>
                  <dd>{d.altitude}</dd>
                </>
              )}
              <dt>Relative speed</dt>
              <dd>{d.speed}</dd>
              {d.phase !== undefined && (
                <>
                  <dt>Phase angle</dt>
                  <dd>{d.phase}</dd>
                </>
              )}
            </>
          )}
        </dl>
      )}
    </>
  );
}

/**
 * "Set as target" (or "Clear target") for a body or ship inspector (S7-4), and "◎ Target of
 * ★ Kestrel" when it is the active ship's target (S7-8).
 */
export function TargetButton({ target }: { target: TargetRef }) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const activeShipId = useView((s) => s.activeShipId);
  const c = targetChoice(world, activeShipId, target);
  if (!c) return null;
  const active = resolveActiveShip(world, activeShipId);
  return (
    <>
      {c.label === 'Clear target' && active && (
        <p className={styles['subtitle']}>◎ Target of ★ {world.ships[active]!.name}</p>
      )}
      <button
        type="button"
        className={styles['action']}
        disabled={!!c.disabled}
        title={c.disabled ?? `${c.label} (T)`}
        onClick={() => {
          if (c.shipId) useWorld.getState().setTarget(c.shipId, c.next);
        }}
      >
        {c.label}
      </button>
    </>
  );
}
