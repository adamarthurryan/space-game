import { useState } from 'react';
import { targetObject, type ProxRef } from '../../../model/sim/proximity';
import type { TargetRef } from '../../../model/sim/target';
import { dockChoice } from '../docking';
import { resolveActiveShip, useView } from '../../store/useView';
import { useSimTime, useWorld } from '../../store/useWorld';
import { targetChoice } from '../targeting';
import styles from './BodyInspector.module.css';
import { FRAME_PAIR_RANGE, targetDetails } from './targetDetails';
import { Section } from '../layout/Section';
import { withUnits } from '../layout/Readout';
import { useFormat } from '../useFormat';

/**
 * The ship inspector's Target section (S7-6 in planning/archive/sprint-7.md): the target's name (click
 * selects, double-click focuses), distance, relative speed and phase angle, at time t. ✕ clears
 * it, for the active ship only. With a ship or minor-body target (S9-20 in planning/archive/sprint-9.md): the next
 * and the closest approach, In rendezvous with Dock, the Dock on rendezvous toggle, and Frame
 * pair within 1,000 km.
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
  const ship = world.ships[shipId];
  const ref = ship?.target ?? null;
  const { units } = useFormat();
  const d = targetDetails(world, shipId, t, units);
  const target = targetObject(world, shipId);
  const { select, focusOn } = useView.getState();
  const [error, setError] = useState<string | null>(null);
  return (
    <Section
      id="ship.target"
      title="Target"
      defaultOpen
      previewT={previewing && ref ? t : null}
      now={now}
    >
      {!ref || !d ? (
        <p className={styles['empty']}>
          No target
          {editable && (
            <span className={styles['hint']}> · Right-click a body or ship, or press T</span>
          )}
        </p>
      ) : (
        <dl className={`${styles['list']}${previewing ? ` ${styles['previewed']}` : ''}`}>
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
              <dd>{withUnits(d.unavailable)}</dd>
            </>
          ) : (
            <>
              <dt>Distance</dt>
              <dd>{withUnits(d.distance)}</dd>
              {d.altitude !== undefined && (
                <>
                  <dt>Altitude</dt>
                  <dd>{withUnits(d.altitude)}</dd>
                </>
              )}
              <dt>Relative speed</dt>
              <dd>{withUnits(d.speed)}</dd>
              {d.phase !== undefined && (
                <>
                  <dt>Phase angle</dt>
                  <dd>{withUnits(d.phase)}</dd>
                </>
              )}
            </>
          )}
          {d.next && (
            <>
              <dt className={styles['wideLabel']}>Next approach</dt>
              <dd className={styles['wide']} data-approach="next">
                {withUnits(d.next.text)}
                {d.next.rendezvous && <span className={styles['ok']}> · ✓ Rendezvous</span>}
              </dd>
            </>
          )}
          {d.closest && (
            <>
              <dt className={styles['wideLabel']}>Closest approach</dt>
              <dd className={styles['wide']} data-approach="closest">
                {withUnits(d.closest.text)}
                {d.closest.rendezvous && <span className={styles['ok']}> · ✓ Rendezvous</span>}
              </dd>
            </>
          )}
          {d.inRendezvous && (
            <>
              <dt>In rendezvous</dt>
              <dd>
                {editable && !previewing && target && (
                  <DockButton shipId={shipId} target={target} name={d.name} />
                )}
              </dd>
            </>
          )}
        </dl>
      )}
      {ref && d && (
        <div className={styles['header']}>
          <label
            className={styles['toggle']}
            title={armTitle(d.armRefusal, editable, ship?.name ?? shipId)}
          >
            <input
              type="checkbox"
              checked={!!ship?.dockArmed}
              disabled={!editable || d.armRefusal !== null}
              onChange={(e) => {
                const r = useWorld.getState().setDockArmed(shipId, e.target.checked);
                setError(r.ok ? null : r.error);
              }}
            />{' '}
            Dock on rendezvous
          </label>
          {d.distanceKm !== null && d.distanceKm <= FRAME_PAIR_RANGE && (
            <button
              type="button"
              className={styles['action']}
              title="Frame the ship and its target together"
              onClick={() =>
                useView
                  .getState()
                  .framePair(shipId, Math.max(FRAME_PAIR_FACTOR * d.distanceKm!, FRAME_PAIR_MIN))
              }
            >
              Frame pair
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className={styles['error']}>
          {error}
        </p>
      )}
    </Section>
  );
}

/** The camera distance for Frame pair: a few times the separation, at least 200 m (S9-20). */
const FRAME_PAIR_FACTOR = 4;
const FRAME_PAIR_MIN = 0.2;

function armTitle(refusal: string | null, editable: boolean, name: string): string {
  if (refusal) return refusal;
  if (!editable) return `Fly ${name} to arm it`;
  return 'Dock with the target at the start of the next rendezvous, even at high warp';
}

/** Dock, for the active ship in rendezvous with its target (S9-20). */
function DockButton({ shipId, target, name }: { shipId: string; target: ProxRef; name: string }) {
  const world = useWorld((s) => s.world);
  const c = dockChoice(world, shipId, target);
  return (
    <button
      type="button"
      className={styles['action']}
      disabled={!c || !!c.disabled}
      title={c?.disabled ?? `Dock with ${name} (D)`}
      onClick={() => useWorld.getState().dockWith(shipId, target)}
    >
      Dock
    </button>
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

/**
 * "Dock with ★ Kestrel" for a ship or body inspector (S9-21): shown while the active ship is in
 * rendezvous with the object, its target or not.
 */
export function DockWithButton({ target }: { target: ProxRef }) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  useSimTime();
  const activeShipId = useView((s) => s.activeShipId);
  const [error, setError] = useState<string | null>(null);
  const c = dockChoice(world, activeShipId, target);
  if (!c) return null;
  return (
    <>
      <button
        type="button"
        className={styles['action']}
        disabled={!!c.disabled}
        title={c.disabled ?? `${c.label} (D)`}
        onClick={() => {
          const r = useWorld.getState().dockWith(c.shipId, c.with);
          setError(r.ok ? null : r.error);
        }}
      >
        {c.label}
      </button>
      {error && (
        <span role="alert" className={styles['error']}>
          {error}
        </span>
      )}
    </>
  );
}
