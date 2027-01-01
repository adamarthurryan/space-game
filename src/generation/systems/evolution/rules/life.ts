/**
 * Stage 6's life (S16c-34, S16c-30 in planning/sprint-16c.md; decision 664): certain wherever its
 * conditions hold for long enough, with no draw but one, the wait for sentient life (`sentientWait`).
 * `lifeStory` reads a body's log and its temperatures once the body has been stepped, and gives life's
 * own entries, each at its own date.
 *
 * - **Why a pass over the log** and not rules tried at each step: the last steps are up to a fifth of the
 *   age long, and a stage, an extinction and the next stage may all fall in one. The log already dates
 *   what life depends on (seas and oceans under ice coming and going, snowballs, impacts, overturns), so
 *   the clocks run between those dates and don't depend on the steps. Nothing in stage 6 reads life but
 *   the water it oxidises, which only the deposits read.
 * - **At the surface**: seas (under a snowball's ice too: `hasSeas`) no hotter than
 *   `LIFE_MAX_TEMPERATURE`. One clock at a time: from when the conditions began to simple life, from then
 *   to oxygen-making life, from then to complex life, and from then to sentient life. Conditions that end
 *   take the life and the clock.
 * - **An extinction** (`life-reset`) leaves life at its stage and starts its clock to the next one again
 *   (step 14c): 100 million years short of complex life, the oxygen-makers need the whole billion again.
 *   It holds for simple life too; complex life draws a new wait for sentient life; at the last stage it is
 *   only logged.
 * - **Under the ice**: an ocean touching rock (`oceanOnRock`), at its own freezing point and out of reach
 *   of what happens above. Kept off the `Body`: the summary's `hidden` tells it.
 * - **Under hydrogen** (step 16d of sprint 16c, decision 664): a Hycean world's ocean by the same rule and clocks, told in
 *   the same place. Hydrogen is no bar to life (Seager et al. 2020, Nature Astronomy 4, 802: E. coli and
 *   yeast grow in it), but life on Earth needs what rock gives water, and an ocean over high-pressure ice
 *   has none. Every Hycean world made so far has far too much water for it (`HYCEAN_WATER`).
 */

import { next, type Rng } from '../../../../foundation/math/rng';
import { LIFE_STATES, lifeReached } from '../../../../model/system/body';
import type { HistoryEntry, BodyStateValues } from '../../../../model/system/record';
import { floorPressure, HYCEAN_WATER, ROCK_FLOOR_PRESSURE } from '../processes';
import { isGiant, type BodyFixed } from '../state';

/** Simple life: seas for this many years. */
export const SIMPLE_LIFE_YEARS = 5e8;
/** Oxygen-making life: this many years after simple life, or after its last extinction. */
export const OXYGEN_LIFE_YEARS = 1e9;
/** Complex life: this many years after oxygen-making life, or after its last extinction. */
export const COMPLEX_LIFE_YEARS = 1e9;
/**
 * Sentient life (steps 14c, 15 and 16d, the user's, for fun: it does nothing) can't come sooner than this
 * after complex life, or after its last extinction… An extinction starts the clock again, and Earth's last
 * snowball ended some 635 million years ago (the Marinoan's: Condon et al. 2005, Science 308, 95), so
 * at 0.6 billion our own Earth can just make it; at the 1.5 it was before, it couldn't.
 */
export const SENTIENT_LIFE_YEARS = 6e8;
/**
 * …and then by chance: this many years more on average, about 12% in each billion. This and
 * `SENTIENT_LIFE_YEARS` were chosen for play, by the user, to keep it rare (about one system in twenty at
 * the surface): no survey says how often it comes.
 */
export const SENTIENT_WAIT = 8e9;
/** Years to wait past `SENTIENT_LIFE_YEARS`: exponential, mean `SENTIENT_WAIT`. One draw. */
export const sentientWait = (rng: Rng): number => -SENTIENT_WAIT * Math.log(1 - next(rng));
/** Life under ice, or under hydrogen: an ocean touching rock for this many years. */
export const UNDER_ICE_YEARS = 5e8;
/**
 * Complex life there: the ocean this old, with no oxygen-makers between: radiation splits the surface
 * ice, and what it makes (oxygen, peroxide) is carried down, as proposed for Europa (Hand et al. 2007,
 * Astrobiology 7, 1006; Greenberg 2010, Astrobiology 10, 275).
 */
export const COMPLEX_UNDER_ICE_YEARS = 2.5e9;
/**
 * K: no life in water hotter than this, an optimistic limit, 150 °C, from how long life's molecules hold
 * together. The warmest known growth is at 122 °C, under 20 MPa (Takai et al. 2008, PNAS 105, 10949).
 */
export const LIFE_MAX_TEMPERATURE = 423;
/** An extinction: the surface's temperature changes by this much, K… */
export const RESET_CHANGE = 50;
/** …within this many years (the user's rule, S16c-30). */
export const RESET_WINDOW = 3e8;
/** Years oxygen stays in the air once the life that made it has ended. */
export const OXYGEN_FADE = 1e8;

/**
 * The stages under the ice, or under hydrogen, with their events: years from the ocean's beginning
 * (sentient life's wait comes on top).
 */
const COVERED = [
  ['simple', { ice: 'life-under-ice', hydrogen: 'life-under-hydrogen' }, UNDER_ICE_YEARS],
  [
    'complex',
    { ice: 'complex-under-ice', hydrogen: 'complex-under-hydrogen' },
    COMPLEX_UNDER_ICE_YEARS,
  ],
  [
    'sentient',
    { ice: 'sentient-under-ice', hydrogen: 'sentient-under-hydrogen' },
    COMPLEX_UNDER_ICE_YEARS + SENTIENT_LIFE_YEARS,
  ],
] as const;
/** Where these stand in `LIFE_STATES`. */
const OXYGEN = 2;
const COMPLEX = 3;
const SENTIENT = 4;
/** Whether this life fills the air with oxygen. */
export const makesOxygen = (life: BodyStateValues['life']): boolean =>
  lifeReached(life, 'oxygen-making');
/** Whether the air at `time` still holds the oxygen of life that has ended (S16c-30). */
export const oxygenFading = (s: Readonly<BodyStateValues>, time: number): boolean =>
  !makesOxygen(s.life) &&
  !s.airless &&
  s.oxygenLostAt !== undefined &&
  time - s.oxygenLostAt < OXYGEN_FADE;

/** The log lines of life's events (S15-11's `ruleText`). `life-ended` and `life-reset` give a `cause`. */
export const LIFE_TEXT: Readonly<Record<string, string>> = {
  'simple-life': 'Simple life began in the seas',
  'oxygen-life': 'Life began to make oxygen',
  'oxidising-by-life': 'Oxygen from life made the water oxidising',
  'complex-life': 'Complex life arose',
  'sentient-life': 'Sentient life arose',
  'life-reset': 'A mass extinction set back life on the surface',
  'life-ended': 'Life on the surface died out',
  'life-went-under': 'The seas froze over, and simple life went on in the ocean under the ice',
  'life-surfaced': 'The ice melted into seas, and simple life from under it went on there',
  'life-under-ice': 'Life began in the ocean under the ice',
  'complex-under-ice': 'Complex life arose in the ocean under the ice',
  'sentient-under-ice': 'Sentient life arose in the ocean under the ice',
  'life-under-ice-ended': 'Life under the ice died out with its ocean',
  'life-under-hydrogen': 'Life began in the ocean under the hydrogen',
  'complex-under-hydrogen': 'Complex life arose in the ocean under the hydrogen',
  'sentient-under-hydrogen': 'Sentient life arose in the ocean under the hydrogen',
  'life-under-hydrogen-ended': 'Life under the hydrogen died out with its ocean',
  'life-uncovered': 'The last of the hydrogen went, and simple life went on in the open seas',
};

/** What set life back or ended it (`data.cause`). */
export type LifeCause =
  'snowball' | 'temperature' | 'impact' | 'heat' | 'boiled' | 'froze' | 'dried';

/**
 * Whether a body's water is shallow enough for an ocean under its ice or hydrogen to touch its rock (the
 * deposit rules: "touching a rocky core"): its weight under `ROCK_FLOOR_PRESSURE`, past which
 * high-pressure ices lie between.
 */
export function oceanOnRock(f: BodyFixed): boolean {
  return floorPressure(f.ingredients.water, f) < ROCK_FLOOR_PRESSURE;
}

// ---- The surface's temperature between the steps ------------------------------------------------------

/** A temperature at a date. Two at one date are a jump. */
export type Track = readonly (readonly [time: number, kelvin: number])[];

/**
 * The surface's temperature through the steps (S16c-30): straight in log time between the steps' ends,
 * but for what an overturn's carbon dioxide added at its own date (`warmed`). A step that ended under a
 * snowball is left out: the seas below stay near freezing, and the freeze counts by itself.
 */
export function temperatureTrack(
  entries: readonly HistoryEntry[],
  times: readonly number[],
  temperatures: readonly number[],
): Track {
  const track: [number, number][] = [];
  const jumps = entries.filter((e) => e.event === 'overturn-ended' && e.data?.['warmed']);
  let frozenUntil = 0;
  let next = 0;
  let j = 0;
  times.forEach((time, k) => {
    for (; next < entries.length && entries[next]!.time <= time; next++) {
      frozenUntil = entries[next]!.changes?.snowballUntil ?? frozenUntil;
    }
    if (frozenUntil > time) return;
    const end = temperatures[k]!;
    const last = track.at(-1);
    if (last) {
      const [from, was] = last;
      const inside: [number, number][] = [];
      let jumped = 0;
      for (; j < jumps.length && jumps[j]!.time <= time; j++) {
        if (jumps[j]!.time <= from) continue;
        inside.push([jumps[j]!.time, Number(jumps[j]!.data!['warmed'])]);
        jumped += inside.at(-1)![1];
      }
      let added = 0;
      for (const [date, by] of inside) {
        const smooth = was + (end - was - jumped) * share(from, time, date);
        track.push([date, smooth + added], [date, smooth + added + by]);
        added += by;
      }
    }
    track.push([time, end]);
  });
  return track;
}

/** How far `time` is from `from` to `to`, in log time. */
const share = (from: number, to: number, time: number) =>
  to > from ? Math.log(time / from) / Math.log(to / from) : 1;

/** The temperature at `time`, after any jump then. */
export function temperatureAt(track: Track, time: number): number {
  let k = track.length - 1;
  while (k > 0 && track[k]![0] > time) k--;
  const [from, was] = track[k]!;
  const next = track[k + 1];
  if (!next || time <= from) return was;
  return was + (next[1] - was) * share(from, next[0], time);
}

/** The first date after `from`, up to `to`, at which the temperature passes the limit from `hot`. */
function crossing(track: Track, from: number, to: number, hot: boolean): number | undefined {
  let last: readonly [number, number] = [from, temperatureAt(track, from)];
  const past = (t: number) => t > LIFE_MAX_TEMPERATURE;
  for (const point of [...track.filter(([time]) => time > from && time <= to), to]) {
    const [time, t] = typeof point === 'number' ? [to, temperatureAt(track, to)] : point;
    if (past(t) !== hot) {
      const x = past(last[1]) === hot ? (LIFE_MAX_TEMPERATURE - last[1]) / (t - last[1]) : 0;
      return last[0] * (time / last[0]) ** x;
    }
    last = [time, t];
  }
  return undefined;
}

/** Looks between two points of the track, for `swing`. */
const LOOKS = 24;

/**
 * The first date in (`from`, `to`] at which the temperature is `RESET_CHANGE` from what it was at some
 * date in the `RESET_WINDOW` before it, but no earlier than `since`.
 */
export function swing(track: Track, from: number, to: number, since: number): number | undefined {
  const start = Math.max(since, from - RESET_WINDOW);
  const span = track.filter(([time]) => time > start && time <= to);
  const ends = [temperatureAt(track, start), temperatureAt(track, to)];
  const all = [...ends, ...span.map(([, t]) => t)];
  if (Math.max(...all) - Math.min(...all) < RESET_CHANGE) return undefined;
  const swung = (time: number) => {
    const t = temperatureAt(track, time);
    const open = Math.max(since, time - RESET_WINDOW);
    if (Math.abs(temperatureAt(track, open) - t) >= RESET_CHANGE) return true;
    return span.some(
      ([date, was]) => date > open && date <= time && Math.abs(was - t) >= RESET_CHANGE,
    );
  };
  let last = from;
  for (const date of [...new Set([...span.map(([time]) => time), to])]) {
    if (date <= from) continue;
    const before = last;
    for (let k = 1; k <= LOOKS; k++) {
      const time = k === LOOKS ? date : before + ((date - before) * k) / LOOKS;
      if (swung(time)) {
        let [lo, hi] = [last, time];
        for (let n = 0; n < 40; n++) {
          const mid = (lo + hi) / 2;
          if (swung(mid)) hi = mid;
          else lo = mid;
        }
        return hi;
      }
      last = time;
    }
  }
  return undefined;
}

// ---- The story ----------------------------------------------------------------------------------------

type Changes = Partial<BodyStateValues>;

/** Sentient life's events: at the surface, under the ice and under hydrogen. */
export type SentientEvent = 'sentient-life' | 'sentient-under-ice' | 'sentient-under-hydrogen';

/** What a body's log says of its water at a date. */
interface Water {
  state: BodyStateValues['waterState'];
  snowball: boolean;
  envelope: boolean;
  underIce: boolean;
}

/** Why seas went, from what the entry left of them. */
const goneBy = (state: BodyStateValues['waterState']): LifeCause =>
  state === 'vapour' ? 'boiled' : state === 'ice' ? 'froze' : 'dried';

/**
 * Life's entries, oldest first, for a body whose stage 6 `entries` are in order of time: `start` its
 * values as it joined, `times` and `temperatures` the ends of its steps (`BodyHistory.temperatures`),
 * the last the end of its story. `wait` gives sentient life's wait past `SENTIENT_LIFE_YEARS`
 * (`sentientWait`, from a stream per event): asked for only when complex life comes, and again after
 * each of its extinctions. Pure but for that. Two bodies with the same dates, temperatures and waits
 * have the same story, whatever their steps.
 */
export function lifeStory(
  start: Readonly<BodyStateValues>,
  f: BodyFixed,
  entries: readonly HistoryEntry[],
  times: readonly number[],
  temperatures: readonly number[],
  wait: (event: SentientEvent) => number,
): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  const wet =
    start.waterState === 'liquid' ||
    start.subsurfaceOcean ||
    entries.some((e) => e.changes?.waterState === 'liquid' || e.changes?.subsurfaceOcean);
  if (isGiant(f) || !wet || times.length === 0) return out;

  const log = (event: string, time: number, changes: Changes, data?: HistoryEntry['data']) =>
    out.push({ stage: 'evolution', time, event, ...(data ? { data } : {}), changes });
  const track = temperatureTrack(entries, times, temperatures);
  if (track.length === 0) return out;
  const onRock = oceanOnRock(f);
  const end = times.at(-1)!;

  const water: Water = {
    state: start.waterState,
    snowball: false,
    envelope: start.envelope > 0,
    underIce: start.subsurfaceOcean,
  };
  const seasNow = () => (water.state === 'liquid' || water.snowball) && !water.envelope;
  /** What covers an ocean that touches rock, if there is one. A Hycean's is liquid up to `HYCEAN_MAX` only. */
  const watery = f.ingredients.water >= HYCEAN_WATER * f.solidMass;
  const coverNow = (): 'ice' | 'hydrogen' | undefined => {
    if (!onRock) return undefined;
    if (water.envelope) return watery && water.state === 'liquid' ? 'hydrogen' : undefined;
    return f.icy && water.underIce ? 'ice' : undefined;
  };
  let now = Math.max(f.formedTime, 1);
  let seas = seasNow();
  let hot = temperatureAt(track, now) > LIFE_MAX_TEMPERATURE;
  /** How far life at the surface has come (`LIFE_STATES`), and when its clock started. */
  let stage = 0;
  // A giant impact melts the planet: its seas and their clock start after it.
  const from = (time: number) => Math.max(time, f.giantImpact?.time ?? 0);
  let clock = from(now);
  /** A change of temperature counts from here: when life began, or its last extinction. */
  let swingSince = 0;
  let resets = start.lifeResets;
  let oxidising = start.oxidising;
  /** Under the ice or hydrogen: how far, and since when there has been an ocean. */
  let below = 0;
  let cover = coverNow();
  let oceanSince: number | undefined = cover ? now : undefined;
  /** Sentient life's waits, drawn when complex life came or was last set back. */
  let sentientIn = 0;
  let sentientBelowIn = 0;

  const oxygenLost = (time: number): Changes => (stage >= OXYGEN ? { oxygenLostAt: time } : {});
  const die = (time: number, cause: LifeCause) => {
    if (stage > 0) {
      log('life-ended', time, { life: 'none', lifeEnded: time, ...oxygenLost(time) }, { cause });
    }
    stage = 0;
  };
  const reset = (time: number, cause: LifeCause) => {
    if (stage === 0) return;
    resets += 1;
    log('life-reset', time, { lifeResets: resets }, { cause, life: LIFE_STATES[stage]! });
    clock = time;
    if (stage === COMPLEX) sentientIn = wait('sentient-life');
    // What made this one doesn't make another.
    swingSince = time;
  };
  const YEARS = [SIMPLE_LIFE_YEARS, OXYGEN_LIFE_YEARS, COMPLEX_LIFE_YEARS, SENTIENT_LIFE_YEARS];
  const advance = (time: number) => {
    stage += 1;
    clock = time;
    const life = LIFE_STATES[stage]!;
    if (stage === 1) log('simple-life', time, { life });
    else if (stage > OXYGEN) log(`${life}-life`, time, { life });
    else {
      log('oxygen-life', time, { life });
      const already = entries.some((e) => e.event === 'oxidising-water' && e.time <= time);
      if (!oxidising && !already) log('oxidising-by-life', time, { oxidising: true });
      oxidising = true;
    }
    if (stage === COMPLEX) sentientIn = wait('sentient-life');
  };

  /** Runs the clocks to `to`, while nothing the log dates happens. */
  const run = (to: number) => {
    while (cover && oceanSince !== undefined && below < COVERED.length) {
      const [lifeUnderIce, events, years] = COVERED[below]!;
      const due = oceanSince + years + (lifeUnderIce === 'sentient' ? sentientBelowIn : 0);
      if (due > to) break;
      below += 1;
      if (lifeUnderIce === 'complex') sentientBelowIn = wait(`sentient-under-${cover}`);
      log(events[cover], due, { lifeUnderIce });
    }
    while (seas && now < to) {
      const turn = crossing(track, now, to, hot);
      const until = turn ?? to;
      if (!hot) {
        const more = stage === COMPLEX ? sentientIn : 0;
        const due = stage < SENTIENT ? clock + YEARS[stage]! + more : Infinity;
        // Since life began: what happened before cost it nothing.
        const upTo = Math.min(until, due);
        const swung = stage > 0 ? swing(track, now, upTo, swingSince) : undefined;
        if (swung !== undefined) {
          reset(swung, 'temperature');
          now = swung;
          continue;
        }
        if (due <= until) {
          advance(due);
          if (stage === 1) swingSince = due;
          now = due;
          continue;
        }
      }
      now = until;
      if (turn !== undefined) {
        hot = !hot;
        if (hot) die(now, 'heat');
        else clock = now;
      }
    }
    now = to;
  };

  for (let k = 0; k < entries.length;) {
    const { time } = entries[k]!;
    const first = k;
    while (k < entries.length && entries[k]!.time === time) k++;
    run(Math.min(end, Math.max(time, now)));
    let frozen = false;
    let boiled = false;
    let scalded = false;
    for (const { event, changes, data } of entries.slice(first, k)) {
      if (changes?.waterState !== undefined) water.state = changes.waterState;
      if (changes?.subsurfaceOcean !== undefined) water.underIce = changes.subsurfaceOcean;
      if (changes?.envelope !== undefined) water.envelope = changes.envelope > 0;
      if (event === 'snowball-began') frozen = water.snowball = true;
      if (event === 'snowball-ended') water.snowball = false;
      if (event === 'large-impact') {
        boiled ||= data?.['seas'] === 'boiled';
        scalded ||= data?.['seas'] === 'scalded';
      }
    }
    const hadSeas = seas;
    seas = seasNow();
    const was = cover;
    cover = coverNow();
    if (hadSeas && !seas) {
      if (stage > 0 && cover && oceanSince === undefined) {
        // The same water, now under ice: what lives in the dark goes on.
        const life = { life: 'none', lifeEnded: time, lifeUnderIce: 'simple' } as const;
        log('life-went-under', time, { ...life, ...oxygenLost(time) });
        stage = 0;
        below = 1;
      } else die(time, goneBy(water.state));
    } else if (seas && !hadSeas) {
      hot = temperatureAt(track, time) > LIFE_MAX_TEMPERATURE;
      clock = from(time);
      if (below > 0 && !cover && !hot) {
        log(was === 'hydrogen' ? 'life-uncovered' : 'life-surfaced', time, {
          lifeUnderIce: 'none',
          life: 'simple',
        });
        below = 0;
        stage = 1;
        swingSince = time;
      }
    }
    if (cover && oceanSince === undefined) oceanSince = time;
    else if (!cover && oceanSince !== undefined) {
      if (below > 0) log(`life-under-${was ?? 'ice'}-ended`, time, { lifeUnderIce: 'none' });
      below = 0;
      oceanSince = undefined;
    }
    if (seas && boiled) {
      // The steam rains out again within a few thousand years (Sleep et al. 1989).
      die(time, 'impact');
      clock = time;
    } else if (scalded) reset(time, 'impact');
    // One date, one extinction.
    else if (frozen) reset(time, 'snowball');
  }
  run(end);
  return out;
}
