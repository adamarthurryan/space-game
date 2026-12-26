# store/

Joins the model to the presentation. The lowest layer that may use a framework.

- `useWorld.ts`: owns the `World` and a version counter, and wraps every action of `game/actions.ts`. `useSimTime` gives panels the time at 10 Hz.
- `useView.ts`: view state (selection, focus, active ship, preview, open screens, the inspector tab: `effectiveInspectorTab`, `revealActive`). It isn't saved, except for the hint in `viewHint.ts`. A new game (no hint) looks at Earth; with no Earth, at the first ship's planet with that ship active (`startShip`, `defaultBody`, S13-28). Don't assume an Earth or a body called `sun`: use `system.rootId`.
- `mapFilters.ts` (`visibleSet`, shared by the map and the lists; the layer key `asteroidOrbits` covers comets too), `toolDraft.ts` (the open planning tool), `settings.ts` (localStorage: units, open sections, and `developer.generatorHistory`, S15-36; a new key needs a default and a sanitiser in `sanitizeSettings`).
- `generatedHistory.ts` (S15-37, S15-38 in planning/sprint-15.md; decision 637): the current game's generator history for the developer view. `useGeneratedHistory()` is null while the setting is off; else `historyOf(params)`: `none` (not a generated world), `changed` (the params' `generator` isn't `GENERATOR_VERSION`), or `ready`, from running `generateSystem` on the scenario's seed, kept for the last seed and epoch, so once per game, never per render.
- `saves.ts` and `saveDb.ts`: saves in IndexedDB. Failures are results, never throws into the frame loop.
- `jobs.ts`, `jobTable.ts`, `jobWorker.ts`: heavy pure computations in a Web Worker: `porkchop`, and `systemRows` (a `SeedRange` → `SystemRow[]`, 20 seeds to a chunk). A load or a new game cancels every job.
- `systemBrowser.ts`: the system browser's state (S14-28 to S14-37 in planning/sprint-14.md; S15-39's filters `ocean`, `hycean` and `life`, and sort keys `oceans`, `subNeptunes`, `living`; S16-29's filters `hasRich`, `lacks` (a material or null) and `lifeEver`, and S16-28's sort key `rich`; S16b-29's filters `binary`, `evolved` and `brightRings`, and sort key `companion`, while `starType` sorts by type, then phase): the range as typed, the rows, the running job's progress, the sort, the filters and the selected seed. Kept until the page is reloaded, not saved. `visibleRows(rows, filters, sort)` is the pure rule for what the table lists. To add a sortable column, add it to `SORT_VALUES` and to `COLUMNS` in `ui/systems/systemText.ts`.

Tests: `npx vitest run src/app/store`. Background: "Threads" and "State management and persistence" in docs/architecture.md.
