import { useSurfaceFill } from '../../store/surfaceFill';
import styles from './SurfaceProgress.module.css';

/**
 * Says that a generated system's maps are being made in the background, and how far along (S16e-4 in
 * planning/sprint-16e.md). Not there when nothing is being made. Presses go through it to the map.
 */
export function SurfaceProgress() {
  const { worlds, share, running } = useSurfaceFill();
  if (!running) return null;
  const text = `Making maps: ${worlds.done} of ${worlds.total} ${worlds.total === 1 ? 'world' : 'worlds'}`;
  return (
    <div
      className={styles['progress']}
      role="progressbar"
      aria-label="Making maps"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.floor(100 * share)}
      aria-valuetext={text}
    >
      {text}
      <div className={styles['track']}>
        <div className={styles['bar']} style={{ width: `${100 * share}%` }} />
      </div>
    </div>
  );
}
