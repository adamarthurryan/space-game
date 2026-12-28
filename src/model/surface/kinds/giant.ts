/**
 * Gaseous planets, from sub-Neptunes to hot Jupiters (sprint 16d's step 4): bands in number by the
 * spin and size, sheared and curled by their jets, storms where heat from within stirs them, haze that
 * hides both, and on a planet locked to a near star a hot side, blown east, in place of a Jupiter's
 * bands. There is no ground, so no heights: `mix` is how deep and dark the clouds are.
 */

import { createRng, fork, next, range } from '../../../foundation/math/rng';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { smoothstep } from '../sphere';
import { UNIT } from '../units';
import { bandsOf, giantFacts, stormsOf } from './giantFacts';
import type { Prepare } from './ground';

/** Steps of latitude the bands are kept ready at. */
const STEPS = 2048;

/** Rad: how far east of the point under the star the hottest gas is blown (Knutson et al. 2007 saw some 30°). */
const HOT_SPOT_EAST = 0.45;

/** How strong a glow must be to be drawn as one, 0 to 1. */
const FAINTEST = 0.15;

export const giant: Prepare = (input, _features, width) => {
  const { world, frame, tilt } = input;
  const facts = giantFacts(input);
  const bands = bandsOf(input, facts);
  const root = createRng(world.seed);
  const rng = fork(root, 'clouds');

  // How much the bands show: sharp and strong where there is little haze.
  const shows = 1 - 0.55 * facts.haze;
  const sharp = range(rng, 0.1, 0.32);
  const width0 = Math.PI / facts.bands;

  // Depth by latitude, softened at each edge; and how fast each latitude has run ahead of the next.
  const tones = new Float64Array(STEPS + 1);
  const shear = new Float64Array(STEPS + 1);
  for (let k = 0; k <= STEPS; k++) {
    const latitude = (k / STEPS - 0.5) * Math.PI;
    let tone = bands[0]!.tone;
    let jet = 0;
    for (let b = 1; b < bands.length; b++) {
      const edge = bands[b]!.from;
      const soft = sharp * Math.min(bands[b]!.to - edge, edge - bands[b - 1]!.from);
      const step = smoothstep(edge - soft, edge + soft, latitude);
      tone += (bands[b]!.tone - bands[b - 1]!.tone) * step;
      const near = (latitude - edge) / (0.5 * width0);
      jet += (b % 2 ? 1 : -1) * Math.exp(-near * near);
    }
    tones[k] = tone;
    shear[k] = jet;
  }
  const toneAt = (latitude: number): number => {
    const at = Math.max(0, Math.min(STEPS - 1e-6, (latitude / Math.PI + 0.5) * STEPS));
    const k = at | 0;
    return tones[k]! + (at - k) * (tones[k + 1]! - tones[k]!);
  };

  // Eddies about as wide as the bands, and streaks drawn out along them.
  const churn = createNoise(fork(root, 'churn'));
  const streak = createNoise(fork(root, 'streaks'));
  const eddy = Math.max(2, Math.min(16, 1.1 * facts.bands));
  const eddyAt = octavesOf(churn, eddy, Math.min(4, octavesFor(eddy, width)), 0.55);
  const drawn = Math.max(1, Math.min(2.5, 0.3 * facts.bands));
  const squeeze = Math.max(4, 14 / Math.sqrt(drawn));
  const streakAt = octavesOf(
    streak,
    drawn,
    Math.max(1, Math.min(4, octavesFor(drawn * squeeze, width))),
    0.7,
  );
  const curl =
    width0 * range(rng, 0.15, 0.45) * (0.5 + 0.5 * Math.min(1, facts.stir + facts.daily));
  const streaky = range(rng, 0.25, 0.6);
  const patchy = range(rng, 0.1, 0.35) + 0.5 / facts.bands;
  /** Clear, stirred air shows deep and dark; still and hazy air is pale: a Neptune, and a Uranus. */
  const usual =
    0.24 + 0.3 * (1 - facts.haze) * Math.min(1, 0.4 + facts.stir) + range(rng, -0.1, 0.1);

  // The poles, past the last jets, have clouds of their own: brighter where a tilted pole gets much sun
  // (as Uranus's hood), duller on an upright planet.
  const hood = range(rng, 0.9, 1.25);
  const sunlit = Math.sin(tilt) ** 2;
  const hoodTone = 0.42 - 0.35 * sunlit + 0.2 * next(rng);
  const hoodShows = 0.35 + 0.4 * sunlit;

  const storms = stormsOf(input, facts).map((s) => {
    const c = Math.cos(s.latitude);
    return {
      ...s,
      x: Math.cos(s.longitude),
      y: Math.sin(s.longitude),
      low: s.latitude - 2.2 * s.half,
      high: s.latitude + 2.2 * s.half,
      across: c / (s.half * s.long),
      turn: s.latitude > 0 ? 1 : -1,
      great: s.half > 0.03,
    };
  });

  const { daily, haze } = facts;
  const facing = frame.facing ?? 0;
  /** Where the day side is hot enough for its gas to shine a dull red: near 800 K and up (Draper's point). */
  const shine = daily * smoothstep(1250, 1900, facts.balance);

  let rowZ = NaN;
  let latitude = 0;
  let cosine = 1;
  let c1 = 1;
  let s1 = 0;
  let polar = 0;
  let hotX = 1;
  let hotY = 0;
  const row: typeof storms = [];

  return {
    at(_cell, x, y, z, out) {
      if (z !== rowZ) {
        rowZ = z;
        latitude = Math.asin(z);
        cosine = Math.cos(latitude);
        // Turned by its jet, so that the streaks of one band slide past the next's.
        const k = Math.round((latitude / Math.PI + 0.5) * STEPS);
        const turn = 0.15 * shear[k]!;
        c1 = Math.cos(turn);
        s1 = Math.sin(turn);
        polar = hoodShows * smoothstep(hood - 0.15, hood + 0.15, Math.abs(latitude));
        // Away from the equator the hot gas lags behind the jet, so that its edge is a chevron
        // (Showman & Polvani 2011).
        const hot = facing + daily * (HOT_SPOT_EAST - 0.9 * latitude * latitude);
        hotX = Math.cos(hot);
        hotY = Math.sin(hot);
        row.length = 0;
        for (const s of storms) if (latitude > s.low && latitude < s.high) row.push(s);
      }
      const u = c1 * x - s1 * y;
      const v = s1 * x + c1 * y;
      const e = eddyAt(u, v, 1.8 * z);
      const line = streakAt(u, v, z * squeeze);
      let at = latitude + curl * e;
      out.unit = UNIT['cloud-tops'];
      out.elevation = 0;
      out.wear = 0;

      let storm = 0;
      let rim = 0;
      let deep = 0;
      for (let k = 0; k < row.length; k++) {
        const s = row[k]!;
        // East of the storm's middle, by the sine: enough as near as it is asked.
        const ahead = x * s.x + y * s.y;
        if (ahead <= 0) continue;
        const east = (y * s.x - x * s.y) / cosine;
        const dx = east * s.across;
        const dy = (latitude - s.latitude) / s.half;
        const r = Math.sqrt(dx * dx + dy * dy) + 0.12 * e;
        if (r > 2.2) continue;
        // The bands part round it.
        const push = Math.exp(-1.6 * Math.max(0, r - 1) ** 2) * smoothstep(2.2, 1.4, r);
        at += push * s.half * 0.7 * dy * (r < 1 ? 1 : 1 / r);
        const inside = 1 - smoothstep(0.86, 1.06, r);
        const edge = Math.exp(-(((r - 1.08) / 0.14) ** 2));
        if (edge > rim) rim = edge;
        if (inside > storm) {
          storm = inside;
          // Wound up as it turns.
          const wound = Math.sin(2 * Math.atan2(dy, dx) + s.turn * 7 * r);
          deep = s.deep + (s.great ? 0.12 * wound * r : 0);
        }
      }

      let middle = usual;
      let mix = toneAt(at);
      mix += streaky * 0.6 * line + patchy * e;
      mix += polar * (hoodTone - mix);
      if (rim > 0) mix += 0.25 * rim * (deep > 0.5 ? -1 : 1) * (1 - storm);
      if (daily > 0) {
        // −1 at the coldest to 1 at the hottest.
        const heat = x * hotX + y * hotY + 0.22 * e;
        // The hot side has boiled its clouds away; they come back on the cold one.
        mix = mix * (1 - 0.45 * daily) + daily * (0.24 + 0.3 * smoothstep(-0.5, 0.75, heat));
        if (shine > 0) {
          const lit = shine * smoothstep(0.2, 1, heat + 0.12 * line);
          if (lit > FAINTEST) {
            out.unit = UNIT['glowing-gas'];
            out.mix = clamp(1 - (lit - FAINTEST) * (1.15 - 0.35 * mix));
            return;
          }
          // To the tone the glow begins at ("glowing-gas" in paint.ts), so that it has no edge.
          middle += (0.5 - middle) * smoothstep(0, FAINTEST, lit);
          mix = 0.42 + (mix - 0.42) * (1 - smoothstep(0, FAINTEST, lit));
        }
      }
      if (storm > 0.5) {
        out.unit = UNIT.storm;
        out.mix = clamp(deep * (0.55 + 0.45 * smoothstep(0.5, 1, storm)) + 0.25 * line);
        // Under haze it fades into the bands.
        out.mix = clamp(out.mix * (1 - haze) + haze * 0.3);
        return;
      }
      out.mix = clamp(middle + (mix - 0.42) * shows);
    },
  };
};

const clamp = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
