# Sprint 10 — Saves, performance and milestone close: detailed plan

This expands [sprint 10](milestone-1-sprints.md#sprint-10--saves-performance-and-milestone-close) of milestone 1. Module paths follow the source layout in [architecture.md](../../docs/architecture.md#layered-structure). Saves follow [State management and persistence](../../docs/architecture.md#state-management-and-persistence), and the clock changes revise [Clock and event queue](../../docs/architecture.md#clock-and-event-queue). It builds on the event queue and its ranks (decisions 99–101, 198), warp-to (decisions 138–140), alarms (decisions 195–201), the job worker (S8-19), the proximity search (decisions 338–379) and the look-and-feel notes in [interface.md](../../docs/interface.md#look-and-feel).

**Status:** done. See the [implementation notes](#implementation-notes); the decisions are logged in [decisions.md](../../docs/decisions.md) as 380–442 (S10-1 to S10-30 as 380–409, then the implementation notes worth logging as 410–442). The three open questions below were taken with their recommendations, and S10-30 (target-only rendezvous) was added at the user's request during step 6b.

**Outcome:** the game is never paused in play: ×1 replaced the pause, and the game menu is the true pause, with saves (IndexedDB, autosave, export and import, Ctrl+S) that reload to an identical state, number by number over 600 frames at ×10⁷. The stress scene (100 ships, 500 real SBDB asteroids) meets the sim budgets at ×10⁷ on the main thread, so nothing moved to the worker ([notes/performance.md](../notes/performance.md)). Units switch, every key is in one keymap with a shortcuts sheet, the inspector is an accordion, and CSS colours come from theme tokens. The milestone review is [notes/milestone-1-review.md](../notes/milestone-1-review.md); milestone 1 closes after sprint 11.

**Goal:** a sandbox that can be kept, and that holds up at scale. By the end of the sprint, the game is never paused while you play it: **×1 takes the place of the pause**. Every automatic stop (Drop to ×1 on ▾, alarms, warp-to arrivals) drops the warp to ×1, and Space switches between ×1 and the last warp. A **true pause** is the **game menu**, a full-screen overlay that stops the sim and blocks the interface. It holds **saves**: save, save as, load and a save list in IndexedDB, plus an autosave, export and import of a file, and **Ctrl+S**. A saved game reloads to an **identical state**, with the same trajectories, event times and future. A **stress scene** of 100 ships and 500 minor bodies (470 more real asteroids from JPL SBDB) is measured with a headless sim benchmark against budgets and a browser frame-time report. The numbers decide whether any sim work moves to the worker. **Units can be switched** (km / AU, m/s / km/s, kg / t). The keyboard shortcuts come from **one keymap** with a shortcuts sheet. The **look-and-feel pass** includes the **accordion inspector**. The sprint ends with the **milestone review**.

**Out of scope:** finite burns (sprint 11); save migration (saves from another version are refused while the game is in development); cloud or cross-device saves; moving the whole sim to a worker (if the numbers call for it, that becomes a sprint of its own, S10-21); NPC ships (still in `notes/todos.md`); a settings screen beyond units.

## Questions settled before the sprint

The user's answers, asked before the plan was written:

1. **×1 replaces pause** (from `notes/todos.md`; S10-1 to S10-5). The in-game pause goes. Dropping to ×1 takes its place everywhere, including warp-to arrivals, and a true pause is a full-screen overlay that blocks the interface.
2. **The true pause is the game menu** (S10-5): Resume, saves, Settings, the shortcuts and About.
3. **Space toggles ×1 and the last warp** (S10-4). Esc, once nothing else is open, opens the game menu.
4. **The accordion right sidebar** (from `notes/todos.md`; S10-27) is part of the look-and-feel pass.
5. **The save version is a manual constant** (S10-7), checked by a schema snapshot test.
6. **The stress scene uses real SBDB asteroids** (S10-16): about 470 more, in normal play too.
7. **Performance is measured with budgets and a report** (S10-19). A headless sim benchmark has hard budgets. The browser frame-time report has no hard limit, and 60 fps is checked by hand.
8. **Save extras** were left to this plan (no preference). It includes all four: autosave, export and import, the view state, and Ctrl+S (S10-9, S10-13, S10-14). Each is small.

## Decisions made for this sprint

### Time control: ×1 instead of pause

| #     | Topic                  | Decision |
| ----- | ---------------------- | -------- |
| S10-1 | No sim pause           | `Clock.paused` is removed. While the game is in play the clock always runs at a warp step from `WARP_STEPS` (×1 … ×10⁷). The sim stops only while the **game menu** is open (S10-5). That is app state (`useView.menu`), not sim state: the clock stage skips `advanceWorld` while it is set, and the 0.25 s frame cap (`MAX_FRAME_DT`) absorbs the wall time on resume. Preview scrubbing, planning and editing all happen with time running, usually at ×1. |
| S10-2 | Drop to ×1             | `Clock.pauseOn` becomes **`dropOn`** (same keys: `node`, `soi-change`, `impact`), and Pause on ▾ becomes **Drop to ×1 on ▾**. A handler for a ticked event, a firing alarm or a warp-to arrival **drops** the warp: `warpIndex = 0`, and the frame ends at that event's time, as the alarm warp drop does now (decision 199). `AdvanceResult.pause` and `arrived` become `dropped: 'event' \| 'alarm' \| 'arrival' \| null`. A warp-to arriving at its stop clears `warpTo` and leaves the clock at ×1 exactly at the stop. So Warp to node arrives 60 s before the node, and the node executes a minute later unless the player warps. `WARP_TO_NODE_LEAD` is unchanged. |
| S10-3 | Alarms                 | `Alarm.action` is removed. Every alarm drops to ×1 and adds its notification. The alarm form loses its Pause / Drop warp choice. The default impact alarm (1 h before, global) drops to ×1. |
| S10-4 | Space and the ×1 button | `Clock.resumeWarpIndex` (sim state, saved) is the warp to go back to. **Space** (and the timeline's ×1 button, which replaces play/pause): above ×1 it stores the index and drops to ×1. At ×1 it returns to `resumeWarpIndex`, or ×10 if that is 0. A drop to ×1 (S10-2) also stores the index it dropped from, so after an alarm a single Space resumes the warp. `,` and `.` step the warp as now. Changing the warp cancels a warp-to (decision 139). |
| S10-5 | The game menu          | The **true pause**. It opens with **Esc** once the Esc chain has nothing left to close (tool, then preview, then selection, decision S7-22), and with the top bar's ≡. It closes with Esc or Resume. It is a full-screen overlay over the app root, which is made `inert` so nothing behind it can be clicked, focused or reached by key handlers, apart from the menu's own keys. The map keeps drawing the frozen world. It holds **Resume**; **Save**, **Save as…**, the **save list** (Load, Delete, Export) and **Import…**; **New game ▾** (Sandbox, Stress test); **Settings** (units, S10-22); **Keyboard shortcuts** (S10-24); **About and credits** (moved from ≡, S8b-1). Loading or starting a game leaves the menu open, so nothing moves until Resume. |

### Saves

| #      | Topic              | Decision |
| ------ | ------------------ | -------- |
| S10-6  | The file           | `SaveFile = { version: SAVE_VERSION; seed: number; scenarioParams: ScenarioParams; world: SavedWorld; view: ViewHint \| null }` (architecture.md). `SavedWorld` is `World` without `derived`, including the bodies (nothing is regenerated on load). `ScenarioParams = { kind: 'sandbox'; epochJd } \| { kind: 'stress'; ships; seed }`, made by `gen/scenario.ts` and kept by `useWorld` beside the world, because the sim doesn't need them. The sandbox's seed is 0. `game/save.ts` holds `toSave` and `fromSave` (pure). The browser storage is in `store/`. |
| S10-7  | The version        | `SAVE_VERSION = 1` in `game/save.ts`, bumped by hand whenever the saved shape changes. `game/save.schema.test.ts` builds a **kitchen-sink world**: the sandbox plus a docked stack, an anchored root, a destroyed ship, alarms with every trigger kind, notifications, a target, an armed ship and a warp-to in progress. The test walks the world into a **shape description** (keys and value kinds, recursively; records keyed by ID collapsed to one entry; array elements merged) and compares it with `game/save.schema.json`, which records the version too. A mismatch fails with "The saved world's shape changed: bump SAVE_VERSION and update save.schema.json". The same walk asserts the world is **plain data**: only objects, arrays, finite or infinite numbers, strings, booleans and null. A save with another version is **refused** with "Saved by an older version of the game (save v1, game v2): it can't be loaded", and listed greyed with Delete only. |
| S10-8  | Encoding           | IndexedDB stores the `SaveFile` by **structured clone**, which keeps −0, ±Infinity and NaN exactly. **Export** writes JSON with a tagged replacer for the values JSON loses (`{"$n":"-0"}`, `"Infinity"`, `"-Infinity"`, `"NaN"`). **Import** revives them, so an exported and re-imported world is bitwise the same. `fromSave` checks the version and the top-level keys, deep-copies the world, attaches `derived = emptyDerived()` and calls `rebuildDerived`. It returns `{ ok: false, reason }` on any failure, leaving the current world untouched. |
| S10-9  | What a load restores | The world exactly, the clock included (`t`, the warp, `resumeWarpIndex`, `dropOn`, `warpTo`). It also restores the **view hint**, `ViewHint = { activeShipId, selected, focus, frame, shown, leftTab, camera: { yaw, pitch, distance } }`, skipping any ID that no longer resolves. The preview, the tool draft, the porkchop panel, open popovers and running jobs are cleared, and jobs are aborted. Filters and units are **settings** (localStorage), not part of a save. |
| S10-10 | "Identical state"  | A reload is identical when, compared with the world it was saved from: every ship's trajectory segments are equal number by number (`Object.is`, so −0 counts); the event queue lists the same `(time, rank, tieKey, event)` in the same order; `upcomingEvents`, `derived.approaches` and the pairs' rendezvous are equal; and after both worlds advance the same frames (×10⁷, 600 frames of 1/60 s, with node executions, a docking and alarms on the way), the two worlds are equal number by number. Two sources of drift in today's code are fixed for this (S10-11, S10-12). |
| S10-11 | Grid-anchored proximity | Today a pair is searched from `now`, so its sieve samples, its span end and its `proximity-horizon` time depend on when the search ran, and a reload searches from a different `now`. Instead, the sieve samples sit at `w.t0 + k·h`, from the **window's own start**: the later of the two segments' starts, never `now`. The spans are **fixed blocks** of `APPROACH_MAX_STEPS` steps from `w.t0`. A search at `now` starts at the bracket containing `now`, searches to the end of `now`'s block, and keeps the results at or after `now`, with a rendezvous in progress kept as `startsInside`. Results then don't depend on when the search ran, and the horizon event's time is a block end. Cost: at most one extra bracket per search. |
| S10-12 | Queue tie-break    | Events with the same time and rank run in **insertion** order today, which a rebuild changes. `push` takes a **`tieKey: string`**, compared after the rank and before the insertion number: `ship:<seq>` for ship events, `alarm:<alarmSeq>:<shipSeq>` for alarms, `dock:<shipSeq>` and `horizon` for proximity events. So the order at a tie is fixed by the world, not by history. IDs' numeric parts are zero-padded, so string order is creation order. |
| S10-13 | Storage            | `store/saveDb.ts`: a `SaveBackend` interface (`list`, `get`, `put`, `delete`) with `indexedDbBackend()` (database `space-game`, object stores `meta` and `files` by save ID, so listing never loads worlds) and `memoryBackend()` for tests (jsdom has no IndexedDB; no new dependency). `SaveMeta = { id, name, version, savedAt (ISO wall time), simT, epochJd, ships, scenario, auto }`. The wall-clock timestamp is taken in `store/`, outside the determinism lint rule. |
| S10-14 | Autosave and quick save | One **Autosave** slot, overwritten every **5 min** of wall time while the menu is closed and the world version has changed since the last save, and also just before a load or a new game replaces a world with unsaved changes. It sits at the top of the list, marked "auto". **Ctrl+S** (and Save in the menu) overwrites the **current slot**, which is the save last saved or loaded (never the autosave). Without one it opens Save as. A toast confirms: "Saved “Mars run”". IndexedDB failures (quota, private mode) show in the toast and the menu, and never throw into the frame loop. |
| S10-15 | The save list      | In the game menu: name, sim date, ship count, saved at (relative, "3 min ago"), and the scenario. Load (double-click or the button, with "Unsaved changes will be lost" when the world changed since the last save), Delete (asks to confirm), Export (downloads `<name>.space-save.json`). Save as asks for a name (default "Sandbox 2030-03-14"). Import accepts a `.json` file and adds it to the list without loading it. |

### Performance

| #      | Topic              | Decision |
| ------ | ------------------ | -------- |
| S10-16 | More asteroids     | `fetch_sbdb.py` gains a second list from the SBDB query API (`sbdb_query.api`): the 300 largest numbered main-belt asteroids by diameter, the 150 brightest numbered NEAs (lowest H), and 20 Jupiter trojans, without duplicates of the 30 kept from S8-20. That makes **500** in all, written to `gen/data/asteroids.ts` (about 120 KB) and used in normal play. Missing GM is filled as in sprint 8. Rendering stays as now (instanced points, orbit lines on demand, labels at the lowest priority). The System tab's Asteroids group is **collapsed by default**, and its rows are drawn only when expanded, filtered by search. Fetching needs `ssd-api.jpl.nasa.gov` in the build session's network. |
| S10-17 | The stress scene   | `gen/stressScenario.ts`: `createStressWorld(seed = 1, { ships: 100 })`, seeded through `rng.fork('stress')`, with all 500 asteroids. The ships: 40 in Earth orbit (LEO to GEO, random inclinations, with 6 co-orbital pairs within 50 km, so the proximity search has work); 15 lunar (orbits and transfers); 15 heliocentric transfers (Mars and Venus); 10 at Jupiter; 10 near asteroids (Near target-style); 10 on escape and flyby paths. Half have 1–3 nodes. There are 6 fleets, 3 docked stacks and an anchored one. Alarms: a global SOI change, a fleet rendezvous, and node alarms. It is reachable from New game ▾ → Stress test and from the debug handle. |
| S10-18 | Instrumentation    | `render/perfStats.ts`: ring buffers (600 frames) of the time per frame stage, timed in `MapRenderer`'s stage loop (clock and sim, body positions, camera, projection, each layer, labels) and the whole frame. Counters per frame come from the sim: events handled, trajectory recomputes and cache hits (`derived.cacheStats`), proximity pair searches (`proximity.stats`), and alarm schedules rebuilt. React commits are counted with `<Profiler>` around the sidebar, the inspector and the timeline. A dev-only **performance overlay** (`ui/dev/PerfOverlay.tsx`, toggled with the backquote key, dev builds only) shows the median and p95 of each. The debug handle exposes `perf()`. |
| S10-19 | Budgets            | `npm run perf` (Vitest with `vitest.perf.config.ts` over `src/**/*.perf.ts`, not part of `npm test`) runs the stress scene headless at ×10⁷ for 2 sim years in 1/60 s frames. It asserts budgets: `advanceWorld` **median ≤ 4 ms, p95 ≤ 12 ms, max ≤ 50 ms** per frame; `rebuildDerived` (a load) **≤ 1.5 s**; one active-ship node edit (the trajectory and its pair) **≤ 4 ms** median. It prints a table of the time per sim area. `test/smoke/perf.mjs` (in `npm run smoke`) loads the stress scene in headless Chrome, runs 20 s at ×10⁷, and prints the median and p95 frame time and the per-stage times. It fails only on page errors, not on numbers (software rendering is noisy). 60 fps in a real browser is checked by hand. |
| S10-20 | The fix order      | Cheap main-thread fixes come first, each measured: (a) per-ship `upcomingEvents` and countdown work in the Fleets tab and the strip, memoised by trajectory version; (b) trajectory geometry rebuilt only for ships whose version changed; (c) label overlay DOM work for 600 bodies and ships; (d) the proximity search's Sun-SOI pairs with 500 asteroids (band-filter hit rate; S9's fallback of searching unplanned, untargeted pairs only when one changes); (e) alarm reschedule storms; (f) `visibleSet` and the System tree with 500 rows; (g) per-frame allocations in the layers. |
| S10-21 | The worker decision | Written up with the numbers in `planning/notes/performance.md`, and logged as a decision. If the sim's p95 at ×10⁷ is still over budget after S10-20, and the cost is in trajectory recomputation or proximity searches, those move to the **job worker** as batch jobs (`store/jobTable.ts`, with the system and the affected ships as plain-data arguments, and results applied at the next frame). **Moving the whole sim** to a worker is not done in this sprint. If the numbers call for it, it is planned as its own sprint, ahead of the economy in milestone 3. If the budgets hold, nothing moves and the note says so. |
| S10-30 | Target-only rendezvous | The user's decision, made during step 6b. The rendezvous search runs **only between a ship and its target**: a pair is searched while one side targets the other (a ship's stack root with its target ship's root, either direction, or with its minor-body target). A random rendezvous with an untargeted object is vanishingly unlikely, and the all-pairs search with 500 asteroids left almost no headroom. **Undock** sets the undocking ship's target to what it left (the stack's root, the new root when the root undocks, or the anchoring body), so the two stay in rendezvous and Dock stays offered until one burns. **Dock** (the Target section, Dock with ★ in menus and inspectors, `D`, and `dockWith`) is with the active ship's target only. The map's rendezvous ring is for the target only. `'rendezvous'` upcoming entries (the strip's ⊂⊃) and alarms cover the ship's target pairs (with its target, or with a ship targeting it); `withRef` still narrows to one object. Changing or clearing a target adds or drops the pair and re-schedules both ships' alarms. The band and orbit filters and the per-object pair index are removed. Supersedes parts of S9-3 (any two objects pair), S9-4 (the band filter and sieve cut), S9-8 (rendezvous "with any object"), S9-21 (Dock with any object in rendezvous; D's "target first, then the nearest"), S9-23 (rings for every ship in rendezvous) and S9-24 (⊂⊃ for every rendezvous with any object). |

### Units

| #      | Topic              | Decision |
| ------ | ------------------ | -------- |
| S10-22 | Settings           | `store/settings.ts` (zustand, persisted to localStorage `space-game.settings`, not saved with games): `units: { distance: 'auto' \| 'km' \| 'AU'; speed: 'auto' \| 'm/s' \| 'km/s'; mass: 'auto' \| 'kg' \| 't' }`, plus the inspector's open sections (S10-27). Set in the game menu's Settings as three segmented controls. **Auto** is today's behaviour exactly: km below 10⁷ km and AU above, speeds in km/s from 1 km/s, plan Δv in m/s (S5b-18), and ship masses in t from 10 t. |
| S10-23 | Formatting         | `ui/format.ts`'s distance, speed, Δv and ship-mass functions take a `UnitPrefs` (default `AUTO_UNITS`, so existing call sites and tests are unchanged until moved). `useFormat()` returns the formatters bound to the current settings and re-renders on a change. The map's labels and markers get the prefs through `ViewSnapshot.units`. **Unchanged:** body masses (scientific kg), close-range readouts below 1 km and 1 m/s (always m and m/s, S9-10), durations, dates and angles. Decision 182 holds: every shown value reads back as typed input. The parsers accept every unit, and a **bare number means the unit the field shows** (today `parseSpeed` assumes m/s). |

### Keyboard

| #      | Topic              | Decision |
| ------ | ------------------ | -------- |
| S10-24 | One keymap         | `ui/keymap.ts`: one table of `{ id, keys, label, group, when }` (`when`: always, map focus, active ship, not in preview). It drives `useMapKeys` and the **Keyboard shortcuts** sheet (`ui/menu/ShortcutsSheet.tsx`, opened from the menu and with `?`), so they can't drift apart. A test checks that every entry is handled, that no two entries share a key in overlapping contexts, and that the existing exceptions for text fields, lists and menus (S8b-17) still apply. |
| S10-25 | New keys           | **N**: add a node to the active ship, at the ghost node under the pointer when there is one, otherwise by opening the Plan section's Add node ▾. **>** (Shift+.): warp to the next event of the shown ships. **G**: warp to the active ship's next node. **1** / **2**: the System and Fleets tabs. **L**: labels; **O**: orbit lines. **\\**: hide or show both side panels. **Ctrl+S**: quick save (S10-14). **?**: the shortcuts sheet. **Space** changes (S10-4), and **Esc** ends in the menu (S10-5). Nothing that exists is rebound. |

### Look and feel

| #      | Topic              | Decision |
| ------ | ------------------ | -------- |
| S10-26 | Tokens and readouts | Every colour in the CSS modules comes from a **meaning-named** variable in `ui/theme.css` (`--c-warning`, `--c-active`, `--c-preview`, `--c-ship-player`, …). `ui/theme.test.ts` fails on a hex, `rgb()` or `hsl()` literal in any other CSS file. It also checks that the shared meanings (ship colours by fleet, the player and grey ship colours, warnings) match `render/bodyStyle.ts` and `render/shipStyle.ts`. **Numeric readouts** use `--font-mono` with `font-variant-numeric: tabular-nums`, so countdowns and fields don't jitter, with the unit in the secondary text colour. One border colour and 1 px lines, one radius, a 4 px spacing scale, two text sizes plus section headings, visible focus rings (`:focus-visible`), and ⚠ always in the warning colour. |
| S10-27 | The accordion inspector | The user's todo. The inspector's sections become **collapsible** through one `ui/layout/Section.tsx`: a heading button with ▸ / ▾, `aria-expanded`, an optional PREVIEW chip and a badge that stays visible when the section is closed (⚠ for over budget, an impact or low propellant; a count for nodes and alarms). Which sections are open is a setting, by section ID. The **ship inspector**: the header (name, Fly / ★, Focus, Target, Dock with, Fleet) stays open, then **Plan** (the plan, the node editor, Plan ▾ and the inline tool panel: the "node planner"), **Target**, **Stack** (stack members only), **Orbit** (the orbit and the upcoming events: the "orbital info"), **Alarms**, and **Details** (modules, mass and propellant, engines). Open by default: Plan, Target and Orbit. The body and fleet inspectors use the same sections. |
| S10-28 | The review pass    | Screenshots of the main screens at 1440 × 900 before and after the pass (`test/smoke/screens.mjs`, written to the scratch folder, not committed), with the fixes listed in the implementation notes. Every disabled control keeps its reason in the tooltip. |

### Milestone close

| #      | Topic              | Decision |
| ------ | ------------------ | -------- |
| S10-29 | The review         | `planning/notes/milestone-1-review.md`: what milestone 1 planned and what was built, sprint by sprint, with the scope changes (Lagrange points dropped, intentional docking, ×1 replacing pause, finite burns added as sprint 11), the open questions left, and what carries into milestone 2. `milestones.md` and `milestone-1-sprints.md` are updated to match. Milestone 1 closes after sprint 11, and the review says so. In `decisions.md`, S10-1 to S10-29 are logged as 380 onwards, and the open questions are swept (any settled one moves to the log). The docs are swept for "pause" wording that no longer holds (architecture, features, interface, guides). `notes/todos.md` is human-only and is not edited: the summary lists the items this sprint covers. |

## Files to create and change

**Create:**

- `src/game/save.ts`: `SAVE_VERSION`, `SaveFile`, `SavedWorld`, `ViewHint`, `toSave`, `fromSave`, `encodeSaveJson`, `decodeSaveJson`, `saveShape` (the shape walk).
- `src/game/save.schema.json` and `src/game/save.schema.test.ts`; `src/game/save.test.ts`; `src/game/saveKit.ts` (the kitchen-sink world and the number-by-number world comparison, shared with the reload test).
- `src/game/reload.done.test.ts` (the "done when").
- `src/gen/stressScenario.ts`, `src/gen/stressScenario.test.ts`.
- `src/sim/stress.perf.ts` (the budgets), `vitest.perf.config.ts`.
- `src/store/saveDb.ts`, `src/store/saves.ts` (the `useSaves` store: list, current slot, save, save as, load, delete, export, import, the autosave timer), `src/store/settings.ts`, and their tests.
- `src/render/perfStats.ts` (and its test for the ring buffer and percentiles).
- `src/ui/menu/GameMenu.tsx` (+ `.module.css`), `SaveList.tsx`, `SaveAsForm.tsx`, `SettingsPanel.tsx`, `ShortcutsSheet.tsx`, `Toast.tsx`, and `menu.test.tsx`.
- `src/ui/keymap.ts`, `src/ui/keymap.test.ts`.
- `src/ui/layout/Section.tsx` (+ test), `src/ui/theme.test.ts`, `src/ui/useFormat.ts`.
- `src/ui/dev/PerfOverlay.tsx`.
- `test/smoke/saves.mjs`, `test/smoke/perf.mjs`, `test/smoke/screens.mjs` (manual, not in `npm run smoke`).
- `planning/notes/performance.md`, `planning/notes/milestone-1-review.md`.

**Change:**

- `math/pqueue.ts`: `push(q, key, value, rank, tieKey)` and the comparison (S10-12).
- `sim/clock.ts`: remove `paused` and `setPaused`; `dropOn`; `resumeWarpIndex`; `dropToX1`, `toggleX1`; `PausableEvent` becomes `DroppableEvent`.
- `sim/world.ts`: `advanceWorld` drops instead of pausing; `AdvanceResult.dropped`.
- `sim/events.ts`: handlers return `drop`; the tie keys on every push.
- `sim/alarms.ts`: no `action`; firing drops; tie keys.
- `sim/proximity.ts`: grid-anchored sieve and block spans (S10-11).
- `game/actions.ts`: `toggleX1` replaces `togglePause`; `setDropOn`; warp-to arrivals; `replaceWorld` (validation for loads lives in `game/save.ts`).
- `gen/scenario.ts`: `ScenarioParams`, `createScenario(params)`; the default alarm without `action`.
- `gen/data/fetch_sbdb.py`, `gen/data/asteroids.ts` (S10-16), `gen/asteroids.test.ts`.
- `store/useWorld.ts`: `scenario`, `replaceWorld(world, scenario, view)`, the new clock actions; `store/useView.ts`: `menu`, `applyViewHint`, `viewHint()`, panel toggles; `store/jobs.ts`: abort all on replace.
- `render/MapRenderer.ts` (stage timing, skipping the clock stage while the menu is open, a dev-only `freeze`), `render/stages.ts`, `render/debugHandle.ts` (`perf()`, `freeze()`, `stress()`, save probes), the label and marker text paths (units), the layers named by S10-20's fixes.
- `ui/layout/TopBar.tsx` (≡ opens the menu), `Timeline.tsx` (the ×1 button), `PauseOnMenu.tsx` → `DropOnMenu.tsx`, `AppShell.tsx` (the menu, `inert`, toasts), `ui/useMapKeys.ts` (driven by the keymap), `ui/format.ts`, `ui/parse.ts`, `ui/alarms/AlarmForm.tsx` and `alarmText.ts` (no action), every inspector (sections), `ui/panels/SystemTree.tsx` (the collapsed Asteroids group), the CSS modules (tokens), `ui/theme.css`, `ui/about/` (moved into the menu).
- `package.json`: `perf` script; `smoke` gains `saves.mjs` and `perf.mjs`.
- Smoke tests: every script that relied on pausing uses the debug handle's `freeze()` (a dev-only stop of the clock stage with no overlay) or opens the menu.
- Docs: `architecture.md` (Clock and event queue; State management and persistence; Threads with the outcome; Closest approach; source layout), `features.md` (time control, alarms), `interface.md` (Screens: the game menu; Timeline and time control; Alarms; Inspector panel; Look and feel; keyboard), `decisions.md`, `guides/` (`math.md`, `sim.md`, `game.md`, `gen.md`, `store.md`, `render.md`, `ui.md`), `milestones.md`, `milestone-1-sprints.md`, `CLAUDE.md` (status and scripts).

## Interfaces and data models

### `sim/clock.ts`

```ts
export type DroppableEvent = 'node' | 'soi-change' | 'impact';

export interface Clock {
  t: number;
  /** Index into WARP_STEPS; 0 is ×1. */
  warpIndex: number;
  /** The warp Space returns to from ×1 (S10-4). */
  resumeWarpIndex: number;
  /** Which events drop the warp to ×1 when handled (S10-2). */
  dropOn: Record<DroppableEvent, boolean>;
  warpTo: WarpTo | null;
}

/** Drops to ×1, remembering the warp it came from (if above ×1); cancels a warp-to. */
export function dropToX1(c: Clock): void;
/** Space (S10-4): above ×1, drop; at ×1, back to resumeWarpIndex (or ×10). */
export function toggleX1(c: Clock): void;
```

### `sim/world.ts`

```ts
export interface AdvanceResult {
  events: number;
  /** Why the warp dropped to ×1 this frame, if it did (S10-2). */
  dropped: 'event' | 'alarm' | 'arrival' | null;
}
```

### `math/pqueue.ts`

```ts
/** Ordered by key, then rank, then tieKey, then insertion (S10-12). */
export function push<T>(q: PQueue<T>, key: number, value: T, rank?: number, tieKey?: string): number;
```

### `game/save.ts`

```ts
export const SAVE_VERSION = 1;

export type SavedWorld = Omit<World, 'derived'>;

export interface ViewHint {
  activeShipId: ShipId | null;
  selected: Selection | null;
  focus: FocusRef | null;
  frame: FrameChoice;
  shown: ShownChoice;
  leftTab: 'system' | 'fleets';
  camera: { yaw: number; pitch: number; distance: number } | null;
}

export interface SaveFile {
  version: number;
  seed: number;
  scenarioParams: ScenarioParams;
  world: SavedWorld;
  view: ViewHint | null;
}

/** A deep copy of the world without `derived`. */
export function toSave(
  world: World,
  scenario: { seed: number; params: ScenarioParams },
  view: ViewHint | null,
): SaveFile;

export type LoadResult =
  | { ok: true; world: World; seed: number; scenarioParams: ScenarioParams; view: ViewHint | null }
  | { ok: false; reason: string };

/** Checks the version and shape, copies, and rebuilds `derived` (S10-8). */
export function fromSave(file: unknown): LoadResult;

/** JSON with −0, ±Infinity and NaN tagged (S10-8). */
export function encodeSaveJson(file: SaveFile): string;
export function decodeSaveJson(text: string): unknown;

/** The shape description of S10-7; throws on non-plain data. */
export function saveShape(value: unknown): ShapeNode;
```

`ViewHint`'s view types are declared in `game/save.ts` as plain data, mirroring `store/useView.ts`, because `game/` can't import `store/`. `store/` converts between the two.

### `store/saveDb.ts` and `store/saves.ts`

```ts
export interface SaveMeta {
  id: string;
  name: string;
  version: number;
  savedAt: string; // ISO wall time
  simT: number;
  epochJd: number;
  ships: number;
  scenario: ScenarioParams['kind'];
  auto: boolean;
}

export interface SaveBackend {
  list(): Promise<SaveMeta[]>;
  get(id: string): Promise<SaveFile | undefined>;
  put(meta: SaveMeta, file: SaveFile): Promise<void>;
  delete(id: string): Promise<void>;
}
export function indexedDbBackend(name?: string): SaveBackend;
export function memoryBackend(): SaveBackend;

interface SavesState {
  list: SaveMeta[];
  currentId: string | null;
  /** World version at the last save or load, for "unsaved changes". */
  savedVersion: number;
  refresh(): Promise<void>;
  save(): Promise<ActionResult>; // current slot, or asks for a name
  saveAs(name: string): Promise<ActionResult<string>>;
  load(id: string): Promise<ActionResult>;
  remove(id: string): Promise<ActionResult>;
  exportFile(id: string): Promise<Blob>;
  importFile(file: File): Promise<ActionResult<string>>;
  autosave(): Promise<void>;
}
```

### `gen/scenario.ts` and `gen/stressScenario.ts`

```ts
export type ScenarioParams =
  | { kind: 'sandbox'; epochJd: number }
  | { kind: 'stress'; ships: number; seed: number };

export function createScenario(params: ScenarioParams): World;
export function createStressWorld(seed?: number, opts?: { ships?: number }): World;
```

### `store/settings.ts` and `ui/format.ts`

```ts
export interface UnitPrefs {
  distance: 'auto' | 'km' | 'AU';
  speed: 'auto' | 'm/s' | 'km/s';
  mass: 'auto' | 'kg' | 't';
}
export const AUTO_UNITS: UnitPrefs;

export function formatDistance(km: number, u?: UnitPrefs): string;
export function formatSpeed(kmps: number, u?: UnitPrefs): string;
export function formatDv(kmps: number, u?: UnitPrefs): string;
export function formatShipMass(kg: number, u?: UnitPrefs): string;
// parse*: a bare number in the field's shown unit
export function parseSpeed(text: string, bareUnit?: 'm/s' | 'km/s'): number | null;
```

### `ui/keymap.ts`

```ts
export type KeyContext = 'always' | 'map' | 'active-ship' | 'not-preview';
export interface KeyBinding {
  id: string; // 'warp-up', 'toggle-x1', 'add-node', …
  keys: string[]; // KeyboardEvent.key values, with 'Ctrl+' for modifiers
  label: string; // "Warp up"
  group: 'Time' | 'Camera' | 'Ships' | 'Planning' | 'Panels' | 'Game';
  when: KeyContext;
}
export const KEYMAP: readonly KeyBinding[];
```

### `render/perfStats.ts`

```ts
export interface PerfStats {
  push(stage: string, ms: number): void;
  count(counter: string, n: number): void;
  endFrame(): void;
  summary(): Record<string, { median: number; p95: number; max: number }>;
}
export function createPerfStats(frames?: number): PerfStats;
```

## Tests

### Time control

1. `sim/clock.test.ts`: `toggleX1` from ×10⁶ to ×1 and back; from ×1 with `resumeWarpIndex` 0 to ×10; `dropToX1` keeps the index it dropped from; a warp change cancels a warp-to.
2. `sim/world.test.ts`: a node with `dropOn.node` at ×10⁷: the frame ends at the node's time exactly at ×1, `dropped: 'event'`; a warp-to arrives at its stop exactly, at ×1, with `warpTo` cleared, `dropped: 'arrival'`; a firing alarm gives `dropped: 'alarm'`; there is no state in which `t` stops advancing while `advanceWorld` is called.
3. The sprint 4–9 tests that paused are moved to drop to ×1 with the same timing assertions (the lunar flight, warp-to, alarms, the rendezvous "done when").
4. `ui/menu/menu.test.tsx`: Esc after the chain opens the menu; with the menu open, the app root is `inert`, map keys are ignored and the clock stage doesn't advance; Esc and Resume close it.

### Saves

5. `game/save.schema.test.ts`: the kitchen-sink shape matches `save.schema.json` with `SAVE_VERSION`; the plain-data check rejects a `Map`, a class instance, a function and a typed array.
6. `game/save.test.ts`: `toSave` drops `derived` and doesn't alias the world (mutating the copy leaves the world alone); `fromSave` refuses another version (with the message), a missing key and non-objects, and leaves nothing changed; JSON encode/decode keeps −0, ±Infinity and NaN, checked with `Object.is` on every number; a structured-clone round trip gives the same.
7. `math/pqueue.test.ts`: tie keys order equal time and rank; insertion only breaks ties of equal tie keys.
8. `sim/proximity.test.ts` (S10-11): the same pair searched at `t`, at `t + 0.37 h` and at `t + 3 d` within one block gives equal minima and rendezvous from the later time on, number by number; the horizon event is at the block end; a rendezvous in progress at the search time is kept with `startsInside`; the sprint 9 accuracy and span tests still pass.
9. `game/reload.done.test.ts`, the "done when": for the sandbox, the stress scene and the kitchen sink, each saved mid-flight (a plan with nodes, a pending armed docking, a rendezvous in progress, alarms scheduled, a warp-to running), `fromSave(decodeSaveJson(encodeSaveJson(toSave(w))))` gives equal trajectories, queue order and times, upcoming events, approaches and rendezvous. Then both worlds advance 600 frames at ×10⁷ with the same registry: the same events fire, in the same order, at the same times, and the worlds end up equal number by number (`saveKit.worldsEqual`, which reports the first differing path).
10. `store/saves.test.ts` (memory backend): save and list; save as and the current slot; Ctrl+S with no slot asks for a name; load replaces the world, keeps the menu open, applies the view hint and drops unknown IDs; a refused version leaves the world; the autosave runs only when the version changed and the menu is closed, and before a load replaces unsaved changes; delete; export then import gives an identical file; backend errors become results, not throws.
11. `test/smoke/saves.mjs`: plan a node, Save as "Smoke", warp a day, load "Smoke", and check through the debug handle that `t`, the ship's trajectory and the next event time equal the values read before saving; reload the page and load again (real IndexedDB); export and import; a save written with a patched version is listed greyed with Delete only.

### Performance

12. `gen/stressScenario.test.ts`: the same seed gives the same world (deep equal); 100 ships in the stated mix, all with trajectories; 6 fleets, the stacks and the anchored root; it passes `validateContent` and the body-system checks.
13. `gen/asteroids.test.ts`: 500 rows, unique IDs and numbers, the 30 from S8-20 unchanged, elements in range, positions of a few against a pinned SBDB fixture.
14. `render/perfStats.test.ts`: median, p95 and max over a full and a partly filled buffer.
15. `src/sim/stress.perf.ts` (`npm run perf`): the S10-19 budgets.
16. `test/smoke/perf.mjs`: the report; no page errors.

### Units, keys and the look

17. `ui/format.test.ts`: with `AUTO_UNITS` every existing case is unchanged; each fixed unit (km, AU, m/s, km/s, kg, t) formats as stated; close-range readouts stay in m and m/s.
18. `ui/parse.test.ts` and a field test: for each setting, formatting a value then parsing the text gives it back within the shown precision; a bare number is read in the shown unit; any typed unit is accepted.
19. `ui/keymap.test.ts`: no clashes in overlapping contexts; each binding handled (by firing it at a test harness); the shortcuts sheet lists every binding; keys are ignored in text fields and lists as before.
20. `ui/useMapKeys.test.tsx`: N with and without a ghost; `>` and G warp-to; 1/2 tabs; L and O toggle the filters; `\` toggles both panels; Ctrl+S calls save; `?` opens the sheet.
21. `ui/theme.test.ts`: no colour literals outside `theme.css`; the shared colours match `render/`'s.
22. `ui/layout/Section.test.tsx`: toggling, `aria-expanded`, the badge shown while closed, open state remembered across remounts (settings); the ship inspector's default sections; the sprint 6–9 inspector tests pass with their sections open.
23. Smoke: the existing scripts pass with `freeze()` in place of pausing; `usability.mjs` gains the menu (Esc, inert, Resume), Space ×1 ↔ warp, the units setting changing a readout, and a section collapse.

## Acceptance criteria

- A saved game reloads to an identical state: the same trajectories and event times, and the same future over 600 frames at ×10⁷ (test 9), from IndexedDB and from an exported file (tests 10, 11).
- A save from another version is refused with a message, and the current game is untouched.
- The stress scene (100 ships, 500 minor bodies) meets the sim budgets at ×10⁷ (test 15). The browser report is written into `planning/notes/performance.md` with the worker decision (S10-21), and holds 60 fps on the user's machine (checked by hand).
- Nothing pauses the game except the game menu. Alarms, Drop to ×1 on ▾ and warp-to arrivals drop to ×1 at the exact event time, and Space returns to the previous warp.
- The game menu blocks the interface and stops the sim, and holds saves, settings, the shortcuts and About.
- Units switch for distances, speeds and ship masses everywhere, including the map labels, and typed input still reads back.
- Every shortcut is in the keymap and the shortcuts sheet.
- The inspector's sections collapse and remember their state. CSS colours come from theme tokens only.
- `milestones.md`, `milestone-1-sprints.md`, `decisions.md` and the docs reflect what was built, and the milestone review note exists.
- `npm test`, `npm run lint`, `npm run build`, `npm run format:check`, `npm run perf` and `npm run smoke` pass.

## Suggested order of work

1. **Time control** (S10-1 to S10-5): the clock, `advanceWorld`, alarms, warp-to, Space, Drop to ×1 on ▾, the menu shell with `inert`, and the debug handle's `freeze()`. Move the paused tests and smoke checks first, so the suite is green before saves fix the saved shape.
2. **Determinism fixes** (S10-11, S10-12): the queue tie keys and the grid-anchored proximity search, with tests 7 and 8 and the sprint 9 suite green.
3. **The save format** (S10-6 to S10-10): `game/save.ts`, the schema test, and the reload "done when" (tests 5, 6, 9). Any other drift it finds is fixed here.
4. **Storage and the menu's saves** (S10-13 to S10-15): the backends, `useSaves`, the save list, autosave, export and import, Ctrl+S, the view hint, and the saves smoke test.
5. **Performance** (S10-16 to S10-21): the asteroid fetch, the stress scene, the instrumentation and the overlay, the benchmark and the browser report. Measure, fix in S10-20's order, measure again, and write `notes/performance.md` with the worker decision.
6. **Units** (S10-22, S10-23).
7. **Keyboard** (S10-24, S10-25).
8. **Look and feel** (S10-26 to S10-28): the tokens, the readouts, the accordion inspector, and the screenshot review.
9. **Milestone close** (S10-29): the review note, the docs, the decision log, the guides and `CLAUDE.md`.

## Risks

- **Removing the pause touches many tests and every smoke script.** Tests that paused to inspect a state move to `freeze()` or to dropping to ×1. At ×1, the world moves by a few seconds between smoke steps, so position checks in smoke tests need tolerances or a freeze. Doing step 1 first keeps this out of the saves work.
- **Hidden time dependence.** The reload test (9) is the guard. Besides S10-11 and S10-12, anything else computed from `now` that survives into later results (the trajectory horizon, alarm schedules clamped to `now`) is a candidate. Fixes go in step 3, logged as implementation notes.
- **The SBDB fetch needs network access** to `ssd-api.jpl.nasa.gov`. If the build session can't reach it, the environment's allowed hosts need it added, or the data is fetched elsewhere and committed.
- **Benchmark noise.** The budgets have headroom (about 3× the expected cost). `npm run perf` is separate from `npm test`, so a slow CI machine doesn't fail the main suite.

## Open questions

To confirm before or during the build (the plan assumes the recommendation). **All three were taken with their recommendations** (decisions 406, 396 and 404):

1. **The accordion's grouping** (S10-27). The plan reads "inspector, node planner, ship controls, orbital info" as sections of the one inspector: Plan (with Plan ▾ and the tool panel), Target, Stack, Orbit (with upcoming events), Alarms and Details, under an always-open header. The alternative is separate stacked panels in the right sidebar (an Inspector panel for the selection, plus a Node planner and Ship controls that always show the **active** ship whatever is selected). That would be a bigger change to the pointer model of sprint 5b. *Recommended: sections of one inspector.*
2. **Is the stress scene player-facing?** The plan lists it under New game ▾ in every build, which is useful for anyone checking performance. The alternative is dev builds only. *Recommended: every build, labelled "Stress test (100 ships)".*
3. **N without a ghost.** The plan opens Add node ▾. The alternative is to add a node straight away at the next periapsis. *Recommended: open the menu.*

## Implementation notes

Choices made while building, beyond the decisions above.

### Step 1: time control

1. Space or the ×1 button during a warp-to drops to ×1 and ends the warp-to, even when the warp step is already ×1.
2. `clockStage` takes a `held` flag (the menu, or the debug freeze) and returns `AdvanceResult | null`; `clockFrameChanged` decides when the store version is bumped, and the renderer reports each drop to the debug handle (`lastDrop`).
3. The debug handle's `freeze(true | false | 'on-drop')`: `'on-drop'` freezes the clock stage at the next drop to ×1, so smoke checks read the world exactly at the drop's time. Smoke helpers `freeze` and `warpUntilDrop` in `test/smoke/lib.mjs`.
4. `AlarmNotification.action` is removed with `Alarm.action`.
5. While the menu is open, `useMapKeys` ignores keys itself (`inert` doesn't stop window listeners). The menu handles Esc in a capture listener; Esc on the About page goes back first.
6. The menu's heading reads "Paused". There are no placeholder entries for saves or settings until they are built.
7. Opening the menu closes any context menu and clears the hover.
8. A `--color-overlay` token in `theme.css` for the menu's backdrop.
9. `map.mjs` check 3 (refocus within 1.5 s) measures 1.48–1.63 s on the build machine, with or without this step: a timing limit on a slow machine, left as is.

### Step 2: determinism fixes

10. **The search covers the whole block holding `now`**, not from the bracket containing `now` (S10-11): starting at the bracket left the rendezvous intervals a few ulps apart depending on the start. Results before `now` are then dropped, and a rendezvous in progress starts at `now` with `startsInside`.
11. Windows ending inside their block are searched one after another, each over its own block; the first window running past its block end sets the horizon. This replaces sprint 9's step budget shared across windows, which depended on `now`.
12. A time alarm (no ship) has tie key `alarm:<alarmSeq>`. Tie-key numbers are zero-padded to 9 digits (`tieSeq`); IDs are unchanged.
13. Remaining uses of `now`, which give the same result on a reload at the same `now`: `fireTime` clamps a passed lead time to `now`, `scheduleAlarm` skips past time alarms, `queueHorizon` uses `max(horizon, now)`, and the trajectory-horizon handler re-bases at `now` (normally the event's time).

### Step 3: the save format

14. **Drift fix:** an anchored root kept its old pair with the body it anchored to, because `updatePair` returned early for objects that can't pair; a reload never makes that pair. `updatePair` now drops such a pair.
15. Trajectory and pair **versions** count rebuilds, so a reloaded world's differ. The reload comparison (`saveKit.worldView`) replaces each queued event's version handle with whether it is current, and compares the approach lists and rendezvous **from now** (a pair searched earlier keeps ones already over, and starts a rendezvous in progress where it began). No other drift was found: the remaining uses of `now` in note 13 give the same results on a reload.
16. The reload test also reloads at points along the run (after the first drops to ×1, with events left at that time, and every 200 frames) and keeps each copy in step. The stress scene is added to it in step 5.
17. The schema test walks the whole `SaveFile` (the kitchen sink with a view hint). `saveShape` also rejects NaN and `undefined`. Records keyed by ID are found by property name (`RECORD_KEYS`: ships, fleets, alarms, bodies, fired, propellant).
18. `fromSave` also checks the world's keys, the seed and the scenario kind, and turns a throw from `rebuildDerived` into a refusal. A save from a later version reads "Saved by a newer version of the game …".
19. `useWorld` has `scenario` and a minimal `replaceWorld(world, scenario)`; `createScenario({ kind: 'stress' })` throws until step 5.

### Step 4: storage and the save list

20. **`replaceWorld(world, scenario, view)`** runs `onWorldReplaced` listeners after the swap: `useView` applies the hint (`applyViewHint`), and `store/porkchop.ts` cancels the grid and calls the new `abortAllJobs()`. This keeps `useWorld` from importing `useView`.
21. The hint is converted in `store/viewHint.ts` (`viewHintOf`, `resolveViewHint`). Fallbacks for IDs that no longer resolve: no active ship and no selection; a focus on Earth (or the root); for the frame, the focus's body (or, for a ship focus, the ship's parent now); Show ▾ on the active ship; and the start view when the camera pose isn't finite. A null hint (a new game) gives these defaults and keeps the left tab.
22. **The camera pose:** the camera stage reports its settled pose (the animation targets) every frame through `reportCameraPose`, about the ecliptic pole. After a snap to an orbit's plane, the view direction is re-expressed about the ecliptic, and its roll is lost. A load sets `useView.cameraRequest`. The camera stage jumps to the request without animating, when it is built and whenever the request's `seq` changes. A new game jumps to the start view.
23. A loaded world has a new `system` object, so `Scene` builds a new frame and a new renderer, as for any new system. Until that happens, the old renderer skips its frames and layer syncs once the system has changed, so it never draws a world it wasn't built for.
24. Popovers keep their open state for the world they were opened in, so a load or a new game closes them. Local component state is otherwise kept.
25. `exportFile` returns `ActionResult<Blob>`, not `Blob`, so that a failure is a result like the others (S10-14). `newGame(params)`, `setNaming`, `notify`, the `naming`, `error`, `toast` and `autosavedVersion` fields, `hasUnsavedChanges()`, `quickSave()`, `startAutosaveTimer()` and `setSaveBackend()` were added to `useSaves`'s interface.
26. **The autosave** compares the world version with both the last save and the last autosave, so an unchanged world isn't written again, and an autosave doesn't clear "unsaved changes". Loading the autosave itself skips the pre-load autosave, which would otherwise overwrite the slot being loaded. A loaded autosave leaves no current slot.
27. **Import** refuses a file that isn't JSON, that `fromSave` refuses, or that comes from another version. Only saves already in the database can show greyed. The imported save's name comes from the file name, without `.space-save.json` or `.json`.
28. **New game ▾ → Sandbox** asks "Unsaved changes will be lost" too, as Load does. Stress test (100 ships) is shown disabled, with the reason in its tooltip, until step 5.
29. The save toast sits beside the app root, outside `inert`, so it shows over the map (Ctrl+S) and over the menu. The autosave timer runs while `AppShell` is mounted.
30. **Ctrl+S** (or ⌘S) is handled at the top of `useMapKeys`. It works in text fields and with the menu open, and the browser's save dialog is prevented. Step 7 moves it into the keymap.
31. The menu's Esc listener is now a bubbling window listener, so an open popover (New game ▾) takes Esc first in its capture listener. Esc closes the Save as form before the menu.
32. The debug handle gained `nextEvent()`, `saveList()`, `patchSave(id, newId, patch)` (writes a copy straight to IndexedDB, for the greyed-save check) and the `saves` store. `test/smoke/saves.mjs` also checks that the camera pose comes back and that the autosave is written before a load.

### Step 5: performance

33. **The SBDB fetch was done after the rest of step 5** (notes 49 to 56). While the fixes were made, the proxy refused the connection to `ssd-api.jpl.nasa.gov` (403 on CONNECT), so they were measured with sprint 8's 30 asteroids, and the cost with 500 was first estimated from 470 synthetic minor bodies. `fetch_sbdb.py` uses the query API only to choose the numbers (the 300 largest numbered main-belt asteroids by diameter, the 150 brightest numbered NEAs by H, and the 20 largest trojans, none of them already taken), then fetches each one through `sbdb.api`, as for the 30. New IDs are the name's slug, with `-<number>` when another body has it, or `a<number>` for an asteroid with only a provisional designation.
34. The System tab's Asteroids group was already collapsed by default, with its rows drawn only when expanded and filtered by search (S8-22), so it is unchanged.
35. **The stress scene** puts its ships into the world directly and rebuilds `derived` once, as a load does. The plan didn't fix these details:
    - Each co-orbital pair's follower targets its leader, so the approach lists have work.
    - The 3 stacks are an Earth-orbit root with one member on the same orbit.
    - The anchored root is the last prospector, on its body. The other 9 prospectors are 5 km behind distinct minor bodies, targeting them.
    - The lunar transfers are To the Moon ±1.5 m/s.
    - The heliocentric transfers leave from 2–6 SOI radii ahead of Earth, on ellipses reaching Mars's or Venus's distance ±3 %.
    - The escape and flyby ships are Earth escape hyperbolas from periapsis (v∞ 1–5 km/s), and inbound Mars and Venus flybys from half the SOI radius.
    - Nodes are 1–3 small burns within the first segment and 60 days.
    - The alarms are the default impact alarm, a global SOI change, an Earth-fleet rendezvous (600 s lead) and node alarms on the first 8 planned ships.
    - `opts.ships` scales the mix.
    - `STRESS_PARAMS` is in `gen/scenario.ts`. New game ▾ → Stress test is offered in every build (open question 2's recommendation), and the debug handle has `stress()`.
36. **`src/game/stress.perf.ts`, not `src/sim/`**: the layer rule doesn't let `sim/` import `gen/`. It keeps its own copy of `summarise`, because `game/` can't import `render/`. `npm run perf` uses the verbose reporter so the report prints when the budgets hold.
37. **Instrumentation.** `mapPerf` is one `PerfStats` in `render/perfStats.ts`.
    - Timed series: each stage; each layer (`layer:<name>`); `node edit` (the gizmo's flush); `render`; `frame`; `layer sync`.
    - Counters: `events`, `trajectory recomputes` and `trajectory cache hits`, `pair searches`, `alarm schedules` (a new `derived.alarmStats.schedules`, counted in `scheduleShipAlarms`), and `draw calls`.
    - The `<Profiler>`s count commits and their render time (`react:<panel>` and `react:<panel> ms`). React reports these in dev builds only.
    - The overlay's backquote key is handled in `PerfOverlay` itself until step 7's keymap.
    - The debug handle has `perf(reset)`.
38. **Fix (a): a per-object pair index.** `upcomingEvents` scanned every pair for each ship, through `stackRendezvous`. `derived.proximity.byObject` is built on demand and cleared when a pair is added or removed, and `stackRendezvous` and `rendezvousWith` use it. `ShipRow` is memoised on its row's content. The rows are not memoised by trajectory version: with the index they cost about 4 ms for 100 ships.
39. **Fix (d): the orbit filter.** `orbital/approach.ts` `orbitsMayMeet` comes after the band filter, for searches that aren't full.
    - It is a conservative branch and bound on the distance between the two windows' conics: the whole ellipse, or the hyperbola's arc between the window's ends. A conic piece is within its sagitta of its chord, inside its radius range, and its distance from the other orbit's plane is bounded.
    - Windows it drops count as `stats.orbitSkipped`, like `bandSkipped`, and get no span horizon.
    - Minima beyond the range of a pair that isn't full are no longer listed when the filter drops the pair. Nothing used them.
    - `actions.test.ts`'s spawn test now counts only the ship's own queued events: the sandbox has no proximity horizon until a ship shares another's orbit.
40. **Fix (d): proximity windows of closed segments are sampled with `ellipticPropagator`.** It is about 2.5 times faster than `propagateInto` and agrees with it to about 1e-11 relative, not bit for bit. Its starter depends only on the time, so the results don't depend on the calls made before, and a reload gives the same numbers (test 9).
41. **The trajectory's SOI-entry search skips a child whose belt the path never comes within its SOI radius of.** The belt is the radius band and plane slab, used while only its node and periapsis precess (`arcMayReachBelt`). This wasn't in S10-20's list, but the node handler's maximum needed it: a Jupiter orbit's trajectory took 60 ms. The result is unchanged, because the filter is conservative.
42. Track windows are memoised by segment and by body, in `WeakMap`s in `sim/proximity.ts`. This is a pure cache, never visible in results.
43. **S9's fallback was not built.** Searching untargeted, unplanned pairs only when one changes wasn't needed: the budgets hold without it.
44. Fixes (b), (c), (e), (f) and (g) were measured and left as they were. The numbers and the reasons are in `planning/notes/performance.md`.
45. **The reload test has the stress scene**, saved mid-flight with a warp-to running to a planned ship's first node. In the "along the run" case it runs 300 frames with one copy after a drop, which keeps the suite's time to about 8 s.
46. **`map.mjs` check 3** now times the refocus from the moment the double-click lands, not from Playwright starting it. Under SwiftShader, Playwright's checks before the double-click took about 1.2 s. The app's refocus takes 0.8 s (`REFOCUS_DURATION`), and the check now measures about 0.9 s against the unchanged 1.5 s limit. This replaces note 9.
47. **`perf.mjs`** opens the Fleets tab and puts the warp back to ×10⁷ every 100 ms after a drop, because the global SOI alarm drops it often. It is last in `npm run smoke`.
48. Logging S10-16 to S10-21 in `decisions.md`, and the outcome in architecture.md's Threads section, are left to step 9's documentation sweep.
49. **The 500 asteroids are fetched** (S10-16): `gen/data/asteroids.ts` has sprint 8's 30, then the 300 largest numbered main-belt asteroids (classes IMB, MBA and OMB, by diameter), the 150 brightest numbered NEAs (by H) and the 20 largest numbered Jupiter trojans (by diameter), with no duplicates. The file is about 150 KB after Prettier, not 120 KB. The 30 took 12, 4 and 2 places in the three lists, which were skipped, so the main belt starts at 704 Interamnia.
50. **The 30 are kept exactly as sprint 8 fetched them.** Fetched again, their epochs and elements could change, and sprint 8's Horizons fixture and pinned values would no longer hold. So `fetch_sbdb.py` reads the 30 rows already in the output file and writes them back unchanged, with their date. `--refetch-sample` fetches them again, and `--sample-only` still writes the 30 alone. The header and two constants record both dates: `SBDB_SAMPLE_FETCHED = '2026-11-29'` for the 30 and `SBDB_FETCHED = '2026-12-01'` for the other 470.
51. **Fixes to the fetch script:**
    - Unnamed objects have no `shortname` in `sbdb.api`'s answer, only a `fullname` ("25916 (2001 CP44)"). The name is now taken from the fullname's parentheses.
    - Slugs drop accents and apostrophes, so a name with an ʻokina or an accent gets a clean ID.
    - Requests are sequential, with a 0.5 s pause between them and up to six tries with backoff from 2 s.
    - `SBDB_CACHE=<dir>` keeps each answer, so a rerun after a failure doesn't fetch everything again.
    - The file is run through Prettier after it is written.
52. **IDs and names.** 95 of the 470 have only a provisional designation. Their IDs are `a<number>` (`a25916`), and their names are the designation ("2001 CP44"). Two names are also moon names: 85 Io and 106 Dione. They get the IDs `io-85` and `dione-106`, and the names "85 Io" and "106 Dione", as 52 Europa did. No ID or name clashes with another body, and test 13 checks this.
53. **A missing diameter is estimated from H** (not in the plan). 55 of the near-Earth asteroids have no SBDB diameter. Sprint 8's 50 m default (`ASTEROID_DEFAULT_DIAMETER`, chosen for Kamoʻoalewa) would make kilometre-sized NEAs 50 m across. So for those rows only, the script writes SBDB's H as `h`, and `asteroidInput` takes the diameter from it at an albedo of 0.14: `D = 1329 / √0.14 · 10^(−H/5)` km (`diameterFromH`). Kamoʻoalewa keeps its default, which is what its H would give anyway. 20 of the 500 are major, with an SOI (9 of the 30): Interamnia, Davida, Euphrosyne, Eunomia, Cybele, Bamberga, Patientia, Doris, Ursula, Camilla and Thisbe are new.
54. **Test 13** (`gen/asteroids.test.ts`):
    - 500 rows, with unique IDs, numbers and names.
    - The 30 first, in order, with pinned values and dates, followed by the 300, the 150 and the 20, each in its orbit range.
    - Elements in range, and n consistent with a.
    - The H estimate, and the 20 major asteroids.
    - The pinned fixture is `gen/fixtures/horizonsAsteroids.ts` (JPL Horizons vectors, not SBDB), extended from 3 to 6 asteroids with Interamnia, 2001 CP44 and Patroclus. They are checked at their element epoch (within 1e-5 AU; about 1e-8 AU in practice) and ten years on (within 0.1 AU; 0.005–0.07 AU). The Horizons vectors of the first three, fetched again, were identical.
    - `realSystem.test.ts`'s check that `bodyWorldPositionsInto` matches `bodyWorldState` now allows 4 ulps instead of 1 at the body's distance. 2012 US136 (e = 0.91) differs by 6 ulps near aphelion.
55. **The System tab with 500.** The Asteroids group was already collapsed by default, with rows only when expanded and filtered by search (note 34). `SystemTree.test.tsx` now checks this with 499 rows, and the expanded order (1998 TU3 first, Chiron last). It also checks that search narrows the group. Its queries are plain DOM queries, because role queries over 500 rows took more than the 5 s test timeout in jsdom. `transfers.mjs` check 1 now expects 500 asteroids, 20 of them major, and the group collapsed. It also expands the group: 499 rows in about 0.6 s, none after collapsing. `map.mjs` check 1 expects "Asteroids (499)". Labels and orbit lines are unchanged: asteroids have the lowest label priority, and their orbit lines are drawn on demand.
56. **Measured with the real 500** (`planning/notes/performance.md`). The stress scene, `npm run perf` and the reload test use all 500, through `generateRealSystem`. Seven runs of `npm run perf` all met the budgets: `advanceWorld` median 3.3–3.7 ms, p95 9.0–11.5 ms, max 24–39 ms; a load 0.40–0.50 s; a node edit 1.4–1.6 ms. That is close to the synthetic estimate, but with less headroom than with 30 (about 10 % on the median and on the worst p95). Most of the extra cost is a ship's proximity refresh against the 500 minor bodies in the Sun's SOI after a node or an SOI change. In the browser (`perf.mjs`), the frame is 16.2 / 40.0 ms median / p95, against 11.2 / 23.7 ms with the 30 on the same machine. The worker decision (S10-21) stands: nothing moves.

### Step 6: units

57. **`UnitPrefs` and `AUTO_UNITS` live in `store/settings.ts`**, and `ui/format.ts` re-exports them: `render/` reads the prefs for `ViewSnapshot.units` and can't import `ui/`. The store is written by hand rather than with zustand's `persist`, so a missing localStorage, a throwing one or corrupt JSON each fall back to the defaults key by key (`sanitizeSettings`), and a failed write is ignored. `Settings` is `{ units }`; step 8 adds the open sections as another key with its own default and sanitiser.
58. **Auto below 10 t is kg** (S10-22 as written), so ship masses under 10 t, which were shown in t before (`5.5 t`, or the node editor's propellant `2.5 t` from 1 t), now read `5500 kg`. Every ship mass goes through `formatShipMass`: the ship inspector's mass and propellant, the Modules section and its mass bar, the Stack section's total mass and the node editor's propellant. The three local `tonnes` helpers and the node editor's `kg` are gone.
59. **Fixed units keep their precision at any size.** AU below 0.01 AU keeps four significant figures (`0.00004526 AU`), km above 10⁷ km stays in whole km, km/s below 1 km/s has three decimals (`0.340 km/s`), plan Δv in km/s has four (`3.1305 km/s`, the same 0.1 m/s as `3130.5 m/s`), and t below 10 t has up to three. No exponent form is ever shown.
60. **Close range with km/s.** `formatCloseSpeed` keeps m/s below 1 km/s with auto and m/s units (as S9-10), but with km/s set, only below 1 m/s (S10-23's "below 1 m/s"). `formatCloseDistance` is in m below 1 km in every setting.
61. **A bare number's unit comes from the field's shown text.** `QuantityField` passes the formatted value to `parse(text, shown)`, and `useFormat()`'s bound parsers read the unit `shown` ends in (`shownUnit`), falling back to the setting's unit (auto: km, m/s, kg) when it shows none (`∞`). So in auto, a field showing `1.524 AU` reads `2` as 2 AU, and the Fine-tune tool's Approach distance (`200.0 m`) reads `150` as 150 m, where sprint 9 read it as 150 km. The plain `parseSpeed`, `parseDistance` and the new `parseShipMass` take the bare unit as an argument, defaulting to the old m/s and km.
62. **The pure text builders take `UnitPrefs` as a last, optional argument** (`targetDetails`, `approachLine`, `resultText`, `nodeLine`, `readoutLines`, `hoverText`, `stackDetails`, `shipRow`, `fleetGroups`, `eventTooltip`), and their components pass `useFormat().units`. `eventLabel` keeps one argument, so it can still be mapped over, and `eventLabelIn(units)` is the bound form. The Fleets tab's row memo depends on the units.
63. **The map.** The marker registry's distance and close-range formatters take `(value, units)`, bound once per units object (`boundFormat`), so a change re-texts the Pe/Ap, ghost-node and approach markers at the next frame. The gizmo handle's tooltip reads the speed setting itself (m/s, or km/s with four decimals), as `formatDv` does. Body labels hold no quantities.
64. **Settings is a page of the game menu** (Settings, beside About and credits, with ◂ Back; Esc goes back first), with three segmented controls as `role="group"` button rows with `aria-pressed`, each button's tooltip saying what Auto means, and a note on what doesn't change.
65. **Not switched:** the spawn form's periapsis altitude (a number field labelled in km), accelerations (m/s²), and the planning layer's refusal texts (`planning/` writes km and m/s itself, and can't import `ui/`).
66. **Tests.** Test 17 in `format.test.ts`; test 18 in `parse.test.ts` (each of the 27 settings: format, parse the text and the bare number back within half the last shown digit; bare numbers in the shown unit; any typed unit), `QuantityField.test.tsx` (a bare number in a field showing AU, and a setting change re-showing the field); `store/settings.test.ts` (persistence, corrupt and unknown values, a throwing storage); `menu.test.tsx` (the Settings page switching the body inspector's readouts). `usability.mjs` check 14: Distance: AU changes the ship inspector's periapsis and the map's Pe/Ap texts, and Auto restores them. One existing test changed: `QuantityField.test.tsx`'s harness wraps `parseSpeed`, whose second parameter is now the bare unit.

### Step 6b: target-only rendezvous

67. **Wanted pairs** (S10-30): `wantedPairs` lists, in ship order, each alive ship's stack root with its target object (`targetObject`, so a docked member's target pairs its root, and a target that is a member goes through its root). `syncPairs` drops every stored pair no longer wanted and searches the wanted ones that are new or whose versions changed. `refreshProximity` (a trajectory change) searches only the wanted pairs with the ship's object, but always checks the drops, as there is at most one pair per ship. `refreshApproaches` (a target change, from `setTarget`, `clearTargetsOf`, `dock` and `undock`) syncs every pair. A new or dropped pair touches both its objects, so both ships' alarms are re-scheduled.
68. **Every search is full.** Each pair is some ship's target pair, so it needs every minimum for the approach list: `PairResult.full`, the band filter (`bandsOverlap`), the orbit filter (`orbitsMayMeet`, with `chordDistance` and `planeNormal`), the windows' `band` and `arc`, the stats `bandSkipped` and `orbitSkipped`, `allTracks`, `separationAt` and the per-object index (`derived.proximity.byObject`, fix (a) of note 38) are removed. `orbitEllipse`, `orbitHyperbolaArc` and `arcMayReachBelt` stay, for the trajectory's SOI-entry belt filter (note 41); `orbitFilter.test.ts` now tests that filter instead. The grid-anchored blocks (S10-11) and the fast sieve propagator (note 40) are unchanged.
69. **Both ships of a pair see its rendezvous.** `stackRendezvous` (the ⊂⊃ entries and `'rendezvous'` alarms) scans the pairs (at most one per ship, so no index) and lists every rendezvous of the ship's root, with its target or with a ship targeting it. At equal start times the entries are ordered by the other object's key, so the order doesn't depend on the order the pairs were made in (a reload). This reads "the target pair" as the pair, from either side: it keeps the sprint 9 tests where the targeted ship's list and a global alarm have the rendezvous too, and is what "refresh … for both ships" needs.
70. **Dock is with the target only.** `isTargetObject` (through roots) guards `dockChoice` (menus, inspectors and the Target section) and `dockWith`, which refuses "Tern is not Kestrel's target" before the rendezvous check. `rendezvousWith` (a list, target first) is replaced by `rendezvousTarget(world, shipId, t)`: the target object if they are in rendezvous at t, else null. `D` and the map's ring use it, so only the target ship is ringed.
71. **Undock** (S9-13, S9-14) sets `target` on the undocking ship before the refresh: a member targets the root it left; a coasting root targets the member that becomes the new root; an anchored root targets the body it was anchored to (the "anchored stack and its own asteroid" case: an anchored root can't pair with its body, as neither flies, so the pair is made when it leaves). The other ships keep their targets. The old target is replaced, and the arming is cleared as before. A member leaving an anchored stack targets the root, not the body: it is in rendezvous with the stack, and the body pair is searched only if it targets the body.
72. **Saves are unchanged:** targets were already saved and `derived` isn't, so no `SAVE_VERSION` bump. The kitchen sink (`saveKit.ts`) now sets Wren's and Mole's targets before they dock and Gull's target to Tern (its rendezvous in progress). `withRef` on rendezvous alarms is kept.
73. **Tests changed:** `proximity.test.ts` (pairs only with a target, whichever side, none untargeted, one shared pair for mutual targets, dropped when neither targets; a minor body pairs with a ship targeting it; one search per refresh instead of two; adding and dropping a pair), `stack.test.ts` (the targets after each undock; a member leaving an anchored stack is not in rendezvous with the rock), `dockActions.test.ts` (targets set before docking; "S1 is not S2's target"), `alarms.test.ts` (no horizon for two untargeted ships on one path), `TargetSection.test.tsx` (no Dock with ★ in a non-target's inspector), `stackDetails.test.ts`, the UI tests' `spawnPartner` (Kestrel targets the partner unless `targeted` is false), `approach.test.ts` and `orbitFilter.test.ts`, and `rendezvous.mjs` (`rendezvousTarget`). The sprint 9 "done when" tests and the reload test pass unchanged.
74. **Measured** (`planning/notes/performance.md`): a load 0.40–0.44 s → 0.062–0.073 s; `advanceWorld` median 3.0–3.5 → 2.5–2.6 ms, p95 9.2–9.4 → 5.6–6.2 ms; the `node` handler 3.5 → 0.6 ms a call; 15 pairs kept (the 6 co-orbital followers and 9 prospectors) against 31. In the browser, the frame is 12.4–13.7 / 23.9–26.5 ms median / p95, against 16.8 / 41.8 ms before on the same machine.

### Step 7: keyboard

75. **The keymap is data; the handlers are in `useMapKeys.ts`.** `ui/keymap.ts` holds `KEYMAP` (28 bindings, typed by `KEY_IDS`), `eventKey` (`Ctrl+` for Ctrl or ⌘, null with Alt), `bindingFor`, `keyLabels` (the sheet's `F`, `Ctrl+S`, `Space`, ← → ↑ ↓) and `contextsOverlap`. `useMapKeys` exports `KEY_HANDLERS: Record<KeyId, (e) => boolean>` (true: the key was used, so its default is prevented), looked up at each key press so a test can spy on one. Every existing binding moved in unchanged, including the arrows (one `orbit` binding; Shift alone still sets the fine rate) and Ctrl+S (`always`: in text fields and the menu too). The `ignoredFor` exceptions and the menu-open check are unchanged, and apply to every context but `always`.
76. **Contexts.** `when` is one context, as in the interface. `active-ship` and `not-preview` are gates in the dispatcher: the key does nothing (and isn't prevented) when they fail. G, T, D and Delete are `active-ship`, which changes nothing for T, D and Delete (they already did nothing without one). N is `not-preview` and checks the active ship itself, since it needs both. All four contexts can hold at once, so the clash test amounts to "no key bound twice"; `contextsOverlap` has an empty list of exclusive pairs for when one is added.
77. **N.** With a ghost node under the pointer on the active ship's path (`ghostUnderPointer()` in `render/input/pointerInput.ts`, which reads the attached map's `frame.ghost`; `setGhostSource` for tests), N adds the node there and selects it, as a click does. Otherwise it selects the active ship (unless one of its nodes is selected), shows the inspector if hidden, and posts `useView.addNodeRequest`; the ship's Plan section opens its Add node ▾ from it (the `Popover`'s new `openSeq`, adjusted while rendering, with the focus on the first enabled item) and takes the request, so a remount doesn't reopen it. Nothing for a docked or anchored ship (no plan, S9-22).
78. **`>` and G** do what the timeline's ⏭ and ◆⏭ do: `>` the earliest event of the shown ships (`warpSearchShips`), G the active ship's next enabled, reached node a minute before it (`warpNodeTarget` without the selected node, so G is always "next", where ◆⏭ prefers a selected node). A refused warp is a no-op; the buttons' tooltips still show the reasons.
79. **Panels.** 1 and 2 open the sidebar if it is hidden. `\` hides both panels unless both are hidden, then shows both (`useView.toggleSidePanels`). L and O flip the Filters panel's `labels` and `orbits` layers.
80. **The sheet is a page of the game menu** (`ShortcutsSheet.tsx`, beside Settings and About), so opening it pauses, as the menu does. `?` opens the menu on it (`openMenu('shortcuts')`, `useView.menuPage`); Esc there closes the menu, while ◂ Back (and Esc after opening it from the menu) goes to the main page. It lists `activeKeymap()` by group, with a note for `always`, `active-ship` and `not-preview` bindings.
81. **The backquote moved into the keymap** as the dev-only `perf-overlay` binding (`dev: true`, left out of production builds by `activeKeymap`); the overlay's open state is `useView.perfOverlay`. Unlike before, it is ignored while the menu is open.
82. **Fix:** the top bar's ≡ passed its click event to `openMenu`, which now takes a page.
83. **Tests.** Test 19 is `ui/keymap.test.tsx` (`.tsx`, to render the sheet): unique ids and a handler for each, no key bound twice, the pre-existing keys unchanged, every key of every binding firing its handler and being prevented, text fields, Alt, ⌘ and the open menu ignored (Ctrl+S not), Space and arrows left to buttons, the tree, the list, tabs and menus, the `active-ship` and `not-preview` gates, and the sheet listing every binding with its keys. Test 20 is in `useMapKeys.test.tsx` (N with and without a ghost, and its no-ops; `>` and G; 1/2; L and O; `\`; Ctrl+S calling save in a text field; `?`), and `menu.test.tsx` covers the sheet's Esc and Back. `usability.mjs` check 15: `?` opens the sheet and Esc closes it, `\` hides and shows both panels, and L turns the labels off and on.

### Step 8: look and feel

84. **The variables keep the `--color-` prefix** of sprint 0 rather than S10-26's `--c-` examples: the existing names were already meaning-named and used about 250 times. `theme.css` adds `--color-shadow`, the strip's two hatch shades, `--color-halo` and `--color-halo-light` (the map glyphs' outlines in `render/overlays/`), `--color-ship-player`, `--color-ship-other` and `--color-fleet-0` to `--color-fleet-6`; one `--radius` (3 px); the spacing scale `--space-1` to `--space-4` (4–16 px); and `--font-size-small` (11 px) and `--font-size-title` (16 px) beside `--font-size` (13 px). Section headings are the small size, bold and upper case. Selects and text inputs take the panel colours and the radius, and checkboxes the accent, through zero-specificity `:where()` rules, so a module's own rules still win.
85. **Test 21** (`ui/theme.test.ts`) reads every CSS file under `src/`, `render/`'s overlays included: no hex, `rgb()` or `hsl()` outside `theme.css`; every `var()` declared in `theme.css` (or in the module itself); the player, other and fleet ship colours, the warning colour and the map background equal to `render/`'s; in `ui/`, padding, margins and gaps at 0, 1 or 2 px or a multiple of 4; corners only `var(--radius)` (dots at 50 %, pills at 999 px and 1 px hairlines are shapes); and borders 1 px wide unless they carry the accent or preview colour. It reads the files with `node:fs` under `/// <reference types="node" />`: Vitest serves `.module.css?raw` as a CSS-module proxy, not text.
86. **Shared with `render/`:** `WARNING_COLOR` in `render/shipStyle.ts`, now also used for a predicted impact's ✕ on the map, and `MAP_BACKGROUND`, moved from `MapRenderer.ts` to `render/bodyStyle.ts` so the test can import it without three.js's renderer.
87. **The consistency pass was mechanical**, then checked on the screenshots: spacing off the scale rounded half up to the next 4 px (3 → 4, 6 → 8, 10 → 12, 14 → 16, 18 → 20; negative offsets and 1–2 px nudges kept), corners of 2–4 px to `--radius`, 11 and 12 px text to the small size, 14 and 16 px to the title size. The strip's 9–10 px tick labels and glyphs and the Fleets row's status icons keep their sizes, as graphics. Every `--font-mono` rule has `font-variant-numeric: tabular-nums`.
88. **Units in the dim colour:** `withUnits(text)` (`ui/layout/Readout.tsx`) wraps each unit that follows a number (km, AU, m/s, km/s, t, kg, min, h, d, °, …) in a span, leaving the text content unchanged, so tests reading `textContent` still pass. It is used for the inspectors' values (`ui/panels/Rows.tsx`, shared by the body and ship inspectors), the plan's node rows and totals, the node editor and tool panel readouts, the Target and Stack sections, the modules and their bars, and the Fleets row's Δv. Sentences (upcoming events, the strip's tooltips, notifications) stay plain text.
89. **⚠ in the warning colour:** the top bar's ⚠ n (the glyph only), the Fleets row's over-budget icon, and the section badges.
90. **`ui/layout/Section.tsx`** (S10-27) is a `<section aria-label={title}>` with a heading row: the `h4` holds the toggle button (▸ / ▾ in an `aria-hidden` span, then the title, with `aria-expanded`, `aria-controls` and `data-section`) and the PREVIEW chip; then the badge; then header actions while open (the Plan section's Plan ▾). The body is not rendered while closed. The badge shows open or closed (a count above 0, and ⚠ with its reason as the label and tooltip): the Plan section's node count and ⚠ for a plan over budget, Orbit's ⚠ for an impact, Details' ⚠ for low propellant, the Alarms count, the Stack's ship count and the fleet's Ships count. `SubHeading` (an `h5`, with the chip) is for the headings inside a section, and replaces `PreviewChip.tsx`'s `SectionHeading`.
91. **Open sections are a setting:** `Settings.sections` is a record of section ID (`ship.plan`, `body.orbit`, `fleet.alarms`, …) to the player's last choice; an ID not in it takes the section's default. `setSectionOpen` persists it with the units, and `sanitizeSettings` keeps only boolean values under well-formed IDs. So a section's state is shared by every ship (or body, or fleet), and kept across remounts and sessions.
92. **Revealing the Plan section:** a selected node of the ship, an open tool for it, or N's Add node ▾ request opens it (`reveal`: a key that opens the section when it changes to a value, also when the section mounts with one), and stores it as open; the player can close it again. Without this, selecting a node on the map, Plan ▾ from a context menu or N would act in a closed section.
93. **The ship inspector:** the header is the name and status, Fly / ★ (styled pressed when active, like the top bar's toggles), Focus, Target and Dock with, and the Fleet select on one line with its label. Then Plan, Target, Stack, Orbit (the orbit, then Upcoming events as a subheading), Alarms and Details (Modules, Mass and propellant, Engines as subheadings). Plan, Target and Orbit are open by default; Stack (stack members only) is closed by default, as the plan lists the defaults, with its ship count showing. The Δv is in Details (mass and propellant), so it is hidden by default; the plan's totals show the Δv left.
94. **The body inspector** gains a header row with **Focus** (the ship header had one, the body's had none), Set as target and Dock with; Physical, Orbit and Sphere of influence are sections, open by default. **The fleet inspector** puts Rename, Show on timeline and Delete fleet… (with its question) in the header, so the Fleets tab's context menu Delete fleet… never asks inside a closed section; Ships and Alarms are sections, open by default (a ship's Alarms are closed by default).
95. **The Target section's list lost its own `aria-label="Target"`:** the section is the region named Target now, and a second element labelled Target would make `getByLabel('Target')` ambiguous. The next and closest approach values take a line of their own under their labels (`.wide`), instead of wrapping in the right-hand column.
96. **Tests.** Test 22 is `ui/layout/Section.test.tsx`: toggling, ▸ / ▾ and `aria-expanded`, the badge while closed and the actions only while open, the chip, the state across remounts and in localStorage, `reveal`; the ship inspector's default sections, the Plan section opening for a selected node and for N, the state shared between ships, and the body and fleet inspectors' sections. `settings.test.ts` covers the `sections` key. `ShipInspector.test.tsx`'s section-order test now checks the accordion's order and defaults and the subheadings, adds the Stack section's badge and the plan's ⚠ and node count, and opens Details where it reads the Δv or the Mass and propellant chip; `StackSection.test.tsx` opens the Stack section. `resetStores` also resets the settings. In the smoke tests, `rendezvous.mjs` opens the Stack section before Undock, `planning.mjs` check 3 opens Details to count the Mass and propellant chip, and `usability.mjs` check 16 closes and reopens Orbit (checking the stored setting) and opens Details to the Δv.
97. **The review pass (S10-28):** `test/smoke/screens.mjs` (manual, not in `npm run smoke`; `lib.mjs` now exports `startServer` and `launchBrowser`) writes 15 screenshots at 1440 × 900 to the folder given as its argument or in `SCREENS_DIR`: the start view, the body inspector, the ship inspector, the node editor, all sections open, a tool panel, the porkchop planner, the spawn form, the Target section in rendezvous range, the fleet inspector, the alarm list, the Filters panel in a preview, the game menu, Settings and the shortcuts sheet. Fixes from comparing the before and after pictures:
    - The Fleet select and the Filters panel's select and search had the browser's default look; they take the panel colours, the border and the radius now, and checkboxes and radios the accent.
    - The Target section's approach lines (and "Relative speed … separating") wrapped awkwardly in the value column; the approach lines have their own line.
    - The game menu's "No saved games yet." touched the Settings button.
    - The porkchop's picked-cell ring was a colour literal in `PorkchopPanel.tsx`; it reads `--color-preview`.
    - The active ship's ★ button looked like any other button; it shows pressed.
    - Disabled controls without their reason in the tooltip: the node editor's fields and buttons for a ship that isn't active ("Fly this ship to edit its plan (A)", via `QuantityField`'s new `disabledReason`), Warp to node (no active ship, or no node ahead), Slower and Faster at the ends of the warp range, the Filters panel's fleet checkboxes while Ships is off, Save as… without a name, the spawn form's "equator" choice for a body with no pole, and the porkchop's Hohmann windows while the plot is computing.
98. The documentation of the accordion and the tokens (interface.md's Inspector panel and Look and feel, `guides/ui.md`) is left to step 9's sweep.

### Step 9: milestone close

99. **Logged** in `decisions.md`: S10-1 to S10-30 as 380–409, in S-number order (S10-30 last), then 33 implementation notes as 410–442. Earlier rows that sprint 10 revised (decisions 2, 27, 29, 99, 120, 139, 199, 206, 278, 340–342, 345, 358, 360, 361, 366) gained a pointer to the new ones, as decision 4 did for sprint 9. No open question was settled; open questions 10 and 12 gained pointers.
100. **Stale cross-references fixed:** sprint 8's decisions are 298–337 in the log (sprint 8b, built first, took 264–297), so the references to 264–293, 264 (Lagrange points), 277 and 288 in `sprint-8.md`, `milestone-1-sprints.md`, `CLAUDE.md`, `architecture.md` and `features.md` now read 298–337, 298, 311 and 322. The finite-burn decision is 183b, not 184, in `milestones.md` and `milestone-1-sprints.md`.
101. **The code guides** are brought to sprint 10: `math.md` (the queue's tie keys), `orbital.md` (`ellipticPropagator`, the belt filter), `sim.md` (no pause, drops to ×1, grid-anchored blocks, target pairs), `game.md` (saves, the clock actions, Dock with the target), `gen.md` (500 asteroids, the stress scene, `ScenarioParams`), `store.md` (`replaceWorld`, the menu, the view hint, `useSaves`, `useSettings`), `render.md` and `ui.md` (sprint 10 additions: stage timing, the keymap, `Section`, tokens, the menu) and the README.
