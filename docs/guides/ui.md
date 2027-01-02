# Guide to the `ui/` layer

`src/app/ui/` is the React DOM around the map: the app shell, the left sidebar (System and Fleets tabs), the inspector, the map toolbar, the timeline, the game menu, and shared formatting, parsing, keymap and input helpers. It is the top layer and may import every layer. In practice it:

- reads the world and the view through `store/`, and changes the world only through the store's action wrappers;
- uses pure helpers and types from the layers below: `sim/` (ship stats, plan budgets, upcoming events, the clock's constants), `orbital/` (elements, frames and propagation, for the orbit readouts), `math/` (units, calendar dates), `game/` (the refusal queries), `planning/` (the tools), `scenarios/` (the spawn presets, `orbitFromInput` and the scenarios' params), `content/` (design, module and material names), `systems/` (a system's rows, summary and history, for the system browser and the developer sections) and a little of `surface/` (a world's features and ice, in words);
- imports `render/` to mount the map (`MapView.tsx`), and for a few small helpers it shares with the map: `shipColor`, `fleetColor` and `PLAYER_SHIP_COLOR` (`render/shipStyle.ts`, in the Fleets tab, its group swatches, the fleet inspector and the strip), `resolveFrameBody` and `viewTime` (in `FrameMenu`), `ghostUnderPointer` (the N key) and `mapPerf` (the performance overlay). It is styled with CSS modules and the custom properties in `theme.css`.

This guide describes the code as it stands at the end of sprint 16e (milestone 2); the additions of sprints 7 to 16d are listed in more detail at the end. The UI design is in [interface.md](../interface.md), the reasons in [decisions.md](../decisions.md) and the sprint plans, which the code cites as `S<sprint>-<n>` (S4-10 is decision 10 of `planning/archive/sprint-4.md`; from sprint 13 on, the plans are in `planning/`). The stores are described in [store.md](store.md), and the map in [render.md](render.md).

## 1. Architecture

```
 main.tsx ─▶ ui/layout/AppShell ─┬─ TopBar
                                 ├─ LeftSidebar ─ SystemTree | FleetsTab (+ SpawnShipForm), FiltersPanel
                                 ├─ MapView ─┬─ render/Scene.tsx ─▶ MapRenderer (plain three.js)
                                 │           ├─ MapToolbar (FrameMenu, FlyButton)
                                 │           └─ SurfaceProgress, PreviewBadge
                                 ├─ SensorView, with SensorPanel in the Inspector's place (the sensors view)
                                 ├─ useMapKeys()
                                 ├─ Inspector ─ InspectorTabs: ActiveShipPanel |
                                 │              BodyInspector, ShipInspector or FleetInspector (Sections)
                                 ├─ Timeline ─ ×1 button, DropOnMenu, WarpToButtons, TimelineStrip
                                 ├─ GameMenu (the true pause; the shell above is inert while open) ─ SystemBrowser
                                 └─ Toast, PerfOverlay (dev builds)
```

| Folder | What it holds |
|---|---|
| `layout/` | The shell and its regions, the shared `Popover`, `Section` (the accordion) and `withUnits` (`Readout.tsx`), `DropOnMenu`, `PreviewBadge`, `ContextMenu` |
| `menu/` | The game menu (sprint 10): `GameMenu`, `SaveList`, `SaveAsForm`, `GeneratedForm` (a seed for a new game), `SettingsPanel`, `ShortcutsSheet`, `Toast`, and `saveText.ts` |
| `fleet/`, `alarms/`, `filters/`, `planner/`, `about/`, `dev/` | The Fleets tab, the alarm form and list, the Filters panel, Plan ▾ and the tool panel, About and credits, and the dev performance overlay |
| `systems/` | The system browser (sprint 14): `SystemBrowser`, `SystemTable`, `SystemDiagram`, `SystemDetail`, and the pure `systemText.ts` and `browserLayout.ts` |
| `sensors/` | The sensors view (sprint 16e): `SensorView`, `SensorPanel`, `Histogram`, `Choice`, and the pure `sensorText.ts` |
| `map/` | The map toolbar: `FrameMenu`, `FlyButton`, and their pure parts `frameOptions.ts` and `flyState.ts`; `SurfaceProgress`, how far the making of a system's maps is |
| `panels/` | Tree, spawn form, inspectors, plan section and node editor, with their pure `…Details.ts` and `…Text.ts` modules |
| `timeline/` | Warp-to buttons and the event strip, with their pure scale, layout and text modules |
| `fields/` | `QuantityField` and `nudge.ts` |
| top level | `format.ts`, `parse.ts`, `useFormat.ts`, `historyText.ts`, `keymap.ts`, `useMapKeys.ts`, `useFullscreen.ts`, `targeting.ts`, `docking.ts`, `theme.css` |

`architecture.md` lists further folders (`ui/economy/`, `ui/construction/`, `ui/designer/`) for later milestones. They are planned, not missing.

### How the panels update

Panels are ordinary React. The world is mutated in place, so a component learns of changes by subscribing to `useWorld`'s `version` (structural changes: actions, sim events) and, for readouts that follow time, by calling `useSimTime()` (10 Hz). See [store.md](store.md) for why there are two signals.

## 2. Key files and core functions

### 2.1 Layout (`ui/layout/`)

- **`AppShell`** is a CSS grid: `TopBar`, `LeftSidebar`, `MapView`, `Inspector` and `Timeline`. In the sensors view (sprint 16e) `SensorView` and `SensorPanel` take the places of the map and the inspector; the map stays mounted under them, `inert` and not drawn. A closed side panel is not rendered at all, and the `data-left` and `data-right` attributes shrink its column to 0. While the game menu is open the grid is `inert` (S10-5); `GameMenu`, `Toast` and the dev `PerfOverlay` sit beside it, outside `inert`. It starts the autosave timer, and wraps the sidebar, the inspector and the timeline in `<Profiler>`s that count commits for the performance stats (`dev/profile.ts`).
- **`LeftSidebar`** has ARIA tabs (System, Fleets), with arrow-key navigation, and the `FiltersPanel` below them, which narrows both lists and the map (the rule is `visibleSet` in `store/mapFilters.ts`). The Stations and Routes tabs are hidden until built.
- **`MapView`** mounts `<Scene>` with the formatters, the `MapToolbar` (Ecliptic, Orbit plane and Focus buttons, then `FrameMenu`, "Frame: Earth ▾", and `FlyButton`, "Fly Kestrel (A)" or "★ Kestrel"; their pure parts are `ui/map/frameOptions.ts` and `flyState.ts`), the `PreviewBadge` (the amber border and the "PREVIEW" badge with a Now button, shown during a preview) and `SurfaceProgress`. `useMapKeys()` is called by `AppShell`, as some keys also work in the sensors view. Esc ends a preview before it clears the selection.
- **`Inspector`** (sprint 12, S12-1 to S12-6) is one scroll pane (`data-sticky-pane`) with `InspectorTabs` (ARIA tabs: "★ Kestrel" or a disabled "No active ship", and the selection's name, which fades from the accent once per change of object) and one tab panel. The ★ tab is `panels/ActiveShipPanel.tsx` (a compact header, then `PlanSection`, a `ship.burn` section and `TargetSection`); the Selection tab switches on `selected.kind`: `ShipInspector` for a ship or a node (with `omitActiveSections` for the active ship: no Plan or Target, and the "Plan and Target are on the ★ tab" link), `FleetInspector` for a fleet, or `BodyInspector`, which also shows "Nothing selected". The tab shown is `effectiveInspectorTab` (Selection with no active ship); the labels and that rule are pure in `panels/inspectorTabs.ts`. `useStickySections` numbers the pane's sections for the sticky titles (below).
- **`Popover`** is the shared menu button: `<Popover label="Add node ▾">{(close) => …}</Popover>`. It closes on a press outside, on Esc (consumed in the window's capture phase, so the map keys don't see it), and when the content calls `close`. It and `ContextMenu` fit through `layout/menuFit.ts` (S12-23): `fitMenu` opens below, or above when below is short and above has more room, with a maximum height of the room on that side, and `clipBounds` narrows the viewport by every ancestor that clips overflow (the inspector's scroll area); both scroll inside. Drop to ×1 on ▾, Add node ▾, Frame ▾ and New game ▾ use it. Its `openSeq` prop opens it from outside (N's Add node ▾ request).
- **`Timeline`** has the **×1 button** (Space: ×1 ↔ the last warp, S10-4; it replaced play/pause), warp down and up, the warp readout, `DropOnMenu` (Drop to ×1 on ▾), the warp-to buttons, the event strip and the date. The sprint 5 pieces are in `ui/timeline/`:
  - `WarpToButtons`: ⏭ (warp to next event) and ◆⏭ (warp to node), and the ⏩ readout while a warp-to runs, floating above the timeline from a slot of no width so the strip never changes width (S12-30). A refused action's error becomes the button's title.
  - `TimelineStrip`: the active ship's upcoming events (`sim/upcoming.ts`) as glyphs on a fixed 10-year logarithmic axis from now (`scale.ts`, knee 10 min, so the ticks never move), shaded past the prediction, stacked by `stripLayout.ts`, with hover tooltips (`eventText.ts`). Pressing on the strip starts a transient preview that ends on release. Clicking a glyph starts a sticky preview at that event. Right-clicking away from the glyphs opens the shared context menu for `{ kind: 'strip-time', t }`: **Warp to <date> (T+…)** (`warpToTime`, a `'time'` warp-to), and a thin tick marks a running time warp-to's stop. Rendezvous bars get ⊂ ⊃ bookends when wide enough (`StripGlyph.rendezvous`), and a running rendezvous (`sim/upcoming.ts`'s `runningRendezvous`, not in `upcomingEvents`) is drawn from x = 0 until it ends (S12-27, S12-28).
- **`TopBar`** has ≡, which opens the game menu, the title (the scenario's, with the star's name for a generated system), `ViewTabs` (Map and Sensors, keys M and S; sprint 16e), the alarm list, the ⚠ count, the panel toggles and `FullscreenButton` (⛶; `ui/useFullscreen.ts` holds availability, the toggle, a remembered refusal and `useFullscreen()` on `fullscreenchange`; Z is in the keymap). `layout/browserMenu.ts`, installed by `AppShell`, prevents the browser's context menu on the document except in text fields (S12-25). A press on the map (`MapView`) blurs the focused element, so the arrow keys orbit the camera again after a list or field had focus.

### 2.2 Panels (`ui/panels/`)

| Component | What it shows | Derived-data module |
|---|---|---|
| `SystemTree` | An ARIA tree of bodies, with the root's asteroids and comets under a row for each group (`GROUPS`). Click selects; double-click or Enter focuses; arrow keys navigate | — |
| `FleetsTab` (in `ui/fleet/`, with `FleetGroup` and `ShipRow`) | Ships by fleet, with their state and next event; stack members under their root; "Spawn ship…" | `shipRows.ts`, `cycle.ts` |
| `SpawnShipForm` | Design, parent and orbital elements, with presets, disabled where the system has no Earth and Moon (`presetRefusal`) | — (calls `spawnShip`) |
| `BodyInspector` | See below; readouts at 10 Hz | `bodyDetails.ts`, `worldText.ts`, `starText.ts`, `beltText.ts` |
| `ActiveShipPanel` | The ★ tab: a compact header, then Plan, Burn and Target | — |
| `FleetInspector` | A fleet's ships and alarms | — |
| `ShipInspector` | Mass, propellant, engines, orbit and upcoming events; contains `PlanSection`, read-only unless the ship is active | `shipDetails.ts` |
| `TargetSection`, `StackSection`, `ModulesSection` | The target and its approaches; a stack's members; a ship's modules | `targetDetails.ts`, `stackDetails.ts` |
| `PlanSection` | The node list, Δv totals, and "Add node ▾" (at Pe or Ap, disabled with "Circular orbit" by `addApsisRefusal`, or after a delay). The selected node's row expands into `NodeEditor` | `planDetails.ts` |
| `NodeEditor` | Inside the expanded row: a node's time (absolute and relative), its Δv components, the `BurnSection`, feedback (over budget, long burn, not reached, resulting orbit), and enable, snap (disabled by `snapRefusal`) and delete (Stop burn while running); every control disabled when `readOnly`, and all but Stop burn while the burn runs ("The burn is running") | `planDetails.ts` |
| `BurnSection` | Inside the node editor (sprint 11): the burn's start, end and duration relative to the inspector's time, the PREVIEW chip, "Starts late" with its reason; while the inspector's time is inside the burn, a progress bar and "Δv left in burn"; **Stop burn** while the engines are lit | `planDetails.ts` (`burnDetails`, `lateText`, `relativeText`) |

**`BodyInspector`'s sections**, each shown only where it applies: Star, Physical (with density, gravity, temperatures and rings), Belts (on the star), World (a character line, then the surface, sea, ice and air), Orbit, and Sphere of influence. With the developer setting Show generator history there are also History (`HistoryList`, in the words of `historyText.ts`), Deposits (`DepositList`, `depositText.ts`) and Features (`FeatureList`, `featureText.ts`).

The words for a world's facts are in one place each, for the inspector and the system browser alike: `worldText.ts`, `starText.ts` and `beltText.ts` in `panels/`. Reuse them rather than naming a surface, gas or star type again.

### 2.3 The system browser (`ui/systems/`, S14-28 to S14-37)

It is a wide page of the game menu that makes a range of seeds, lists them, and opens one on the map. Its state is in `store/systemBrowser.ts` (see [store.md](store.md)), so it is as it was when opened again.

- **`SystemBrowser`**: the range and Shortlist buttons, the filters, and the layout.
- **`SystemTable`**: the sortable table, which renders only the rows in view (`ROW_HEIGHT`, 28 px, is fixed for that). Its columns are `COLUMNS` in `systemText.ts`. Each row has a `SystemDiagram`.
- **`SystemDetail`**: one system in full. The rows are small, so it makes the system again from the seed, with `browsedSystem` (`store/systemRecord.ts`). **Open on the map** starts a new game with `generatedParams(seed)`.

### 2.4 Shared helpers

- **`format.ts`** (fixed decimals and padded durations since sprint 12, S12-11, S12-12: bands are chosen from the value as rounded for display, by `shown()`): `formatDate`, `formatWarp`, `formatDistance`, `formatSpeed`, `formatDv` (every plan figure: `3131.0 m/s`; no format groups digits, so a shown value parses back), `formatShipMass`, `formatDuration`, `formatAngle`, `formatScientific`, `formatMass`, `formatCountdown`, `formatDensity`, `formatGravity`, `formatLuminosity`, `formatTemperature`, `formatPressure`, and the close-range `formatCloseDistance` and `formatCloseSpeed`. The distance, speed, Δv and ship-mass functions take a `UnitPrefs` (S10-23; default `AUTO_UNITS`, the behaviour before sprint 10). All UI text with units goes through these, and `render/` receives some of them as props.
- **`useFormat.ts`**: `useFormat()` returns the formatters and parsers bound to the current unit setting (`formattersFor(units)`), and re-renders on a change. Components use it rather than calling `format.ts` with the setting themselves; pure text builders take `UnitPrefs` as a last, optional argument.
- **`parse.ts`**: `parseSpeed`, `parseDistance`, `parseShipMass`, `parseDuration` and `parseDate`, the inverses for typed input. They return `null` when the text can't be read. Every unit is accepted, and a bare number is read in the unit the field shows (S10-23: `QuantityField` passes its shown text, and `useFormat`'s parsers take the unit from it).
- **`fields/QuantityField.tsx`**: the editable value with units, its label above a full-width input. It shows `format(value)`. Typing and then Enter or blur calls `parse`, then `onCommit`, which returns an error string or `null`. Escape reverts. The mouse wheel over a focused field nudges by a step (`nudge.ts`: Shift for fine, Alt for coarse); that listener is attached by hand because it must be non-passive. Errors appear under the field and the old value is kept.
- **`keymap.ts`** (S10-24): the one table of shortcuts, `KEYMAP`, of `{ id, keys, label, group, when }` bindings (`when`: `always`, `view` (the map and the sensors view), `map`, `active-ship` or `not-preview`; `dev: true` for dev-only ones, which `activeKeymap()` leaves out of production builds), with `eventKey` (`Ctrl+` for Ctrl or ⌘, null with Alt), `bindingFor`, `keyLabels` (for the sheet) and `contextsOverlap`. It drives both `useMapKeys` and the Keyboard shortcuts sheet, so they can't drift apart.
- **`useMapKeys.ts`**: the dispatcher. `KEY_HANDLERS: Record<KeyId, (e) => boolean>` holds one handler per binding (true: the key was used, so its default is prevented), looked up at each key press. `active-ship` and `not-preview` are gates: the key does nothing when they fail. Held arrow keys orbit the camera: they are written to `store/orbitKeys.ts` (Shift for finer) and cleared on keyup, window blur, and focus moving into a guarded element. Every binding but the `always` ones (Ctrl+S) is ignored in text fields and while the game menu is open (`inert` doesn't stop window listeners); Space is left to buttons, tabs and tree rows, and the arrows to the System tree, the Fleets list, the tabs, menus, dialogs and sliders (`ignoredFor`). The keys themselves are listed in [interface.md](../interface.md#look-and-feel).
- **`theme.css`** (S10-26): CSS custom properties with meaning-named colours (`--color-warning`, `--color-preview`, `--color-ship-player`, `--color-fleet-0` …), one `--radius`, the spacing scale `--space-1` to `--space-4` (4–16 px), `--font-size-small`, `--font-size` and `--font-size-title`, and `--font-mono`. Components use CSS modules (`*.module.css`) and look up classes as `styles['name']`. `theme.test.ts` fails on a colour literal outside `theme.css`, an undeclared `var()`, spacing off the scale, a corner other than `--radius` and a border wider than 1 px (except the accent and preview), and checks that the shared colours equal `render/`'s (`shipStyle.ts`, `bodyStyle.ts`). Numeric readouts use `--font-mono` with `tabular-nums`.
- **`layout/Readout.tsx`**: `withUnits(text)` wraps each unit after a number in a dim span, leaving the text content unchanged; the inspectors' rows (`panels/Rows.tsx`), the plan and the tool readouts use it.
- **`layout/Section.tsx`** (S10-27): the accordion section, a `<section aria-label>` whose heading button has ▸ / ▾ and `aria-expanded`, an optional PREVIEW chip, a badge that stays visible when closed (a count, or ⚠ with its reason), and header actions shown while open. The body is not rendered while closed. Its open state is a setting by section ID (`useSettings.sections`), with a default per section, and `reveal` opens it when a key changes to a value (a non-active ship's selected node; the active ship's Plan is opened by `useView.revealActive` through the setting, S12-44). `SubHeading` is the `h5` for headings inside a section. Since sprint 12 the header is **sticky** (S12-7, S12-8): the `<section>` is `display: contents` with a zero-height anchor before the header, so every `Section` must be a direct child of its inspector's root; `top` and `bottom` come from `--section-index` / `--section-count`, set by `useStickySections` from the DOM (a `MutationObserver`), and `--section-header-height` (28 px, one line). A click on a stuck header opens the section and scrolls the pane to its anchor, from the pure `layout/stuck.ts` (`stuckSide`, `scrollTargetFor`).

## 3. Common patterns

### Reading the world in a component

```tsx
export function Thing({ id }: { id: ShipId }) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);        // structural changes: actions, sim events
  const t = useSimTime();            // only if the panel shows values that follow time
  const { focusOn } = useView.getState(); // actions: read once, no subscription
  if (!world.ships[id]) return <p>Nothing selected</p>;
  const d = shipDetails(world, id, t);    // pure derivation in a sibling .ts file
  ...
}
```

- Subscribe to the **narrowest** slice you need. Read actions with `getState()` rather than through a hook.
- **Put the computation in a pure `xxxDetails.ts` module** next to the component, taking `(world, id, t)`. It is tested in the node environment, and the component only lays out the result.
- A `useMemo` over the world must list `version` as a dependency, because the world object doesn't change identity.

### Changing the world

Always go through the store's action wrappers: `useWorld.getState().editNode(...)`. Rules are checked in `game/actions.ts`. To add an action, write it in `game/actions.ts`, add an `act(...)` wrapper to `useWorld`, and call that. Show a refused action's `error` where it makes sense (see `NodeEditor`'s `err()` helper). When an action creates something the user will want to edit next, select it: `addNode` followed by `select({kind:'node', …})`. When a menu item may be unavailable, call the action's refusal query (`addApsisRefusal`, `snapRefusal`) to disable it with the reason as its title.

### Units and text

All text with units goes through `format.ts`, and all typed input through `parse.ts`. Internal units (km, s, km/s) never leak into the UI unformatted. No format groups digits, so any value shown can be typed back.

### Naming conventions

- `…Details` and `…details.ts` are pure derivations for panels.
- `…State` modules in `map/` (`flyState.ts`) and `…Options` (`frameOptions.ts`) are the pure parts of a toolbar control.
- Components use CSS modules (`*.module.css`) and look up classes as `styles['name']`.

## 4. Testing

- **Pure modules** (the `…Details` modules, `format`, `parse`, `timeline/scale`, `timeline/stripLayout`, `timeline/eventText` and `map/frameOptions`) have `*.test.ts` files that run in Vitest's default `node` environment.
- **React components** have `*.test.tsx` files that start with `// @vitest-environment jsdom` and use Testing Library. `ui/panels/testStores.ts` provides `resetStores()`, which gives a fresh sandbox world, the initial view and the default settings; call it in `beforeEach`. A section the test reads must be open (the defaults are Plan, Target and Orbit for a ship).
- `layout/noEarth.test.tsx` renders the shell in a generated system. Don't assume an Earth or a body called `sun` in a component: use `system.rootId`, and `defaultBody` from `store/viewHint.ts`.
- Visible changes are also checked end to end by `npm run smoke` (see the `run-app` skill).

## 5. Recipes

**A new inspector section:** write a pure `xxxDetails(world, id, t)` with a test, a component that subscribes to `version` (and `useSimTime` if needed), and wrap it in `<Section id="ship.thing" title="Thing" defaultOpen={…}>` inside the matching inspector.

**A new map shortcut:** add its ID to `KEY_IDS` and a binding to `KEYMAP` in `keymap.ts` (the shortcuts sheet then lists it), and its handler to `KEY_HANDLERS` in `useMapKeys.ts`. `keymap.test.tsx` fails if a key is bound twice or a binding has no handler. If it needs a camera reaction, add a request counter to `useView` and a subscription in `CameraStage`, following `snapRequest`.

**A new editable quantity:** use `QuantityField` with a formatter and a parser from `useFormat()`, a nudge step, and an `onCommit` that calls a store action and returns its error.

**A new menu button:** use `Popover` with a render function: `<Popover label="Thing ▾">{(close) => …}</Popover>`.

## 6. Notes and loose ends

- **Sprint 7 additions.** `ui/targeting.ts` holds the Set as target / Clear target rule shared by the context menus, the inspectors and T. `panels/TargetSection.tsx` is the ship inspector's Target section and the inspectors' Set as target button; `panels/useInspectorTime.ts` and the sections' PREVIEW chips (`PreviewChip.tsx` until sprint 10, now part of `Section` and `SubHeading`) make the time-dependent sections follow the preview. `ui/planner/` holds Plan ▾ (`PlanMenu.tsx`), the inline tool panel (`ToolPanel.tsx`), and its pure helpers (`toolFields.ts`: names, groups, When choices, default parameters; `toolText.ts`).
- **Sprint 8 additions.** `ui/planner/` gains the porkchop planner's panel (`PorkchopPanel.tsx`), shown in place of the generic fields when the porkchop is open: the ranges, the plot on a `<canvas>` (drawn from the job state in `store/porkchop.ts`, never from the draft), hover, click and arrow-key picking, and the Hohmann windows. `porkchopPlot.ts` holds its pure geometry, the colour ramp (a sequential blue validated against the panel), the axis ticks and the hover text. `toolFields.ts` gains `menuRefusal` (Return from moon away from a moon). The tool panel's Apply is disabled while a tool has no nodes (a porkchop before a pick). The System tab groups the Sun's asteroids under an Asteroids row (since sprint 14 with a Comets row beside it), and the Filters panel has Asteroids and Asteroid orbits.
- **Sprint 9 additions.** Plan ▾ gains the Rendezvous group (Intercept target, Fine-tune closest approach, Match velocity at closest approach), disabled by `menuRefusal` without a ship or minor-body target (`RENDEZVOUS_TARGET_TEXT`). Their fields in `ToolPanel.tsx`: the shared `ApproachField` (Next / Closest), Match velocity's lead, Fine-tune's approach distance (shown in metres) and When (`whenChoices` offers After a time, Pe and Ap), and `InterceptTargetFields` (departure range, shortest and longest flight, velocity match). `toolText.ts` formats the close-range readout units: `'m'` and `'m/s'` (`formatCloseDistance`, `formatCloseSpeed`: metres below 1 km) and `'check'` (✓ or ✗).
- **Sprint 9, step 6.** `ui/docking.ts` holds the Dock rule shared by the Target section, the context menus (`Dock with ★ Kestrel`, key D), the inspectors (`DockWithButton`) and the D key (`dockKeyChoice`). Since S10-30 every one of them offers only the active ship's target, in rendezvous now. The Target section adds the next and closest approach lines, In rendezvous with Dock, the Dock on rendezvous toggle (disabled with the reason for a major body) and Frame pair within 1,000 km (`targetDetails`). `panels/StackSection.tsx` and `stackDetails.ts` show a stack's members, total mass, Δv and acceleration, anchoring and Undock (active ship only); a docked ship's Plan section reads "Docked to Kestrel: undock to plan". The Fleets tab nests members under their root (`ShipRowData.depth`, 🔗 and ⚓ icons, the Docked filter). The strip draws a rendezvous as a bar (`StripGlyph.barWidth`). The spawn form's preset menu has Near target (`scenarios/sandboxShips.ts` `nearTargetOrbit`). `testStores.ts` has `spawnPartner()`, a ship in rendezvous with Kestrel.
- **Sprint 10 additions.** The **game menu** (`menu/GameMenu.tsx`, S10-5) opens with ≡, with Esc at the end of the Esc chain (a bubbling window listener, so an open popover takes Esc first) and with `?` on the shortcuts page. Its pages: the main page (Resume, Save, Save as… with `SaveAsForm`, the save list `SaveList` with Load, Delete and Export, Import…, New game ▾ with Sandbox and Stress test (100 ships), Settings, Keyboard shortcuts, About and credits), `SettingsPanel` (three segmented controls for the units, `role="group"` with `aria-pressed`), `ShortcutsSheet` (`activeKeymap()` by group) and `about/About.tsx` (moved from the old ≡ popover). ◂ Back and Esc go back to the main page first. Loading or starting a game leaves the menu open. `saveText.ts` formats the list's dates, "3 min ago" and the default name ("Sandbox 2030-03-14"). `Toast` shows save confirmations and storage errors over the map and the menu. The timeline's ×1 button and `DropOnMenu` replace play/pause and `PauseOnMenu`, and the alarm form has no Pause / Drop warp choice. Every inspector is built from `Section`s: the ship inspector's header (name, status, Fly / ★, Focus, Target, Dock with, Fleet), then Plan, Target, Stack (members only), Orbit (with Upcoming events), Alarms and Details (Modules, Mass and propellant, Engines); the body inspector's Physical, Orbit and Sphere of influence; the fleet inspector's Ships and Alarms. Disabled controls carry their reason in the tooltip (`QuantityField`'s `disabledReason`). `dev/PerfOverlay.tsx` (the backquote, dev builds only) shows the median and p95 of each frame stage and counter from `render/perfStats.ts`.
- **Sprint 11 additions** (finite burns, S11-22, S11-24, S11-25, S11-79 to S11-85). **The strip:** `timeline/stripLayout.ts` makes one item per burn (`StripBurn`: `x0`, `x1`, `startShown`, `nodeX`), from its `burn-start` event (its `burn-end` once started, whose menu has Stop burn; key `ship:burn:node`). It is a bar when `x1 − x0 ≥ BURN_BAR_MIN_PX` (two glyphs and the gap, 30 px), with the ◆ inside from `BURN_NODE_MIN_PX` (36 px) and hidden once `node.t` has passed; otherwise the single ◆ at `node.t` (at now while running). A running bar starts at now, its ▸ clipped; a late start's ◆ is clamped into its bar; a disabled node is the hollow ◇. Items are placed, then sorted by where they take their row from and stacked. `TimelineStrip` draws the bar (▸, ◂ and ◆ in the ship's colour on a thin band); a click on a bar, ◆ or ◇ selects the node and starts a sticky preview at `node.t`. `eventText.ts`: `burnLabel` and `eventListLabel` ("Burn start · node 2 · 4 min", "Burn end · node 2"), for the tooltip and the inspector's Upcoming events (both ends of a burn listed). **The inspector:** `shipDetails` reads mass and propellant during a burn from the running burn's stock (`propellantAt`), and in preview `budgetAt` spends each burn linearly; the header reads "burning". **Fleets:** `fleet/shipRows.ts` gives the 🔥 icon and "Burning, ends in 4 min", and "Burn in …" for the next event. **The tool panel:** `planner/toolText.ts` `burnLine` gives each proposed node's burn row from `ToolResult.burns` ("Burn in 58 min → 1 h 20 min (21 min 40 s) · 3182.0 m/s, +32.0 m/s for the finite burn"). **Elsewhere:** `DropOnMenu` reads "Burn start"; `layout/contextItems.ts` adds Stop burn; the Delete key on a running node stops it; the spawn form's Heavy Tanker preset sets its design (`SPAWN_PRESETS[].designId`). `testStores.ts` has `runUntilBurning()`.
- **Sprint 13 to 16c additions.** New game ▾ has Generated system… (`GeneratedForm`, with a dice button, `randomSeed`), and the menu has System browser… (sprint 14). Settings has Units, Graphics and Developer. The Filters panel has layers for comets and belts. The inspector's World, Star and Belts sections and the developer's History and Deposits came with the generator's stages; what the facts mean is in [generator.md](generator.md).
- **Sprint 16d additions.** Settings → Graphics → **Surface detail** (Low or Medium; until sprint 16e Generic, Standard and High) and, under Developer, **Hide clouds and air**, which shows generated worlds' bare ground (until the closing look it was a filter). The body inspector's rows say how much of a world its seas cover, how far its caps reach, and its largest basins with their ages (`panels/worldText.ts`). `panels/FeatureList.tsx` is the Features section, with the developer setting only: each deposit's place, then every feature, from the `survey` job, in the words of the pure `featureText.ts`.
- **Sprint 16e additions.** The top bar's `ViewTabs`; `sensors/`, with its words, units and refusals in the pure `sensorText.ts`: `SensorView` (the caption with the exposure's progress, the frames' outlines, the marked part, `HeatLegend`) and `SensorPanel` (telescopes, sensor, zoom, integration with subframes, Repeat and dark filters, display with the histogram and the balance, facts). In that view a click in the left sidebar chooses its ship or target, and `contextItems.ts` adds "on the map" to what leads there. `map/SurfaceProgress.tsx` says how far the background maps are, in both views. The World section has a field's strength and axis, an ocean's salt and whether the ground was once molten. What the player sees is in [interface.md](../interface.md#sensors-view).
