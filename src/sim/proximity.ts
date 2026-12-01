/**
 * Proximity (decisions S9-3 to S9-5, S9-7 and S9-9 in planning/sprint-9.md): the pairs of objects
 * that can meet, their rendezvous intervals over a limited span, and the closest-approach lists
 * of ships targeting a ship or a minor body.
 *
 * The objects are **stack roots** and **minor bodies**. A coasting root has its trajectory's
 * segments as windows; a minor body has one window around its parent covering all time, and so
 * has an anchored root, which rides its body (S9-14) and is measured from the body's surface. A
 * pair has at least one coasting ship: two bodies, or an anchored root and a body, never pair.
 *
 * A pair is searched over each window where both are around the same parent (the intersection
 * of their windows), cheapest first (S9-4): the radial band filter, then the sieve of
 * `orbital/approach.ts` on the states subtracted in that parent's frame, then Brent.
 *
 * The search is **grid-anchored** (S10-11 in planning/sprint-10.md), so its results don't depend
 * on when it ran: a window's sieve samples sit at `t0 + k·h` from the window's own start (the
 * later of the two segments' starts), and the window is cut into fixed **blocks** of
 * `APPROACH_MAX_STEPS` steps from that start. A search at `now` sieves the whole block containing
 * `now` (or a later window's first block) and keeps the results at or after `now`; a rendezvous
 * in progress at `now` is kept from `now` with `startsInside`. Windows that end inside their
 * block are searched in turn; the first that doesn't ends the span at its block end, the pair's
 * horizon, when the single `proximity-horizon` event searches the pair again (S9-5).
 *
 * The results are derived data in `world.derived.proximity` and `world.derived.approaches`,
 * rebuilt by `rebuildProximity` and kept up to date by `refreshProximity` (from
 * `refreshShipDerived`), `refreshApproaches` (on a target change) and `searchExpiredPairs` (the
 * horizon event's handler). Each of them then re-queues the armed ships' `dock` events (S9-6,
 * S9-7) and re-schedules the alarms of every ship whose rendezvous or approach list changed, or
 * that is armed (S9-8): their occurrences come from `upcomingEvents`.
 */

import { push, removeWhere, tieSeq } from '../math/pqueue';
import { scheduleShipAlarms } from './alarms';
import { elementsFromState, periapsis, type StateVector } from '../orbital/elements';
import { ellipticPropagator } from '../orbital/propagate';
import {
  bandsOverlap,
  closestApproaches,
  orbitEllipse,
  orbitHyperbolaArc,
  orbitsMayMeet,
  separationIntervals,
  type Approach,
  type OrbitArc,
  type RelativeStateFn,
} from '../orbital/approach';
import { bodyLocalState, getBody, soiRadiusOf, type BodyId, type BodySystem } from './body';
import type { ShipId } from './ship';
import { isAlive, isFlying, stackRoot } from './stack';
import { assertNever, segmentStateAt, type Segment } from './trajectory';
import type { World } from './world';

/** A proximity object: a ship (a stack root) or a minor body. */
export type ProxRef = { kind: 'ship'; id: ShipId } | { kind: 'body'; id: BodyId };

/** Rendezvous range, km (S9-3); from the surface for a minor body. */
export const RENDEZVOUS_RANGE = 0.5;
/** Rendezvous relative speed, km/s (S9-3). */
export const RENDEZVOUS_SPEED = 0.002;
/** Sieve samples per orbit of the shorter-period object (S9-4). */
export const APPROACH_SAMPLES_PER_ORBIT = 36;
/** Sieve steps per block: a window's spans are fixed blocks of this many steps (S9-5, S10-11). */
export const APPROACH_MAX_STEPS = 2048;
/** The orbit filter's margin, as a fraction of the two windows' largest radii (S10-20). */
const ORBIT_FILTER_MARGIN = 1e-10;
/** The `proximity-horizon` and `dock` events' rank: after alarms (−1) and ship events (0). */
export const PROXIMITY_RANK = 1;

export interface Rendezvous {
  tStart: number;
  tEnd: number;
  parentId: BodyId;
  /** Already in progress when the pair was searched: it has no start of its own (S9-7). */
  startsInside: boolean;
}

export interface ApproachInfo extends Approach {
  parentId: BodyId;
  /** Within a rendezvous interval of the pair. */
  rendezvous: boolean;
}

export interface PairResult {
  /** "ship:a|ship:b" with the refs sorted. */
  pairKey: string;
  a: ProxRef;
  b: ProxRef;
  /** Both trajectory versions (a body's is 0). */
  version: string;
  searchedFrom: number;
  searchedTo: number;
  rendezvous: Rendezvous[];
  /**
   * The local minima of the separation (from the surface for a body, clamped at 0). Every
   * minimum when `full`, else only those the sieve didn't cut (S9-4).
   */
  minima: ApproachInfo[];
  /** Searched with every minimum refined, for an approach list (S9-9). */
  full: boolean;
  /** The block end that cut the span short, else null: the pair's horizon (S9-5, S10-11). */
  horizon: number | null;
}

export interface ProximityStats {
  /** Pair searches (a pair whose windows all fail the band filter counts too). */
  pairSearches: number;
  /** Windows sieved. */
  searched: number;
  /** Windows the band filter dropped. */
  bandSkipped: number;
  /** Windows the orbit filter dropped: the two orbits never come within range (S10-20). */
  orbitSkipped: number;
}

export interface ProximityState {
  /** By pair key; only pairs with a window that passed the band filter. */
  pairs: Record<string, PairResult>;
  /** The earliest pair horizon; null if none (null, not Infinity, keeps the world JSON-safe). */
  nextHorizon: number | null;
  stats: ProximityStats;
  /**
   * The pair keys of each object (by `proxKey`), built on demand by `pairsOf` and cleared when a
   * pair is added or removed (S10-20 in planning/sprint-10.md): a ship's own pairs without a scan
   * of every pair.
   */
  byObject: Record<string, string[]> | null;
}

export function emptyProximity(): ProximityState {
  return {
    pairs: {},
    nextHorizon: null,
    stats: { pairSearches: 0, searched: 0, bandSkipped: 0, orbitSkipped: 0 },
    byObject: null,
  };
}

/** The object's pairs, in pair-key insertion order (the order of `pairs`). */
function pairsOf(world: World, ref: ProxRef): PairResult[] {
  const prox = world.derived.proximity;
  if (!prox.byObject) {
    const index: Record<string, string[]> = {};
    for (const [k, p] of Object.entries(prox.pairs)) {
      (index[proxKey(p.a)] ??= []).push(k);
      (index[proxKey(p.b)] ??= []).push(k);
    }
    prox.byObject = index;
  }
  return (prox.byObject[proxKey(ref)] ?? []).map((k) => prox.pairs[k]!);
}

export const proxKey = (r: ProxRef): string => `${r.kind}:${r.id}`;

/** The pair's key and its refs in key order. */
export function pairKeyOf(x: ProxRef, y: ProxRef): { key: string; a: ProxRef; b: ProxRef } {
  const kx = proxKey(x);
  const ky = proxKey(y);
  return kx < ky ? { key: `${kx}|${ky}`, a: x, b: y } : { key: `${ky}|${kx}`, a: y, b: x };
}

// ---- Tracks: an object's windows -------------------------------------------------------------

interface TrackWindow {
  parentId: BodyId;
  t0: number;
  t1: number;
  /** [r_p, min(r_a, R_soi)], km. */
  band: [number, number];
  /** The orbit's period, or 2π·r_p/v_p for a hyperbola, s. */
  period: number;
  /**
   * What the window flies along, for the orbit filter (S10-20): the whole ellipse of a closed
   * orbit, or a hyperbola's arc between the window's ends; null when unknown (a changing orbit).
   */
  arc: OrbitArc | null;
  state: (t: number, out: StateVector) => StateVector;
}

interface Track {
  ref: ProxRef;
  version: string;
  /** Coasting: has a trajectory of its own. */
  flying: boolean;
  /** Distance is measured from this radius (a minor body's, or an anchored root's body's). */
  surface: number;
  windows: TrackWindow[];
}

const copyState = (src: StateVector, out: StateVector): StateVector => {
  out.r.x = src.r.x;
  out.r.y = src.r.y;
  out.r.z = src.r.z;
  out.v.x = src.v.x;
  out.v.y = src.v.y;
  out.v.z = src.v.z;
  return out;
};

/**
 * Windows already built, by system and segment or body (S10-20): a segment never changes once
 * computed, nor a body on rails, so a window is a pure function of them. A memo only: weakly
 * held, and never observable in results.
 */
const segmentWindows = new WeakMap<BodySystem, WeakMap<Segment, TrackWindow>>();
const bodyWindows = new WeakMap<BodySystem, Map<BodyId, TrackWindow | null>>();

function segmentWindow(sys: BodySystem, seg: Segment): TrackWindow {
  let memo = segmentWindows.get(sys);
  if (!memo) {
    memo = new WeakMap();
    segmentWindows.set(sys, memo);
  }
  let w = memo.get(seg);
  if (!w) {
    w = buildSegmentWindow(sys, seg);
    memo.set(seg, w);
  }
  return w;
}

function buildSegmentWindow(sys: BodySystem, seg: Segment): TrackWindow {
  switch (seg.kind) {
    case 'conic': {
      const parent = getBody(sys, seg.parentId);
      const mu = parent.mu;
      const el = elementsFromState(mu, { r: seg.r0, v: seg.v0 });
      const fast = ellipticPropagator(mu, { r: seg.r0, v: seg.v0 });
      const rp = periapsis(el);
      const ra = el.e < 1 ? el.p / (1 - el.e) : Infinity;
      const a = el.p / (1 - el.e * el.e);
      const period =
        el.e < 1
          ? 2 * Math.PI * Math.sqrt(a ** 3 / mu)
          : (2 * Math.PI * rp) / Math.sqrt((mu * (1 + el.e)) / rp);
      return {
        parentId: seg.parentId,
        t0: seg.tStart,
        t1: seg.tEnd,
        band: [rp, Math.min(ra, soiRadiusOf(parent))],
        period,
        arc:
          el.e < 1
            ? orbitEllipse(mu, { r: seg.r0, v: seg.v0 })
            : Number.isFinite(seg.tEnd)
              ? orbitHyperbolaArc(mu, { r: seg.r0, v: seg.v0 }, segmentStateAt(sys, seg, seg.tEnd))
              : null,
        // A closed segment is sampled with the faster propagator (S10-20).
        state: fast
          ? (t, out) => fast(t - seg.tStart, out)
          : (t, out) => segmentStateAt(sys, seg, t, out),
      };
    }
    default:
      return assertNever(seg.kind);
  }
}

/** A minor body's one window, around its parent, over all time. */
function bodyWindow(sys: BodySystem, bodyId: BodyId): TrackWindow | null {
  let memo = bodyWindows.get(sys);
  if (!memo) {
    memo = new Map();
    bodyWindows.set(sys, memo);
  }
  if (!memo.has(bodyId)) memo.set(bodyId, buildBodyWindow(sys, bodyId));
  return memo.get(bodyId)!;
}

function buildBodyWindow(sys: BodySystem, bodyId: BodyId): TrackWindow | null {
  const b = getBody(sys, bodyId);
  if (!b.orbit || b.parentId === null) return null;
  const { a, e, meanMotion, rates } = b.orbit;
  // Fixed elements: the orbit's ellipse, about μ = n²a³ as the mean elements place it.
  const fixed = !rates || !Object.values(rates).some((x) => x !== undefined && x !== 0);
  return {
    parentId: b.parentId,
    t0: -Infinity,
    t1: Infinity,
    band: [a * (1 - e), a * (1 + e)],
    period: (2 * Math.PI) / meanMotion,
    arc: fixed
      ? orbitEllipse(meanMotion * meanMotion * a ** 3, bodyLocalState(sys, bodyId, 0))
      : null,
    state: (t, out) => copyState(bodyLocalState(sys, bodyId, t), out),
  };
}

/** A body that can be a proximity object: not major, with an orbit (S9-3). */
export const isMinorBody = (sys: BodySystem, id: BodyId): boolean => {
  const b = sys.bodies[id];
  return b !== undefined && !b.major && b.parentId !== null && b.orbit !== undefined;
};

/** The track of a ship that is a stack root (coasting or anchored), or null. */
function shipTrack(world: World, shipId: ShipId): Track | null {
  const ship = world.ships[shipId];
  if (!ship || !isAlive(ship) || ship.dockedTo !== null) return null;
  const traj = world.derived.trajectories[shipId];
  const version = String(traj?.version ?? 0);
  const ref: ProxRef = { kind: 'ship', id: shipId };
  if (isFlying(ship)) {
    if (!traj || traj.segments.length === 0) return null;
    return {
      ref,
      version,
      flying: true,
      surface: 0,
      windows: traj.segments.map((s) => segmentWindow(world.system, s)),
    };
  }
  if (ship.status === 'anchored' && ship.anchoredTo !== null) {
    if (!isMinorBody(world.system, ship.anchoredTo)) return null;
    const w = bodyWindow(world.system, ship.anchoredTo);
    if (!w) return null;
    const surface = getBody(world.system, ship.anchoredTo).radius;
    return { ref, version, flying: false, surface, windows: [w] };
  }
  return null;
}

function bodyTrack(sys: BodySystem, bodyId: BodyId): Track | null {
  if (!isMinorBody(sys, bodyId)) return null;
  const w = bodyWindow(sys, bodyId);
  if (!w) return null;
  const ref: ProxRef = { kind: 'body', id: bodyId };
  return { ref, version: '0', flying: false, surface: getBody(sys, bodyId).radius, windows: [w] };
}

function trackOf(world: World, ref: ProxRef): Track | null {
  return ref.kind === 'ship' ? shipTrack(world, ref.id) : bodyTrack(world.system, ref.id);
}

/** Every object: stack roots in ship order, then minor bodies in ID order. */
function allTracks(world: World): Track[] {
  const out: Track[] = [];
  for (const id of Object.keys(world.ships)) {
    const t = shipTrack(world, id);
    if (t) out.push(t);
  }
  for (const id of Object.keys(world.system.bodies).sort()) {
    const t = bodyTrack(world.system, id);
    if (t) out.push(t);
  }
  return out;
}

/**
 * Whether two objects can pair: one of them flies. So two bodies never pair, nor an anchored root
 * and a body (its own included).
 */
function canPair(x: Track, y: Track): boolean {
  return proxKey(x.ref) !== proxKey(y.ref) && (x.flying || y.flying);
}

/** Whether two tracks share a parent at all (the cheapest test). */
function shareParent(x: Track, y: Track): boolean {
  for (const wx of x.windows)
    for (const wy of y.windows) if (wx.parentId === wy.parentId) return true;
  return false;
}

// ---- The search -------------------------------------------------------------------------------

interface SearchOut {
  rendezvous: Rendezvous[];
  minima: ApproachInfo[];
  searchedTo: number;
  horizon: number | null;
  /** At least one window passed the band filter. */
  any: boolean;
}

const newState = (): StateVector => ({ r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } });

/**
 * The windows where both are around the same parent and that end after `from`, in time order.
 * Each starts at the later of the two windows' starts, never at `from` (S10-11).
 */
function commonWindows(
  x: Track,
  y: Track,
  from: number,
): { wx: TrackWindow; wy: TrackWindow; t0: number; t1: number }[] {
  const out: { wx: TrackWindow; wy: TrackWindow; t0: number; t1: number }[] = [];
  for (const wx of x.windows) {
    for (const wy of y.windows) {
      if (wx.parentId !== wy.parentId) continue;
      const t0 = Math.max(wx.t0, wy.t0);
      const t1 = Math.min(wx.t1, wy.t1);
      if (t1 > t0 && t1 > from && Number.isFinite(t0) && Number.isFinite(t1)) {
        out.push({ wx, wy, t0, t1 });
      }
    }
  }
  return out.sort((p, q) => p.t0 - q.t0);
}

/**
 * The block of a window's grid (start t0, step h) holding `from` (S10-11): its first and last
 * sample times, `t0 + i·h` for i a multiple of `APPROACH_MAX_STEPS`. The block holds `from` in
 * [start, end), and block 0 when `from` is before t0. Plain functions of the window and the
 * block index, so every search of the block samples the same times.
 */
export function blockAt(t0: number, h: number, from: number): { start: number; end: number } {
  const n = APPROACH_MAX_STEPS;
  const at = (b: number) => t0 + b * n * h;
  let b = from > t0 ? Math.floor((from - t0) / (n * h)) : 0;
  // Rounding may put `from` just outside the block computed; step to the one that holds it.
  while (b > 0 && at(b) > from) b--;
  while (at(b + 1) <= from) b++;
  return { start: at(b), end: at(b + 1) };
}

/**
 * Searches the pair from `from` (S9-4, S9-5, S10-11): band filter, sieve, Brent, rendezvous
 * intervals, over the block holding `from` in each window, keeping what is at or after `from`.
 * `full` refines every minimum and skips the band filter (for an approach list); otherwise only
 * the minima that may be in range are refined.
 */
function searchTracks(
  x: Track,
  y: Track,
  from: number,
  full: boolean,
  stats: ProximityStats | null,
): SearchOut {
  const surface = x.surface + y.surface;
  const limit = RENDEZVOUS_RANGE + surface;
  const rendezvous: Rendezvous[] = [];
  const minima: ApproachInfo[] = [];
  let searchedTo = from;
  let horizon: number | null = null;
  let any = false;
  const sx = newState();
  const sy = newState();
  for (const { wx, wy, t0: w0, t1: tEnd } of commonWindows(x, y, from)) {
    // An approach list wants every minimum, in range or not (S9-9): no band filter then.
    if (!full && !bandsOverlap(wx.band, wy.band, limit)) {
      if (stats) stats.bandSkipped++;
      searchedTo = tEnd;
      continue;
    }
    // Then the orbit filter (S10-20): two paths that never come within range can't hold a
    // rendezvous, and only a full search lists the minima out of range. The margin covers the
    // rounding between the conics and the propagated states.
    if (
      !full &&
      wx.arc &&
      wy.arc &&
      !orbitsMayMeet(wx.arc, wy.arc, limit + ORBIT_FILTER_MARGIN * (wx.band[1] + wy.band[1]))
    ) {
      if (stats) stats.orbitSkipped++;
      searchedTo = tEnd;
      continue;
    }
    any = true;
    if (stats) stats.searched++;
    const step = Math.min(wx.period, wy.period) / APPROACH_SAMPLES_PER_ORBIT;
    // The whole block holding `from`, not just its part after `from`: the rendezvous intervals'
    // pieces (and so their crossings) depend on where the search starts (S10-11).
    const block = blockAt(w0, step, from);
    const t0 = block.start;
    let t1 = tEnd;
    if (block.end < tEnd) {
      t1 = block.end;
      horizon = t1;
    }
    const rel: RelativeStateFn = (t, out) => {
      wx.state(t, sx);
      wy.state(t, sy);
      out.r.x = sy.r.x - sx.r.x;
      out.r.y = sy.r.y - sx.r.y;
      out.r.z = sy.r.z - sx.r.z;
      out.v.x = sy.v.x - sx.v.x;
      out.v.y = sy.v.y - sx.v.y;
      out.v.z = sy.v.z - sx.v.z;
      return out;
    };
    const found = closestApproaches(rel, { t0, t1, step, cutoff: full ? Infinity : limit });
    // No interval unless a minimum or an end of the window is in range (the separation is
    // monotonic from each end to the nearest listed or cut minimum, and cut ones are out of range).
    const scratch = newState();
    const sep = (t: number) => {
      const r = rel(t, scratch).r;
      return Math.hypot(r.x, r.y, r.z);
    };
    const intervals =
      found.some((m) => m.distance <= limit) || sep(t0) <= limit || sep(t1) <= limit
        ? separationIntervals(rel, found, {
            t0,
            t1,
            range: RENDEZVOUS_RANGE,
            speed: RENDEZVOUS_SPEED,
            surface,
          })
        : [];
    const parentId = wx.parentId;
    for (const iv of intervals) {
      if (iv.tEnd < from) continue;
      const last = rendezvous.at(-1);
      // A rendezvous running on across a window boundary is one rendezvous.
      if (last && last.tEnd === iv.tStart && last.parentId === parentId) last.tEnd = iv.tEnd;
      else rendezvous.push({ tStart: iv.tStart, tEnd: iv.tEnd, parentId, startsInside: false });
    }
    for (const m of found) {
      if (m.t < from) continue;
      minima.push({
        t: m.t,
        distance: Math.max(0, m.distance - surface),
        speed: m.speed,
        parentId,
        rendezvous: intervals.some((iv) => iv.tStart <= m.t && m.t <= iv.tEnd),
      });
    }
    searchedTo = t1;
    if (horizon !== null) break;
  }
  // A rendezvous in progress at `from` is kept from `from`, open at the start (S9-7).
  for (const r of rendezvous) {
    r.startsInside = r.tStart <= from;
    r.tStart = Math.max(r.tStart, from);
  }
  return { rendezvous, minima, searchedTo, horizon, any };
}

// ---- The pair cache -----------------------------------------------------------------------------

/** The object a ship's proximity goes through: its stack's root. */
function rootRef(world: World, shipId: ShipId): ProxRef | null {
  if (!world.ships[shipId]) return null;
  return { kind: 'ship', id: stackRoot(world, shipId).id };
}

/** The object of a ship's target, if it is a ship (through its root) or a minor body. */
export function targetObject(world: World, shipId: ShipId): ProxRef | null {
  const target = world.ships[shipId]?.target;
  if (!target) return null;
  switch (target.kind) {
    case 'ship':
      return rootRef(world, target.id);
    case 'body':
      return isMinorBody(world.system, target.id) ? { kind: 'body', id: target.id } : null;
    default: {
      const never: never = target;
      return never;
    }
  }
}

/** The pair keys some ship's approach list needs (searched in full). */
function wantedFull(world: World): Set<string> {
  const out = new Set<string>();
  for (const id of Object.keys(world.ships)) {
    const own = rootRef(world, id);
    const t = targetObject(world, id);
    if (own && t && proxKey(own) !== proxKey(t)) out.add(pairKeyOf(own, t).key);
  }
  return out;
}

/**
 * Brings the pair up to date: searches it again if a version changed, it lacks the minima an
 * approach list needs, or `force`. Returns whether it searched.
 */
function updatePair(
  world: World,
  x: Track,
  y: Track,
  needFull: boolean,
  force: boolean,
  touched: Set<string>,
): boolean {
  const prox = world.derived.proximity;
  const { key, a, b } = pairKeyOf(x.ref, y.ref);
  // Objects that can no longer pair (a ship just anchored to the body) lose their old pair, as a
  // rebuild would never make it (S10-10).
  if (!canPair(x, y)) {
    if (!prox.pairs[key]) return false;
    dropPair(world, key, touched);
    return true;
  }
  const [ta, tb] = proxKey(a) === proxKey(x.ref) ? [x, y] : [y, x];
  const version = `${ta.version}|${tb.version}`;
  const old = prox.pairs[key];
  if (!force && old && old.version === version && (old.full || !needFull)) return false;
  if (!force && !old && !shareParent(x, y)) return false;
  const now = world.clock.t;
  prox.stats.pairSearches++;
  const out = searchTracks(ta, tb, now, needFull, prox.stats);
  if (!sameRendezvous(old?.rendezvous ?? [], out.rendezvous)) {
    touched.add(proxKey(a));
    touched.add(proxKey(b));
  }
  if (!out.any && out.horizon === null) {
    if (old) {
      delete prox.pairs[key];
      prox.byObject = null;
    }
    return true;
  }
  if (!old) prox.byObject = null;
  prox.pairs[key] = {
    pairKey: key,
    a: { ...a },
    b: { ...b },
    version,
    searchedFrom: now,
    searchedTo: out.searchedTo,
    rendezvous: out.rendezvous,
    minima: out.minima,
    full: needFull,
    horizon: out.horizon,
  };
  return true;
}

function sameRendezvous(x: readonly Rendezvous[], y: readonly Rendezvous[]): boolean {
  if (x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) {
    const p = x[i]!;
    const q = y[i]!;
    if (p.tStart !== q.tStart || p.tEnd !== q.tEnd || p.parentId !== q.parentId) return false;
  }
  return true;
}

/** Deletes a pair, noting its objects if it had rendezvous. */
function dropPair(world: World, key: string, touched: Set<string>): void {
  const p = world.derived.proximity.pairs[key];
  if (!p) return;
  if (p.rendezvous.length > 0) {
    touched.add(proxKey(p.a));
    touched.add(proxKey(p.b));
  }
  delete world.derived.proximity.pairs[key];
  world.derived.proximity.byObject = null;
}

/**
 * Rebuilds every ship's approach list from the pairs (S9-9), noting the ships whose list changed
 * in `touched` (as `ship:<id>`).
 */
function updateApproaches(world: World, touched: Set<string>): void {
  const d = world.derived;
  const next: Record<ShipId, ApproachInfo[]> = {};
  for (const id of Object.keys(world.ships)) {
    const ship = world.ships[id]!;
    if (!isAlive(ship)) continue;
    const t = targetObject(world, id);
    const own = rootRef(world, id);
    if (!t || !own) continue;
    if (proxKey(own) === proxKey(t)) {
      const old = d.approaches[id];
      next[id] = old && old.length === 0 ? old : [];
      continue;
    }
    const pair = d.proximity.pairs[pairKeyOf(own, t).key];
    const old = d.approaches[id];
    const list = pair ? pair.minima : [];
    // Keep the old array when nothing changed, so consumers can compare by identity.
    next[id] = old && sameApproaches(old, list) ? old : list.map((m) => ({ ...m }));
  }
  for (const id of new Set([...Object.keys(d.approaches), ...Object.keys(next)])) {
    if (d.approaches[id] !== next[id]) touched.add(proxKey({ kind: 'ship', id }));
  }
  d.approaches = next;
}

function sameApproaches(x: readonly ApproachInfo[], y: readonly ApproachInfo[]): boolean {
  if (x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) {
    const p = x[i]!;
    const q = y[i]!;
    if (p.t !== q.t || p.distance !== q.distance || p.speed !== q.speed) return false;
    if (p.parentId !== q.parentId || p.rendezvous !== q.rendezvous) return false;
  }
  return true;
}

/** Queues the single `proximity-horizon` event at the earliest pair horizon (S9-5, S9-7). */
function queueHorizon(world: World): void {
  const d = world.derived;
  let next = Infinity;
  for (const p of Object.values(d.proximity.pairs)) {
    if (p.horizon !== null && p.horizon < next) next = p.horizon;
  }
  d.proximity.nextHorizon = Number.isFinite(next) ? next : null;
  removeWhere(d.events, (e) => e.type === 'proximity-horizon');
  if (Number.isFinite(next)) {
    const t = Math.max(next, world.clock.t);
    push(d.events, t, { type: 'proximity-horizon' }, PROXIMITY_RANK, 'horizon');
  }
}

// ---- Docking events (S9-6, S9-7) ------------------------------------------------------------------

/** The next docking of an armed ship: when, with what, and through which pair. */
export interface DockPlan {
  t: number;
  with: ProxRef;
  pair: PairResult;
}

/**
 * When the armed ship docks with its target (S9-6): at the start of their next rendezvous, or now
 * if one is in progress. Null if it isn't armed, isn't flying, has no ship or minor-body target,
 * or has no rendezvous with it in the span.
 */
export function nextDock(world: World, shipId: ShipId): DockPlan | null {
  const ship = world.ships[shipId];
  if (!ship || !ship.dockArmed || !isFlying(ship) || ship.dockedTo !== null) return null;
  const target = targetObject(world, shipId);
  const own: ProxRef = { kind: 'ship', id: shipId };
  if (!target || proxKey(target) === proxKey(own)) return null;
  const pair = world.derived.proximity.pairs[pairKeyOf(own, target).key];
  if (!pair) return null;
  const now = world.clock.t;
  const r = pair.rendezvous.find((x) => x.tEnd >= now);
  return r ? { t: Math.max(r.tStart, now), with: target, pair } : null;
}

/** Replaces every `dock` event: one per armed ship with a docking ahead (S9-7). */
function queueDockEvents(world: World): void {
  const d = world.derived;
  removeWhere(d.events, (e) => e.type === 'dock');
  for (const id of Object.keys(world.ships)) {
    const plan = nextDock(world, id);
    if (!plan) continue;
    push(
      d.events,
      plan.t,
      {
        type: 'dock',
        shipId: id,
        with: { ...plan.with },
        pairKey: plan.pair.pairKey,
        pairVersion: plan.pair.version,
      },
      PROXIMITY_RANK,
      `dock:${tieSeq(world.ships[id]!.seq)}`,
    );
  }
}

/**
 * After a proximity update: the horizon, the dock events, and the alarms of the ships whose
 * rendezvous or approach lists changed (or that are armed, for their docking), S9-8.
 */
function settle(world: World, touched: Set<string>): void {
  queueHorizon(world);
  queueDockEvents(world);
  for (const id of Object.keys(world.ships)) {
    if (world.ships[id]!.dockArmed || touched.has(proxKey({ kind: 'ship', id }))) {
      scheduleShipAlarms(world, id);
    }
  }
}

/** Re-queues the dock events and the ship's alarms after its arming changed (S9-6). */
export function refreshDocking(world: World, shipId: ShipId): void {
  settle(world, new Set([proxKey({ kind: 'ship', id: shipId })]));
}

// ---- The entry points -----------------------------------------------------------------------------

export interface RefreshProximityOptions {
  /**
   * `'target'`: search only the ship–target pair (while a node is dragged, S9-5). The ship's
   * other pairs keep their stale versions, and the next `refreshProximity` without this option
   * (at the drag's end) searches them.
   */
  only?: 'target';
}

/**
 * Searches again every pair that includes the ship's object whose versions changed, and updates
 * the approach lists (its own and those targeting it). A docked member or a destroyed ship has
 * no object: its pairs are dropped. Cheap when nothing changed.
 */
export function refreshProximity(
  world: World,
  shipId: ShipId,
  opts: RefreshProximityOptions = {},
): void {
  const prox = world.derived.proximity;
  const own = shipTrack(world, shipId);
  const key = proxKey({ kind: 'ship', id: shipId });
  const touched = new Set<string>();
  if (!own) {
    for (const k of Object.keys(prox.pairs)) {
      const p = prox.pairs[k]!;
      if (proxKey(p.a) === key || proxKey(p.b) === key) dropPair(world, k, touched);
    }
  } else {
    const full = wantedFull(world);
    let partners: Track[];
    if (opts.only === 'target') {
      const t = targetObject(world, shipId);
      const track = t ? trackOf(world, t) : null;
      partners = track ? [track] : [];
    } else {
      partners = allTracks(world);
    }
    for (const other of partners) {
      const k = pairKeyOf(own.ref, other.ref).key;
      updatePair(world, own, other, full.has(k), false, touched);
    }
    // Pairs with objects that no longer exist (docked, destroyed, removed).
    if (opts.only !== 'target') {
      const live = new Set(partners.map((t) => proxKey(t.ref)));
      for (const k of Object.keys(prox.pairs)) {
        const p = prox.pairs[k]!;
        const other = proxKey(p.a) === key ? p.b : proxKey(p.b) === key ? p.a : null;
        if (other && !live.has(proxKey(other))) dropPair(world, k, touched);
      }
    }
  }
  updateApproaches(world, touched);
  settle(world, touched);
}

/** All pairs and approach lists (rebuildDerived). */
export function rebuildProximity(world: World): void {
  const stats = world.derived.proximity?.stats ?? emptyProximity().stats;
  world.derived.proximity = { ...emptyProximity(), stats };
  const tracks = allTracks(world);
  const full = wantedFull(world);
  const touched = new Set<string>();
  for (let i = 0; i < tracks.length; i++) {
    for (let j = i + 1; j < tracks.length; j++) {
      const x = tracks[i]!;
      const y = tracks[j]!;
      updatePair(world, x, y, full.has(pairKeyOf(x.ref, y.ref).key), false, touched);
    }
  }
  updateApproaches(world, touched);
  // rebuildDerived schedules every alarm afterwards.
  queueHorizon(world);
  queueDockEvents(world);
}

/**
 * The ship's approach list after its target changed (S9-9): searches its pair with the target in
 * full if it wasn't, and rebuilds the lists. Called by `setTarget` and `clearTargetsOf`.
 */
export function refreshApproaches(world: World, shipId: ShipId): void {
  const own = rootRef(world, shipId);
  const t = targetObject(world, shipId);
  const touched = new Set<string>([proxKey({ kind: 'ship', id: shipId })]);
  if (own && t && proxKey(own) !== proxKey(t)) {
    const x = trackOf(world, own);
    const y = trackOf(world, t);
    if (x && y) updatePair(world, x, y, true, false, touched);
  }
  updateApproaches(world, touched);
  settle(world, touched);
}

/** Searches again, from now, every pair whose span ended (the `proximity-horizon` event, S9-5). */
export function searchExpiredPairs(world: World): void {
  const prox = world.derived.proximity;
  const now = world.clock.t;
  const full = wantedFull(world);
  const touched = new Set<string>();
  for (const k of Object.keys(prox.pairs)) {
    const p = prox.pairs[k];
    if (!p || p.horizon === null || p.horizon > now) continue;
    const x = trackOf(world, p.a);
    const y = trackOf(world, p.b);
    if (!x || !y) {
      dropPair(world, k, touched);
      continue;
    }
    updatePair(world, x, y, p.full || full.has(k), true, touched);
  }
  updateApproaches(world, touched);
  settle(world, touched);
}

/** The pair's result, or null; refs naming docked members go through their roots. */
export function pairOf(world: World, x: ProxRef, y: ProxRef): PairResult | null {
  const rx = x.kind === 'ship' ? rootRef(world, x.id) : x;
  const ry = y.kind === 'ship' ? rootRef(world, y.id) : y;
  if (!rx || !ry || proxKey(rx) === proxKey(ry)) return null;
  return world.derived.proximity.pairs[pairKeyOf(rx, ry).key] ?? null;
}

/** The rendezvous in progress at t for the pair, or null. */
export function rendezvousAt(world: World, a: ProxRef, b: ProxRef, t: number): Rendezvous | null {
  const pair = pairOf(world, a, b);
  if (!pair) return null;
  return pair.rendezvous.find((r) => r.tStart <= t && t <= r.tEnd) ?? null;
}

/**
 * The objects the ship's stack is in rendezvous with at t, its target first, then by distance
 * (S9-21). Ships are given by their stack roots.
 */
export function rendezvousWith(world: World, shipId: ShipId, t: number): ProxRef[] {
  const own = rootRef(world, shipId);
  if (!own) return [];
  const key = proxKey(own);
  const found: { ref: ProxRef; d: number }[] = [];
  for (const p of pairsOf(world, own)) {
    const other = proxKey(p.a) === key ? p.b : proxKey(p.b) === key ? p.a : null;
    if (!other || !p.rendezvous.some((r) => r.tStart <= t && t <= r.tEnd)) continue;
    found.push({ ref: { ...other }, d: separationAt(world, own, other, t) });
  }
  const target = targetObject(world, shipId);
  const tk = target ? proxKey(target) : null;
  found.sort((p, q) => {
    const pt = proxKey(p.ref) === tk ? 0 : 1;
    const qt = proxKey(q.ref) === tk ? 0 : 1;
    return pt - qt || p.d - q.d || (proxKey(p.ref) < proxKey(q.ref) ? -1 : 1);
  });
  return found.map((f) => f.ref);
}

/** Separation from the surface at t (Infinity if they aren't around one parent then). */
function separationAt(world: World, x: ProxRef, y: ProxRef, t: number): number {
  const tx = trackOf(world, x);
  const ty = trackOf(world, y);
  if (!tx || !ty) return Infinity;
  const wx = tx.windows.find((w) => w.t0 <= t && t <= w.t1);
  const wy = ty.windows.find((w) => w.t0 <= t && t <= w.t1 && w.parentId === wx?.parentId);
  if (!wx || !wy) return Infinity;
  const a = wx.state(t, newState());
  const b = wy.state(t, newState());
  const d = Math.hypot(b.r.x - a.r.x, b.r.y - a.r.y, b.r.z - a.r.z);
  return Math.max(0, d - tx.surface - ty.surface);
}

/** The ship's approach list from t on (default now): the next approach is the first (S9-9). */
export function approachesFor(world: World, shipId: ShipId, t = world.clock.t): ApproachInfo[] {
  return (world.derived.approaches[shipId] ?? []).filter((a) => a.t >= t);
}

/**
 * Approaches between a path and a target object, from t0 (for drafts and the tools, S9-10,
 * S9-16): the same search as a pair's, with every minimum refined, over the span from t0.
 */
export function approachesOn(
  world: World,
  segments: readonly Segment[],
  target: ProxRef,
  t0: number,
): ApproachInfo[] {
  const ref = target.kind === 'ship' ? rootRef(world, target.id) : target;
  const other = ref ? trackOf(world, ref) : null;
  if (!other || segments.length === 0) return [];
  const path: Track = {
    ref: { kind: 'ship', id: '' },
    version: '',
    flying: true,
    surface: 0,
    windows: segments.map((s) => segmentWindow(world.system, s)),
  };
  return searchTracks(path, other, t0, true, null).minima;
}

/** The object's name: the ship's or the body's. */
export function proxName(world: World, ref: ProxRef): string {
  return ref.kind === 'ship'
    ? (world.ships[ref.id]?.name ?? ref.id)
    : (world.system.bodies[ref.id]?.name ?? ref.id);
}

/**
 * Every rendezvous of the ship's stack with any object (S9-24), in time order: the pairs of its
 * root, with the other object of each.
 */
export function stackRendezvous(
  world: World,
  shipId: ShipId,
): { with: ProxRef; rendezvous: Rendezvous }[] {
  const own = rootRef(world, shipId);
  if (!own) return [];
  const key = proxKey(own);
  const out: { with: ProxRef; rendezvous: Rendezvous }[] = [];
  for (const p of pairsOf(world, own)) {
    const other = proxKey(p.a) === key ? p.b : proxKey(p.b) === key ? p.a : null;
    if (!other) continue;
    for (const r of p.rendezvous) out.push({ with: other, rendezvous: r });
  }
  return out.sort((x, y) => x.rendezvous.tStart - y.rendezvous.tStart);
}
