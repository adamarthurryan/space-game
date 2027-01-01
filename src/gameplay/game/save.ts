/**
 * The save format (decisions S10-6 to S10-10 in planning/archive/sprint-10.md): what a saved game holds,
 * how it is checked and turned back into a world, the JSON encoding of export and import, and the
 * shape walk the schema test compares with `save.schema.json`.
 *
 * Pure: the browser storage is `store/`'s (S10-13). A save holds the whole true world without
 * `derived`, the bodies included, so nothing is regenerated on load; `derived` is rebuilt.
 */

import type { ScenarioParams } from '../../generation/scenarios/scenario';
import { emptyDerived } from '../../model/sim/events';
import { rebuildDerived, type World } from '../../model/sim/world';
import { migrateFrom8, MIGRATED_VERSIONS } from './migrate';

/**
 * Bumped by hand whenever the saved shape changes (S10-7); `save.schema.test.ts` checks it. Not
 * for generator changes, which `GENERATOR_VERSION` in the generated params records (S15-5 in
 * planning/sprint-15.md, decision 636). 4: bodies' `world` and the params' `generator`. 5: bodies'
 * `deposits` (S16-9 in planning/sprint-16.md, decision 645). 6: rings, belts, a star's phase,
 * non-root stars (S16b-3 in planning/sprint-16b.md, decision 654). 7: worlds' traits, surface age
 * and processes going on today, `cratered-ice` (S16c-4, S16c-18 to S16c-20 in
 * planning/sprint-16c.md), and the air's gases by partial pressure (`atmosphere.gases`, its step
 * 8b; 7 was not yet released), and the system's `background` (its step 16e). 8: what a world's
 * surface is made from: its seed, water, dried seas, cap edge, dated basins and lava cover (S16d-10
 * to S16d-15 in planning/sprint-16d.md). 9: worlds' magnetic field, their oceans' salt and whether they
 * were once molten (S16e-8 in planning/sprint-16e.md); saves of 8 are brought over (`migrate.ts`).
 */
export const SAVE_VERSION = 9;

/** Whether a save of this version may load: this one's, or one with a migration. */
export const canLoad = (version: number): boolean =>
  version === SAVE_VERSION || MIGRATED_VERSIONS.includes(version);

/** The world as saved: everything but `derived` (S10-6). */
export type SavedWorld = Omit<World, 'derived'>;

/** The keys of a saved world, in `World`'s order. */
export const SAVED_WORLD_KEYS = [
  'system',
  'clock',
  'ships',
  'nextShipSeq',
  'nextNodeSeq',
  'fleets',
  'nextFleetSeq',
  'alarms',
  'nextAlarmSeq',
  'notifications',
  'nextNotificationSeq',
] as const satisfies readonly (keyof SavedWorld)[];

// Fails to compile if a key of SavedWorld is missing from SAVED_WORLD_KEYS.
const allKeysListed: Exclude<keyof SavedWorld, (typeof SAVED_WORLD_KEYS)[number]> extends never
  ? true
  : false = true;
void allKeysListed;

/** The keys of a save file. */
export const SAVE_FILE_KEYS = ['version', 'seed', 'scenarioParams', 'world', 'view'] as const;

// ---- The view hint (S10-9) --------------------------------------------------------------------
// Plain data mirroring store/useView.ts's types, which game/ can't import; store/ converts.

/** A body or a ship the camera centres on. */
export type ViewFocus = { kind: 'body'; id: string } | { kind: 'ship'; id: string };
/** A selected map object or fleet. */
export type ViewSelection =
  ViewFocus | { kind: 'node'; shipId: string; id: string } | { kind: 'fleet'; id: string };
/** The reference frame. */
export type ViewFrame = { kind: 'body'; id: string } | { kind: 'ship-parent'; shipId: string };
/** Whose events the timeline shows. */
export type ViewShown =
  { kind: 'active' } | { kind: 'selection' } | { kind: 'fleet'; id: string } | { kind: 'all' };

/** What a load restores of the view, skipping any ID that no longer resolves (S10-9). */
export interface ViewHint {
  activeShipId: string | null;
  selected: ViewSelection | null;
  focus: ViewFocus | null;
  frame: ViewFrame;
  shown: ViewShown;
  leftTab: 'system' | 'fleets';
  camera: { yaw: number; pitch: number; distance: number } | null;
}

// ---- The file (S10-6) -------------------------------------------------------------------------

export interface SaveFile {
  version: number;
  seed: number;
  scenarioParams: ScenarioParams;
  world: SavedWorld;
  view: ViewHint | null;
}

/** A deep copy of the world without `derived`, with its scenario and the view hint (S10-6). */
export function toSave(
  world: World,
  scenario: { seed: number; params: ScenarioParams },
  view: ViewHint | null,
): SaveFile {
  const saved: Partial<Record<keyof SavedWorld, unknown>> = {};
  for (const k of SAVED_WORLD_KEYS) saved[k] = world[k];
  return {
    version: SAVE_VERSION,
    seed: scenario.seed,
    scenarioParams: structuredClone(scenario.params),
    world: structuredClone(saved) as SavedWorld,
    view: view === null ? null : structuredClone(view),
  };
}

/** The scenario kinds a save may hold (S10-6; 'generated', S13-26 in planning/sprint-13.md). */
const SCENARIO_KINDS: readonly ScenarioParams['kind'][] = ['sandbox', 'stress', 'generated'];

export type LoadResult =
  | { ok: true; world: World; seed: number; scenarioParams: ScenarioParams; view: ViewHint | null }
  | { ok: false; reason: string };

const isPlainObject = (v: unknown): v is Record<string, unknown> => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const proto: unknown = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
};

/** The refusal for a save of another version (S10-7). */
export function versionRefusal(saved: number): string {
  const which = saved < SAVE_VERSION ? 'an older' : 'a newer';
  return `Saved by ${which} version of the game (save v${saved}, game v${SAVE_VERSION}): it can't be loaded`;
}

/** Why the keys of `o` aren't exactly `keys`, or null. */
function keysRefusal(
  o: Record<string, unknown>,
  keys: readonly string[],
  what: string,
): string | null {
  const missing = keys.filter((k) => !(k in o));
  if (missing.length > 0) return `Not a valid save: ${what} has no ${missing.join(', ')}`;
  const extra = Object.keys(o).filter((k) => !keys.includes(k));
  if (extra.length > 0) return `Not a valid save: ${what} has unknown keys ${extra.join(', ')}`;
  return null;
}

const notValid = (e: unknown): string =>
  `Not a valid save: ${e instanceof Error ? e.message : String(e)}`;

/**
 * Brings a save of version 8 up to date (`migrate.ts`, S16e-8), then checks the version and the top-level keys, deep-copies the world, attaches an empty `derived`
 * and rebuilds it (S10-8). On any failure it returns the reason; nothing it was given is changed
 * either way, and no world outside it is touched.
 */
export function fromSave(file: unknown): LoadResult {
  if (!isPlainObject(file)) return { ok: false, reason: 'Not a valid save: not an object' };
  const { version } = file;
  if (typeof version !== 'number') return { ok: false, reason: 'Not a valid save: no version' };
  if (version === 8) {
    try {
      const migrated = migrateFrom8(file);
      if (typeof migrated === 'string') return { ok: false, reason: migrated };
      return fromSave(migrated);
    } catch (e) {
      return { ok: false, reason: notValid(e) };
    }
  }
  if (version !== SAVE_VERSION) return { ok: false, reason: versionRefusal(version) };
  const top = keysRefusal(file, SAVE_FILE_KEYS, 'the file');
  if (top) return { ok: false, reason: top };
  const { seed, scenarioParams, world, view } = file;
  if (typeof seed !== 'number') return { ok: false, reason: 'Not a valid save: bad seed' };
  if (!isPlainObject(scenarioParams) || !SCENARIO_KINDS.includes(scenarioParams['kind'] as never)) {
    return { ok: false, reason: 'Not a valid save: bad scenario' };
  }
  if (scenarioParams['kind'] === 'generated' && typeof scenarioParams['generator'] !== 'number') {
    return { ok: false, reason: 'Not a valid save: bad scenario' };
  }
  if (!isPlainObject(world)) return { ok: false, reason: 'Not a valid save: no world' };
  const keys = keysRefusal(world, SAVED_WORLD_KEYS, 'the world');
  if (keys) return { ok: false, reason: keys };
  if (view !== null && !isPlainObject(view)) {
    return { ok: false, reason: 'Not a valid save: bad view' };
  }
  try {
    const copy = structuredClone(world) as unknown as World;
    copy.derived = emptyDerived();
    rebuildDerived(copy);
    return {
      ok: true,
      world: copy,
      seed,
      scenarioParams: structuredClone(scenarioParams) as ScenarioParams,
      view: view === null ? null : (structuredClone(view) as unknown as ViewHint),
    };
  } catch (e) {
    return { ok: false, reason: notValid(e) };
  }
}

// ---- JSON (S10-8) -----------------------------------------------------------------------------

/** The tag key for numbers JSON loses. */
const NUM_TAG = '$n';

/** The tag of a number JSON can't hold exactly, or null. */
function numberTag(n: number): string | null {
  if (Object.is(n, -0)) return '-0';
  if (n === Infinity) return 'Infinity';
  if (n === -Infinity) return '-Infinity';
  if (Number.isNaN(n)) return 'NaN';
  return null;
}

const TAGGED: Record<string, number> = {
  '-0': -0,
  Infinity: Infinity,
  '-Infinity': -Infinity,
  NaN: NaN,
};

/**
 * JSON with −0, ±Infinity and NaN tagged as `{"$n":"-0"}` and so on (S10-8), so a decoded file
 * is bitwise the same. Throws if an object of the file has a `$n` key of its own.
 */
export function encodeSaveJson(file: SaveFile): string {
  return JSON.stringify(file, (_key: string, value: unknown) => {
    if (typeof value === 'number') {
      const tag = numberTag(value);
      return tag === null ? value : { [NUM_TAG]: tag };
    }
    if (isPlainObject(value) && NUM_TAG in value) {
      throw new Error(`A saved object has a "${NUM_TAG}" key`);
    }
    return value;
  });
}

/** Parses an exported save, reviving the tagged numbers. Throws on text that isn't JSON. */
export function decodeSaveJson(text: string): unknown {
  return JSON.parse(text, (_key: string, value: unknown) => {
    if (isPlainObject(value)) {
      const keys = Object.keys(value);
      const tag = value[NUM_TAG];
      if (keys.length === 1 && typeof tag === 'string' && tag in TAGGED) return TAGGED[tag];
    }
    return value;
  });
}

// ---- The shape walk (S10-7) -------------------------------------------------------------------

/**
 * A shape description, as JSON: a leaf kind or kinds (`"number"`, `"string | null"`), `{ "array":
 * shape }` (merged over the elements; `"never"` when every array seen was empty), `{ "record":
 * shape }` (a record keyed by ID, merged over its values), `{ "object": { key: shape } }` (a key
 * that some objects lack is written `key?`), or `{ "anyOf": [...] }` when a value takes several of
 * these forms.
 */
export type ShapeNode =
  | string
  | { array: ShapeNode }
  | { record: ShapeNode }
  | { object: Record<string, ShapeNode> }
  | { anyOf: ShapeNode[] };

/**
 * Property names whose values are records keyed by an ID (ships, fleets, alarms, bodies, an
 * alarm's fired times by ship, propellant by resource, a running burn's ignition stock and
 * mixture by resource, and a world's air by gas): their entries collapse to one shape.
 */
export const RECORD_KEYS: ReadonlySet<string> = new Set([
  'ships',
  'fleets',
  'alarms',
  'bodies',
  'fired',
  'propellant',
  'propellant0',
  'mixture',
  'gases',
]);

type Leaf = 'number' | 'string' | 'boolean' | 'null';

interface Acc {
  leaves: Set<Leaf>;
  /** Elements merged; `of` is null when every array seen was empty. */
  array: { of: Acc | null } | null;
  record: { of: Acc | null } | null;
  object: { count: number; keys: Map<string, { n: number; acc: Acc }> } | null;
}

const newAcc = (): Acc => ({ leaves: new Set(), array: null, record: null, object: null });

function walk(acc: Acc, value: unknown, path: string, key: string): void {
  if (value === null) {
    acc.leaves.add('null');
    return;
  }
  switch (typeof value) {
    case 'number':
      if (Number.isNaN(value)) throw new Error(`Not plain data at ${path}: NaN`);
      acc.leaves.add('number');
      return;
    case 'string':
      acc.leaves.add('string');
      return;
    case 'boolean':
      acc.leaves.add('boolean');
      return;
    case 'object':
      break;
    default:
      throw new Error(`Not plain data at ${path}: ${typeof value}`);
  }
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw new Error(`Not plain data at ${path}: an array subclass`);
    }
    const arr = (acc.array ??= { of: null });
    value.forEach((v: unknown, i) => {
      arr.of ??= newAcc();
      walk(arr.of, v, `${path}[${i}]`, key);
    });
    return;
  }
  if (!isPlainObject(value)) {
    const name = (value as { constructor?: { name?: string } }).constructor?.name ?? 'object';
    throw new Error(`Not plain data at ${path}: a ${name}`);
  }
  if (RECORD_KEYS.has(key)) {
    const rec = (acc.record ??= { of: null });
    for (const [k, v] of Object.entries(value)) {
      rec.of ??= newAcc();
      walk(rec.of, v, `${path}.${k}`, '');
    }
    return;
  }
  acc.object ??= { count: 0, keys: new Map() };
  acc.object.count++;
  for (const [k, v] of Object.entries(value)) {
    let entry = acc.object.keys.get(k);
    if (!entry) {
      entry = { n: 0, acc: newAcc() };
      acc.object.keys.set(k, entry);
    }
    entry.n++;
    walk(entry.acc, v, `${path}.${k}`, k);
  }
}

function describe(acc: Acc | null): ShapeNode {
  if (!acc) return 'never';
  const parts: ShapeNode[] = [];
  if (acc.leaves.size > 0) parts.push([...acc.leaves].sort().join(' | '));
  if (acc.array) parts.push({ array: describe(acc.array.of) });
  if (acc.record) parts.push({ record: describe(acc.record.of) });
  if (acc.object) {
    const { count, keys } = acc.object;
    const out: Record<string, ShapeNode> = {};
    for (const k of [...keys.keys()].sort()) {
      const e = keys.get(k)!;
      out[e.n < count ? `${k}?` : k] = describe(e.acc);
    }
    parts.push({ object: out });
  }
  if (parts.length === 0) return 'never';
  return parts.length === 1 ? parts[0]! : { anyOf: parts };
}

/**
 * The shape description of a value (S10-7): keys and value kinds, recursively, with records keyed
 * by ID (`RECORD_KEYS`) collapsed to one entry and array elements merged. Throws if the value
 * isn't plain data: only plain objects, arrays, numbers (finite or infinite, not NaN), strings,
 * booleans and null.
 */
export function saveShape(value: unknown): ShapeNode {
  const acc = newAcc();
  walk(acc, value, '$', '');
  return describe(acc);
}
