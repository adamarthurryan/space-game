import type { SystemRow } from '../../../generation/systems/stats';
import { DIAGRAM_MARKS, diagramX, dotRadius } from './browserLayout';
import styles from './SystemBrowser.module.css';
import { diagramText, LOOK_NAME, lookOf, type PlanetLook } from './systemText';

/** px, inside a row. */
const HEIGHT = 20;
const MIDDLE = HEIGHT / 2;

/**
 * One system as a line (S14-35 in planning/sprint-14.md): the planets on a logarithmic scale from
 * 0.01 to 100 AU, the same for every row, sized by radius and coloured by surface (S15-39; by
 * kind where there is none), over the belts as
 * bands, with a tick at the water line. Its text alternative says the same in words.
 */
export function SystemDiagram({ row }: { row: SystemRow }) {
  const { planets, belts } = row.diagram;
  const water = `${diagramX(row.waterLine)}%`;
  return (
    <svg className={styles['diagram']} height={HEIGHT} role="img" aria-label={diagramText(row)}>
      {DIAGRAM_MARKS.map((au) => (
        <line
          key={au}
          className={styles['mark']}
          x1={`${diagramX(au)}%`}
          x2={`${diagramX(au)}%`}
          y1={0}
          y2={HEIGHT}
        />
      ))}
      {belts.map((b) => (
        <rect
          key={b.group}
          className={styles['belt']}
          x={`${diagramX(b.inner)}%`}
          width={`${diagramX(b.outer) - diagramX(b.inner)}%`}
          y={MIDDLE - 5}
          height={10}
        />
      ))}
      <line className={styles['waterLine']} x1={water} x2={water} y1={1} y2={HEIGHT - 1} />
      {planets.map((p, k) => (
        <circle
          key={k}
          className={styles['planet']}
          data-look={lookOf(p)}
          cx={`${diagramX(p.a)}%`}
          cy={MIDDLE}
          r={dotRadius(p.radius)}
        />
      ))}
    </svg>
  );
}

/** The diagram's scale, over its column: the marks in AU. */
export function DiagramScale() {
  return (
    <span className={styles['scale']}>
      {DIAGRAM_MARKS.map((au) => (
        <span key={au} style={{ left: `${diagramX(au)}%` }}>
          {au}
        </span>
      ))}
    </span>
  );
}

const LOOKS: readonly PlanetLook[] = [
  'molten',
  'volcanic',
  'cratered',
  'desert',
  'continental',
  'ocean',
  'icy',
  'hycean',
  'sub-neptune',
  'ice-giant',
  'gas-giant',
];

/** What the diagram's colours and marks mean. */
export function DiagramLegend() {
  return (
    <ul className={styles['legend']} aria-label="Diagram key">
      {LOOKS.map((look) => (
        <li key={look}>
          <svg width={12} height={12} aria-hidden="true">
            <circle
              className={styles['planet']}
              data-look={look}
              cx={6}
              cy={6}
              r={look.endsWith('giant') ? 5 : 3}
            />
          </svg>
          {LOOK_NAME[look]}
        </li>
      ))}
      <li>
        <svg width={16} height={12} aria-hidden="true">
          <rect className={styles['belt']} width={16} y={1} height={10} />
        </svg>
        belt
      </li>
      <li>
        <svg width={4} height={12} aria-hidden="true">
          <line className={styles['waterLine']} x1={2} x2={2} y1={0} y2={12} />
        </svg>
        water line
      </li>
    </ul>
  );
}
