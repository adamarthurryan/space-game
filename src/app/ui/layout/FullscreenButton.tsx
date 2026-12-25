import { toggleFullscreen, useFullscreen } from '../useFullscreen';
import styles from './TopBar.module.css';

/**
 * ⛶ at the right of the top bar (S12-29 in planning/archive/sprint-12.md): enters or leaves full screen,
 * as Z does. Pressed while in full screen; disabled, with the reason as its title, where the
 * browser has no full screen or refused it.
 */
export function FullscreenButton() {
  const { active, unavailable } = useFullscreen();
  const label = active ? 'Leave full screen' : 'Full screen';
  return (
    <button
      type="button"
      className={styles['button']}
      aria-label={label}
      aria-pressed={active}
      disabled={unavailable !== null}
      title={unavailable ?? `${label} (Z)`}
      data-fullscreen
      onClick={() => void toggleFullscreen()}
    >
      ⛶
    </button>
  );
}
