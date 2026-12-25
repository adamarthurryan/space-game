# Sprint 8 — Lambert, transfers and the porkchop planner: detailed plan

This expands [sprint 8](milestone-1-sprints.md#sprint-8--lambert-transfers-and-the-porkchop-planner) of milestone 1. Module paths follow the source layout in [architecture.md](../../docs/architecture.md#layered-structure), and the rendering follows its [rendering conventions](../../docs/architecture.md#units-precision-and-rendering-scale). It builds on the `planning/` layer, the tool contract, the draft and the Plan ▾ menu of [sprint 7](sprint-7.md) (decisions 234–263), and on the target model (decisions 224–231).

**Status:** done. See the [implementation notes](#implementation-notes); the decisions are logged in [decisions.md](../../docs/decisions.md) as 298–337 (sprint 8b, built first, took 264–297).

**Goal:** interplanetary transfers. By the end of the sprint, `orbital/lambert.ts` solves Lambert's problem (Izzo's algorithm, with multiple revolutions). Plan ▾ gains four tools: **Intercept at time** (Lambert, with a departure and an arrival time), **Porkchop planner** (an inline panel with a Δv plot over departure date and time of flight, worked out in a Web Worker), **Bi-elliptic**, and **Return from moon**. Lambert transfers handle both of Hohmann's cases: a target orbiting the same body, and an **ejection** from a parking orbit to a target orbiting the parent's parent (LEO → Mars). They aim at a chosen **arrival periapsis**, not at the target's centre, so the arrival is a real encounter. **Hohmann to target gets the same option**, so its transfers no longer hit the body (this settles the refinement decision 254 left open). A **job worker** (`store/jobs.ts`, `store/jobWorker.ts`) runs named pure functions in chunks, with progress and cancellation. About **30 real asteroids** join the real system as `class: 'asteroid'`, as transfer and (from sprint 9) rendezvous targets.

**Removed from the sprint and from the design: Lagrange points.** The user's decision (S8-1): with patched conics, an object "at an L-point" doesn't behave like one, so L-points would be arbitrary and misleading. `orbital/lagrange.ts`, the Lagrange-points layer, Transfer to L-point, and stations at L-points are dropped, and this sprint updates the docs to match.

**Out of scope:** closest-approach markers, the target's ghost at arrival, Match velocity, Fine-tune and Intercept target (sprint 9; this sprint's ship-target arrival burn is a velocity match at the Lambert arrival time, not at a closest approach); the porkchop dose overlay (milestone 2, with radiation); Edelbaum estimates for low-thrust ships (milestone 3); finite-burn correction of tool nodes (sprint 11); comets and other minor bodies beyond the curated sample (the generator in milestone 2; sprint 10's stress scene can add synthetic ones); moving the sim or trajectory batches to the worker (sprint 10 decides from profiling).

## Questions settled before the sprint

The user's answers, asked before the plan was written:

1. **The porkchop UI:** an **inline tool panel** in the Plan section, like the other tools, not a dialog or a floating window (S8-17).
2. **Lambert cases and the cell Δv:** the same two cases as Hohmann (same parent, and ejection to the parent's parent). A cell's value is the Δv the ship would really spend: the **ejection burn from the actual parking orbit** (or the departure burn on the ship's path), plus the **capture burn** into a circular orbit at a chosen altitude (or a velocity match for a ship or minor-body target), which can be switched off (S8-8, S8-15).
3. **Lagrange points:** **omitted**, from this sprint and from the design: they would mislead under patched conics. The docs are updated (S8-1).
4. **The asteroid sample:** about **30 curated asteroids**, fetched from JPL's Small-Body Database by a script like the Horizons fetcher. `ssd-api.jpl.nasa.gov` is now allowed in the environment's network settings and answers; `ssd.jpl.nasa.gov` (the Horizons API, for test 33's fixture) is still refused (S8-20).
5. **Hohmann's periapsis:** the user's request: Hohmann to target gains an **Arrival Pe** option, so its transfers aim for a periapsis above the surface instead of the target's centre (S8-14).

## Decisions made for this sprint

### Scope

| #    | Topic                 | Decision |
| ---- | --------------------- | -------- |
| S8-1 | No Lagrange points    | The user's decision. Patched conics can't reproduce L-point dynamics, and a point "on rails with station-keeping assumed" would behave in ways that don't match real L-points. Dropped from the design: `orbital/lagrange.ts`, the Lagrange-points map layer, the "Lagrange points" body inspector entry, **Transfer to L-point**, stations at L-points (stations sit on fixed orbits around a body), and L-points as part of discovery. Docs changed: architecture.md (source layout, the Celestial bodies bullet), features.md (the Transfer row, Stations, Discovery), interface.md (map layers, station rendering, the Transfer row, the body inspector), gameplay-concept.md (the discovery bullet), milestone-1-sprints.md (sprint 8's bullet) and decisions.md (a decision row). If L-points come back later, it would be with a restricted three-body model for the pairs that need it, not as patched-conic rails. |

### Lambert

| #    | Topic                    | Decision |
| ---- | ------------------------ | -------- |
| S8-2 | The solver               | `orbital/lambert.ts`: **Izzo's algorithm** (2015), with Householder iterations on `x`, for any number of revolutions `M`. Returns every solution: one for `M = 0`, and a **left and right branch** for each `M ≥ 1` where `tof` is above that `M`'s minimum time (found by Halley iteration on `dT/dx = 0`). Prograde by default (the transfer's angular momentum along `+ĥ_ref`, where `ĥ_ref` is the reference normal passed in, usually the departure orbit's normal); `retrograde` flips it. Pure, deterministic, allocation-light (an `…Into` variant writes `v1` and `v2` into scratch vectors for the porkchop loop). Degenerate cases (`r1 ∥ r2`, a transfer angle of 0 or π) return no solution, not NaN: the transfer plane is undefined there. |
| S8-3 | "Where it is cheap"      | Multi-revolution solutions are computed only when asked. The **porkchop** uses `M = 0` only (one solve per cell). **Intercept at time** offers `Revolutions` 0–3 and the branch where `M ≥ 1`, and lists the minimum time of flight for each `M` so the player sees which are possible. |

### Lambert transfers (the shared core)

| #    | Topic                     | Decision |
| ---- | ------------------------- | -------- |
| S8-4 | One function              | `planning/lambertTransfer.ts`: **`lambertTransfer(world, shipId, p: { tDep; tArr; revs; branch; capture; periapsis })`** is the one implementation behind Intercept at time and the porkchop's chosen cell. Like Hohmann (decision 238), the case is decided at the plan start: **same parent** (the target is in the SOI the ship's path is in at `tDep`) or **ejection** (the target orbits that body's parent); anything else is refused with Hohmann's texts. The ship must be **coasting**, with a closed orbit at the plan start for the ejection case (a hyperbolic path is fine for the same-parent case: it departs from wherever the path is at `tDep`). Near-circular is **not** required, unlike Hohmann: the Lambert arc starts from the actual state. |
| S8-5 | Same parent               | Departure: the ship's state on the path at `tDep` (`stateOnPath`). Lambert from `r_ship(tDep)` to the **aim point** (S8-7) at `tArr`, in the parent's frame; the departure burn is `v1 − v_ship(tDep)`. Its vector goes through `toPlannedNode` (decision 236), so execution reproduces it. Then refined on the path (S8-9). |
| S8-6 | Ejection                  | The Lambert arc is solved **between the parent bodies' positions** in the central frame (Earth at `tDep` → the aim point at `tArr`), giving `v∞ = v1 − v_parent(tDep)`. The burn goes on the parking orbit **at periapsis of the departure hyperbola**: the hyperbola's eccentricity is `e = 1 + r_p·v∞²/μ` (`r_p` = the parking radius at the burn), and its periapsis direction makes the asymptote angle `ν∞ = acos(−1/e)` with `v̂∞`, so the burn points are where the parking orbit meets the cone of half-angle `ν∞` around `v̂∞`. **v∞ out of the parking plane:** with declination `δ` of `v̂∞` against the parking plane, the cone meets the orbit at two points when `|δ| ≤ π − ν∞` (about 30° for LEO → Mars). The tool takes the one whose passage, minus the hyperbola's time to the SOI radius (`ejection().tToSoi`, from sprint 7), is nearest before `tDep`. Beyond that limit it **refuses** ("The departure is 41° out of your orbit's plane: change inclination first, or pick another departure") instead of adding a costly plane change to the burn. The burn's vector is the hyperbola's periapsis velocity (in the plane of `r̂_b` and `v̂∞`, speed `√(v∞² + 2μ/r_p)`) minus the parking velocity: tangential when `δ = 0`, with a small normal part otherwise. |
| S8-7 | The aim point             | Decision 254's "later refinement". **Body target with an SOI** (a planet, a moon, a major asteroid): aim at an offset from its centre, so the arrival hyperbola has periapsis altitude `periapsis` (default 300 km, or 100 km above the atmosphere if that is higher): the impact parameter `b = r_p·√(1 + 2μ_t/(r_p·v∞,arr²))`, offset perpendicular to `v∞,arr` along `ĥ_transfer × v̂∞,arr`, so the arrival is **prograde in the transfer's plane**. `v∞,arr` comes from a first Lambert solve to the centre; one fixed-point pass re-solves to the offset point. **Ship target and minor body (no SOI):** aim at its position at `tArr`. |
| S8-8 | Arrival                   | With **Capture** on (the default): **body target with an SOI**, a node at the encounter's periapsis on the refined path circularising there (sprint 7's `captureNode`, now usually finding an encounter); **ship target or minor body**, a node at `tArr` **matching its velocity** (`v_target(tArr) − v_path(tArr)`), so the ship arrives at rest next to it. Capture off: only the departure node. The panel shows the arrival `v∞` (body) or the relative speed (ship, minor body) either way. |
| S8-9 | Refinement on the path    | The Lambert arc is a single conic; the real path is patched (the ejection hyperbola's finite SOI, the parent moving during the escape). **Differential correction:** keep the burn time, and adjust the burn's three local components with Newton's method on a **3 × 3 finite-difference Jacobian** (steps of 1 mm/s), so that the path's post-exit (ejection) or post-burn (same parent) conic reaches the aim point at `tArr`. The miss is measured on that conic **propagated to `tArr` ignoring the target's SOI**, in the central frame, so the residual is smooth. At most `LAMBERT_PASSES = 6` passes; it stops when the miss is under `max(1 km, 1e-6·r2)`. Not converging is not an error: the result is kept, and a warning gives the remaining miss ("Misses the aim point by 12 400 km: capture may not be possible"). Each pass runs `pathWith` (decision 251), which is never stored. |
| S8-10 | Readouts                 | Departure date and "in …"; arrival date; time of flight; departure Δv; `C3 = v∞²` (ejection); arrival `v∞` or relative speed; capture Δv; total Δv; the encounter periapsis (as Hohmann); the path's remaining miss; for a multi-rev solution, `M` and the branch. Warnings as Hohmann's, plus S8-6's and S8-9's. |

### The new tools

| #     | Tool                  | Decision |
| ----- | --------------------- | -------- |
| S8-11 | Intercept at time     | `ToolParams` `{ tool: 'intercept'; tDep: number; tArr: number; revs: number; branch: 'left' \| 'right'; capture: boolean; periapsis: number }`. Needs a target. Fields: **Depart** (a time from now, `QuantityField` duration, default the Hohmann window's departure if there is one before the prediction's end, else `MIN_NODE_LEAD` plus one parking period), **Time of flight** (default the Hohmann time of flight), **Revolutions** (0–3, choices without a solution disabled, showing their minimum time of flight), **Branch** (only for `M ≥ 1`), **Capture** and **Arrival Pe**. Runs `lambertTransfer`. |
| S8-12 | Bi-elliptic           | `planning/biElliptic.ts` for the math (`biElliptic(μ, r1, r2, rb)` → `{ dv1, dv2, dv3, tof }`), the tool in `basic.ts`'s style. `{ tool: 'bi-elliptic'; altitude: number; apoapsis: number; when: When; circularise: boolean }`. No target. From a **near-circular** orbit (`e < HOHMANN_MAX_E`, the same refusal text): burn 1 at *When* (*next Pe*, *next Ap* or *after a time*; default *after* `MIN_NODE_LEAD`) raises the apoapsis to `apoapsis`; burn 2 at that apoapsis moves the periapsis to `altitude`; burn 3 at that periapsis circularises (with **Circularise**, on by default). Burns 2 and 3 are placed on the path through the earlier draft nodes (`pathWith`), so they follow the real path. Refused when the intermediate apoapsis is outside the SOI ("The intermediate apoapsis would leave Earth's SOI"), or below both the start and the final radius. The readouts give the total Δv **and the Hohmann total for the same change**, so the player sees which is cheaper (bi-elliptic only wins above `r2/r1 ≈ 11.94`). |
| S8-13 | Return from moon      | In `transfer.ts`. `{ tool: 'return-from-moon'; periapsis: number; capture: boolean }`. No target: the destination is the moon's parent. The ship must orbit a **moon** (a body whose parent isn't the root) on a closed, near-circular orbit; otherwise "Return from moon needs an orbit around a moon". The departure is a Hohmann from the moon's orbit radius down to `R_parent + periapsis` (default 300 km above Earth, or 100 km above the atmosphere if higher): `v∞` is the difference between the transfer's apoapsis speed and the moon's speed, **retrograde** relative to the moon, and the ejection burn is placed as in S8-6 (the asymptote anti-parallel to the moon's velocity: always in-plane for an equatorial lunar orbit, and the S8-6 refusal otherwise). There's **no window**: the first suitable passage after the plan start. The magnitude is refined by sprint 7's secant on the **post-exit periapsis** (`EJECTION_PASSES`), not by S8-9. With **Capture** (off by default), a node circularises at that periapsis. Readouts: the periapsis reached, the time to it, the ejection Δv. |
| S8-14 | Hohmann's arrival periapsis | The user's request; **revises decision 254**. `ToolParams` `{ tool: 'hohmann'; capture: boolean; periapsis: number }`. For a **body target with an SOI**, Hohmann now aims for an encounter periapsis of `periapsis` (an **Arrival Pe** field, default `defaultCaptureAltitude`, S8-4's interface), with or without Capture, so a flyby is also safe. **The aim:** S8-7's impact parameter `b` from the Hohmann arrival `v∞`; since that `v∞` is along-track, the offset perpendicular to it in the transfer plane is **radial**, so the transfer's far apsis is aimed at `r2 ± b`, on the side S8-7's rule gives (prograde arrival). **Refinement:** sprint 7's secant on the burn magnitude (`EJECTION_PASSES`, used now in both cases a and b) changes its residual: until the path enters the target's SOI, the far apsis minus `r2 ± b` (as now); once it does, the **signed encounter periapsis** (+ for prograde about the target, − for retrograde, so the residual stays smooth through zero) minus `periapsis`. The window and the departure time are unchanged. If the passes end without reaching the requested periapsis within 10 km, the result is kept with a warning ("Encounter Pe 142 km, not 300 km: adjust the departure"); a path that still impacts keeps sprint 7's warning. Capture at the encounter periapsis is as before (decision 239), and now usually found. **Targets without an SOI** (ship, minor body): no Arrival Pe field; for a minor body, the capture is a velocity match at `tDep + tof` (S8-8), as for a ship, instead of "No encounter". |

### The porkchop planner

| #     | Topic                  | Decision |
| ----- | ---------------------- | -------- |
| S8-15 | The grid               | `planning/porkchop.ts`. `ToolParams` `{ tool: 'porkchop'; depFrom; depTo; tofMin; tofMax; capture; periapsis; pick: { tDep; tArr } \| null }`. **`porkchopSpec(world, shipId, params)`** (main thread) reduces the world to plain data the worker needs: the case, μ of the central body, the **mover** (the ship's path segments for the same-parent case, or the parent body's mean elements and its chain up to the central body for ejection), the **target** (its mean elements, or a ship's trajectory segments), the parking orbit (radius, speed, plane normal) for ejection, the target's μ and radius for capture, and the axes. **`porkchopRows(spec, i0, i1)`** (pure, run in the worker) fills rows of a `Float32Array` grid of **96 departure × 64 time-of-flight cells**, `M = 0`, prograde. **Cell value:** departure Δv (same parent: `|v1 − v_ship|`; ejection: `√(v∞² + 2μ/r_p) − v_park`, no refinement) plus arrival Δv (body with SOI: `√(v∞,arr² + 2μ_t/r_c) − √(μ_t/r_c)`; ship or minor body: `|v_t − v2|`; capture off: 0). Cells that have no solution, are past the trajectory's end, or for ejection have `|δ|` beyond S8-6's limit are **NaN**, and drawn hatched with the reason on hover. A second `Uint8Array` gives each cell's reason code. |
| S8-16 | Axes and defaults      | Default departure range: from `tFrom + MIN_NODE_LEAD` (plus one parking period for ejection) over **2 synodic periods**, capped at the trajectory's end. Default time of flight: **0.4 to 1.6 × the Hohmann time of flight** between the current radii. The panel's fields edit them. The grid recomputes when they or the capture fields change, never while only the clock moves (a grid is a planning snapshot; a "Grid computed T−4 min ago: Recompute" line appears once `t` passes `depFrom`). |
| S8-17 | The panel              | The user's choice: **inline**, at the top of the Plan section like any tool panel (decision 245), in the 300 px inspector. From the top: the fields (Depart from / to as dates, Time of flight min / max as durations, Capture, Arrival Pe); the **plot**, a `<canvas>` of 276 × 184 px (departure across, time of flight up), with a **sequential colour scale** on `log(Δv / Δv_min)`, clamped at 3 × the minimum, following the dataviz skill's sequential palette and checked in light and dark; the minimum cell ringed; axis ticks as dates (months or years) and days; a progress bar over the plot while the job runs, and **Cancel** beside it. **Hover** shows a cell's departure, arrival, time of flight and its Δv split ("Dep 3.61 km/s + Cap 2.09 km/s"). **Click** picks a cell (`pick`), and the draft becomes that transfer: `runTool` with a `porkchop` params whose `pick` is set calls `lambertTransfer` (refined, S8-9), so the map, the strip and the result lines show the real nodes. Arrow keys move the pick a cell at a time. **Apply** is enabled only with a pick. Under the plot, **the Hohmann estimate and next windows**: the Hohmann Δv and departure for the next **three** windows (sprint 7's `findWindow`, run again from just after each one), each a link that picks the nearest cell. |
| S8-18 | Draft integration      | The porkchop's `params` live in `useView.toolDraft` like any tool's (decision 242). The **grid is not in the draft**: `store/porkchop.ts` holds the job's state (`{ key; progress; grid; reasons; axes; min } \| null`), keyed by the spec's inputs, started by the panel when the key changes, cancelled when it changes again or the tool closes. `computeDraft` treats a `porkchop` params without `pick` as "no nodes yet" (an empty `ok` result with the readouts), so the map draws nothing until a cell is picked. |

### The job worker

| #     | Topic                 | Decision |
| ----- | --------------------- | -------- |
| S8-19 | Jobs                  | `store/jobs.ts`: **`runJob<K extends JobName>(name: K, args: JobArgs[K], opts?: { onProgress?(done, total, partial?): void; signal?: AbortSignal }): Promise<JobResult[K]>`**. The **job table** (`store/jobTable.ts`) names each job's pure functions: `plan(args) → { chunks }`, `chunk(args, i) → partial`, `merge(partials) → result`. Only `porkchop` exists so far (a chunk is 8 rows, so 12 chunks, each well under 50 ms). `store/jobWorker.ts` is the worker entry: it imports the job table and answers `{ id, name, args }` with one `{ id, chunk, partial }` message per chunk, then `{ id, done }`, and stops between chunks when it gets `{ cancel: id }`. One worker, created lazily, with jobs queued **one at a time** (a newer porkchop cancels the older). Typed arrays are **transferred**, not copied. `runJob` rejects with an `AbortError` on cancel. **Fallback:** where `Worker` is undefined (Vitest's node environment), `runJob` runs the same chunks in process, yielding between them, so tests use the same code path apart from the message channel. The worker is created with `new Worker(new URL('./jobWorker.ts', import.meta.url), { type: 'module' })`, which Vite bundles. Errors in a chunk reject the promise with the message. Deterministic: the result doesn't depend on the chunking. |

### Asteroids

| #     | Topic                   | Decision |
| ----- | ----------------------- | -------- |
| S8-20 | The sample              | The user's choice: **about 30 curated asteroids**. Main belt: (1) Ceres, (2) Pallas, (3) Juno, (4) Vesta, (5) Astraea, (6) Hebe, (7) Iris, (10) Hygiea, (16) Psyche, (21) Lutetia, (52) Europa, (87) Sylvia, (243) Ida, (253) Mathilde, (951) Gaspra. Near-Earth: (433) Eros, (1036) Ganymed, (1566) Icarus, (1862) Apollo, (3200) Phaethon, (4179) Toutatis, (25143) Itokawa, (65803) Didymos, (99942) Apophis, (101955) Bennu, (162173) Ryugu, (469219) Kamoʻoalewa. Trojans and others: (624) Hektor, (588) Achilles, (2060) Chiron. Transcribed **verbatim** from SBDB (decision 68) into `gen/data/asteroids.ts` by `gen/data/fetch_sbdb.py` (as `fetch_horizons.py`): heliocentric ecliptic J2000 osculating elements `a, e, i, Ω, ω, M` at their epoch, mean motion `n`, and `GM` and diameter where given. The script records the fetch date. |
| S8-21 | As bodies               | `BodyClass` gains **`'asteroid'`**; Ceres keeps the IAU's `'dwarf-planet'`. Each becomes a `BodyInput` around the Sun: the osculating elements as **mean elements with no rates**, propagated to the scenario epoch through `n` (accuracy is not a goal, decision 60: two-body drift from the element epoch grows over the 3000 BC – 3000 AD range, and the positions stay plausible). `mu` from SBDB's GM, else from the diameter with a density of **2.0 g/cm³**; `radius` from the diameter (Itokawa's and the other elongated bodies' mean radius); no rotation unless SBDB gives a pole, and no atmosphere. **Major or minor** follows decision 61: Ceres, Vesta, Pallas, Hygiea and Psyche are over 10¹⁹ kg, so they are **major, with SOIs** (Ceres' is about 77 000 km), and ships can enter and orbit them; the rest are minor (no SOI). The coasting SOI check's radial-band filter (decision 98) keeps the five extra major children of the Sun cheap; measured in the tests. |
| S8-22 | On the map              | Asteroids use the existing body pipeline: a 4 px marker for minor bodies (decision 79; the marker `Points` is already one draw call), a true-size sphere when close, and labels ranked **below moons**. Their **orbit lines are drawn only on demand**: for the focus, the selection, the active ship's target, or the **Asteroid orbits** layer toggle (off by default) in the Filters panel. The Filters panel's category toggles gain **Asteroids** (`class: 'asteroid'`). The System tab lists them under the Sun in an **Asteroids** group, collapsed by default, sorted by semi-major axis, with the "minor" tag where it applies. The body inspector shows `a`, `e`, `i`, the period, the diameter and the mass, with the note "Elements: JPL SBDB osculating, epoch …". |
| S8-23 | As targets              | Asteroids are `TargetRef { kind: 'body' }` (decision 224), so targets, Hohmann, Intercept at time and the porkchop accept them unchanged. For a **minor** one the arrival is a velocity match (S8-8, S8-14); for a major one, a capture into orbit. Docking and anchoring are sprint 9's. |

### Tooling

| #     | Topic          | Decision |
| ----- | -------------- | -------- |
| S8-24 | Debug handle   | `window.__spaceGame` gains `lambert(r1, r2, tof, mu, revs?)` (all solutions), `porkchop()` (the job state: progress, axes, the minimum cell and its value, or null), `pickCell(i, j)`, `jobs()` (running and queued job names), and `asteroids()` (IDs, names, major or minor). |

These are copied into [decisions.md](../../docs/decisions.md) as decisions 298 onwards, with the implementation choices made during the sprint after them.

## Files to create and change

```
src/
  orbital/
    lambert.ts              lambert.test.ts         Izzo: lambert, lambertInto, minimum tof per M (S8-2, S8-3)
  sim/
    (body.ts)               body.test.ts            BodyClass 'asteroid'
  planning/
    (types.ts)                                      the new ToolParams members, ReadoutUnit 'km²/s²'
    lambertTransfer.ts      lambertTransfer.test.ts the shared core: cases, aim point, ejection burn,
                                                    refinement, arrival (S8-4 to S8-10)
    ejection.ts             ejection.test.ts        burn points for a v∞ on a parking orbit, the
                                                    out-of-plane limit (S8-6; used by S8-13)
    aim.ts                  aim.test.ts             impact parameter and the aim offset (S8-7)
    biElliptic.ts           biElliptic.test.ts      pure math, and the tool (S8-12)
    (transfer.ts)           transfer.test.ts        returnFromMoon (S8-13); Hohmann's arrival periapsis and
                                                    minor-body capture (S8-14)
    porkchop.ts             porkchop.test.ts        PorkchopSpec, porkchopSpec, porkchopRows, cell reasons,
                                                    default axes, next windows (S8-15, S8-16)
    (tools.ts)              tools.test.ts           dispatch and NEEDS_TARGET for the four tools
  gen/
    data/asteroids.ts                               SBDB rows, verbatim (S8-20)
    data/fetch_sbdb.py                              the fetch script
    (realSystem.ts)         realSystem.test.ts      asteroidInput; asteroids in generateRealSystem (S8-21)
    asteroids.test.ts                               positions against a Horizons fixture near the element epoch
    fixtures/horizons-asteroids.ts                  Horizons vectors for Vesta, Eros and Bennu (two epochs each)
  game/
    lambert.mars.test.ts                            the "done when": porkchop windows and an applied cell
                                                    meeting Mars (real system)
    transfers.done.test.ts                          Intercept at time, Bi-elliptic, Return from moon
                                                    applied and executed on the real system
  store/
    jobs.ts                 jobs.test.ts            runJob, queue, cancel, in-process fallback (S8-19)
    jobTable.ts                                     the job table: porkchop
    jobWorker.ts            jobWorker.test.ts       the worker's message loop (tested with a fake port)
    porkchop.ts             porkchop.test.ts        the job state keyed by spec (S8-18)
    (toolDraft.ts)          toolDraft.test.ts       a porkchop draft without a pick has no nodes
    (mapFilters.ts)         mapFilters.test.ts      the Asteroids category, the asteroid-orbits layer
  render/
    (layers/OrbitLayer.ts)                          asteroid orbits on demand (S8-22)
    (overlays/declutter.ts) declutter.test.ts       the asteroid tier
    (bodyStyle.ts)          bodyStyle.test.ts       asteroid colour
    (debugHandle.ts)                                S8-24
  ui/
    planner/
      PorkchopPanel.tsx     PorkchopPanel.test.tsx  fields, plot, progress, hover, pick, windows (S8-17)
      porkchopPlot.ts       porkchopPlot.test.ts    pure: cell ↔ pixel, colour scale, ticks, hover text
      (toolFields.ts)       toolFields.test.ts      names, groups, defaults for the four tools
      (ToolPanel.tsx)       planner.test.tsx        Intercept at time, Bi-elliptic, Return from moon fields;
                                                    the porkchop panel in place of the generic fields
      (toolText.ts)                                 the new readouts
    panels/
      (SystemTree.tsx)      SystemTree.test.tsx     the Asteroids group (S8-22)
      (bodyDetails.ts)      bodyDetails.test.ts     asteroid rows
    filters/                                        Asteroids toggle, Asteroid orbits layer
test/smoke/
  transfers.mjs                                     asteroids, Intercept at time, porkchop, Bi-elliptic,
                                                    Return from moon
```

Also change:

- `vite.config.ts`: `worker: { format: 'es' }`, so the module worker builds.
- `eslint.config.js` and `test/lint/layers.test.ts`: `store/jobWorker.ts` and `store/jobTable.ts` follow the store rules (they may import `planning/` and below); add the cases below.
- `tsconfig`: the `WebWorker` lib for `jobWorker.ts` only (a small `tsconfig.worker.json` referenced from the root, or a `/// <reference lib="webworker" />` in that file).
- `package.json`: `transfers.mjs` added to the `smoke` script.
- `ui/planner/toolFields.ts`: `TOOL_GROUPS`' Transfer group becomes Hohmann to target · Intercept at time · Bi-elliptic · Return from moon · Porkchop planner. Return from moon is **disabled with a reason** unless the ship orbits a moon ("Needs an orbit around a moon").
- Docs, at the end: [architecture.md](../../docs/architecture.md) (source layout: `orbital/lambert.ts`, the new `planning/` files, `store/jobs.ts`, `jobTable.ts`, `jobWorker.ts`, `porkchop.ts`, and `lagrange.ts` removed; Threads: the job protocol; Planning tools: Lambert transfers, the aim point and refinement; Celestial bodies: asteroids, and the Lagrange bullet removed); [features.md](../../docs/features.md) and [interface.md](../../docs/interface.md) (the tools built, the porkchop panel inline, asteroids on the map and in the System tab, and every Lagrange mention, S8-1); [gameplay-concept.md](../../docs/gameplay-concept.md) (the discovery bullet); [decisions.md](../../docs/decisions.md) (the S8 decisions); [guides/](../../docs/guides/README.md) (`orbital.md`: Lambert; `planning.md`: the new tools; `store.md`: jobs; `gen.md`: asteroids); [milestone-1-sprints.md](milestone-1-sprints.md) (sprint 8's outcome, and the Lagrange bullet struck); [CLAUDE.md](../../CLAUDE.md) (the status).

## Interfaces and data models

Units as before: `km`, `s`, `kg`, `km/s`, radians; times in sim seconds from the epoch.

### `orbital/lambert.ts`

```ts
export interface LambertSolution {
  v1: Vec3; // km/s, at r1
  v2: Vec3; // km/s, at r2
  revs: number; // M
  branch: 'single' | 'left' | 'right';
}
export interface LambertOptions {
  /** Revolutions to solve for; default 0 only. */
  maxRevs?: number;
  /** Reference normal deciding prograde; default +z. */
  normal?: Vec3;
  retrograde?: boolean;
}
/** Every solution for tof (> 0) between r1 and r2 about μ; [] if none or degenerate. */
export function lambert(mu: number, r1: Vec3, r2: Vec3, tof: number, opts?: LambertOptions): LambertSolution[];
/** M = 0 only, written into v1Out and v2Out; false if no solution. For hot loops. */
export function lambertInto(mu: number, r1: Vec3, r2: Vec3, tof: number, normal: Vec3, v1Out: Vec3, v2Out: Vec3): boolean;
/** The minimum time of flight with M revolutions, s (Infinity if none). */
export function lambertMinTof(mu: number, r1: Vec3, r2: Vec3, revs: number, normal?: Vec3): number;
```

### `planning/types.ts` (additions)

```ts
export type ToolParams =
  | /* sprint 7's first six */
  | { tool: 'hohmann'; capture: boolean; periapsis: number } // periapsis added (S8-14)
  | { tool: 'intercept'; tDep: number; tArr: number; revs: number; branch: 'left' | 'right';
      capture: boolean; periapsis: number }
  | { tool: 'bi-elliptic'; altitude: number; apoapsis: number; when: When; circularise: boolean }
  | { tool: 'return-from-moon'; periapsis: number; capture: boolean }
  | { tool: 'porkchop'; depFrom: number; depTo: number; tofMin: number; tofMax: number;
      capture: boolean; periapsis: number; pick: { tDep: number; tArr: number } | null };
export type ReadoutUnit = 'km' | 'km/s' | 'km²/s²' | 'rad' | 's' | 'date';
```

### `planning/ejection.ts`, `aim.ts`, `lambertTransfer.ts`

```ts
// ejection.ts
export interface EjectionBurn {
  t: number; // the burn time on the parking orbit
  dv: Vec3; // in the parent frame
  declination: number; // of v̂∞ against the parking plane, rad
}
/** π − ν∞: the largest |δ| a periapsis burn can reach (S8-6). */
export function maxDeclination(mu: number, rp: number, vInf: number): number;
/** The burn on the parking path whose hyperbola leaves along vInf by tLeave, or an error. */
export function ejectionBurn(world: World, start: PlanStart, parentId: BodyId, vInf: Vec3, tLeave: number):
  EjectionBurn | { error: string };

// aim.ts
export function impactParameter(mu: number, rp: number, vInf: number): number;
/** The aim point offset from the target centre (S8-7), central frame. */
export function aimOffset(mu: number, rp: number, vInfArr: Vec3, hTransfer: Vec3): Vec3;

// lambertTransfer.ts
export const LAMBERT_PASSES = 6;
export interface LambertTransferParams {
  tDep: number; tArr: number; revs: number; branch: 'left' | 'right';
  capture: boolean; periapsis: number;
}
export function lambertTransfer(world: World, shipId: ShipId, p: LambertTransferParams): ToolResult;
/** The default capture altitude for a body: 300 km, or 100 km above its atmosphere. */
export function defaultCaptureAltitude(body: Body): number;
```

### `planning/biElliptic.ts`, `transfer.ts` (addition)

```ts
export interface BiElliptic { dv1: number; dv2: number; dv3: number; tof: number }
export function biElliptic(mu: number, r1: number, r2: number, rb: number): BiElliptic;
export function biEllipticTool(world: World, shipId: ShipId, p: { altitude; apoapsis; when; circularise }): ToolResult;

export function returnFromMoon(world: World, shipId: ShipId, p: { periapsis: number; capture: boolean }): ToolResult;
```

### `planning/porkchop.ts`

```ts
export const PORKCHOP_DEP_CELLS = 96;
export const PORKCHOP_TOF_CELLS = 64;
export type CellReason = 0 /* ok */ | 1 /* no solution */ | 2 /* past prediction */ | 3 /* out of plane */;

/** Plain data only: structured-clonable, no World. */
export interface PorkchopSpec {
  case: 'same-parent' | 'ejection';
  mu: number;
  mover: { kind: 'segments'; segments: Segment[]; system: BodySystem }
       | { kind: 'body'; chain: MeanElements[] }; // the parent's orbit, up to the central body
  target: { kind: 'body'; chain: MeanElements[]; mu: number; radius: number; hasSoi: boolean }
        | { kind: 'segments'; segments: Segment[]; system: BodySystem };
  parking?: { mu: number; rp: number; vPark: number; normal: Vec3 }; // ejection
  capture: boolean;
  periapsisRadius: number;
  dep: { from: number; to: number; n: number };
  tof: { min: number; max: number; n: number };
}
export interface PorkchopGrid {
  /** dep-major: value[i * tof.n + j], km/s; NaN where reason ≠ 0. */
  dv: Float32Array;
  dvDep: Float32Array;
  reason: Uint8Array;
  min: { i: number; j: number; dv: number } | null;
}
export function porkchopSpec(world: World, shipId: ShipId, p: Extract<ToolParams, { tool: 'porkchop' }>):
  PorkchopSpec | { error: string };
export function porkchopRows(spec: PorkchopSpec, i0: number, i1: number): PorkchopGrid; // rows i0..i1−1
export function mergeRows(spec: PorkchopSpec, parts: readonly PorkchopGrid[]): PorkchopGrid;
export function defaultPorkchopParams(world: World, shipId: ShipId): Extract<ToolParams, { tool: 'porkchop' }>;
/** The next n Hohmann windows (sprint 7's findWindow, restarted after each). */
export function nextWindows(world: World, shipId: ShipId, n: number): { tDep: number; tof: number; dv: number }[];
export const cellTimes: (spec: PorkchopSpec, i: number, j: number) => { tDep: number; tArr: number };
```

`porkchop` in `runTool`: with `pick` null, an `ok` result with no nodes and the readouts (the Hohmann estimate); with `pick`, `lambertTransfer` at `pick` with `revs: 0`.

### `store/jobs.ts`, `jobTable.ts`, `jobWorker.ts`, `porkchop.ts`

```ts
// jobTable.ts
export interface JobDef<A, P, R> {
  chunks(args: A): number;
  chunk(args: A, i: number): P;
  merge(args: A, parts: P[]): R;
}
export const JOBS: { porkchop: JobDef<PorkchopSpec, PorkchopGrid, PorkchopGrid> };
export type JobName = keyof typeof JOBS;

// jobs.ts
export function runJob<K extends JobName>(name: K, args: JobArgs<K>, opts?: {
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}): Promise<JobResult<K>>;
export function runningJobs(): JobName[];

// jobWorker.ts: the message types
type ToWorker = { id: number; name: JobName; args: unknown } | { cancel: number };
type FromWorker =
  | { id: number; chunk: number; total: number; partial: unknown }
  | { id: number; done: true }
  | { id: number; error: string };
export function handleMessage(msg: ToWorker, post: (m: FromWorker, transfer?: Transferable[]) => void): void;

// porkchop.ts (store)
export interface PorkchopState {
  key: string; // the spec's inputs, written exactly
  spec: PorkchopSpec;
  progress: number; // 0–1
  grid: PorkchopGrid | null; // null until done
  computedAt: number; // the clock t
  error?: string;
}
export const usePorkchop: UseBoundStore<StoreApi<{ state: PorkchopState | null }>>;
export function requestPorkchop(world: World, shipId: ShipId, params: Extract<ToolParams, { tool: 'porkchop' }>): void;
export function cancelPorkchop(): void;
```

### `gen/` (additions)

```ts
// data/asteroids.ts: rows exactly as SBDB prints them
export interface AsteroidRow {
  id: BodyId; // 'vesta', 'bennu', …
  number: number; name: string;
  epochJd: number; // TDB
  a: number; e: number; i: number; om: number; w: number; ma: number; // AU, deg
  n: number; // deg/d
  gm?: number; // km³/s²
  diameter?: number; // km
}
export const SBDB_FETCHED: string; // the capture date
export const ASTEROIDS: readonly AsteroidRow[];

// realSystem.ts
export const ASTEROID_DENSITY = 2000; // kg/m³ (S8-21)
export function asteroidInput(row: AsteroidRow, epochJd: number): BodyInput;
```

### `ui/planner/porkchopPlot.ts` (pure)

```ts
export const PLOT_W = 276;
export const PLOT_H = 184;
export function cellAt(x: number, y: number, spec: PorkchopSpec): { i: number; j: number } | null;
export function cellRect(i: number, j: number, spec: PorkchopSpec): { x: number; y: number; w: number; h: number };
/** Sequential colour for a value, on log(dv/min) clamped at 3×; null for NaN (hatched). */
export function cellColor(dv: number, min: number): string | null;
export function depTicks(spec: PorkchopSpec, epochJd: number): { x: number; label: string }[];
export function tofTicks(spec: PorkchopSpec): { y: number; label: string }[];
export function hoverText(grid: PorkchopGrid, spec: PorkchopSpec, i: number, j: number, epochJd: number): string[];
```

## Tests

The values from the literature were not checked against the books when this plan was written (as with open question 7): the build checks them against published sources, and every Lambert test also checks **self-consistency** (propagating `v1` for `tof` reaches `r2`), which doesn't depend on any book.

### `orbital/lambert.test.ts`

1. **Curtis, Example 5.2:** `r1 = (5000, 10000, 2100)`, `r2 = (−14600, 2500, 7000)` km, `tof = 3600 s`, Earth: `v1 ≈ (−5.9925, 1.9254, 3.2456)`, `v2 ≈ (−3.3125, −4.1966, −0.38529)` km/s, to 1e-4.
2. **Vallado,** a heliocentric case (Example 7-5 or its equivalent), and **Izzo's paper** multi-revolution case (`M = 1`, both branches).
3. **Self-consistency** on 1000 seeded random cases (`math/rng`, elliptic and hyperbolic arcs, transfer angles 5°–355°, `M` 0–2): `propagate(μ, {r1, v1}, tof)` reaches `r2` to 1e-6 relative, and `v2` matches to 1e-6 relative.
4. A Hohmann geometry (r2 at 180° − ε, tof = the Hohmann time) gives `|v1|` within 1e-6 of `hohmann().dv1` plus the circular speed; exactly 180° returns `[]`.
5. `lambertMinTof` for `M = 1` and 2: below it no `M`-rev solution; just above, two close branches.
6. Retrograde flag: the solution's `h` is anti-parallel to `normal`. Determinism: identical inputs, bitwise-identical outputs. `lambertInto` agrees with `lambert` exactly.

### `planning/ejection.test.ts`, `aim.test.ts`

7. In-plane `v∞` (δ = 0): the burn is tangential (normal and radial parts < 1e-9 km/s), magnitude `√(v∞² + 2μ/r_p) − v_park`, and propagating the burn's state shows the hyperbola's outgoing asymptote along `v̂∞` to 1e-6 rad.
8. δ = 20° from LEO with `v∞` = 3 km/s: two candidate points, the asymptote along `v̂∞` for both; δ beyond `maxDeclination` is refused with the S8-6 text.
9. `impactParameter` against `r_p·√(1 + 2μ/(r_p v∞²))`; propagating a hyperbola with that offset gives periapsis `r_p` to 1 m.

### `planning/lambertTransfer.test.ts` (the circular test system and real-like cases)

10. **Same parent, ship target:** LEO → a ship in a circular 20 000 km orbit; the departure and match-velocity burns, applied and executed, put the ships within 1 km and 1 m/s at `tArr`.
11. **Same parent, moon target:** the path enters the moon's SOI with the encounter periapsis at `periapsis` ± 5 km after refinement, and the capture node circularises there (e < 1e-4).
12. **Ejection, coplanar:** LEO around planet A → planet B on the circular system, with `tDep`/`tArr` at the Hohmann values: the total Δv matches Hohmann plus ejection to 50 m/s; the refined path enters B's SOI, and the capture node is added.
13. **Ejection, inclined:** B inclined 5°; the burn has a normal part, the path still meets B (miss < 1e-6·r2 before the target's SOI is entered).
14. Refusals: the parent as target, two levels away, `tArr ≤ tDep`, `tDep` before `MIN_NODE_LEAD`, past the prediction, δ too large; a non-converging case keeps the result with the miss warning.
15. Multi-rev: `revs: 1, branch: 'left'` on a same-parent case gives a path that meets the target after one full revolution.

### `planning/biElliptic.test.ts`

16. **Curtis, Example 6.3** (or the equivalent): `r1 = 7000`, `r2 = 105 000`, `rb = 210 000` km, Earth: Δv total ≈ 3.94 km/s against Hohmann's ≈ 3.97, to 5 m/s; the tool on a 7000 km circular orbit gives three nodes matching `dv1`, `dv2`, `dv3` to 1e-6 km/s, and executing them gives a circular 105 000 km orbit (e < 1e-6).
17. Refusals: an intermediate apoapsis outside the SOI, an eccentric start; without Circularise, two nodes.

### `planning/transfer.test.ts` (additions)

18. **Return from moon:** from a 100 km circular lunar orbit, Earth periapsis 300 km: the analytic ejection Δv is about 0.82 km/s (to the circular test system's value), and after the secant the path's Earth periapsis is 300 km ± 1 km; with Capture, the path after the capture node is circular at 6678 km.
19. Refused around a planet ("Return from moon needs an orbit around a moon").
20. **Hohmann to a minor body:** the capture node matches velocity at arrival (relative speed < 1 m/s after it).
21. **Hohmann's arrival periapsis, case a:** LEO → the circular moon of the test system, coplanar, Arrival Pe 100 km: the path enters the moon's SOI with an encounter periapsis of 100 km ± 10 km, prograde about the moon, where sprint 7's version impacted; with Capture, the capture node is added there. A flyby (Capture off) has the same periapsis.
22. **Case b:** LEO around planet A → planet B with Arrival Pe 300 km: encounter periapsis 300 km ± 10 km; the departure time equals sprint 7's to 1 s (only the magnitude moves), and the Δv differs from it by less than 20 m/s.
23. The warning when the passes can't reach the periapsis; no Arrival Pe in the fields for a ship or minor-body target (`toolFields`).

### `planning/porkchop.test.ts`

24. `porkchopRows` over all rows equals the merge of any chunking (bitwise), and matches a direct `lambert` per cell at sampled cells to 1e-6 km/s (the grid is `Float32`).
25. On the circular coplanar system, the minimum cell is at the Hohmann departure and time of flight (to one cell), with the value of Hohmann plus ejection plus capture (to 2%).
26. Reasons: cells with `tArr` past the target's prediction are 2; with `|δ|` beyond the limit, 3; the 180° singular line has no NaNs leaking into neighbours.
27. `porkchopSpec` survives `structuredClone`, and gives the same grid after it. `defaultPorkchopParams` spans two synodic periods and 0.4–1.6 × the Hohmann time of flight. `nextWindows(3)` gives three increasing departures, one synodic period apart (±10%).
28. The cost of a full 96 × 64 grid is measured and logged (not asserted), for sprint 10's performance pass.

### `game/lambert.mars.test.ts` (real system: the "done when")

29. A ship in a 300 km circular LEO at the sandbox epoch (2030-01-01), target Mars, departure range 2030-01 to 2038-01 (in four consecutive grids, each two synodic periods or less, or one wide grid), time of flight 120–400 d, capture at 300 km: the grid's local minima fall in the known Earth→Mars launch windows of **late 2030/early 2031, spring 2033, mid 2035 and late summer 2037**, each within ±45 days of the reference date taken from a published window table during the build, with the minimum total near the published values (departure C3 of about 8–20 km²/s²).
30. **Applying the best cell** of the 2031 window (`applyTool` with the pick) gives a path that **enters Mars' SOI** with an encounter periapsis of 300 km ± 50 km, and running the clock through the departure node keeps that encounter.

### `game/transfers.done.test.ts`

31. Intercept at time to the Moon from LEO with capture, applied and executed, ends in lunar orbit at the capture altitude ± 20 km; Bi-elliptic from LEO to GEO; Return from moon to 300 km Earth periapsis; the applied nodes edit, snap and delete like hand-placed ones (as in sprint 7's `planning.done.test.ts`).

### `gen/` tests

32. Every `ASTEROIDS` row becomes a valid body (`validateBodySystem` passes); IDs are unique across planets, moons and asteroids; `generateRealSystem` stays deterministic (deep-equal twice). Ceres, Vesta, Pallas, Hygiea and Psyche are major, with SOIs, and the others minor.
33. Positions against the Horizons fixture: Vesta, Eros and Bennu within 0.01 AU at their element epoch and within 0.1 AU ten years from it (two-body drift; the tolerance says what "plausible" means here).
34. A heliocentric ship crossing the main belt for 10 years computes its trajectory with the extra SOI checks in under twice the time without asteroids (logged, with a loose bound).

### `store/` tests

35. `runJob('porkchop')` in process: progress reports from 1 to 12 chunks, the result equals `porkchopRows` over all rows, and an abort rejects with `AbortError` and stops further chunks. A second job queued while one runs waits; a new porkchop request cancels the old.
36. `jobWorker.handleMessage` with a fake `post`: one message per chunk, typed arrays in the transfer list, a cancel between chunks stops it, an error in a chunk posts `{ error }`.
37. `usePorkchop`: the same key doesn't restart the job; a field change does; closing the tool cancels. `computeDraft` with a porkchop draft without `pick` has no nodes and no trajectory; with `pick`, the nodes equal `previewTool`'s.
38. `visibleSet` and the Asteroids category; the asteroid-orbits layer and the on-demand orbits (focus, selection, target).

### Render and UI tests

39. `OrbitLayer`'s drawn set: asteroids only on demand; `declutter`: asteroid labels below moons.
40. `porkchopPlot`: `cellAt` and `cellRect` are inverses; `cellColor` is monotonic in Δv and null for NaN; ticks fall on month or year boundaries; hover text gives the Δv split.
41. `PorkchopPanel` (jsdom, with `runJob` in process): the fields show the defaults; the progress bar appears and goes; clicking a cell sets `pick` and the result lines show the departure and capture; arrow keys move the pick; Apply is disabled without a pick; a window link picks a cell near that departure; Cancel stops the job.
42. `ToolPanel`: Intercept at time's Revolutions choices disabled below their minimum time of flight, with the time shown; Bi-elliptic's Hohmann comparison line; Return from moon disabled in the menu around a planet with its reason.
43. `SystemTree`: the Asteroids group under the Sun, collapsed by default, sorted by `a`.

### `test/smoke/transfers.mjs` (`npm run smoke`)

1. The System tab's Asteroids group lists about 30 bodies; focusing Vesta draws its orbit line, and unfocusing hides it.
2. Fly a LEO sandbox ship, target Mars, Plan ▾ → Porkchop planner: the job finishes (`porkchop().progress === 1`) in under 5 s, with no frame over 100 ms while it runs (the worker keeps the UI responsive), and the minimum is in the 2031 window.
3. Click the minimum cell: the draft path leaves Earth's SOI and has an "at entry" ghost of Mars; Apply: the plan has the departure and capture nodes.
4. Intercept at time to the Moon from LEO with the defaults: the draft enters the Moon's SOI with an encounter periapsis near 300 km; Apply.
4b. Hohmann to the Moon from LEO, coplanar, Arrival Pe 100 km: the draft no longer impacts, and Capture adds the capture node at the encounter periapsis.
5. Bi-elliptic and Return from moon (on a lunar sandbox ship) produce drafts and apply.
6. Target Bennu; Porkchop: cells are computed and capture is a velocity match ("Match velocity" in the result lines).
7. Closing the porkchop panel mid-job cancels it (`jobs()` is empty).
8. No console errors or warnings.

### Lint rules

Added to `test/lint/layers.test.ts`:

| File path given          | Code                                                     | Expected                         |
| ------------------------ | -------------------------------------------------------- | -------------------------------- |
| `src/orbital/ok.ts`      | `import { lambert } from './lambert'`                    | no errors                        |
| `src/store/jobWorker.ts` | `import { porkchopRows } from '../planning/porkchop'`    | no errors                        |
| `src/planning/bad.ts`    | `import { runJob } from '../store/jobs'`                 | layer error (planning → store)   |
| `src/store/jobWorker.ts` | `import { useView } from './useView'`                    | no errors (but the worker test checks it imports nothing that touches the DOM) |
| `src/orbital/bad.ts`     | `const x = performance.now()`                            | determinism error                |

## Acceptance criteria

Sprint 8 is done when all of these hold:

1. **Checks:** `npm test`, `npm run lint`, `npm run build`, `npm run format:check` and `npm run smoke` pass, with no lint warnings and no console errors or warnings in the smoke run. Earlier tests change only where they list the tools, the body classes or the real system's body count.
2. **Done when (porkchop):** a porkchop plot for **Earth → Mars** shows the known launch windows in the right years (test 29 and smoke 2), and **applying a cell produces a Mars encounter** (test 30 and smoke 3).
3. **Lambert:** the published cases and the self-consistency sweep pass, including multi-revolution branches.
4. **Transfers:** Intercept at time, Bi-elliptic and Return from moon match their analytic Δv, and their nodes, applied and executed, give the predicted orbit or encounter. Lambert transfers and Hohmann to target aim at an arrival periapsis, so they meet a body instead of hitting it.
5. **The job worker:** the porkchop grid runs in a Web Worker in the browser, chunked, with progress and cancellation; the UI stays responsive; the same code runs in process in tests and gives identical results.
6. **Asteroids:** about 30 real asteroids from SBDB are in the real system, on the map as minor-body markers with orbit lines on demand, filterable, listed in the System tab, and usable as targets; the five large ones have SOIs.
7. **No Lagrange points:** nothing in the code or the docs refers to L-points as a game feature, and decisions.md records why.
8. **Conventions:** tools are pure and deterministic in `planning/`, called only through `game/actions.ts` and the store's draft; the worker's arguments and results are plain data; the `ToolParams`, `BodyClass` and `CellReason` switches are exhaustive.
9. **Docs:** the S8 decisions and the implementation choices are logged; architecture.md, features.md, interface.md, gameplay-concept.md, the guides, milestone-1-sprints.md and CLAUDE.md are updated.

## Suggested order of work

1. **Lagrange removal in the docs** (S8-1), so nothing later cites them.
2. **`orbital/lambert.ts`** with its tests.
3. **Asteroids:** `ssd-api.jpl.nasa.gov` is allowed; ask for `ssd.jpl.nasa.gov` (the Horizons fixture) or drop test 33 if it stays blocked; `fetch_sbdb.py`, `gen/data/asteroids.ts`, `asteroidInput`, the fixture test; then the map, the filters and the System tab.
4. **`planning/` foundations:** `ejection.ts`, `aim.ts`, then `lambertTransfer.ts` (same parent, ejection, refinement, arrival), and Intercept at time in the menu and panel.
5. **Bi-elliptic** and **Return from moon**; Hohmann's **Arrival Pe** and minor-body capture (S8-14).
6. **The job worker:** `jobTable.ts`, `jobs.ts` (the in-process path first), `jobWorker.ts`, the Vite worker config, and a build check that the worker bundles.
7. **The porkchop:** `planning/porkchop.ts`, `store/porkchop.ts`, `porkchopPlot.ts`, `PorkchopPanel.tsx`, the next-windows list, the draft integration.
8. **The "done when" tests** on the real system (`lambert.mars.test.ts`, `transfers.done.test.ts`).
9. **Wrap-up:** the debug probes, `transfers.mjs` in the `smoke` script, the docs, and a walkthrough with screenshots (the Earth → Mars porkchop, the applied cell's encounter, a Bennu rendezvous transfer).

## Open questions

None blocking. Three to watch during the build, to raise if they bite:

1. **The plot in 300 px.** The inline panel's plot is 276 × 184 px for 96 × 64 cells, about 3 px a cell. If that is too small to read or click, the options are fewer cells, or widening the inspector while the porkchop is open. The user chose inline, so the panel stays in the inspector either way.
2. **Major asteroids.** Five asteroids get SOIs (decision 61's threshold). If the extra SOI checks show in trajectory cost (test 34), or orbiting Ceres feels odd, the threshold could be raised for asteroids only. That would mean revisiting decision 61, and I'd ask first.
3. **Out-of-plane ejections.** The S8-6 refusal past about 30° of declination may refuse many porkchop cells from a highly inclined parking orbit (for example ISS-like, 51.6°, to an outer planet). If it hides good windows, an ejection with a plane-change component could be added as a costlier cell value instead.

## Implementation notes

Choices made while building, beyond the decisions above. S8-1 to S8-24 are decisions 298–321 in [decisions.md](../../docs/decisions.md); these are 322 and 333–337.

1. **Two corrections, not one.** Aiming the Lambert arc at the offset point at the arrival time misses at the Moon's scale: the Earth's pull bends the approach across the Moon's large SOI, and the first lunar transfer hit the Moon. Lambert transfers are corrected a second time on the **B-vector** of the arrival hyperbola at SOI entry (`planning/aim.ts` `bVector`, `wantedB`). On the prograde side only its length (the periapsis) is corrected: forcing it into the transfer plane needs a large normal burn near a 180° transfer, where a normal burn barely moves the arrival out of plane. The correction uses minimum-norm Newton steps (the B-vector residual has rank 2).
2. **The aim side** is along v∞ × ĥ, not ĥ × v∞ as S8-7 said: that is the side that makes the arrival prograde.
3. **Guarding the correction.** Each step is capped at 0.5 km/s and halved up to 8 times until it improves the miss; a correction that more than doubles the burn is dropped for the Lambert burn, with a warning. A departure over the ship's Δv budget is reported ("Not enough Δv: the departure needs 8749 m/s, and 7842 m/s is left") and not corrected, since the path then spends only what is left.
4. **Out-of-plane ejections cost more than S8-6 assumed.** A periapsis burn reaches any v∞ within π − ν∞ of the parking plane, but the departure hyperbola's plane then tilts, up to 90° at the limit, so the burn also turns the velocity (about 11 km/s near the limit from LEO). The porkchop computes the ejection exactly for a circular parking orbit (`ejectionCost`, closed form), so such cells show their true cost, and `ejectionBurn` takes the cheaper of the orbit's two burn points. It also refuses a departure sooner than the escape from the SOI takes ("Too soon for an ejection"), and the porkchop marks such cells (a fifth reason, "Too soon to leave").
5. **The 180° ridge.** A Hohmann window's own cell sits on the porkchop's 180° ridge, where Mars' 1.85° inclination makes v∞ 22 km/s. Window links pick the cheapest cell within six rows instead (`cheapestNear`), and Intercept at time opens with the cheapest time of flight from a conic-level scan of 0.5–1.1 × the Hohmann time (`cheapestTof`). From an ecliptic parking orbit the cells next to the ridge are out of the plane's reach, so the cheapest 2031 Mars cell is a Type II departure in November 2030 (7.7 km/s with capture); from Kestrel's 51.6° orbit it is 15 January 2031 (6.6 km/s).
6. **The Mars "done when" reference** is the published oppositions (2031-05-04, 2033-06-27, 2035-09-15, 2037-11-19, from Universe Today's table): each synodic period's cheapest departure must fall within 240 days before its opposition, which holds for Type I and Type II departures. The 30–150 day band first tried failed on the Type II case above.
7. **Hohmann's Arrival Pe** (S8-14) also uses a secant for the same-parent case (the far apsis aimed at r2 ± b, then the signed encounter periapsis), so a coplanar LEO → Moon Hohmann now captures at 300 km instead of hitting the Moon. `hohmannToTarget` was split into `hohmannSetup` and `windowFrom`, which `hohmannWindow` and `nextWindows` reuse.
8. **Shared helpers** moved to `planning/context.ts` (`afterNode`, `encounterSegment`, `hasSoi`, `secant`) so `transfer.ts` and `lambertTransfer.ts` don't import each other; the velocity match (`matchVelocityNode`) is in `transfer.ts`.
9. **The plot is 240 × 160 px**, not 276 × 184: the time-of-flight labels need 30 px of the 300 px inspector. The ramp stops at step 600 of the dataviz reference blue, the darkest step that clears 2:1 against the panel, so a costly cell is never taken for a hatched one.
10. **The job protocol** is in its own file (`store/jobProtocol.ts`), and `store/jobs.ts` exports `createJobRunner(table, makePort)` so its tests use their own small jobs; the app's runner uses the module worker, or `inProcessPort` where there is no `Worker`. The smoke test checks that closing the porkchop forgets its job (the grid finishes in about half a second, too fast to catch running); the abort path is covered by `jobs.test.ts`.
11. **Nine major asteroids**, not five: with the default 2.0 g/cm³, Juno, 52 Europa, Sylvia and Hektor are also over 10¹⁹ kg. A belt-crossing trajectory takes about 3 times as long with their SOIs (about 2 ms); left for sprint 10's performance pass (open question 2 above).
12. **Asteroid names:** 52 Europa gets its number (Jupiter has a Europa); SBDB writes Kamoʻoalewa's ʻokina as a backtick, shown as ʻ; Kamoʻoalewa has no SBDB diameter and gets 50 m. Asteroids have no rotation (SBDB's pole frame wasn't checked).
13. **Asteroid orbit lines** are also drawn for the hovered body, and `ViewSnapshot` gains `targetBodyId` for the target's. The rule is `orbitOnDemand` in `render/viewFilters.ts`.
14. **Textbook values** (Curtis 5.2 and 6.3, Vallado 7-5) were written from memory and pass; Curtis 6.3 is the case where the bi-elliptic transfer saves about 18 m/s over Hohmann (4.0285 against 4.0463 km/s).
15. **Horizons was reachable** by the end, so the asteroid fixture (`gen/fixtures/horizonsAsteroids.ts`, by `fetch_horizons_asteroids.py`) is pinned: Vesta, Eros and Bennu match to 10⁻⁵ AU at their element epoch.

