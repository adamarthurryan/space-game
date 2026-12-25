# Performance at scale (sprint 10, steps 5 and 6b)

The measurements and fixes of [sprint 10](../archive/sprint-10.md)'s performance step (S10-16 to S10-21), and the worker decision (S10-21).

## What was measured

**The stress scene** (S10-17, `gen/stressScenario.ts`): the real solar system with all 500 SBDB asteroids (S10-16) and 100 ships. 40 are in Earth orbit (6 co-orbital pairs within 50 km, each follower targeting its leader), 15 lunar, 15 on heliocentric transfers, 10 at Jupiter, 10 beside minor bodies, and 10 on escape and flyby paths. 46 ships have 1–3 nodes. There are 6 fleets, 3 docked stacks, an anchored root, and alarms (the default impact alarm, a global SOI change, a fleet rendezvous and 8 node alarms).

**The fixes were measured with 30 asteroids, the result with 500.** The SBDB fetch was blocked while the fixes were made, so the "Before" and "After (30)" columns below are with sprint 8's 30 asteroids, and the 500 were first estimated with 470 synthetic minor bodies. The real 500 (sprint 8's 30, the 300 largest numbered main-belt asteroids, the 150 brightest numbered near-Earth asteroids and 20 Jupiter trojans, S10-16) were fetched afterwards, and the "500 asteroids" columns are measured with them. 20 of the 500 are major, with an SOI (9 of the 30).

**Headless sim benchmark** (`npm run perf`, `src/game/stress.perf.ts`, S10-19). Node on the build machine, single thread. It covers three things:

- the load, `rebuildDerived` on the built scene, best of three;
- a gizmo-drag node edit on a pair follower (its trajectory and the pair with its target), 60 edits;
- 2 sim years at ×10⁷ in 1/60 s frames, going back to ×10⁷ after every drop to ×1. That is 494 frames, 144 of them ending in a drop (mostly the global SOI-change alarm).

**Browser report** (`test/smoke/perf.mjs`, S10-19). Headless Chrome with software rendering (SwiftShader), dev build, 1400 × 800. The stress scene is loaded with the Fleets tab open, then runs 20 s of wall time at ×10⁷. The `frame` time is the `requestAnimationFrame` callback: every stage, layer and the draw call. React commits run outside it and are listed separately (dev-mode React, which is several times slower than production). The frame rate is limited by SwiftShader's compositing, so the frame count is a rough guide only.

## Budgets (headless, S10-19)

| | Budget | Before (30) | After (30) | After, 500 asteroids |
| --- | --- | --- | --- | --- |
| `advanceWorld` median | ≤ 4 ms | 131.4 ms | 2.7 ms | 3.3–3.7 ms |
| `advanceWorld` p95 | ≤ 12 ms | 202.5 ms | 6.8 ms | 9.0–11.5 ms |
| `advanceWorld` max | ≤ 50 ms | 282.7 ms | 22.6 ms | 24–39 ms |
| `rebuildDerived` (a load) | ≤ 1.5 s | 2.87 s | 0.17 s | 0.40–0.50 s |
| node edit (drag), median | ≤ 4 ms | 5.24 ms | 1.44 ms | 1.42–1.59 ms |
| node drag end (all the ship's pairs) | — | 45 ms | 1.3 ms | 2.3 ms |
| sim work for 2 years at ×10⁷ | — | 59.2 s | 1.6 s | 1.9–2.0 s |
| `createStressWorld` | — | 3.8 s | 0.34 s | 0.63–0.68 s |

The 500-asteroid column is the range over seven runs of `npm run perf` on the build machine (single thread, nothing else running). Every run met every budget.

The time per sim area, from the handlers by event type over the 2-year run:

| Area | Before (30): count, total | After (30): count, total | 500 asteroids: count, total |
| --- | --- | --- | --- |
| `proximity-horizon` (pair re-searches) | 9598, 55.6 s | 891, 1.19 s | 891, 1.19–1.25 s |
| `node` (execution and its refresh) | 92, 2.44 s | 92, 0.23 s | 92, 0.40–0.48 s |
| `soi-change` | 43, 1.14 s | 43, 0.17 s | 43, 0.25–0.29 s |
| `alarm` | 52, 17 ms | 52, 2 ms | 52, 2 ms |

Proximity search:

- Pairs kept: 1293 before, 31 after, 31 with the 500.
- Windows sieved at a load: 2734 before, 42 after (2957 dropped by the new orbit filter). With the 500: 42 sieved, out of 19 312 pair searches (24 467 windows band-skipped, 13 835 orbit-skipped).
- Pair searches over the run: 24 376 before, 7783 after, 37 618 with the 500. Most are filtered at once.

## The fixes, in S10-20's order, measured after each

1. **(a) Fleets tab and strip.** `upcomingEvents` called `stackRendezvous`, which scanned every pair (1293) for each ship, so the Fleets tab's rows cost O(ships × pairs). A per-object pair index (`derived.proximity.byObject`, built on demand and cleared when a pair is added or removed) makes it O(own pairs). `ShipRow` is memoised on its content.
   - `fleetGroups` for 100 ships: 32.6 ms → 4.3 ms (node).
   - In the browser, the sidebar's React commits: 158 ms → 23 ms (median, dev build), and 51 → 148 frames in the 20 s.
   - Rows are not memoised by trajectory version: with the index, they are cheap enough.
2. **(b) Trajectory geometry.** Already rebuilt only for ships whose trajectory version changed (`TrajectoryLayer.linesFor`), so this needed no change. The layer's remaining 4 ms median comes from re-sampling, each frame, the current orbit of the ships around the frame body. That is the next candidate if the layer grows.
3. **(c) Labels.** 1.0 ms median, 4.7 ms p95 for about 130 bodies and ships: no change.
4. **(d) The proximity search.** This was almost all of the cost. Each pair of objects around one parent whose radial bands overlapped (most of them: 40 Earth orbits from LEO to GEO) was sieved over 2048 steps at each span horizon. At ×10⁷ that is several horizon events a frame. In steps, each measured:
   - **The orbit filter**, after the band filter (`orbital/approach.ts` `orbitsMayMeet`): a conservative branch and bound on the minimum distance between the two windows' conics. It never cuts a pair that can come within range. A pair whose orbits never come within 0.5 km can't have a rendezvous, so it isn't sieved and gets no span horizon. The first version handled ellipses only: load 2.9 s → 1.9 s, frame median 131 → 6.3 ms. With hyperbola arcs (escape and flyby windows): load → 0.47 s.
   - **A faster propagator for the sieve** (`orbital/propagate.ts` `ellipticPropagator`): Kepler's equation in the change of eccentric anomaly, about 2.5 times faster than the universal-variable `propagateInto`, agreeing to 1e-11 relative. It is a pure function of the time, so a reload's search gives the same numbers (S10-10). Frame median 6.4 → 3.6 ms, node edit 3.3 → 1.5 ms.
   - **Tighter filter bounds** (each piece of a conic within its sagitta of its chord, instead of within a·h of its midpoint), and the windows memoised by segment and body (a pure cache), so `refreshProximity` no longer rebuilds every object's windows. A refresh with nothing changed: 2.2 → 0.8 ms.
   - **SOI entries** (not in S10-20's list, but the node handler's maximum needed it): the trajectory's search for an SOI entry into a child now skips a child whose belt the path never comes near. The belt is the child's radius band and plane slab, which hold while only its node and periapsis precess. A Jupiter orbit's trajectory went from 60 ms to under 1 ms, and the frame max from 68 to 23 ms.
   - S9's fallback (searching untargeted, unplanned pairs only when one changes) was **not needed**, so the sprint 9 behaviour is kept.
5. **(e) Alarm reschedule storms.** Ship alarm schedules are 2 a frame (median), 4 at the p95, and 1055 over the run. Alarm handlers total 2 ms. There is no storm, so no change.
6. **(f) `visibleSet` and the System tree.** `visibleSet` runs only when its inputs change. The Asteroids group is collapsed by default, its rows are drawn only when expanded, and search filters them (this was already so from S8-22). With the 500: the Asteroids group (499 rows, Ceres being with the planets) takes about 0.6 s to expand in the smoke test's headless dev build (`transfers.mjs`, Playwright's overhead included), search narrows it to its matches, and collapsed it draws no rows. No change.
7. **(g) Per-frame allocations in the layers.** All layers together: 5.0 ms median, 9.8 ms p95, most of it the trajectory re-sampling of (b). Not addressed.

## Browser report (`test/smoke/perf.mjs`)

| | Before (30) | After (a) (30) | After (d) (30) | 500 asteroids |
| --- | --- | --- | --- | --- |
| frames in 20 s | 51 | 148 | 249 | 199–206 |
| `frame` median / p95 / max, ms | 41.0 / 144 / 192 | 32.8 / 139 / 187 | 11.3 / 25.2 / 35.5 | 16.2 / 40.0 / 62.6 |
| `clock` (the sim) median / p95 | 27.7 / 124 | 23.3 / 124 | 0.4 / 10.2 | 2.0 / 21.7 |
| `layers` median / p95 | 7.0 / 12.5 | 6.0 / 9.8 | 5.0 / 9.8 | 5.4 / 11.7 |
| `labels` median / p95 | 2.4 / 6.4 | 1.1 / 4.7 | 1.0 / 4.7 | 1.8 / 6.4 |
| `render` (the draw call) median | 2.6 | — | 2.2 | 2.6 |
| React sidebar, ms per commit (dev) | 158 / 250 | 23 / 62 | 11.4 / 31.9 | 12.6 / 36.6 |
| stress scene load | 3.0 s | — | 0.43 s | 1.13 s |

The 500-asteroid column is from `npm run smoke`'s `perf.mjs`. A run with the 30 on the same machine and day gave a frame of 11.2 / 23.7 / 38.4 ms and a clock of 0.2 / 9.9 ms, so the difference is the asteroids, not the machine. Runs vary by ±20 % on this machine. 60 fps in a real browser with GPU rendering is to be checked by hand (S10-19).

## With the real 500 asteroids

The synthetic estimate (470 made-up minor bodies, measured beside the smoke suite) was a load of 0.38–0.55 s and an `advanceWorld` median of 3.4 ms, p95 9.1 ms, max 25.7 ms. The real 500 come out the same: a load of 0.40–0.50 s, median 3.3–3.7 ms, p95 9.0–11.5 ms, max 24–39 ms. The budgets hold, with less headroom than with 30: about 10 % on the median and on the worst p95.

Where the extra time goes, from a CPU profile of the 2-year run:

- **A ship's refresh against the minor bodies.** After a node or an SOI change, `refreshProximity` checks the ship's new windows against every object in the same SOI. Around the Sun that is now 500 asteroids. The band filter passes many of them, and the orbit filter (`orbitsMayMeet`) then drops them, at about 2 ms per refresh. That is why the `node` and `soi-change` handlers take about twice as long as with the 30. The re-searches on `proximity-horizon` are unchanged, because they are between pairs that were kept, and no asteroid pair is kept.
- **SOI entries.** 20 asteroids now have an SOI, against 9, so a path through the belt (the escape hyperbolas, the Jupiter transfers) checks more sphere entries.
- **A load** searches 19 312 pairs, against 2788 with the 30, almost all of them dropped by the band or the orbit filter. Its proximity part takes about 390 ms, against 120 ms.

In the browser, each frame covers about two days of sim time at ×10⁷, so most frames handle a node or an SOI change, and the `clock` stage's median rises from 0.2 to 2 ms. Labels go from 1.0 to 1.8 ms for about 600 bodies and ships.

If the budgets tighten, the first fix is a cheaper first test of a ship's window against an asteroid, before the orbit filter. For example, it could compare the ship's window with a precomputed bound on each asteroid's orbit, or keep a per-asteroid list of the bands it crosses.

## Target-only rendezvous (step 6b, S10-30)

The user's decision after the measurements above: the rendezvous search runs only between a ship and its target (and so between an undocked ship and what it left, whose target it becomes). There are no untargeted pairs to screen, so the band and orbit filters and the per-object pair index are gone, and a ship's refresh no longer checks its windows against the 500 asteroids. Measured on the same machine and day, before (the tree at step 6) and after, three runs of `npm run perf` each:

| | Budget | Before (all pairs, 500) | After (target only, 500) |
| --- | --- | --- | --- |
| `advanceWorld` median | ≤ 4 ms | 3.0–3.5 ms | 2.5–2.6 ms |
| `advanceWorld` p95 | ≤ 12 ms | 9.2–9.4 ms | 5.6–6.2 ms |
| `advanceWorld` max | ≤ 50 ms | 25–27 ms | 22–26 ms |
| `rebuildDerived` (a load) | ≤ 1.5 s | 0.40–0.44 s | 0.062–0.073 s |
| — of which proximity | — | 364–368 ms | 13–16 ms |
| node edit (drag), median | ≤ 4 ms | 1.41–1.48 ms | 1.40–1.46 ms |
| node drag end | — | 1.9–3.2 ms | 0.2 ms |
| sim work for 2 years at ×10⁷ | — | 1.84–1.93 s | 1.38–1.51 s |
| `createStressWorld` | — | 0.62–0.70 s | 0.20–0.22 s |
| `node` handler: total, mean per call | — | 0.40–0.43 s, 3.4–3.7 ms | 0.09–0.11 s, 0.55–0.70 ms |
| `soi-change` handler: total, mean | — | 0.25 s, 4.4–4.7 ms | 0.12–0.15 s, 1.0 ms |
| `proximity-horizon`: count, total | — | 891, 1.18–1.24 s | 891, 1.15–1.24 s |
| pairs kept; pair searches at a load | — | 31; 19 312 | 15; 15 |

The 15 pairs are the 6 co-orbital followers and the 9 prospectors that target minor bodies. The horizon re-searches are unchanged: they were already all on target pairs, and are now most of the proximity cost. The node edit is unchanged too: it was the follower's target pair already.

Browser report (`perf.mjs`, same machine, back to back):

| | Before (all pairs, 500) | After (target only, 500) |
| --- | --- | --- |
| frames in 20 s | 193 | 201–219 |
| `frame` median / p95 / max, ms | 16.8 / 41.8 / 72.5 | 12.4–13.7 / 23.9–26.5 / 34–35 |
| `clock` (the sim) median / p95 | 2.4 / 24.0 | 0.4–0.5 / 5.8–6.3 |
| `layers` median / p95 | 5.7 / 13.1 | 5.4–5.7 / 10.5–12.2 |
| `labels` median / p95 | 2.1 / 6.2 | 1.8–2.1 / 6.5–6.6 |
| React sidebar, ms per commit (dev) | 12.0 / 39.6 | 10.7–12.7 / 28.7–37.1 |
| stress scene load | 1.09 s | 0.30–0.37 s |

The sim's share of the frame is back below what it was with 30 asteroids, and the frame's p95 is now set by the layers, labels and React rather than the sim.

## The worker decision (S10-21)

**Nothing moves to a worker.** After the cheap main-thread fixes, the stress scene meets every sim budget at ×10⁷ with room to spare:

- `advanceWorld`: median 2.7 ms against 4, p95 6.8 against 12, max 23 against 50 (with the 30 asteroids). With the real 500: median 3.3–3.7, p95 9.0–11.5, max 24–39;
- a load: 0.17 s against 1.5 s (0.40–0.50 s with the 500);
- a node edit: 1.4 ms against 4 (1.4–1.6 ms with the 500).

The cost that was there was in proximity searches, and it was algorithmic: pairs that can never meet were searched forever. Batch jobs in the job worker would only have hidden it, and would have made results arrive a frame late. The whole sim stays on the main thread. With the real 500 asteroids the budgets still hold, so the decision stands. Target-only rendezvous (S10-30) then took the sim's p95 from about 9 to 6 ms and a load from 0.4 to 0.07 s, which leaves more room still. Moving the sim is to be looked at again with the economy (milestone 3).

What would come next if the budgets tighten:

- the trajectory layer's per-frame re-sampling;
- the Fleets tab's per-commit cost (about 10 ms in dev React at ×10⁷, where the world version changes every frame);
- the `proximity-horizon` re-searches of target pairs (about 1.3 ms each), for example a longer block for pairs far out of range.

## Finite burns (sprint 11, step 8)

Every node is now a finite burn, integrated through gravity and mass loss (`orbital/integrate.ts`). The stress scene's own nodes are small (under 60 m/s, a few seconds of Starship), so its last 4 free Earth orbiters became Heavy Tankers with one burn of 1–2.5 km/s each (10–20 minutes, `STRESS_TANKERS`), and `npm run perf` gained a planning-tool benchmark: Hohmann to the Moon with capture, previewed and corrected for its finite burns (S11-20), from a Starship (200 km) and a Heavy Tanker (2 200 km), budget 50 ms median. The sim budgets, `npm run perf` on one machine and day (the sprint 10 column is from the closing review, on another day):

| | Budget | Sprint 10 close | Sprint 11, scene as before | Sprint 11, with the tankers |
| --- | --- | --- | --- | --- |
| `advanceWorld` median | ≤ 4 ms | 2.5–2.6 ms | 1.98 ms | 1.79–1.93 ms |
| `advanceWorld` p95 | ≤ 12 ms | 5.6–6.2 ms | 4.42 ms | 4.18–4.38 ms |
| `advanceWorld` max | ≤ 50 ms | 22–26 ms | 14.8 ms | 14.9–15.6 ms |
| `rebuildDerived` (a load) | ≤ 1.5 s | 62–73 ms | 55–64 ms | 53–73 ms |
| node edit (drag), median | ≤ 4 ms | 1.40–1.46 ms | 1.21 ms | 1.25–1.41 ms |
| `burn-start` / `burn-end` handlers: count, median | — | (`node`: 0.55–0.70 ms mean) | 92, 0.61 / 0.45 ms | 96, 0.50–0.69 / 0.37–0.49 ms |
| Hohmann preview, Starship / Tanker, median | ≤ 50 ms | — | — | 11.2–12.3 / 10.8–13.1 ms |

Burns cost the sim little: a chemical burn is 20–60 integrator steps, and execution reuses the integrated end state. The tankers' four long burns add 4 burn events each way and leave the frame numbers within the run-to-run spread. A tool's preview with its correction is a fifth of its budget.

Browser report (`perf.mjs`, with the tankers, 20 s at ×10⁷): 218 frames; `frame` median / p95 / max 13.2 / 22.2 / 39.9 ms; `clock` 0.8 / 5.9; `layers` 5.4 / 9.8 (the trajectory layer 4.7 / 9.0, ribbons included); `labels` 1.4 / 5.1; `render` 3.4 / 5.7; React sidebar 8.6 / 26.6 ms a commit (dev). Against sprint 10's 12.4–13.7 / 23.9–26.5 / 34–35 the frame is unchanged; the worker decision (S10-21) stands.

## Sprint 12 (step 7)

Sprint 12 adds path picking (`frame.pathScreen`, projected only when a pick needs it, S12-40), dashes laid out by arc length (S12-37) and ribbon decimation (S12-38). Measured on one machine and day against the commit before the sprint (`908bead`), since this machine is slower than sprint 11's:

| | Budget | Before sprint 12 | Sprint 12 |
| --- | --- | --- | --- |
| `advanceWorld` median / p95 / max | ≤ 4 / 12 / 50 ms | 2.54–2.58 / 5.96–6.13 / 21.7–21.9 | 2.55–2.57 / 5.64–5.89 / 21.8–22.3 |
| node edit (drag), median | ≤ 4 ms | 1.59–1.61 ms | 1.59–1.62 ms |
| Hohmann preview, Starship / Tanker, median | ≤ 50 ms | 16.3–17.1 / 15.8–16.6 ms | 16.1–16.4 / 15.6–15.8 ms |

Browser report (`perf.mjs`, SwiftShader, 20 s at ×10⁷): before, 270 frames, `frame` 16.3 / 28.3 / 53.9 ms, `layer:trajectories` 6.0 / 12.0, `labels` 1.8 / 6.3; sprint 12, two runs, 307 frames, `frame` 15.1–15.4 / 26.7–27.5 / 51–58 ms, `layer:trajectories` 5.7–5.9 / 11.8–12.4, `labels` 1.7–1.8 / 5.5–5.9, `render` 3.8–4.0. No regression: the differences are within the run-to-run spread. SwiftShader frame times are only indicative; 60 fps on a GPU is still to be checked by hand.
