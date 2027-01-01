import type { Histogram as Counts, Stretch } from '../../../model/sensing';
import { Rows } from '../panels/Rows';
import { histogramLine, histogramRows } from './sensorText';
import styles from './SensorPanel.module.css';

const HEIGHT = 40;
const BANDS = ['Red', 'Green', 'Blue'] as const;

/** The outline of the counts, in a box as wide as they are many. Heights go by their logarithm, as the sky is most of a picture. */
function outline(counts: readonly number[]): string {
  const top = Math.log1p(Math.max(1, ...counts));
  const y = (n: number) => (HEIGHT * (1 - Math.log1p(n) / top)).toFixed(2);
  return `M0 ${HEIGHT}${counts.map((n, i) => `V${y(n)}H${i + 1}`).join('')}V${HEIGHT}Z`;
}

/**
 * How many of the picture's pixels hold how much light (S16e-18 in planning/sprint-16e.md), from empty at the left to full, the saturation
 * line, at the right; with the points shown as black and white, if there are any. A colour picture's three bands are three plots, as colours alone
 * don't tell red from green to everyone. What it says is in words under it.
 */
export function Histogram({
  histograms,
  stretch,
}: {
  histograms: readonly Counts[];
  stretch: Stretch | null;
}) {
  return (
    <div className={styles['histograms']}>
      {histograms.map((h, k) => {
        const band = histograms.length > 1 ? BANDS[k] : undefined;
        const steps = h.counts.length;
        // Half a step in from the edges, so that a line there is drawn whole.
        const at = (n: number) => Math.min(steps - 0.5, Math.max(0.5, (n / h.fullWell) * steps));
        const name = band ? `Histogram, ${band.toLowerCase()}` : 'Histogram';
        const rows = histogramRows(h);
        return (
          <figure key={k} className={styles['histogram']} data-band={band?.toLowerCase()}>
            {band && <figcaption>{band}</figcaption>}
            <svg
              role="img"
              aria-label={`${name}: ${rows.map(([a, b]) => `${a.toLowerCase()} ${b}`).join('; ')}`}
              viewBox={`0 0 ${steps} ${HEIGHT}`}
              preserveAspectRatio="none"
            >
              <path className={styles['counts']} d={outline(h.counts)} />
              {stretch &&
                (['black', 'white'] as const).map((point) => (
                  <line
                    key={point}
                    className={styles['point']}
                    x1={at(stretch[point])}
                    x2={at(stretch[point])}
                    y1={0}
                    y2={HEIGHT}
                  >
                    <title>{`Shown as ${point}`}</title>
                  </line>
                ))}
              <line
                className={styles['full']}
                x1={at(h.fullWell)}
                x2={at(h.fullWell)}
                y1={0}
                y2={HEIGHT}
              >
                <title>Saturation: a pixel holds no more</title>
              </line>
            </svg>
            {band ? (
              <p className={styles['hint']}>{histogramLine(h)}</p>
            ) : (
              <Rows rows={rows} label={name} />
            )}
          </figure>
        );
      })}
    </div>
  );
}
