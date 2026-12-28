/**
 * The system browser's shortlist: generated systems picked by hand as worth a look, each with a line
 * saying why. Plain data, in the order the browser lists them, so it can grow.
 *
 * It follows the chosen systems of `planning/notes/systems-16c-close/` (`notes.json`, "Chosen
 * systems"): when one is replaced there, replace it here, and when the generator changes, check that
 * each line is still true. A seed gives another system once the generator changes, so
 * `SHORTLIST_GENERATOR_VERSION` is the version the lines were checked against, and
 * `generation/systems/shortlist.test.ts` fails when `GENERATOR_VERSION` moves on.
 */

export interface ShortlistedSystem {
  seed: string;
  /** Why it was picked: one plain line without a full stop, at most `REASON_MAX_LENGTH` characters. */
  reason: string;
}

export const REASON_MAX_LENGTH = 100;

/** The `GENERATOR_VERSION` the systems were picked, and their reasons checked, with. */
export const SHORTLIST_GENERATOR_VERSION = 12;

export const SHORTLIST: readonly ShortlistedSystem[] = [
  {
    seed: 'seed-11323',
    reason:
      'A planet whose seas have just frozen over, and two hotter ones flooded with fresh lava',
  },
  {
    seed: 'seed-289',
    reason: 'A red giant that has thawed a frozen planet into an ocean, and ended life on another',
  },
  {
    seed: 'seed-417',
    reason: 'Two neighbouring planets with complex life, each rich in all five concentrated ores',
  },
  {
    seed: 'seed-3159',
    reason: 'A young double star, its planets and moons still under heavy bombardment',
  },
  {
    seed: 'seed-774',
    reason:
      'A planet whose seas and life have just boiled away, next to one where life is catching up',
  },
  {
    seed: 'seed-3639',
    reason: 'Sentient life on a planet that a collision stripped of much of its rock',
  },
  {
    seed: 'seed-3827',
    reason: 'Sentient life in three places: two neighbouring planets and under the ice of a moon',
  },
  {
    seed: 'seed-588',
    reason: 'Rich in platinum, with two planets kept molten by the steam above them',
  },
  {
    seed: 'seed-10014',
    reason:
      'No rocky planets: four gas giants, one very close to the star, one with a moon like Titan',
  },
  {
    seed: 'seed-6320',
    reason: 'Sentient life on a large moon, the only living world in its system',
  },
  {
    seed: 'seed-1711',
    reason: 'A planet with an ocean at 509 K, too hot for life, next to one where life began twice',
  },
  {
    seed: 'seed-57',
    reason:
      'A planet that lost its seas and life as its star brightened; the next one out still has both',
  },
  {
    seed: 'seed-2835',
    reason:
      'The most like home: a planet with sentient life, 1.06 AU from a star much like the Sun',
  },
  {
    seed: 'seed-1231',
    reason:
      'A small planet losing the last of its ice today, next to one with seas and simple life',
  },
  {
    seed: 'seed-1933',
    reason:
      'A planet that has just lost its seas and sentient life, next to one with a sea under hydrogen',
  },
];

const REASONS: ReadonlyMap<string, string> = new Map(SHORTLIST.map((s) => [s.seed, s.reason]));

/** Why a system is on the shortlist, or undefined if it isn't. */
export const shortlistReason = (seed: string): string | undefined => REASONS.get(seed);
