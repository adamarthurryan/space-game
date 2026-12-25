import { useEffect, useMemo, useRef, useState } from 'react';
import { J2000_JD } from '../../../foundation/math/time';
import { generatedParams } from '../../../generation/scenarios/scenario';
import { generateSystem } from '../../../generation/systems/generate';
import type { GeneratedSystem, MoonFacts, PlanetFacts } from '../../../generation/systems/types';
import { hasUnsavedChanges, useSaves } from '../../store/saves';
import { useView } from '../../store/useView';
import { withUnits } from '../layout/Readout';
import { bodyDetails } from '../panels/bodyDetails';
import { Rows } from '../panels/Rows';
import { useFormat } from '../useFormat';
import styles from './SystemBrowser.module.css';
import {
  beltText,
  KIND_NAME,
  largestSmallBodies,
  makeUpText,
  MIGRATION_NOTE,
  moonLetter,
  moonOrbitText,
  ORIGIN_NAME,
  planetText,
  smallBodyCounts,
  smallBodyText,
  starRows,
} from './systemText';

/**
 * One system in full (S14-36 in planning/sprint-14.md): the star, each planet with its moons and
 * where they came from, the belts and the largest small bodies. The rows are small, so the system
 * is generated again here from its seed. **Open on the map** starts a new game in it (S14-37).
 */
export function SystemDetail({ seed }: { seed: string }) {
  // As in `rowOf`, the epoch only dates the positions, which aren't shown.
  const generated = useMemo(() => generateSystem({ seed, epochJd: J2000_JD }), [seed]);
  const { summary } = generated;
  const f = useFormat();
  const pane = useRef<HTMLElement>(null);
  useEffect(() => {
    if (pane.current) pane.current.scrollTop = 0;
  }, [seed]);

  const largest = largestSmallBodies(summary);
  return (
    <section ref={pane} className={styles['detail']} aria-label={`System ${summary.name}`}>
      <h4 className={styles['name']}>{summary.name}</h4>
      <p className={styles['seedLine']}>
        Seed <span className={styles['seed']}>{seed}</span>
      </p>
      <Actions key={seed} seed={seed} />
      <Rows rows={starRows(summary)} label="Star" />
      <p className={styles['note']}>{MIGRATION_NOTE[summary.migration]}.</p>

      <h5 className={styles['subtitle']}>Planets ({summary.planets.length})</h5>
      <ul className={styles['planets']} aria-label="Planets">
        {summary.planets.map((p) => (
          <Planet
            key={p.id}
            planet={p}
            moons={summary.moons.filter((m) => m.planetId === p.id)}
            system={generated.system}
          />
        ))}
      </ul>

      <h5 className={styles['subtitle']}>Belts and small bodies</h5>
      <ul className={styles['bodies']} aria-label="Belts">
        {summary.belts.length === 0 && <li>No belts</li>}
        {summary.belts.map((b) => (
          <li key={b.group}>{withUnits(beltText(b))}</li>
        ))}
        <li>{smallBodyCounts(summary)}</li>
      </ul>
      {largest.length > 0 && (
        <>
          <p className={styles['note']}>The largest:</p>
          <ul className={styles['bodies']} aria-label="Largest small bodies">
            {largest.map((b) => (
              <li key={b.id}>
                <span>
                  {b.name}, radius {withUnits(f.distance(b.radius))}
                </span>
                <span className={styles['facts']}>
                  {smallBodyText(b)} · {makeUpText(b.mass)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Planet({
  planet,
  moons,
  system,
}: {
  planet: PlanetFacts;
  moons: readonly MoonFacts[];
  system: GeneratedSystem['system'];
}) {
  const f = useFormat();
  return (
    <li>
      <span className={styles['planetHead']}>
        <span className={styles['dot']} data-kind={planet.kind} aria-hidden="true" />
        <strong>{planet.name}</strong>
        <span className={styles['kind']}>
          {KIND_NAME[planet.kind]}
          {planet.locked && ', locked to the star'}
        </span>
      </span>
      <span className={styles['facts']}>{planetText(planet)}</span>
      {moons.length > 0 && (
        <ul className={styles['moons']} aria-label={`Moons of ${planet.name}`}>
          {moons.map((m) => {
            const orbit = bodyDetails(system, m.id, 0).orbit;
            return (
              <li key={m.id}>
                <span>
                  <strong>{moonLetter(m)}</strong> {ORIGIN_NAME[m.origin]}, radius{' '}
                  {withUnits(f.distance(m.radius))}
                </span>
                <span className={styles['facts']}>
                  {moonOrbitText(m, orbit?.e ?? 0, orbit?.withSpin === false)}
                </span>
                <span className={styles['facts']}>{makeUpText(m.mass)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

/** Open on the map, asking first when the world has unsaved changes, and Copy seed (S14-37). */
function Actions({ seed }: { seed: string }) {
  const [asking, setAsking] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  // Refusing the question gives the focus back to the button that asked it.
  const refused = useRef(false);
  useEffect(() => {
    if (asking || !refused.current) return;
    refused.current = false;
    openButton.current?.focus();
  }, [asking]);

  const open = async () => {
    // A failure is a toast over the menu, which then stays open.
    const r = await useSaves.getState().newGame(generatedParams(seed));
    if (r.ok) useView.getState().closeMenu();
  };
  const refuse = () => {
    refused.current = true;
    setAsking(false);
  };
  const copy = async () => {
    const { notify } = useSaves.getState();
    try {
      await navigator.clipboard.writeText(seed);
      notify(`Copied the seed “${seed}”`);
    } catch {
      notify("Couldn't copy the seed. Select it above and copy it", true);
    }
  };

  if (asking) {
    return (
      <div
        className={styles['actions']}
        role="group"
        aria-label="Confirm new game"
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          // Esc answers the question before it leaves the page.
          e.preventDefault();
          e.stopPropagation();
          refuse();
        }}
      >
        <span className={styles['warn']}>Unsaved changes will be lost.</span>
        <button type="button" className={styles['button']} onClick={() => void open()}>
          Open
        </button>
        <button type="button" className={styles['button']} autoFocus onClick={refuse}>
          Cancel
        </button>
      </div>
    );
  }
  return (
    <div className={styles['actions']}>
      <button
        ref={openButton}
        type="button"
        className={styles['button']}
        data-primary="true"
        title="Start a new game in this system"
        onClick={() => (hasUnsavedChanges() ? setAsking(true) : void open())}
      >
        Open on the map
      </button>
      <button type="button" className={styles['button']} onClick={() => void copy()}>
        Copy seed
      </button>
    </div>
  );
}
