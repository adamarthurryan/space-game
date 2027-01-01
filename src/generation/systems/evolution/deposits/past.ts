/**
 * A body's past, as the deposit rules read it (S16-15 in planning/sprint-16.md): from its last
 * stage 6 values and its stage 6 log. Pure, and drawing nothing. Each fact that is true or set
 * names the entries it came from (`basis`), so a deposit can cite the lines of history it rests on
 * (S16-16). A fact with no entry is a starting fact (the melt at formation, the make-up).
 */

import { LIFE_STATES, type LifeState } from '../../../../model/system/body';
import type { HistoryEntry, Melt, BodyStateValues } from '../../../../model/system/record';
import {
  HEAT_RADIUS_CAP,
  HEAT_TIME,
  startingHeat,
  startOf,
  surfaceWater,
  tidalHeatAt,
  type BodyFixed,
} from '../state';
import { oceanOnRock } from '../rules/life';
import { OCEAN_WORLD_DEPTH } from '../presentDay';
import { depthOf, hasSeas, VOLCANIC_HEAT } from '../processes';
import type { BasisEntry } from './rule';

/**
 * A full melt is a slowly frozen magma ocean when the body's heat stayed at least `VOLCANIC_HEAT`
 * (its volcanoes stayed active) this many years after it melted: the Moon's took some tens to a
 * hundred million years. Only bodies above a size reach it.
 */
export const SLOW_FREEZE_YEARS = 1e8;
/**
 * Hot lavas (komatiites, the source of nickel sulfides): volcanism while the heat was at least this,
 * relative to Earth's today. Earth starts at 5 and Mars at about 2, so both erupted them early; the
 * Moon (about 1.2) did not. A placeholder, for steps 4, 5 and 7 to tune.
 */
export const HOT_LAVA_HEAT = 1.5;

/** A large impact, from its log entry. */
export interface PastImpact {
  craterKm: number;
  time: number;
  /** It started hot water in its crater (S15-28). */
  hotWater: boolean;
  /** Its basin is still there: the ground hasn't been made anew since (`clearedAt`, S16c-37). */
  kept: boolean;
}

/** A body's past, read from its last values and its stage 6 log (S16-15). */
export interface PastFacts {
  melt: Melt;
  /** A full melt that stayed hot for at least `SLOW_FREEZE_YEARS` (a magma ocean slowly frozen). */
  magmaOceanSlow: boolean;
  /** Years of volcanism in all. */
  volcanicYears: number;
  lavaPlains: boolean;
  /** Hot lavas early: volcanism while heat ≥ `HOT_LAVA_HEAT`. */
  hotLavas: boolean;
  everPlates: boolean;
  /** Years of liquid surface water; whether it dried up, and how. */
  wetYears: number;
  /**
   * 'no' while still wet, or never wet; 'boiled' after a runaway greenhouse (or seas left as steam);
   * 'froze' when the water is ice today; 'lost' when it escaped to space without a runaway.
   */
  dried: 'no' | 'boiled' | 'froze' | 'lost';
  /** An ocean under the ice today… */
  oceanUnderIce: boolean;
  /** …touching the rock (`oceanOnRock`). */
  oceanOnRock: boolean;
  /** Years of liquid water after it became oxidising. */
  oxidisingYears: number;
  /** The most life it ever reached, living or dead today (S16-2). */
  life: LifeState;
  /**
   * Surface life lived in shallow seas: its water was under `OCEAN_WORLD_DEPTH` while it lived, so
   * it had land and shores (an ocean world throughout has none). Stage 6 logs the water only when
   * it changes state, but water only shrinks while it is steam, and life needs it liquid: so the
   * water while life lived is today's if it is liquid or ice now, and at most the starting water
   * if it boiled or was lost since (an upper bound, so a world in doubt counts as deep).
   */
  shallowSeas: boolean;
  /** Life ever began under its ice (hidden from the player, S15-27). */
  lifeUnderIce: boolean;
  impacts: PastImpact[];
  /** Small bodies: its rocky mantle was knocked off (S15-30). */
  brokenCore: boolean;
  /** Planets: a giant impact stripped much of its mantle (S16c-29). */
  strippedMantle: boolean;
  /** The log entries each fact rests on, by fact name. */
  basis: Partial<Record<keyof PastFacts, BasisEntry[]>>;
}

/** A past with nothing in it: unmelted, dry, lifeless. */
export function emptyPast(melt: Melt = 'none'): PastFacts {
  return {
    melt,
    magmaOceanSlow: false,
    volcanicYears: 0,
    lavaPlains: false,
    hotLavas: false,
    everPlates: false,
    wetYears: 0,
    dried: 'no',
    oceanUnderIce: false,
    oceanOnRock: false,
    oxidisingYears: 0,
    life: 'none',
    shallowSeas: false,
    lifeUnderIce: false,
    impacts: [],
    brokenCore: false,
    strippedMantle: false,
    basis: {},
  };
}

/**
 * A stepped body's interior heat at `time`, relative to Earth's today: the `heat` process's law
 * (S15-19, S15-24), with a broken chain's tides dying away (`tidalHeatAt`, S16c-6), which depends
 * only on what doesn't change. `past.test.ts` checks it against
 * stage 6's last value.
 */
export function heatAt(
  f: Pick<BodyFixed, 'ingredients' | 'radius' | 'formedTime' | 'tidalHeat' | 'chain' | 'joined'>,
  time: number,
): number {
  // The rock's heat goes by the body as it joined stage 6, as in `interiorHeat` (S16c-5).
  const joined = f.joined ?? f;
  const size = Math.min(joined.radius, HEAT_RADIUS_CAP);
  const age = Math.max(0, time - f.formedTime);
  return startingHeat(joined) * Math.exp(-age / (HEAT_TIME * size)) + tidalHeatAt(f, time);
}

/** The last entry of an event (ES2022 has no `findLast`). */
function lastOf(log: readonly HistoryEntry[], event: string): HistoryEntry | undefined {
  for (let k = log.length - 1; k >= 0; k--) if (log[k]!.event === event) return log[k];
  return undefined;
}

const cite = (e: HistoryEntry): BasisEntry => ({ event: e.event, time: e.time });

/**
 * A stepped body's past (S16-15): `values` are its last stage 6 values, `entries` its log (stage 6
 * entries are read; others are ignored), `f` the body as stage 6 left it (`bulkOf`, S16c-5), and
 * `age` the star's.
 */
export function pastOf(
  values: Readonly<BodyStateValues>,
  entries: readonly HistoryEntry[],
  f: BodyFixed,
  age: number,
): PastFacts {
  const log = entries.filter((e) => e.stage === 'evolution');
  const past = emptyPast(values.melt);
  const basis = past.basis;
  const add = (fact: keyof PastFacts, e: HistoryEntry) => (basis[fact] ??= []).push(cite(e));

  // The melt: its start, or the impact that melted it since.
  for (const e of log) if (e.changes?.melt !== undefined) add('melt', e);

  // Volcanism: each span from `volcanism-began` to `volcanism-ended` (or today).
  let began: HistoryEntry | undefined;
  let firstEnd: HistoryEntry | undefined;
  let firstBegan: HistoryEntry | undefined;
  for (const e of log) {
    if (e.event === 'volcanism-began' && !began) {
      began = e;
      firstBegan ??= e;
      add('volcanicYears', e);
    } else if (e.event === 'volcanism-ended' && began) {
      past.volcanicYears += e.time - began.time;
      if (began === firstBegan) firstEnd = e;
      add('volcanicYears', e);
      began = undefined;
    }
  }
  if (began) past.volcanicYears += Math.max(0, age - began.time);

  // A slowly frozen magma ocean: still at least `VOLCANIC_HEAT` `SLOW_FREEZE_YEARS` after the melt
  // (the heat only falls). Its basis is the volcanoes that heat kept going, and the melt's own.
  if (values.melt === 'full') {
    const meltTime = values.meltTime ?? f.formedTime;
    if (heatAt(f, meltTime + SLOW_FREEZE_YEARS) >= VOLCANIC_HEAT) {
      past.magmaOceanSlow = true;
      for (const b of basis.melt ?? []) (basis.magmaOceanSlow ??= []).push(b);
      if (firstBegan) add('magmaOceanSlow', firstBegan);
      if (firstEnd) add('magmaOceanSlow', firstEnd);
    }
  }
  // Hot lavas: the volcanoes began while the heat was still high (it only falls).
  if (firstBegan && heatAt(f, firstBegan.time) >= HOT_LAVA_HEAT) {
    past.hotLavas = true;
    add('hotLavas', firstBegan);
  }

  // Life, at its most; and everything else that is an event.
  let lifeRank: number = LIFE_STATES.indexOf(values.life);
  for (const e of log) {
    switch (e.event) {
      case 'lava-plains':
        past.lavaPlains = true;
        add('lavaPlains', e);
        break;
      case 'plates-began':
        past.everPlates = true;
        add('everPlates', e);
        break;
      case 'simple-life':
      case 'life-surfaced':
        lifeRank = Math.max(lifeRank, 1);
        add('life', e);
        break;
      case 'oxygen-life':
        lifeRank = Math.max(lifeRank, 2);
        add('life', e);
        break;
      case 'complex-life':
        lifeRank = Math.max(lifeRank, 3);
        add('life', e);
        break;
      case 'sentient-life':
        lifeRank = Math.max(lifeRank, 4);
        add('life', e);
        break;
      case 'life-under-ice':
      case 'life-went-under':
        past.lifeUnderIce = true;
        add('lifeUnderIce', e);
        break;
      case 'mantle-stripped':
        past.strippedMantle = true;
        add('strippedMantle', e);
        break;
      case 'large-impact': {
        const craterKm = Number(e.data?.['craterKm'] ?? 0);
        past.impacts.push({
          craterKm,
          time: e.time,
          hotWater: e.data?.['hotWater'] === 1,
          kept: e.time > values.clearedAt,
        });
        add('impacts', e);
        break;
      }
    }
  }
  past.life = LIFE_STATES[lifeRank]!;
  past.lifeUnderIce ||= values.lifeUnderIce !== 'none';
  if (past.life !== 'none') {
    const kept = values.waterState === 'liquid' || values.waterState === 'ice';
    const water = kept ? values.water : surfaceWater(startOf(f));
    if (depthOf(water, f) < OCEAN_WORLD_DEPTH) {
      past.shallowSeas = true;
      for (const b of basis.life ?? []) (basis.shallowSeas ??= []).push(b);
    }
  }

  // Water: its wet years, and how it dried.
  past.wetYears = values.wetYears;
  for (const e of log) if (e.changes?.waterState === 'liquid') add('wetYears', e);
  if (values.wetYears > 0 && !hasSeas(values, age)) {
    const runaway = log.find((e) => e.event === 'runaway-greenhouse');
    const lost = lastOf(log, 'water-lost');
    const froze = lastOf(log, 'water-froze') ?? lastOf(log, 'froze-over');
    const boiled = lastOf(log, 'water-boiled') ?? lastOf(log, 'ice-to-vapour');
    if (runaway) {
      past.dried = 'boiled';
      add('dried', runaway);
    } else if (values.waterState === 'ice') {
      past.dried = 'froze';
      if (froze) add('dried', froze);
    } else if (values.waterState === 'none') {
      past.dried = 'lost';
      if (boiled) add('dried', boiled);
      if (lost) add('dried', lost);
    } else {
      past.dried = 'boiled';
      if (boiled) add('dried', boiled);
    }
  }

  // An ocean under the ice today, and whether it touches the rock.
  if (values.subsurfaceOcean) {
    past.oceanUnderIce = true;
    const formed = lastOf(log, 'ocean-under-ice');
    if (formed) add('oceanUnderIce', formed);
    past.oceanOnRock = oceanOnRock(f);
    if (past.oceanOnRock && formed) add('oceanOnRock', formed);
  }

  // Oxidising water: the years of liquid water from the entry that made it oxidising (always while
  // liquid) to today, following the water's state through the log.
  const k = log.findIndex((e) => e.event === 'oxidising-water' || e.event === 'oxidising-by-life');
  if (k >= 0) {
    const from = log[k]!;
    add('oxidisingYears', from);
    let liquid = true;
    let since = from.time;
    for (const e of log.slice(k + 1)) {
      const state = e.changes?.waterState;
      if (state === undefined) continue;
      if (liquid && state !== 'liquid') {
        past.oxidisingYears += e.time - since;
        add('oxidisingYears', e);
        liquid = false;
      } else if (!liquid && state === 'liquid') {
        since = e.time;
        liquid = true;
      }
    }
    if (liquid) past.oxidisingYears += Math.max(0, age - since);
  }
  return past;
}

/**
 * A small body's past (S15-30), or a small moon's (S16-14, no log: pass its melt and no entries):
 * its melt and whether it is a broken core, with the entries that say so.
 */
export function smallPastOf(
  melt: Melt,
  brokenCore: boolean,
  entries: readonly HistoryEntry[],
): PastFacts {
  const past = emptyPast(melt);
  past.brokenCore = brokenCore;
  for (const e of entries) {
    if (e.stage !== 'evolution') continue;
    if (e.event === 'melted-through' || e.event === 'melted-partly') {
      (past.basis.melt ??= []).push(cite(e));
    } else if (e.event === 'broken-core') {
      (past.basis.brokenCore ??= []).push(cite(e));
    }
  }
  return past;
}
