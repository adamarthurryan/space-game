/**
 * Gaseous planets, from sub-Neptunes to hot Jupiters (sprint 16d's step 4): bands in number by the
 * spin and size, sheared and curled by their jets, storms where heat from within stirs them, haze that
 * hides both, and on a planet locked to a near star a hot side, blown east, in place of a Jupiter's
 * bands. There is no ground, so no heights: `mix` is how deep and dark the clouds are.
 */

import { createRng, fork, next } from '../../../foundation/math/rng';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { smoothstep } from '../sphere';
import { UNIT } from '../units';
import { bandsOf, cloudsOf, giantFacts, stormsOf } from './giantFacts';
import { lay, layOver, type Prepare } from './ground';

/** Steps of latitude the bands are kept ready at. */
const STEPS = 2048;

/** Rad: how far east of the point under the star the hottest gas is blown (Knutson et al. 2007 saw some 30°). */
const HOT_SPOT_EAST = 0.45;

/** How far a storm turns the flow round it, in halves of its own width. */
const STORM_REACH = 4;

/** How strong a glow must be to be drawn as one, 0 to 1. */
const FAINTEST = 0.15;

/** Earth masses: under this a planet is a sub-Neptune, by the haze in `giantFacts.ts`. */
const SMALL = 22;
/** The `mix` under which a sub-Neptune's palest clouds are drawn closer together. */
const PALEST = 0.22;

export const giant: Prepare = (input, _features, width) => {
  const { world, frame, tilt } = input;
  const facts = giantFacts(input);
  const bands = bandsOf(input, facts);
  const root = createRng(world.seed);
  const { sharp, curls, streaky, patchy, usual, hood, hoodTone, hoodShows, shows } = cloudsOf(
    input,
    facts,
  );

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
  const eddyAt = octavesOf(churn, eddy, Math.min(6, octavesFor(eddy, width)), 0.55);
  const drawn = Math.max(1, Math.min(2.5, 0.3 * facts.bands));
  const squeeze = Math.max(4, 14 / Math.sqrt(drawn));
  const streakAt = octavesOf(
    streak,
    drawn,
    Math.max(1, Math.min(6, octavesFor(drawn * squeeze, width))),
    0.7,
  );
  const curl = width0 * curls * (0.5 + 0.5 * Math.min(1, facts.stir + facts.daily));

  /** Which way each latitude's jet blows, east or west: a storm's wake trails down it. */
  const jetAt = (at: number) => (shear[Math.round((at / Math.PI + 0.5) * STEPS)]! < 0 ? -1 : 1);
  const storms = stormsOf(input, facts).map((s) => ({
    ...s,
    x: Math.cos(s.longitude),
    y: Math.sin(s.longitude),
    low: s.latitude - STORM_REACH * s.half,
    high: s.latitude + STORM_REACH * s.half,
    across: 1 / (s.half * s.long),
    turn: s.latitude > 0 ? 1 : -1,
    lee: jetAt(s.latitude),
    own: 17 * s.longitude,
  }));
  // The torn edges of storms and the folds behind them, as fine as the map can show.
  const torn = createNoise(fork(root, 'storm-edges'));
  const tornAt = octavesOf(torn, 14, Math.min(5, octavesFor(14, width)), 0.65);
  const swirl = createNoise(fork(root, 'swirls'));
  const swirlAt = octavesOf(swirl, 1.3, 5, 0.62);

  // On a tilted planet the smog that sunlight makes gathers over the hemisphere it has shone on longest (Titan's
  // two halves change places so); which one that is now, the seed says.
  const season = (next(fork(root, 'season')) < 0.5 ? -1 : 1) * Math.abs(Math.sin(tilt));

  const { daily, haze } = facts;
  // Haze over a small planet hides much, but never leaves half of it blank: under its brightest it still shows a little.
  const little = facts.mass < SMALL;
  const seasonal = (little ? 0.5 : 0.7) * haze * season;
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
      out.elevation = 0;
      out.wear = 0;

      // Where the gas here would lie with no storm in the way: it goes round one as a stream goes round a post, each
      // line of flow held off by 1 / r², so that the bands bend and close again behind it.
      let from = latitude;
      let cover = 0;
      let deep = 0;
      let wake = 0;
      let collar = 0;
      let edges = 0;
      for (let k = 0; k < row.length; k++) {
        const s = row[k]!;
        // East of the storm's middle, by the sine: enough as near as it is asked.
        if (x * s.x + y * s.y <= 0) continue;
        const dx = (y * s.x - x * s.y) * s.across;
        const dy = (latitude - s.latitude) / s.half;
        if (dx > 9 || dx < -9) continue;
        const r = Math.sqrt(dx * dx + dy * dy);
        if (edges === 0) edges = tornAt(x, y, z);
        if (r < STORM_REACH) {
          const round = r > 1 ? 1 / (r * r) : 1;
          from -= dy * s.half * round * smoothstep(STORM_REACH, 0.5 * STORM_REACH, r);
        }
        // Torn into eddies downwind of it, as behind Jupiter's red spot.
        const behind = dx * s.lee;
        if (behind > 0.5) {
          const w =
            smoothstep(0.5, 1.8, behind) * Math.exp(-behind / 3.2) * Math.exp(-0.9 * dy * dy);
          if (w > wake) wake = w;
        }
        if (r > 1.6) continue;
        const rough = r + 0.45 * s.torn * edges;
        const c = 1 - smoothstep(0.5, 1.2, rough);
        const ring = (rough - 1.2) / 0.22;
        const rim = Math.exp(-ring * ring);
        if (rim > collar) collar = rim;
        if (c > cover) {
          cover = c;
          // Wound up as it turns, faster towards its middle.
          const wound = Math.atan2(dy, dx) + s.turn * 1.9 * (1 - smoothstep(0, 1.3, r));
          const lanes = swirlAt(2 * r * Math.cos(wound), 2 * r * Math.sin(wound), s.own + 1.5 * r);
          // A white rim round a coloured middle; and a white oval's own middle a little duller.
          deep =
            s.deep * (1 - 0.55 * smoothstep(0.5, 1.05, r)) +
            0.1 * (1 - s.deep) * smoothstep(0.7, 0.1, r) +
            0.26 * lanes;
        }
      }

      const lies = from === latitude ? z : Math.sin(from);
      const wide = from === latitude ? 1 : Math.cos(from) / cosine;
      const u = (c1 * x - s1 * y) * wide;
      const v = (s1 * x + c1 * y) * wide;
      const e = eddyAt(u, v, 1.8 * lies);
      const line = streakAt(u, v, lies * squeeze);
      const at = from + curl * e * (1 + 1.6 * wake) + 0.35 * width0 * wake * edges;

      let middle = usual;
      let mix = toneAt(at);
      const grain = streaky * 0.6 * line + patchy * e;
      mix += grain;
      mix += polar * (hoodTone - mix);
      mix += wake * (0.75 * edges + 0.3 * e);
      // Clear air sinks round a storm: a darker collar.
      mix += 0.1 * collar * (1 - cover);
      mix -= seasonal * lies;
      if (daily > 0) {
        // −1 at the coldest to 1 at the hottest.
        const heat = x * hotX + y * hotY + 0.22 * e;
        // The hot side has boiled its clouds away; they come back on the cold one.
        mix = mix * (1 - 0.45 * daily) + daily * (0.24 + 0.3 * smoothstep(-0.5, 0.75, heat));
        if (shine > 0) {
          const lit = shine * smoothstep(0.2, 1, heat + 0.12 * line);
          if (lit > FAINTEST) {
            lay(out, UNIT['glowing-gas'], 1 - (lit - FAINTEST) * (1.15 - 0.35 * mix));
            return;
          }
          // To the tone the glow begins at ("glowing-gas" in paint.ts), so that it has no edge.
          middle += (0.5 - middle) * smoothstep(0, FAINTEST, lit);
          mix = 0.42 + (mix - 0.42) * (1 - smoothstep(0, FAINTEST, lit));
        }
      }
      let tone = middle + (mix - 0.42) * shows;
      if (little) {
        // Only the broad tone is held off white: the grain on it stays.
        const broad = tone - grain * shows;
        if (broad < PALEST) tone += (PALEST * PALEST) / (2 * PALEST - broad) - broad;
      }
      lay(out, UNIT['cloud-tops'], tone);
      // Under haze it fades into the bands.
      if (cover > 0) layOver(out, UNIT.storm, deep, cover * (1 - 0.8 * haze));
    },
  };
};
