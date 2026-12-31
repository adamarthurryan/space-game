/**
 * How long a flow of lava stays dark (the closing changes of sprint 16d): by what wears it, and so by the world round it.
 *
 * - **With no air** basalt stays dark for as long as there is: the Moon's seas are 3 to 4 billion years old and still its darkest
 *   ground. Only the black glass of its skin goes, ground to soil within some millions of years; after that impacts strew
 *   paler ground over it, slowly, from wherever there is any.
 * - **Under air** the glass rusts, the sooner the wetter, hotter or denser the air, and dust settles on what the wind doesn't
 *   sweep. Under the still air of a closed deck no dust falls, so a flow is brown but dark.
 * - Sulfur and frost cover a flow as they do any ground, once it has long been cold; `kinds/rocky.ts` lays them.
 *
 * Nothing here knows a colour. The ages are the features' own (`volcanoes.ts`, `plains.ts`), within what the facts allow (`groundYears`).
 */

import type { WorldFacts } from '../system/body';
import { oldestGround, STEADY_RAIN } from './craters';
import { dustOver } from './dust';
import type { SurfaceInput } from './input';
import { smoothstep } from './sphere';

/** A flow's look at some age, each 0 to 1. */
export interface FlowLook {
  /** How much of it is still the black glass it froze to. */
  skin: number;
  /** How much of it dust, or ground thrown from elsewhere, hides where that settles best. */
  strewn: number;
  /** How far it is still too new for sulfur or fallen dust to have settled on it at all. */
  recent: number;
}

/** Years by which a flow is as old as any looks: the Moon's lava seas have had some 3 to 3.5 billion. */
export const GREY = 3e9;
/** Years of steady craters at over ten times the Moon's rate, as `heavy-bombardment` says, look like this many times as many. */
const BOMBARDED = 10;

/** bar: under so little air the least craters still reach the ground, and count its years. */
const THIN = 0.01;

/**
 * Years since a world's oldest ground was made, as far as its facts say: by its dated basins; else by how many craters have fallen on
 * it, at the Moon's rate. Ground with none is renewed all the time. Air keeps the small ones off, so under it nothing
 * tells, and the ground may be as old as any.
 */
export function groundYears(input: Pick<SurfaceInput, 'world'>): number {
  const { surfaceAge, cratering, atmosphere, ongoing, traits } = input.world;
  if (surfaceAge > 0 || (cratering?.dated ?? []).length > 0) return oldestGround(input);
  // Tides renew it for ever, as on Io, which has no crater at all.
  if (!traits.includes('tidally-heated') && (atmosphere.pressure ?? 0) >= THIN) return GREY;
  const rain = STEADY_RAIN * (ongoing.includes('heavy-bombardment') ? BOMBARDED : 1);
  return Math.max(1e6, Math.min(GREY, (cratering?.density ?? 0) / rain));
}

/**
 * Years by which bare glass is worn away by e with no air: impacts too small to see take about a millimetre in a million
 * years off the Moon's rocks (Hörz et al. 1975, by a summary), and a flow's glass is some millimetres thick.
 */
const NEW_LAVA = 3e6;
/** …and by which it rusts under a bar of air or more: Hawaii's flows go from black to brown in some thousands of years; … */
const RUSTS = 5e3;
/** …and under Mars's thin, cold air, where rock alters a thousand times more slowly or worse (a judgement). */
const RUSTS_THIN = 1e7;
/** K: from here to the second, hot gas rusts rock at any pressure: olivine within days at 870 K (Filiberto et al. 2020, by its abstract). */
const HOT = [450, 700] as const;
const RUSTS_HOT = 10;

function skinYears({ atmosphere, temperature }: WorldFacts): number {
  const bar = atmosphere.pressure ?? 0;
  if (bar < 0.001) return NEW_LAVA;
  const dense = smoothstep(Math.log(0.006), 0, Math.log(bar));
  const cool = RUSTS_THIN * (RUSTS / RUSTS_THIN) ** dense;
  return cool * (RUSTS_HOT / cool) ** smoothstep(...HOT, temperature);
}

/**
 * How much of an old sea of lava other ground has strewn over it on the Moon, and in how long: impacts have thrown 5 to 40% of highland
 * over the Sea of Fertility and 20 to 80% over that of Nectar, which great craters stand beside (Li & Mustard 2003, by its
 * abstract); a round figure for all of them.
 */
const MOON_STREWN = 0.2;
const MOON_YEARS = 3.3e9;
/** The share of the Moon that is lava, which has nothing pale to throw. */
const MOON_SEAS = 0.17;
const STREWN_YEARS = -MOON_YEARS / Math.log(1 - MOON_STREWN / (1 - MOON_SEAS));

/**
 * Years in which dust buries a flow by e where it settles, under a sky as dusty as Mars's (0.5 straight up): the mantles of Tharsis and
 * Arabia are 0.1 to 2 m thick and were laid within 100,000 to a million years, at up to 0.25 mm a year, while storms sweep the dark
 * regions clean again (Christensen 1986, by its abstract).
 */
const MANTLED = 3e5;
const MARS_SKY = 0.5;
/** What stands out of the deepest dust: crests and blocks. */
const STANDS_OUT = 0.1;

/** Years after which what falls from a world's own volcanoes lies on a flow as on the ground beside it (a judgement: Io's go under in centuries, and it has a hundred times the sulfur). */
const SETTLES = 1e5;

/** What wears this world's flows, as a function of their years. */
export function flowLooks(input: Pick<SurfaceInput, 'world'>): (years: number) => FlowLook {
  const { world } = input;
  const glass = skinYears(world);
  const dust = dustOver(world);
  const airless = (world.atmosphere.pressure ?? 0) < 0.001;
  const pale = 1 - (world.cratering?.lavaCover ?? 0);
  return (years) => ({
    skin: Math.exp(-years / glass),
    strewn: airless
      ? pale * (1 - Math.exp(-years / STREWN_YEARS))
      : dust > 0
        ? (1 - STANDS_OUT) * (1 - Math.exp((-years * dust) / (MANTLED * MARS_SKY)))
        : 0,
    recent: Math.exp(-years / SETTLES),
  });
}
