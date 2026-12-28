import { useEffect, useMemo, useRef, useState } from 'react';
import { shortlistReason } from '../../../foundation/content/shortlist';
import { J2000_JD } from '../../../foundation/math/time';
import { generatedParams } from '../../../generation/scenarios/scenario';
import { isIcyBelt } from '../../../generation/systems/evolution/belts';
import { generateSystem } from '../../../generation/systems/generate';
import type {
  GeneratedSystem,
  HistoryEntry,
  MoonFacts,
  PlanetFacts,
  RingFacts,
  SystemSummary,
} from '../../../generation/systems/types';
import type { Deposit } from '../../../model/system/body';
import type { NameOf } from '../historyText';
import { hasUnsavedChanges, useSaves } from '../../store/saves';
import { useView } from '../../store/useView';
import { withUnits } from '../layout/Readout';
import { bodyDetails } from '../panels/bodyDetails';
import { DepositList } from '../panels/DepositList';
import {
  bestGrades,
  depositCounts,
  holdsLacks,
  MATERIAL_SHORT,
  materialCount,
} from '../panels/depositText';
import { HistoryList } from '../panels/HistoryList';
import { Rows } from '../panels/Rows';
import { characterKind, characterLine, worldLine } from '../panels/worldText';
import { useFormat } from '../useFormat';
import styles from './SystemBrowser.module.css';
import {
  backgroundLines,
  backgroundText,
  beltLines,
  beltText,
  companionRows,
  evolvedNotes,
  KIND_NAME,
  kozaiText,
  largestSmallBodies,
  lookOf,
  makeUpText,
  MIGRATION_NOTE,
  moonLetter,
  moonOrbitText,
  ORIGIN_NAME,
  planetText,
  ringsText,
  smallBodyCounts,
  smallBodyText,
  starRows,
} from './systemText';

/**
 * One system in full (S14-36 in planning/sprint-14.md): the star, each planet with its moons and
 * where they came from, the belts and the largest small bodies. The rows are small, so the system
 * is generated again here from its seed. **Open on the map** starts a new game in it (S14-37).
 * Each planet and large moon has its present-day surface, air and temperature and its character
 * line (S16c-22), and each body a History expander with the generator's log (S15-39, for everyone,
 * decision 632). What the system
 * holds and lacks heads it, and each planet, moon and large small body lists its deposits, the
 * other small bodies' folded into counts (S16-30). Sprint 16b adds the companion star, what an evolved
 * star did, each planet's rings and each belt's population (S16b-29). After the belts come the
 * asteroids outside them, by group (step 16e of sprint 16c); they are not on the map.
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

  const picked = shortlistReason(seed);
  const largest = largestSmallBodies(summary);
  const companion = companionRows(summary);
  const stretched = kozaiText(summary);
  const { history, system } = generated;
  const nameOf: NameOf = (id) => system.bodies[id]?.name;
  const largestIds = new Set(largest.map((b) => b.id));
  const others = summary.smallBodies.filter((b) => !largestIds.has(b.id));
  return (
    <section ref={pane} className={styles['detail']} aria-label={`System ${summary.name}`}>
      <h4 className={styles['name']}>{summary.name}</h4>
      <p className={styles['seedLine']}>
        Seed <span className={styles['seed']}>{seed}</span>
      </p>
      {picked !== undefined && <p className={styles['picked']}>Shortlisted: {picked}.</p>}
      <Actions key={seed} seed={seed} />
      <Rows rows={starRows(summary)} label="Star" />
      {evolvedNotes(summary).map((note) => (
        <p key={note} className={styles['note']}>
          {note}.
        </p>
      ))}
      <p className={styles['note']}>{MIGRATION_NOTE[summary.migration]}.</p>
      <HistoryExpander name={summary.name} entries={history[system.rootId]} nameOf={nameOf} />
      <Materials summary={summary} />

      {companion && (
        <>
          <h5 className={styles['subtitle']}>Companion star</h5>
          <Rows rows={companion} label="Companion star" />
          {stretched !== null && <p className={styles['note']}>{stretched}.</p>}
        </>
      )}

      <h5 className={styles['subtitle']}>Planets ({summary.planets.length})</h5>
      <ul className={styles['planets']} aria-label="Planets">
        {summary.planets.map((p) => (
          <Planet
            key={p.id}
            planet={p}
            rings={summary.rings.find((r) => r.planetId === p.id)}
            moons={summary.moons.filter((m) => m.planetId === p.id)}
            system={system}
            history={history}
            nameOf={nameOf}
          />
        ))}
      </ul>

      <h5 className={styles['subtitle']}>Belts and small bodies</h5>
      <ul className={styles['bodies']} aria-label="Belts">
        {summary.belts.length === 0 && <li>No belts</li>}
        {summary.belts.map((b) => (
          <li key={b.group}>
            <span>{withUnits(beltText(b, isIcyBelt(b)))}</span>
            {beltLines(b, f.distance).map((text) => (
              <span key={text} className={styles['facts']}>
                {withUnits(text)}
              </span>
            ))}
          </li>
        ))}
        {summary.background.map((g) => (
          <li key={`${g.kind}-${g.planetId ?? ''}`}>
            <span>{withUnits(backgroundText(g, (id) => nameOf(id) ?? id))}</span>
            {backgroundLines(g).map((text) => (
              <span key={text} className={styles['facts']}>
                {withUnits(text)}
              </span>
            ))}
          </li>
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
                <Deposits name={b.name} deposits={b.deposits} />
              </li>
            ))}
          </ul>
        </>
      )}
      <SmallBodyDeposits lists={others.map((b) => b.deposits)} />
    </section>
  );
}

/**
 * What the system holds, at each material's best grade, and lacks, and the body holding the most
 * materials (S16-30).
 */
function Materials({ summary }: { summary: SystemSummary }) {
  const bodies = [...summary.planets, ...summary.moons, ...summary.smallBodies];
  const { holds, lacks } = holdsLacks(bestGrades(bodies.flatMap((b) => b.deposits)));
  // Ties go to the first, planets before moons before small bodies, as `SystemRow.mostOnOneBody`.
  let most: { name: string; count: number } = { name: '', count: 0 };
  for (const b of bodies) {
    const count = materialCount(b.deposits);
    if (count > most.count) most = { name: b.name, count };
  }
  return (
    <dl className={styles['holds']} aria-label="Materials">
      <dt>Holds</dt>
      <dd>{holds}</dd>
      <dt>Lacks</dt>
      <dd>{lacks}</dd>
      {most.count > 0 && (
        <>
          <dt>Most</dt>
          <dd>
            {most.name}, {most.count} materials
          </dd>
        </>
      )}
    </dl>
  );
}

/** A body's deposits, a line each (S16-30), or nothing for none (a giant). */
function Deposits({ name, deposits }: { name: string; deposits: readonly Deposit[] }) {
  if (deposits.length === 0) return null;
  return (
    <div className={styles['deposits']}>
      <DepositList deposits={deposits} label={`Deposits of ${name}`} />
    </div>
  );
}

/**
 * The deposits of the small bodies not listed, folded (S16-30): how many bodies hold each material,
 * and how many of them rich, as listing forty of them would swamp the pane.
 */
function SmallBodyDeposits({ lists }: { lists: readonly (readonly Deposit[])[] }) {
  const counts = depositCounts(lists);
  if (counts.length === 0) return null;
  const bodies = lists.filter((l) => l.length > 0).length;
  return (
    <details className={styles['history']}>
      <summary>Small bodies' deposits</summary>
      <p className={styles['note']}>Of the other {bodies} small bodies, how many hold each:</p>
      <ul className={styles['bodies']} aria-label="Small bodies' deposits">
        {counts.map((c) => (
          <li key={c.material} className={styles['facts']}>
            {MATERIAL_SHORT[c.material]}: {c.bodies}
            {c.rich > 0 && `, ${c.rich} rich`}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** A body's history, closed at first (S15-39): the inspector's lines (`HistoryList`). */
function HistoryExpander({
  name,
  entries,
  nameOf,
}: {
  name: string;
  entries: readonly HistoryEntry[] | undefined;
  nameOf: NameOf;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details className={styles['history']} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>History</summary>
      {/* Drawn only while open: a system has a few hundred entries. */}
      {open && <HistoryList entries={entries ?? []} nameOf={nameOf} label={`History of ${name}`} />}
    </details>
  );
}

function Planet({
  planet,
  rings,
  moons,
  system,
  history,
  nameOf,
}: {
  planet: PlanetFacts;
  rings: RingFacts | undefined;
  moons: readonly MoonFacts[];
  system: GeneratedSystem['system'];
  history: GeneratedSystem['history'];
  nameOf: NameOf;
}) {
  const f = useFormat();
  return (
    <li>
      <span className={styles['planetHead']}>
        <span
          className={styles['dot']}
          data-look={lookOf({ kind: planet.kind, surface: planet.world.surface })}
          aria-hidden="true"
        />
        <strong>{planet.name}</strong>
        <span className={styles['kind']}>
          {KIND_NAME[planet.kind]}
          {planet.locked && ', locked to the star'}
        </span>
      </span>
      <span className={styles['facts']}>{planetText(planet)}</span>
      <span className={styles['facts']}>{withUnits(worldLine(planet.world))}</span>
      <span className={styles['facts']}>
        {characterLine(
          planet.world,
          characterKind(system.bodies[planet.id]!.radius, planet.world, 'planet', planet.kind),
          'planet',
        )}
      </span>
      {rings && <span className={styles['facts']}>{ringsText(rings, planet)}</span>}
      <Deposits name={planet.name} deposits={planet.deposits} />
      <HistoryExpander name={planet.name} entries={history[planet.id]} nameOf={nameOf} />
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
                {m.world && (
                  <>
                    <span className={styles['facts']}>{withUnits(worldLine(m.world))}</span>
                    <span className={styles['facts']}>
                      {characterLine(m.world, characterKind(m.radius, m.world, 'moon'), 'moon')}
                    </span>
                  </>
                )}
                <Deposits name={m.name} deposits={m.deposits} />
                <HistoryExpander name={m.name} entries={history[m.id]} nameOf={nameOf} />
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
