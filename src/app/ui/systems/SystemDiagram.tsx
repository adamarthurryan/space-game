import type { SystemRow } from '../../../generation/systems/stats';
import { KG_PER_EARTH_MASS } from '../../../generation/systems/physical';
import { beltOpacity, DIAGRAM_MARKS, diagramX, dotRadius, STAR_RADIUS } from './browserLayout';
import styles from './SystemBrowser.module.css';
import { diagramText, LOOK_NAME, lookOf, type PlanetLook } from './systemText';

/** px, inside a row. */
const HEIGHT = 20;
const MIDDLE = HEIGHT / 2;

/**
 * One system as a line (S14-35 in planning/sprint-14.md): the planets on a logarithmic scale from
 * 0.01 to 100 AU, the same for every row, sized by radius and coloured by surface (S15-39; by
 * kind where there is none), over the belts as
 * bands, with a tick at the water line. Sprint 16b (S16b-29) adds the star at the left edge, larger
 * once it has left the main sequence; hollow rings where a red giant swallowed a planet; a bar
 * through a planet with bright rings (S16b-51); bands shaded by the belt's mass; and an arrow at the
 * right edge towards a companion star, whose type and distance are in the next column (S16b-52). Its
 * text alternative says the same in words.
 */
export function SystemDiagram({ row }: { row: SystemRow }) {
  const { planets, belts, swallowed } = row.diagram;
  const { companion } = row;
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
          opacity={beltOpacity(b.mass === null ? null : b.mass / KG_PER_EARTH_MASS)}
        />
      ))}
      <line className={styles['waterLine']} x1={water} x2={water} y1={1} y2={HEIGHT - 1} />
      <circle
        className={styles['star']}
        data-phase={row.starPhase}
        cx={0}
        cy={MIDDLE}
        r={STAR_RADIUS[row.starPhase]}
      />
      {swallowed.map((a, k) => (
        <circle
          key={`lost-${k}`}
          className={styles['swallowed']}
          cx={`${diagramX(a)}%`}
          cy={MIDDLE}
          r={3}
        />
      ))}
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
      {planets.map((p, k) =>
        p.rings === 'bright' ? (
          // An SVG of its own at the planet, since a percentage can't be offset by px.
          <svg key={`rings-${k}`} x={`${diagramX(p.a)}%`} y={MIDDLE} overflow="visible">
            <path className={styles['rings']} d={ringBar(dotRadius(p.radius))} />
          </svg>
        ) : null,
      )}
      {companion && (
        <svg x="100%" y={MIDDLE} overflow="visible">
          <path className={styles['companionArrow']} d="M-6 -4l6 4l-6 4z" />
        </svg>
      )}
    </svg>
  );
}

/** Rings as a tilted bar through a planet's dot of radius `r` px, around its centre. */
const ringBar = (r: number) => {
  const x = r + 3;
  return `M${-x} 2L${x} -2`;
};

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
  'arid',
  'continental',
  'ocean',
  'icy',
  'cratered-ice',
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
      <li>
        <svg width={8} height={16} aria-hidden="true">
          <circle className={styles['star']} data-phase="red-giant" cx={0} cy={8} r={7} />
        </svg>
        evolved star
      </li>
      <li>
        <svg width={10} height={12} aria-hidden="true">
          <circle className={styles['swallowed']} cx={5} cy={6} r={3} />
        </svg>
        swallowed planet
      </li>
      <li>
        <svg width={16} height={12} aria-hidden="true">
          <circle className={styles['planet']} data-look="gas-giant" cx={8} cy={6} r={4} />
          <path className={styles['rings']} d={ringBar(4)} transform="translate(8 6)" />
        </svg>
        bright rings
      </li>
      <li>
        <svg width={6} height={12} aria-hidden="true">
          <path className={styles['companionArrow']} d="M0 3l5 3l-5 3z" />
        </svg>
        companion star
      </li>
    </ul>
  );
}
