import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import styles from './Notifications.module.css';
import { isAliveId } from '../../../model/sim/stack';

/** At most this many notifications are shown (S6-24). */
export const MAX_SHOWN = 4;

/**
 * Fired alarms (S6-24 in planning/archive/sprint-6.md), at the map's top right: the undismissed ones,
 * newest first, with Go to (activate, select and focus the ship) and ×, then "+n more" and
 * Dismiss all. They stay until dismissed.
 */
export function Notifications() {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const { dismissNotification, dismissAllNotifications } = useWorld.getState();
  const open = world.notifications.filter((n) => !n.dismissed).reverse();
  if (open.length === 0) return null;
  const goTo = (shipId: string) => {
    const view = useView.getState();
    view.activate(shipId);
    view.focusOn({ kind: 'ship', id: shipId });
  };
  return (
    <ul className={styles['stack']} aria-label="Notifications" role="status">
      {open.slice(0, MAX_SHOWN).map((n) => {
        const canGo = n.shipId !== null && isAliveId(world, n.shipId);
        return (
          <li key={n.id} className={styles['note']} data-note={n.id}>
            <span className={styles['text']}>⏰ {n.text}</span>
            {canGo && (
              <button type="button" className={styles['button']} onClick={() => goTo(n.shipId!)}>
                Go to
              </button>
            )}
            <button
              type="button"
              className={styles['button']}
              aria-label="Dismiss"
              onClick={() => dismissNotification(n.id)}
            >
              ×
            </button>
          </li>
        );
      })}
      <li className={styles['more']}>
        <span>{open.length > MAX_SHOWN ? `+${open.length - MAX_SHOWN} more` : ''}</span>
        <button type="button" className={styles['button']} onClick={dismissAllNotifications}>
          Dismiss all
        </button>
      </li>
    </ul>
  );
}
