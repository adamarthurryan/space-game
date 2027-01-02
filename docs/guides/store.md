# Guide to the `store/` layer

`src/app/store/` holds the zustand stores that join the simulation to the presentation: `useWorld`, which owns the `World` and routes every player action through `game/actions.ts`; `useView`, which holds view state (selection, focus, the reference frame, the active ship, the preview, panels, the game menu), of which only a hint is saved; `useSaves` (the saves in IndexedDB), `useSettings` (units, open sections, graphics and developer settings, in localStorage), `useSystemBrowser` (the system browser) and `useSensors` (the sensors view). The heavy work they ask for runs in Web Workers started from here, one for most jobs and up to three for maps. It is the lowest layer allowed to use a framework (zustand and React hooks). It imports everything below it, and `render/` and `ui/` import it.

This guide describes the code as it stands at the end of sprint 16e (milestone 2). The rules behind it are in [architecture.md](../architecture.md) ("State management and persistence"). The code cites decisions as `S<sprint>-<n>` (S2-17 is decision 17 of `planning/archive/sprint-2.md`; from sprint 13 on, the plans are in `planning/`) and the decision log's numbers ("decision 183"). How `render/` and `ui/` use the stores is in [render.md](render.md) and [ui.md](ui.md).

## 1. Architecture

```
                 ┌──────────── store/ ─────────────┐
                 │ useWorld: world (mutated in      │ ◀── actions from ui/ and render/input
                 │   place), version, events,       │
                 │   action wrappers, useSimTime    │
                 │ useView: selection, focus,       │ ◀── clicks, keys, tree, map picking
                 │   frame, active ship, preview,   │
                 │   flash, panels, requests, menu  │
                 │ useSaves: save list, slot, toast │ ◀── the game menu, Ctrl+S, the timer
                 │ useSettings: units, sections,    │ ◀── Settings, the inspector
                 │   graphics, developer            │
                 │ useSystemBrowser: rows, filters  │ ◀── the system browser
                 └──────────────────────────────────┘
                                 │
                     game/actions.ts ─▶ sim/, orbital/, …
```

| File | What it is |
|---|---|
| `useWorld.ts` | The world, its version and the action wrappers; `useSimTime` |
| `useView.ts`, `viewHint.ts`, `orbitKeys.ts` | View state; the part of it a save keeps, and what a new game looks at; the held arrow keys |
| `mapFilters.ts`, `shown.ts` | The Filters panel's rule for what is visible (`visibleSet`, shared by the map and the lists); whose events the timeline shows (`shownShips`) |
| `toolDraft.ts`, `porkchop.ts` | The open planning tool's draft; the porkchop plot's state |
| `saves.ts`, `saveDb.ts`, `settings.ts` | Saves and settings |
| `jobs.ts`, `jobTable.ts`, `jobProtocol.ts`, `jobWorker.ts` | The job workers |
| `surfaces.ts`, `surfaceJob.ts`, `surveyJob.ts` | Generated worlds' maps, and the list of their features |
| `systemBrowser.ts` | The system browser's range, rows, sort, filters and selection |
| `systemRecord.ts` | The record of how the current game's system was made, which a save doesn't hold (sprint 16e) |
| `surfaceCache.ts`, `surfaceDb.ts`, `surfacePacking.ts`, `surfaceFill.ts` | The disk cache of generated systems' maps and records, and the background fill (sprint 16e) |
| `idb.ts`, `keepSaves.ts` | What both databases share; asking the browser to keep the saves (sprint 16e) |
| `useSensors.ts` | The sensors view's ship, telescope, target and settings (sprint 16e) |

**Jobs (sprint 8, S8-19).** Heavy pure work runs in a Web Worker: `jobs.ts` `runJob(name, args, { onProgress, signal })` sends a named job from `jobTable.ts` to `jobWorker.ts` and resolves with the merged result. A job is `{ chunks, chunk, merge }` (`jobProtocol.ts`); the worker posts one message per chunk (typed arrays transferred), and an aborted signal cancels it between chunks. Jobs run one at a time, but one of a higher `priority` pauses the one running, which carries on after it (sprint 16d; generated worlds' maps use it, on a runner of their own, and the system's record). Where there is no `Worker` (Vitest), the same handler runs in process (`inProcessPort`), so tests take the same path. The jobs are `porkchop`, `systemRows` (the system browser's: a range or a list of seeds, 20 to a chunk), `systemRecord` (below), `survey` (a generated world's features and deposit sites, for developers), and four that run only on the maps' runner: `surface`, `packedSurface` and `unpackSurface` (for the disk cache), and `wind` (the wind over the real Earth's seas, `requestEarthWind`). `porkchop.ts` keeps its state (keyed by the grid's inputs, so a pick or the clock never restarts it), started by the porkchop panel and cancelled when it closes.

**Generated worlds' maps (sprint 16d).** The `surface` job (`surfaceJob.ts`) runs on `surfaceRunner`, a second runner with workers of its own (up to three: `MAP_WORKERS`, sprint 16e), so a map never waits behind a porkchop plot, nor the reverse (S16d-23). It makes the layers in chunks of rows, then paints in steps, and sends on only finished pixels; a world's clouds are a job apart. `surfaces.ts` is the store of finished maps, in memory: `requestSurface(input, level, { clouds, size, onReady, onDropped })` makes one map for each key, level and sort, however many ask. The least level goes first, then the largest disc; a map for a body no longer in view is dropped. Of the largest only the last two worlds' stay. A load or a new game drops everything (`onWorldReplaced(dropSurfaces)`). What the pixels are is in [surface.md](surface.md).

**The system's record (sprint 16e, S16e-7).** `systemRecord.ts` has the record of how the current game's system was made: `useSystemRecord()`, or `systemRecord()` outside React. It follows `useWorld`'s `scenario`. A new game hands over the record made with its world (`keepRecord`); a load runs the generator on the seed again, in the `systemRecord` job, and until that is done the state is `making`. A world that wasn't generated has `none`, and one from another version of the generator `changed`. `browsedSystem(seed)` gives the system browser any seed's system and record.

## 2. `useWorld.ts`

- **`world`**: the whole sim state as plain data. It is **mutated in place**. The clock stage in `render/` advances it every frame without telling zustand. The object is replaced only by `replaceWorld` (a load or a new game), so `useWorld(s => s.world)` alone does not re-render on change. It starts as `createScenario(SANDBOX_PARAMS)`.
- **`scenario`**: `{ seed, params }`, what the world was made from (S10-6), kept beside the world because the sim doesn't need it, and written into saves.
- **`replaceWorld(world, scenario, view?)`** (S10-9): swaps the world in, bumps the version, and runs the `onWorldReplaced` listeners: `useView` applies the view hint (`applyViewHint`, or the defaults for a new game), `porkchop.ts` cancels its grid and aborts every job (`abortAllJobs`), and `surfaces.ts` drops its maps (`dropSurfaces`). The listeners keep `useWorld` from importing `useView`. A new world has a new `system`, so `render/Scene.tsx` builds a new renderer.
- **`version`**: a counter, bumped by every successful action and, through `bumpVersion()`, by any frame in which the clock handled sim events or dropped to ×1. **Components subscribe to `version` to learn that the world has changed.** The usual idiom is:

  ```tsx
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version); // re-render when the world changes
  ```

- **Action wrappers**: `toggleX1`, `warpUp`, `warpDown`, `setWarpIndex`, `spawnShip`, the node actions, `setDropOn`, the warp-to actions, the fleet, alarm and target actions, `applyTool`, and the docking actions. Each is `act(w => actions.X(w, …))`: it calls the matching function in `game/actions.ts` and bumps `version` if the result is `ok`. Every player action goes this way. Neither `ui/` nor `render/` mutates the world itself.
- **`events`**: the sim's `EventRegistry`, created once with `registerShipHandlers`, `registerProximityHandlers` and `registerAlarmHandlers`. The clock stage passes it to `advanceWorld`.
- **`useSimTime(hz = 10)`**: polls `world.clock.t` and re-renders the caller at most `hz` times a second. Use it for any readout that follows time: dates, countdowns, the current orbit.

Actions return an `ActionResult` (`{ ok: true, value }` or `{ ok: false, error }`). The UI shows `error` where it makes sense.

### Why two update signals

The clock moves `t` sixty times a second at any warp. Re-rendering every panel on every frame would be wasteful, so time-following readouts poll at 10 Hz with `useSimTime`. Structural changes (a node added, an SOI crossed, a ship destroyed) are rarer and must show at once, so they bump `version`. The map (`render/`) needs neither: it reads the world directly every frame.

## 3. `useView.ts`

This store holds view state. It is not saved, except for a **view hint** (below).

- **Refs.** `FocusRef` is `{ kind: 'body' | 'ship', id }`. `MapObjectRef` adds `{ kind: 'node', shipId, id }`. Helpers: `sameRef(a, b)`, `focusRefOf(ref)` (a node focuses its ship), `shipOf(ref)` (the ship of a ship or node ref).
- **Four pointers, one job each** (sprint 5b):
  - `selected` (and `hovered`) drives the inspector and the highlights. `select(ref)` never changes the focus, the frame or the active ship (decision 183).
  - `focus` is a `FocusRef` and drives only the camera's centre. `focusOn(ref)` focuses and selects in one call, sets the frame, and bumps `focusSeq`.
  - `frame` is the **reference frame**, `FrameRef = { kind: 'body', id } | { kind: 'ship-parent', shipId }`: the body trajectories are drawn relative to. `focusOn` sets it (a body: itself; the active ship or its node: follow its parent; another ship: its parent at the view time, fixed). `activate` makes it follow. `setFrame(id)` (Frame ▾) fixes it. `render/mapFrame.ts`'s `resolveFrameBody(world, frame, t)` turns it into a body.
  - `activeShipId` is the ship being flown: map editing, the timeline strip, warp-to. Only `activate(id)` sets it during play (the A key, the Fly button, the ship-cycling keys), for any ship that isn't destroyed; a load restores it from the view hint, and a new game in a generated system starts with its first ship active. Read it through `resolveActiveShip(world, id)`, which drops destroyed or missing ships.
- **`flash`** is `{ ref, until } | null`. `flashObject(ref)` makes a new ship pulse and its label show for `FLASH_MS` (2 s of wall time). `performance.now()` is allowed here because `store/` is above the determinism rule; it is wall time for the view, never sim time.
- **Requests as counters.** `focusSeq` and `snapRequest: { plane, seq }` (`snapTo('ecliptic' | 'selected-orbit')`) exist so that a repeated request (refocusing the same body, snapping again) still triggers. `render/camera/CameraStage.ts` subscribes and reacts when a seq changes. The camera's animated state is *not* in the store; it lives in the camera controller.
- **Preview** (sprint 5): `preview` is `{ t, sticky } | null`. The map is drawn at `preview.t` instead of now. `startPreview(t, sticky)`, `movePreview(t)` (keeps `sticky`) and `endPreview()` change it. It is view state only: nothing below `app/` ever sees it. `render/previewTime.ts` has `viewTime(clockT, preview)`.
- **Panels**: `leftPanelOpen`, `rightPanelOpen` (and their toggles, and `toggleSidePanels` for `\`), `leftTab` (`'system' | 'fleets'`), `expanded` (the System tree; `toggleExpanded`, `setExpanded`, `expand(ids)`) and `spawnFormOpen`.
- **The game menu** (S10-5): `menu` (open or not) and `menuPage`, the page it opened on (`'main'`, `'settings'`, `'about'`, `'shortcuts'` or `'systems'`, the system browser), with `openMenu(page?)` and `closeMenu()`. It is the true pause: `render/`'s clock stage skips `advanceWorld` while it is set, and the app root is made `inert`. Opening it closes a context menu and clears the hover. `perfOverlay` is the dev-only performance overlay's toggle.
- **Inspector tabs** (sprint 12, S12-1 to S12-6): `inspectorTab: 'active' | 'selection'` (starts, and resets on a load or new game, at `'active'`), `setInspectorTab` (refuses `'active'` with no active ship), `toggleInspectorTab` (V), and the selector `effectiveInspectorTab(view, world)`, which reads `'selection'` with no active ship. `selectionFlash` is bumped by `select` and `focusOn` on a change of object (the Selection tab's one-time flash). `activate` switches to `'active'`; `revealActive(reason)` (a selected node of the active ship, `openTool`, `requestAddNodeMenu`) switches to `'active'`, opens Plan through `setSectionOpen` and bumps `activeReveal: { reason, seq }`, which re-runs the expanded node's scroll into view. Selecting anything else never switches the tab.
- **`addNodeRequest`** (N without a ghost, S10-25): `requestAddNodeMenu(shipId)` posts it, and the ship's Plan section opens its Add node ▾ and takes it, so a remount doesn't reopen it.
- **The view hint** (S10-9): `viewHint()` builds a save's `ViewHint` (active ship, selection, focus, frame, Show ▾, left tab and the camera pose last reported by the camera stage through `reportCameraPose`), and `applyViewHint(hint)` restores it on a load, through `viewHint.ts` (`viewHintOf`, `resolveViewHint`): an ID that no longer resolves falls back (no active ship or selection, a focus on the default body, the frame of the focus's body, Show ▾ on the active ship, the start view for a bad pose). It clears the preview, the tool draft, the context menu, alarm form and fleet edit, the hover, the flash and the approach pick, and sets `cameraRequest`, which the camera stage jumps to without animating. The default body (`defaultBody`, S13-28) is Earth, or where there is none the body that the first ship is around, else the root; a new game with no Earth also makes that ship active (`startShip`). Don't assume an Earth, or a body called `sun`: use `system.rootId`.

`useView` reads `useWorld.getState()` where it needs the world (`activate`, and the frame for a non-active ship). That is a call within the same layer.

**`orbitKeys.ts`** (sprint 8b) is not a zustand store: a module-level set of the held arrow keys and whether Shift is held, written by `ui/useMapKeys.ts` (`pressArrow`, `releaseArrow`, `setArrowFine`, `clearArrows`) and read every frame by `CameraStage` through `arrowDrag()`, the drag the keys stand for in rad/s. A held key is transient input, so it stays out of the store and causes no re-render, like the camera's own state.

The context menu's target (`ContextTarget`) is an object ref, an event, `{ kind: 'strip-time', t }` for a right-click on the timeline strip away from its glyphs (sprint 8b), `{ kind: 'path-time', shipId, t }` for the ghost node's menu, or `{ kind: 'ships', ids }` for the chooser of ships under a click (sprint 12).

### `saves.ts` and `saveDb.ts` (sprint 10, S10-13 to S10-15)

- **`saveDb.ts`**: `SaveBackend` (`list`, `get`, `put`, `delete`), with `indexedDbBackend()` (database `space-game`, object stores `meta` and `files` keyed by save ID, so listing never loads a world) and `memoryBackend()` for tests (jsdom has no IndexedDB). `SaveMeta = { id, name, version, savedAt, simT, epochJd, ships, scenario, auto }`. The wall-clock `savedAt` is taken here, above the determinism rule.
- **`useSaves`**: `list` (the autosave first, then the newest), `currentId` (the slot Save and Ctrl+S overwrite: the save last saved or loaded, never the autosave), `savedVersion` and `autosavedVersion` (world versions, for "unsaved changes", `hasUnsavedChanges()`), `naming` (the Save as form is asked for), `error` and `toast`. Actions: `save()` (the current slot, or the name form), `saveAs(name)`, `load(id)` (autosaves an unsaved world first, unless it is the autosave being loaded; then `fromSave` and `replaceWorld`; the menu stays open), `remove(id)`, `exportFile(id)` (an `ActionResult<Blob>` of `encodeSaveJson`), `importFile(file)` (adds it to the list without loading; refuses non-JSON, a refused file or another version), `autosave('timer' | 'replace')` and `newGame(params)`. Every storage failure becomes a result and a toast, never a throw into the frame loop. A write refused for lack of room is tried once more after `dropCachedMaps()` (sprint 16e). After one of the player's own, `askToKeepSaves()` (`keepSaves.ts`) asks for `navigator.storage.persist()`, so that the browser doesn't clear the saves when the disk runs low: not if they are kept already, not within 30 days of the last time, and without waiting for the answer.
- `quickSave()` (Ctrl+S) and `startAutosaveTimer()` (every 5 min of wall time while the menu is closed and the world changed; started by `AppShell`), `setSaveBackend(b)` for tests, and `loadable(meta)` (this version or one with a migration, `canLoad`: other versions are listed greyed, with Delete only).

### `settings.ts` (S10-22, S10-27)

`useSettings` holds `Settings = { units, sections, graphics, developer }`, persisted by hand to localStorage under `space-game.settings` (not with zustand's `persist`), so a missing or throwing storage or corrupt JSON falls back to the defaults key by key (`sanitizeSettings`), and a failed write is ignored. `units` is a `UnitPrefs` (`distance: 'auto' | 'km' | 'AU'`, `speed: 'auto' | 'm/s' | 'km/s'`, `mass: 'auto' | 'kg' | 't'`; `AUTO_UNITS` is the behaviour before sprint 10). It lives here rather than in `ui/` because `render/` reads it for `ViewSnapshot.units`. `sections` records the player's last choice per inspector section ID (`ship.plan`, `body.orbit`, …), set with `setSectionOpen`. `graphics.surfaceDetail` (`setGraphics`, S16d-24) is how finely generated worlds are drawn: `'low'` or `'medium'`, the default (until sprint 16e Generic, Standard and High). `developer` (`setDeveloper`, S15-36) has two flags, off by default: `generatorHistory`, which adds the History, Deposits and Features sections to the body inspector, and `bareGround`, which hides generated worlds' clouds and air. Settings are never part of a save. A new key needs a default and a line in `sanitizeSettings`.

### `systemBrowser.ts` (S14-28 to S14-37)

`useSystemBrowser` is the state behind the game menu's System browser: the `form` (the range of seeds as typed), the `rows` of the last finished job, its `progress` and `error`, the `sort`, the `filters` and the `selected` seed. `generate()` makes the form's range through the `systemRows` job, replacing one that is running; `loadShortlist()` makes the picked systems of `content/shortlist.ts` instead; `cancel()` stops, keeping the rows there were. It lasts until the page is reloaded and is never saved, so closing the menu loses nothing.

**`visibleRows(rows, filters, sort)`** is the pure rule for what the table lists. A row is a `SystemRow` from `systems/stats.ts`, a system boiled down to counts and a small diagram, so that a thousand of them can be kept.

### `surfaceCache.ts`, `surfaceDb.ts` and `surfacePacking.ts` (sprint 16e, S16e-3 and S16e-6)

The disk cache of generated systems' maps and records, in IndexedDB's `space-game-surfaces`. Where the browser has storage buckets (Chromium 122 on), the database is in one of its own, `space-game-maps`, which the browser may clear without the saves (`mapsStorage()` in `surfaceDb.ts`); what the default storage had of it is then deleted. Elsewhere it is in the default storage.

- **`surfaceCache.ts`** has the rules. `openCachedSystem(seed | null)` is called by `systemRecord.ts` whenever the world changes: it deletes what other versions made and all but the last `SYSTEMS_KEPT` (5) systems, and gives the kept record. `keepCachedRecord(record)` writes one. `cachedSurface(args, signal)` is how `surfaces.ts` gets a map: read and unpacked, or made, packed and written. `dropCachedMaps()` empties it for a save. None of them rejects because of the disk; `surfaceCacheState()` says what happened. `createSurfaceCache(db, options)` makes one over any `SurfaceDb`, for tests.
- **`surfaceDb.ts`** only stores: `run(stores, mode, work)` does some work in one transaction, all or nothing, so two tabs can't undo each other's. The stores are `systems` (small entries, each listing its maps' names and bytes), `records` and `maps`.
- **`surfacePacking.ts`** packs a map and gives it back exactly, as jobs for the maps' workers.
- **`surfaceFill.ts`** is the background fill: when a generated system is opened it has every map that isn't on disk made and written, by `keptMaps()` and `fillSurface(args, signal)` of the cache. `useSurfaceFill()` says how far it is. `createSurfaceFill(work, show)` makes one over stand-ins, for tests.

### `useSensors.ts` (sprint 16e, S16e-9 to S16e-11)

The sensors view's own state, apart from `useView`, of which it may change only `mainView`. Nothing of it is saved, and a load or a new game drops it.

- **What is chosen:** the view's ship; each ship's target, its one view (zoom, offset and the part that the automatic exposure goes by) and its telescope and sensor; and for each ship, telescope and sensor the filter, exposure, subframe, Repeat, stretch, balance and scale. `settingsOf(state)` fills in the defaults, and makes new objects: don't use it as a selector.
- **The view on the screen** is `drawnView(state)`, which eases to `shownView(state)`: the chosen view, held within what the telescope and sensor in hand allow.
- **Written by the renderer:** `reading` (the exposure, the stretch and the histograms), `taking` (the exposure's stack, when it began and ended), `eye` and `aspect`. Choosing another ship, target, telescope or sensor drops the first three.
- **Ways in:** `openSensors({ ship, target })` and `viewThroughTelescope(body)`. Both return false when there is no ship.

## 4. Common patterns

- **Subscribe narrowly; read actions with `getState()`.** `useView((s) => s.selected)` re-renders on selection only. Actions don't change, so `const { focusOn } = useView.getState()` needs no subscription.
- **No-op updates return the same state.** `endPreview`, `movePreview` and `expand` return `s` unchanged when there is nothing to do, so subscribers don't re-render.
- **The store never computes game logic.** Rules are in `game/`, derivations in pure `ui/…Details.ts` modules or `render/` helpers. The store only holds state and forwards actions.

## 5. Testing

`saves.test.ts` (on the memory backend) covers save, save as and the current slot, Ctrl+S with no slot, load (the menu stays open, the view hint applied, unknown IDs dropped), a refused version, the autosave's conditions, delete, export then import giving the same file, and backend errors as results. `jobs.test.ts` covers the queue, priorities, pausing and cancelling, `surfaces.test.ts` which map is made next and which are kept, and `systemBrowser.test.ts` the filters, the sort and the job's states. `settings.test.ts` covers persistence, corrupt and unknown values and a throwing storage. `useView.test.ts` checks the four pointers: that `select` leaves the focus, frame and active ship alone, the frame each `focusOn` sets, `activate` refusing a destroyed ship, and so on. Component tests reset the stores with `resetStores()` from `ui/panels/testStores.ts` (a fresh sandbox world, the initial view and the default settings) in `beforeEach`. The action wrappers are covered by the `game/` tests and the component tests that click through them.

## 6. Recipes

**A new player action:** write it in `game/actions.ts` (see [game.md](game.md)), add a field to `WorldState` and a wrapper `X: (…) => act((w) => actions.X(w, …))`, and call that from `ui/` or `render/`.

**A new camera reaction** (a new snap, say): add a request counter to `useView` and an action that bumps it, then subscribe in `CameraStage`, following `snapRequest`.

**A new sortable column or filter in the system browser:** put the number on `SystemRow` (`systems/stats.ts`). For a column add it to `SORT_VALUES` here and to `COLUMNS` in `ui/systems/systemText.ts`; for a filter, to `BrowserFilters`, `NO_FILTERS`, `filtering` and `passes`.

**A new job:** a `JobDef` whose arguments and results are plain data, in `jobTable.ts`. Keep a chunk short, as a cancel waits for its end.

**New view state:** add it to `ViewState` with its initial value and actions. If the map needs it, add it to `ViewSnapshot` in `render/stages.ts` and read it in `MapRenderer.readView`, so every stage sees the same value in a frame.

**Sprint 9 additions.** `useWorld` wraps `dockWith`, `setDockArmed`, `undockShip` and `endNodeDrag`; `editNode` takes `{ drag: true }` during a gizmo drag, so only the ship–target pair is searched again (S9-5), and `endNodeDrag` searches the rest when the drag ends. `useView` gains `approachPick` (the approach marker the target's ghost is drawn at), `focusDistance` and `framePair(shipId, distance)` (Frame pair: a focus at a given camera distance), and the `'docked'` Fleets filter. `toolDraft.ts` computes the draft's approaches to the target (`DraftPreview.approaches`).

**Sprint 11 additions.** `useWorld` wraps `stopBurn`. `toolDraft.ts` draws what Apply will add: the tool's corrected nodes (`runTool` corrects them, S11-20) flown as finite burns (`pathWith(…, { finite: true })`), with its approaches searched from the first burn's start; `DraftPreview.result` carries the burns for the panel (`ToolResult.burns`). A preview reads the ship's trajectory cache but never writes `derived`.
