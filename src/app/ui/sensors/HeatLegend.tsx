import { HEAT_COLOURS, type HeatScale } from '../../../model/sensing';
import { formatTemperature } from '../format';
import { scaleTicks } from './sensorText';
import styles from './HeatLegend.module.css';

const COLOURS = `linear-gradient(to right, ${HEAT_COLOURS.map((c) => `#${c}`).join(', ')})`;

/** What the colours of a thermal picture stand for, in kelvin (sprint 16e's step 13). */
export function HeatLegend({ scale }: { scale: HeatScale }) {
  const { from, to } = scale;
  return (
    <figure
      className={styles['legend']}
      data-testid="heat-legend"
      aria-label={`Colours from ${formatTemperature(from)} to ${formatTemperature(to)}; black is colder, or not counted`}
    >
      <div className={styles['bar']} style={{ background: COLOURS }} />
      <div className={styles['ticks']} aria-hidden="true">
        {scaleTicks(scale).map((kelvin) => (
          <span key={kelvin} style={{ left: `${(100 * (kelvin - from)) / (to - from)}%` }}>
            {kelvin}
          </span>
        ))}
      </div>
      <figcaption>Temperature, K · black: colder, or not counted</figcaption>
    </figure>
  );
}
