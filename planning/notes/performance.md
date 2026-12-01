# Performance at scale (sprint 10, step 5)

The measurements and fixes of [sprint 10](../sprint-10.md)'s performance step (S10-16 to S10-21), and the worker decision (S10-21).

## What was measured

**The stress scene** (S10-17, `gen/stressScenario.ts`): the real solar system with 100 ships. 40 are in Earth orbit (6 co-orbital pairs within 50 km, each follower targeting its leader), 15 lunar, 15 on heliocentric transfers, 10 at Jupiter, 10 beside minor bodies, and 10 on escape and flyby paths. 46 ships have 1–3 nodes. There are 6 fleets, 3 docked stacks, an anchored root, and alarms (the default impact alarm, a global SOI change, a fleet rendezvous and 8 node alarms).

**Only 30 asteroids, not 500.** The SBDB query API (`ssd-api.jpl.nasa.gov`) was blocked from the build session (the proxy refused the connection), so `gen/data/asteroids.ts` still has sprint 8's 30 (S10-16 is not done). The scene uses those 30. To estimate the cost with 500, the benchmark was run once by hand with 470 synthetic minor bodies added to the system (300 main-belt, 150 near-Earth, 20 trojans, from a seeded generator). That run's numbers are in the last section.

**Headless sim benchmark** (`npm run perf`, `src/game/stress.perf.ts`, S10-19). Node on the build machine, single thread. It covers three things:

- the load, `rebuildDerived` on the built scene, best of three;
- a gizmo-drag node edit on a pair follower (its trajectory and the pair with its target), 60 edits;
- 2 sim years at ×10⁷ in 1/60 s frames, going back to ×10⁷ after every drop to ×1. That is 494 frames, 144 of them ending in a drop (mostly the global SOI-change alarm).

**Browser report** (`test/smoke/perf.mjs`, S10-19). Headless Chrome with software rendering (SwiftShader), dev build, 1400 × 800. The stress scene is loaded with the Fleets tab open, then runs 20 s of wall time at ×10⁷. The `frame` time is the `requestAnimationFrame` callback: every stage, layer and the draw call. React commits run outside it and are listed separately (dev-mode React, which is several times slower than production). The frame rate is limited by SwiftShader's compositing, so the frame count is a rough guide only.

## Budgets (headless, S10-19)

| | Budget | Before | After |
| --- | --- | --- | --- |
| `advanceWorld` median | ≤ 4 ms | 131.4 ms | 2.7 ms |
| `advanceWorld` p95 | ≤ 12 ms | 202.5 ms | 6.8 ms |
| `advanceWorld` max | ≤ 50 ms | 282.7 ms | 22.6 ms |
| `rebuildDerived` (a load) | ≤ 1.5 s | 2.87 s | 0.17 s |
| node edit (drag), median | ≤ 4 ms | 5.24 ms | 1.44 ms |
| node drag end (all the ship's pairs) | — | 45 ms | 1.3 ms |
| sim work for 2 years at ×10⁷ | — | 59.2 s | 1.6 s |
| `createStressWorld` | — | 3.8 s | 0.34 s |

The time per sim area before and after, from the handlers by event type over the 2-year run:

| Area | Before: count, total | After: count, total |
| --- | --- | --- |
| `proximity-horizon` (pair re-searches) | 9598, 55.6 s | 891, 1.19 s |
| `node` (execution and its refresh) | 92, 2.44 s | 92, 0.23 s |
| `soi-change` | 43, 1.14 s | 43, 0.17 s |
| `alarm` | 52, 17 ms | 52, 2 ms |

Proximity search before and after:

- Pairs kept: 1293 before, 31 after.
- Windows sieved at a load: 2734 before, 42 after (2957 dropped by the new orbit filter).
- Pair searches over the run: 24 376 before, 7783 after. Most of the 7783 are filtered at once.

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
6. **(f) `visibleSet` and the System tree.** `visibleSet` runs only when its inputs change. The Asteroids group is collapsed by default, its rows are drawn only when expanded, and search filters them (this was already so from S8-22). 500 rows couldn't be measured without the 500 asteroids. No change.
7. **(g) Per-frame allocations in the layers.** All layers together: 5.0 ms median, 9.8 ms p95, most of it the trajectory re-sampling of (b). Not addressed.

## Browser report (`test/smoke/perf.mjs`)

| | Before | After (a) | After (d) |
| --- | --- | --- | --- |
| frames in 20 s | 51 | 148 | 249 |
| `frame` median / p95 / max, ms | 41.0 / 144 / 192 | 32.8 / 139 / 187 | 11.3 / 25.2 / 35.5 |
| `clock` (the sim) median / p95 | 27.7 / 124 | 23.3 / 124 | 0.4 / 10.2 |
| `layers` median / p95 | 7.0 / 12.5 | 6.0 / 9.8 | 5.0 / 9.8 |
| `labels` median / p95 | 2.4 / 6.4 | 1.1 / 4.7 | 1.0 / 4.7 |
| `render` (the draw call) median | 2.6 | — | 2.2 |
| React sidebar, ms per commit (dev) | 158 / 250 | 23 / 62 | 11.4 / 31.9 |
| stress scene load | 3.0 s | — | 0.43 s |

The final run, with every fix in, is the one in `npm run smoke`'s output (`perf.mjs`). It varies by ±20 % from run to run on this machine. 60 fps in a real browser with GPU rendering is to be checked by hand (S10-19).

## Estimate with 500 minor bodies

These numbers come from 470 synthetic minor bodies added to the stress scene's system, measured on a loaded machine (the smoke suite ran beside it):

- load 0.38–0.55 s (19 708 pair searches, 42 windows sieved);
- `advanceWorld` median 3.4 ms, p95 9.1 ms, max 25.7 ms.

So the budgets would still hold with the planned 500, but with less headroom. The orbit filter is what keeps the Sun-SOI pairs cheap: the band filter alone passes most near-Earth-asteroid pairs with the heliocentric transfers. These numbers are to be redone when the real asteroids are fetched.

## The worker decision (S10-21)

**Nothing moves to a worker.** After the cheap main-thread fixes, the stress scene meets every sim budget at ×10⁷ with room to spare:

- `advanceWorld`: median 2.7 ms against 4, p95 6.8 against 12, max 23 against 50;
- a load: 0.17 s against 1.5 s;
- a node edit: 1.4 ms against 4.

The cost that was there was in proximity searches, and it was algorithmic: pairs that can never meet were searched forever. Batch jobs in the job worker would only have hidden it, and would have made results arrive a frame late. The whole sim stays on the main thread. Moving it is to be looked at again with the economy (milestone 3), and with the real 500 asteroids once they are fetched.

What would come next if the budgets tighten:

- the trajectory layer's per-frame re-sampling;
- the Fleets tab's per-commit cost (about 10 ms in dev React at ×10⁷, where the world version changes every frame);
- searching untargeted, unplanned pairs only when one of them changes (S9's fallback).
