import { useEffect, useMemo, useRef, type FormEvent, type KeyboardEvent } from 'react';
import {
  RAW_MATERIAL_IDS,
  rawMaterials,
  type RawMaterialId,
} from '../../../foundation/content/materials';
import { SHORTLIST } from '../../../foundation/content/shortlist';
import { MAX_RANGE_COUNT, seedRangeProblem } from '../../../generation/systems/stats';
import {
  CRATERING_LEVELS,
  ONGOING_PROCESSES,
  WORLD_TRAITS,
  type CrateringLevel,
  type OngoingProcess,
  type WorldTrait,
} from '../../../model/system/body';
import {
  filtering,
  MIGRATIONS,
  rangeOf,
  STAR_TYPES,
  useSystemBrowser,
  visibleRows,
  type BrowserFilters,
} from '../../store/systemBrowser';
import { randomSeed } from '../menu/saveText';
import { showStarsText } from '../panels/starText';
import { MATERIAL_SHORT } from '../panels/depositText';
import { CRATERING_NAME, ONGOING_NAME, TRAIT_NAME } from '../panels/worldText';
import styles from './SystemBrowser.module.css';
import { SystemDetail } from './SystemDetail';
import { DiagramLegend } from './SystemDiagram';
import { MaterialsLegend, SystemTable } from './SystemTable';
import { countText, MIGRATION_NAME, MIGRATION_NOTE } from './systemText';

/**
 * The game menu's System browser page (S14-28 to S14-37 in planning/sprint-14.md): makes a range
 * of seeds in the job worker, lists them in a table with a diagram each, to sort and filter, and
 * shows the selected one in full. Its state is in `store/systemBrowser.ts`, so it is as it was
 * when the page is opened again. For everyone for now (decision 632).
 */
export function SystemBrowser() {
  const rows = useSystemBrowser((s) => s.rows);
  const filters = useSystemBrowser((s) => s.filters);
  const sort = useSystemBrowser((s) => s.sort);
  const selected = useSystemBrowser((s) => s.selected);
  const visible = useMemo(
    () => (rows === null ? [] : visibleRows(rows, filters, sort)),
    [rows, filters, sort],
  );

  return (
    <section className={styles['browser']} aria-label="System browser">
      <RangeFormRow />
      {rows === null ? (
        <p className={styles['empty']}>
          Each seed makes one star system, always the same one. Choose how many to make, then
          compare them here and open one on the map. Shortlist makes some picked for their
          interesting features.
        </p>
      ) : (
        <>
          <Filters shown={visible.length} all={rows.length} />
          <div className={styles['main']} data-selected={selected !== null}>
            <div className={styles['list']}>
              {visible.length > 0 ? (
                <SystemTable rows={visible} />
              ) : (
                <p className={styles['empty']}>
                  None of the {rows.length} systems passes the filters.
                </p>
              )}
              <DiagramLegend />
              <MaterialsLegend />
            </div>
            {selected !== null ? (
              <SystemDetail seed={selected} />
            ) : (
              <p className={styles['noDetail']}>Select a system to see it in full.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** The range of seeds and the job that makes them, with its progress and Cancel (S14-29, S14-30). */
function RangeFormRow() {
  const form = useSystemBrowser((s) => s.form);
  const progress = useSystemBrowser((s) => s.progress);
  const error = useSystemBrowser((s) => s.error);
  const { setForm, generate, loadShortlist, cancel } = useSystemBrowser.getState();
  const problem = seedRangeProblem(rangeOf(form));
  const running = progress !== null;
  const busy = running ? 'The systems are being made' : undefined;
  const reason = problem ?? busy;
  /** The button that started the last job. */
  const starter = useRef<HTMLButtonElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);

  // Cancel goes away with the job; if it had the focus, the button that started the job gets it.
  useEffect(() => {
    if (!running && document.activeElement === document.body) starter.current?.focus();
  }, [running]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (reason !== undefined) return;
    starter.current = submitButton.current;
    generate();
  };

  return (
    <form className={styles['range']} aria-label="Range of seeds" onSubmit={submit}>
      <label>
        Seeds start with
        <input
          type="text"
          className={styles['prefix']}
          value={form.prefix}
          spellCheck={false}
          title="“Tavira” from 1 gives Tavira1, Tavira2…"
          aria-invalid={problem !== null}
          onChange={(e) => setForm({ prefix: e.target.value })}
        />
      </label>
      <button
        type="button"
        className={styles['button']}
        title="A random start"
        aria-label="Random start"
        onClick={() => setForm({ prefix: `${randomSeed(Math.random)}-` })}
      >
        🎲
      </button>
      <label>
        From number
        <input
          type="text"
          inputMode="numeric"
          className={styles['number']}
          value={form.from}
          aria-invalid={problem !== null}
          onChange={(e) => setForm({ from: e.target.value })}
        />
      </label>
      <label>
        How many
        <input
          type="text"
          inputMode="numeric"
          className={styles['number']}
          value={form.count}
          title={`At most ${MAX_RANGE_COUNT}`}
          aria-invalid={problem !== null}
          onChange={(e) => setForm({ count: e.target.value })}
        />
      </label>
      {/* Not `disabled` while the job runs: that would drop the focus. */}
      <button
        ref={submitButton}
        type="submit"
        className={styles['button']}
        data-primary="true"
        aria-disabled={reason !== undefined}
        title={reason}
      >
        Make systems
      </button>
      <button
        type="button"
        className={styles['button']}
        aria-disabled={running}
        title={busy ?? `${SHORTLIST.length} systems picked by hand, each with a line saying why`}
        onClick={(e) => {
          if (running) return;
          starter.current = e.currentTarget;
          loadShortlist();
        }}
      >
        Shortlist
      </button>
      {progress && (
        <span className={styles['progress']}>
          <progress aria-label="Making systems" value={progress.done} max={progress.total} />
          <span className={styles['progressText']}>{countText(progress.done, progress.total)}</span>
          <button type="button" className={styles['button']} onClick={cancel}>
            Cancel
          </button>
        </span>
      )}
      {(problem ?? error) !== null && (
        <p className={styles['error']} role="alert">
          {problem ?? error}
        </p>
      )}
    </form>
  );
}

const MINIMUMS = [
  ['minPlanets', 'Planets'],
  ['minGiants', 'Giants'],
  ['minMoons', 'Moons'],
] as const satisfies readonly (readonly [keyof BrowserFilters, string])[];

/**
 * S15-39: what a system must have today; S16-29: or ever had; S16b-29: its stars and rings; sprint
 * 16c: a body with something going on now.
 */
const CHECKS = [
  ['ocean', 'Has a surface ocean'],
  ['smallSeas', 'Has small seas'],
  ['hycean', 'Has a Hycean world'],
  ['life', 'Has life'],
  [
    'complexLife',
    'Complex life',
    'A planet or large moon with complex or sentient life on the surface today',
  ],
  [
    'sentientLife',
    'Sentient life',
    'A planet or large moon with sentient life on the surface today',
  ],
  ['lifeEver', 'Life ever'],
  ['binary', 'Binary', 'A second star, far out'],
  ['evolved', 'Evolved star', 'A star past its prime: a subgiant or a red giant'],
  ['brightRings', 'Bright rings', "A planet with bright rings, like Saturn's"],
  [
    'ongoing',
    'Something going on now',
    'A planet or large moon losing its ice, water or hydrogen, with methane rising, under heavy bombardment, frozen over, overturning, erupting or with its oxygen fading, today',
  ],
] as const satisfies readonly (readonly [keyof BrowserFilters, string, string?])[];

const without = <T,>(list: readonly T[], x: T) => list.filter((y) => y !== x);
const toggled = <T,>(hidden: readonly T[], x: T) =>
  hidden.includes(x) ? without(hidden, x) : [...hidden, x];

/** The materials that come rich (S16-29): a bulk one never does. */
const GRADED = RAW_MATERIAL_IDS.filter((id) => rawMaterials[id].graded);

/** A material, or any (S16-29). */
function MaterialPicker({
  label,
  title,
  value,
  options,
  onChange,
}: {
  label: string;
  title: string;
  value: RawMaterialId | null;
  options: readonly RawMaterialId[];
  onChange: (id: RawMaterialId | null) => void;
}) {
  return (
    <label title={title}>
      {label}
      <select
        className={styles['picker']}
        aria-label={label}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? null : (e.target.value as RawMaterialId))}
      >
        <option value="">any</option>
        {options.map((id) => (
          <option key={id} value={id}>
            {MATERIAL_SHORT[id]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Sprint 16c: a trait some planet or large moon must have, or any. */
function TraitPicker({
  value,
  onChange,
}: {
  value: WorldTrait | null;
  onChange: (trait: WorldTrait | null) => void;
}) {
  return (
    <label title="Only systems with a planet or large moon with this trait">
      Has a body with
      <select
        className={styles['picker']}
        aria-label="Has a body with"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? null : (e.target.value as WorldTrait))}
      >
        <option value="">any trait</option>
        {WORLD_TRAITS.map((t) => (
          <option key={t} value={t}>
            {TRAIT_NAME[t]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** What must be going on today on some planet or large moon, or anything (S16c-23, S16c-24). */
function ProcessPicker({
  value,
  onChange,
}: {
  value: OngoingProcess | null;
  onChange: (process: OngoingProcess | null) => void;
}) {
  return (
    <label title="Only systems with a planet or large moon where this is going on today">
      Going on now
      <select
        className={styles['picker']}
        aria-label="Going on now"
        value={value ?? ''}
        onChange={(e) =>
          onChange(e.target.value === '' ? null : (e.target.value as OngoingProcess))
        }
      >
        <option value="">any or nothing</option>
        {ONGOING_PROCESSES.map((p) => (
          <option key={p} value={p}>
            {ONGOING_NAME[p]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** S16c-37: how cratered some planet or large moon must be, or any. */
function CrateringPicker({
  value,
  onChange,
}: {
  value: CrateringLevel | null;
  onChange: (level: CrateringLevel | null) => void;
}) {
  return (
    <label title="Only systems with a planet or large moon this cratered">
      Has a surface
      <select
        className={styles['picker']}
        aria-label="Has a surface"
        value={value ?? ''}
        onChange={(e) =>
          onChange(e.target.value === '' ? null : (e.target.value as CrateringLevel))
        }
      >
        <option value="">any</option>
        {CRATERING_LEVELS.map((l) => (
          <option key={l} value={l}>
            {CRATERING_NAME[l]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** S14-33: which systems the table lists, and how many of them that is. */
function Filters({ shown, all }: { shown: number; all: number }) {
  const f = useSystemBrowser((s) => s.filters);
  const { setFilters, resetFilters } = useSystemBrowser.getState();
  const onSearchKey = (e: KeyboardEvent) => {
    // Esc empties the search before it leaves the page.
    if (e.key !== 'Escape' || f.search === '') return;
    e.preventDefault();
    e.stopPropagation();
    setFilters({ search: '' });
  };
  return (
    <div className={styles['filters']} role="group" aria-label="Filters">
      <input
        type="search"
        aria-label="Search"
        placeholder="Seed or star"
        className={styles['search']}
        value={f.search}
        onChange={(e) => setFilters({ search: e.target.value })}
        onKeyDown={onSearchKey}
      />
      <span role="group" aria-label="Star types" className={styles['chips']}>
        {STAR_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            title={showStarsText(type)}
            aria-pressed={!f.hiddenStarTypes.includes(type)}
            onClick={() => setFilters({ hiddenStarTypes: toggled(f.hiddenStarTypes, type) })}
          >
            {type}
          </button>
        ))}
      </span>
      <span role="group" aria-label="Migration" className={styles['chips']}>
        {MIGRATIONS.map((kind) => (
          <button
            key={kind}
            type="button"
            title={`${MIGRATION_NOTE[kind]}`}
            aria-pressed={!f.hiddenMigrations.includes(kind)}
            onClick={() => setFilters({ hiddenMigrations: toggled(f.hiddenMigrations, kind) })}
          >
            {kind === 'none' ? 'No migration' : MIGRATION_NAME[kind]}
          </button>
        ))}
      </span>
      {MINIMUMS.map(([key, label]) => (
        <label key={key}>
          {label} ≥
          <input
            type="number"
            min={0}
            className={styles['minimum']}
            aria-label={`At least this many ${label.toLowerCase()}`}
            placeholder="0"
            value={f[key] === 0 ? '' : f[key]}
            onChange={(e) =>
              setFilters({ [key]: Math.max(Math.floor(Number(e.target.value)) || 0, 0) })
            }
          />
        </label>
      ))}
      <label>
        <input
          type="checkbox"
          checked={f.impactMoon}
          onChange={(e) => setFilters({ impactMoon: e.target.checked })}
        />
        Impact moon
      </label>
      <label>
        <input
          type="checkbox"
          checked={f.temperate}
          onChange={(e) => setFilters({ temperate: e.target.checked })}
        />
        Temperate planet
      </label>
      {CHECKS.map(([key, label, title]) => (
        <label key={key} title={title}>
          <input
            type="checkbox"
            checked={f[key]}
            onChange={(e) => setFilters({ [key]: e.target.checked })}
          />
          {label}
        </label>
      ))}
      <MaterialPicker
        label="Has rich"
        title="Only systems with a rich deposit of this material somewhere"
        value={f.hasRich}
        options={GRADED}
        onChange={(hasRich) => setFilters({ hasRich })}
      />
      <MaterialPicker
        label="Lacks"
        title="Only systems with no deposit of this material anywhere"
        value={f.lacks}
        options={RAW_MATERIAL_IDS}
        onChange={(lacks) => setFilters({ lacks })}
      />
      <TraitPicker value={f.hasTrait} onChange={(hasTrait) => setFilters({ hasTrait })} />
      <ProcessPicker value={f.process} onChange={(process) => setFilters({ process })} />
      <CrateringPicker value={f.cratering} onChange={(cratering) => setFilters({ cratering })} />
      {filtering(f) && (
        <button type="button" className={styles['reset']} onClick={resetFilters}>
          Reset
        </button>
      )}
      <span className={styles['count']} role="status">
        {countText(shown, all)}
      </span>
    </div>
  );
}
