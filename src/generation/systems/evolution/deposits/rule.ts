/**
 * The shape of the deposit rules' tables (S16-11 in planning/sprint-16.md): typed data, one row per
 * row of the deposit rules (planning/notes/deposit-rules.md), as stage 6's rules are (decision 635).
 * Private to `generation/systems/`.
 */

import type { RawMaterialId } from '../../../../foundation/content/materials';
import type { Rng } from '../../../../foundation/math/rng';
import type {
  BodyId,
  Deposit,
  DepositGrade,
  DepositSetting,
  WorldFacts,
} from '../../../../model/system/body';
import type {
  IceLines,
  Ingredient,
  MoonOrigin,
  PlanetKind,
  SmallBodyGroup,
  BodyStateValues,
} from '../../../../model/system/record';
import type { Chemistry } from '../../types';
import type { PastFacts } from './past';

/** Which kind of body a deposit input is (S16-14). */
export type DepositRole = 'planet' | 'moon' | 'small-moon' | 'small-body';

/** What doesn't change about a body, as the deposit rules read it (S16-14). */
export interface DepositFixed {
  /** Earth masses, in all, and by ingredient (a planet's today: a lost envelope is gone). */
  mass: number;
  ingredients: Readonly<Record<Ingredient, number>>;
  /** kg. */
  massKg: number;
  /** km: the solid surface's. */
  radiusKm: number;
  /** km², of the solid surface. */
  areaKm2: number;
  /** Surface gravity, m/s². */
  gravity: number;
  /** Solids at least `ICY_SHARE` water and ices. */
  icy: boolean;
  /** A planet's kind, a moon's origin, a small body's group. */
  kind?: PlanetKind | undefined;
  origin?: MoonOrigin | undefined;
  group?: SmallBodyGroup | undefined;
  /** AU from the star, before migration (a moon's own). */
  formedAt: number;
  /**
   * A moon that took its ices from its planet, or from its planet's disk (S16c-43): where in the
   * star's disk they are found, AU. Read ices by `iceOrigin` (`rules/facts.ts`).
   */
  iceFrom?: number | undefined;
  /** Years after collapse. */
  formedTime: number;
  /** The disk's ice lines, AU, to read `formedAt` against (S16-5). */
  iceLines: Readonly<IceLines>;
  /** Mean surface temperature today, K: the world's for stepped bodies, else the equilibrium. */
  temperature: number;
  /** Axial tilt, rad: stepped bodies only. */
  tilt?: number | undefined;
  /** The star's age: today, years after collapse. */
  age: number;
  /** The comets and asteroids falling where it is, against the Moon's today: stepped bodies only. */
  rain?: number | undefined;
  /** The typical speed of impacts on it, km/s (`hitSpeed`): stepped bodies only. */
  impactSpeed?: number | undefined;
}

/** What a deposit rule reads about one body (S16-14). */
export interface DepositInput {
  id: BodyId;
  role: DepositRole;
  fixed: DepositFixed;
  /** Stepped bodies only (planets and moons above the major-body mass): today's world… */
  world?: WorldFacts;
  /** …and stage 6's last values (each gas's pressure, the water left). */
  values?: Readonly<BodyStateValues>;
  chemistry: Chemistry;
  past: PastFacts;
}

/** A log entry a fact rests on: its event id and date. */
export interface BasisEntry {
  event: string;
  time: number;
}

/**
 * One of several deposits a rule places on one body (S16-18), e.g. one per large crater. Each has
 * its own stream, forked from the rule's by `key`, so one instance's draws don't move another's.
 */
export interface DepositInstance {
  /** Unique within the rule on one body; a stream label (no '/'). */
  key: string;
  /** A crater's width, km, for a deposit in or round it. */
  craterKm?: number;
  /** The log entries this instance rests on, besides the rule's `rests`. */
  basis?: readonly BasisEntry[];
}

/** One deposit rule: a row of the deposit rules' tables (S16-11). */
export interface DepositRule {
  /** Kebab-case and unique: the deposit's `rule`, and its stream's name. */
  id: string;
  material: RawMaterialId;
  /** Which bodies it is tried on. */
  applies: (input: DepositInput) => boolean;
  /**
   * Its condition; a rule whose `when` fails draws nothing (its stream isn't even made). `placed`
   * holds the deposits already placed on this body by the rules named in `reads`, and only those.
   */
  when: (input: DepositInput, placed: readonly Deposit[]) => boolean;
  /**
   * The rules whose deposits on the same body its condition reads ("wherever there is rare-earth
   * ore"). Each must come earlier in the table (`placeDeposits` throws otherwise). Its own stream
   * is unchanged, so only the rules it names can change what it places.
   */
  reads?: readonly string[];
  /**
   * For a rule that places more than one deposit on a body (S16-18): its instances, each made
   * alone (rarity, hidden number, size) from its own stream. Absent: one deposit at most.
   */
  each?: (input: DepositInput) => readonly DepositInstance[];
  /**
   * The median of the deposit's hidden rarity (S16c-35, `drawRarity`): how much of its setting holds
   * it, as a share, or a function of the input (element ratios). It never decides whether there is a
   * deposit: `applies` and `when` alone do. Absent: all of the setting (1), and nothing is drawn.
   */
  rarity?: number | ((input: DepositInput) => number);
  /** The grade it places; a rich rule with a `scale` places lean ore where the body has too little of
   *  the element for a rich one (`concentratedOre`). */
  grade: DepositGrade;
  setting: DepositSetting | ((input: DepositInput) => DepositSetting);
  /**
   * The factor on the hidden number from the body's chemistry (S16-6, S16-12): an element ratio,
   * or the carbon in carbonaceous rock. 1 if absent. The number is clamped to its band after it,
   * or in a rich rule may fall to the lean one.
   */
  scale?: (input: DepositInput, grade: DepositGrade) => number;
  /** Tonnes of ore within reach (S16-13) where all the setting holds it, drawn last; the rarity
   *  then takes its share. */
  tonnes: (input: DepositInput, rng: Rng, instance?: DepositInstance) => number;
  /**
   * A narrower band for the hidden number than the grade's, e.g. phosphate in brine; or a function
   * of the input, e.g. a bulk material's own share of the body (a single value draws nothing).
   */
  band?: readonly [number, number] | ((input: DepositInput) => readonly [number, number]);
  /** The facts of the past it rests on, for its basis (S16-16), or a function of the input. */
  rests: readonly (keyof PastFacts)[] | ((input: DepositInput) => readonly (keyof PastFacts)[]);
}
