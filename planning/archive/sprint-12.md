# Sprint 12 — Play-test feedback and the sidebar: detailed plan

Sprint 12 is not in [milestone-1-sprints.md](milestone-1-sprints.md): milestone 1 closed with sprint 11. It is the sprint named in [notes/playtest-feedback.md](../notes/playtest-feedback.md): fix what the first play-tests found, and restructure the right sidebar, before milestone 2 (Discovery) starts. [notes/gameplay-ideas.md](gameplay-ideas-2026-12-23.md) comes after it.

Module paths follow the source layout in [architecture.md](../../docs/architecture.md#layered-structure). Almost everything is in `app/` (`store/`, `render/`, `ui/`); one fix may reach `model/sim/upcoming.ts`. Nothing changes the world's saved shape, so `SAVE_VERSION` is unchanged.

**Status:** done. See the [implementation notes](#implementation-notes); the decisions are logged in [decisions.md](../../docs/decisions.md) as 528–578, S12-n as 527 + n (S12-1 to S12-29 as 528–556, then the implementation notes S12-30 to S12-51 as 557–578). Plan decisions replaced during the build are logged with a pointer to their replacement: S12-16 (543) by S12-37 (564), S12-17 (544) built as S12-38 (565), S12-22 (549) by S12-30 (557); S12-6's mechanism changed by S12-44, S12-7's numbering by S12-48. The open questions were settled before the build (below).

**Outcome:** every play-test item triaged into the sprint is built (F-001 to F-005, F-009 to F-011, F-101, F-102, F-104 to F-112); F-006, F-012 and F-103 went to later and F-007 was declined. The right sidebar has a ★ tab for the active ship's Plan, Burn and Target beside a Selection tab, and selecting never switches tabs by itself (V, Inspect and the actions that need the ★ tab do); section titles stick to the pane's edges, and a click on a stuck one shows its section. Readouts keep fixed decimals and durations pad their units. Both map glitches had other causes than the triage guessed: the dashes crawled because they were measured on screen, and are now fixed to the path in space at a stepped scale (S12-37); burn ribbons folded on sub-pixel steps and are decimated on screen (S12-38). Ships beat bodies under a click, with a chooser, and a click on a path selects its ship; the ghost has a menu; nodes have Delete in their menus; menus fit the screen; the browser's menu never shows; full screen is ⛶ or Z. A running rendezvous needed its own query (`runningRendezvous`), since adding it to `upcomingEvents` broke the reload identity (S12-32). `pathScreen` is projected lazily, so path picking costs nothing per frame (S12-40); `npm run perf` and `smoke:perf` match the commit before the sprint on the same machine.

**Goal:** the active ship's controls are always one click away, whatever is selected; inspector sections can always be found; numbers stop jumping about; the map, strip and menus do what a player expects on a click or a right-click; and the visual glitches found in play (dash strobing, burn squiggles, the strip resizing) are gone.

**Out of scope:** new game systems; anything from [gameplay-ideas.md](gameplay-ideas-2026-12-23.md); the feature ideas F-006, F-012 and F-103 (deferred, see the triage); markers drawn in front of planets (F-106's third option, not chosen).

## Questions settled before the sprint

The user's answers, asked before the plan was written:

1. **F-009: tabs in the right sidebar** (S12-1). The right sidebar keeps one pane with two tabs, **Active ship** and **Selection**. (Not chosen: a split sidebar with two stacked panes; the selection inspector in the left sidebar.)
2. **F-007: declined** (S12-20). A click on an empty part of the strip during a preview keeps moving the kept preview there (S6-30). Esc and Now end a preview.
3. **F-106: ships beat bodies, and clicking a ship's path selects it** (S12-14, S12-15). Not chosen: drawing markers in front of planets.
4. **Tabs on select** (S12-4): selecting an object does not switch tabs; confirmed after the plan was written.
5. **Feature ideas** (F-006 log/linear strip, F-012 small-body shapes, F-103 porkchop inset, F-105 fullscreen): the question was skipped, so they followed the triage rule and went to `later`; the user then pulled **F-105 fullscreen** into the sprint (S12-29).

## Triage

Every item captured so far (sessions 0 of 2026-12-01; the session 1 template is still empty). The rule of thumb from the notes: `bug`, `friction`, `clarity` and `polish` at size S or M go in; `layout` feeds the sidebar design; `idea` and size L go to `later` unless severity 1. Likely causes were checked in the code for the bugs.

| ID    | Area      | Kind     | Sev | Size | Decision | Note (likely cause) |
| ----- | --------- | -------- | --- | ---- | -------- | ------------------- |
| F-001 | target    | bug      | 2   | S    | 12 (done) | The speed-relative band, `rangeDirection()` in `ui/panels/targetDetails.ts`, is already committed (`82e4b7f`) with tests. Remaining: check whether the flip at high warp is the real once-per-orbit range oscillation (S12-21). |
| F-002 | map       | friction | 3   | S    | 12       | The toolbar's ★ button (`ui/map/FlyButton.tsx`) has no `onClick` when the ship is already active. |
| F-003 | timeline  | bug      | 3   | S    | 12       | The ⏩ warp-to readout in `ui/timeline/WarpToButtons.tsx` is inserted inline in the timeline row, so the strip's flex width changes while it shows. |
| F-004 | map       | bug      | 3   | M    | 12       | Planned-path dashes are laid out from screen-space length (`render/screenDash.ts`); the dash phase restarts from the path's moving first point each frame, so the pattern crawls and strobes as the path's start advances. |
| F-005 | burns     | polish   | 3   | M    | 12       | The thrust ribbon (`render/thrustRibbon.ts`) draws every integrator sample; at system zoom the sub-pixel samples, after camera-relative float32, zig-zag. |
| F-006 | timeline  | idea     | 4   | M    | later    | Log/linear switch on the strip. Not chosen for this sprint. |
| F-007 | timeline  | friction | 3   | S    | no       | The user kept S6-30 (S12-20). |
| F-008 | map       | friction | 3   | S    | dup F-002 |  |
| F-009 | inspector | layout   | 2   | M    | 12       | Tabs (S12-1 to S12-6). |
| F-010 | inspector | layout   | 2   | M    | 12       | Sticky section titles (S12-7 to S12-9). |
| F-011 | plan      | bug      | 2   | S    | 12       | `ui/planner/PlanMenu.tsx` uses `Popover`, which has no maximum height or flip. |
| F-012 | render    | idea     | 4   | M    | later    | Generic lumpy ovoids for small bodies. Milestone 2 (minor bodies) is the natural home. |
| F-101 | inspector | polish   | 2   | S    | 12       | `ui/format.ts` changes decimals with magnitude (`< 100 km` → 1 decimal, …), and the readouts aren't tabular. |
| F-102 | inspector | polish   | 3   | S    | 12       | `formatCountdown` / `formatDuration` don't pad minutes and seconds. |
| F-103 | porkchop  | idea     | 3   | M    | later    | Zoom inset. Not chosen for this sprint. |
| F-104 | map       | friction | 3   | S    | 12       | `ui/map/frameOptions.ts` lists the focus chain and the selection's body only. |
| F-105 | ui        | idea     | 4   | S    | 12       | Fullscreen button and key; pulled in by the user (S12-29). |
| F-106 | map       | friction | 2   | M    | 12       | `render/picking.ts` drops ship markers that `occludedAt` says are behind a body, so a click there selects the body. Path picking (`render/pathPicking.ts`) covers the active ship's path only. |
| F-107 | alarms    | clarity  | 3   | S    | 12       | `ui/alarms/AlarmForm.tsx` labels the plan-item trigger "This node". |
| F-108 | map       | friction | 3   | S    | 12       | `render/input/pointerInput.ts`'s `contextmenu` handler checks objects and trajectory markers, not the ghost. |
| F-109 | ui        | friction | 3   | S    | 12       | Only the map canvas prevents the browser's context menu. |
| F-110 | map       | friction | 3   | S    | 12       | `contextItems` for a `'node'` gives its burn event's items only (alarm, preview, warp), no Delete. |
| F-111 | timeline  | polish   | 4   | S    | 12       | The rendezvous bar (`ui/timeline/stripLayout.ts`, S9-24) is a plain bar; burns got bookends in S11-24. |
| F-112 | timeline  | bug      | 2   | S    | 12       | `stripLayout` skips every event with `t < now`; a running rendezvous's start is in the past. Check also that `upcomingEvents` keeps a rendezvous until its end. |

## Decisions made for this sprint

### The right sidebar: tabs (F-009)

| #     | Topic | Decision |
| ----- | ----- | -------- |
| S12-1 | Tabs | The right sidebar (`ui/layout/Inspector.tsx`) has a tab bar under its heading: **★ Kestrel** (the active ship's tab, named after it; "No active ship" and disabled when there is none) and **Selection** (named after the selected object: "Moon", "Haulers", "Tern · node 2"). One tab's content shows at a time. The state is `useView.inspectorTab: 'active' \| 'selection'`, not saved. |
| S12-2 | Active ship tab | The active ship's **Plan** (node list and totals, node editor, Plan ▾ and the tool panel), **Burn** while one runs, and **Target**: the controls that need the active ship (decision 226). Above them a compact header: name, status, Focus, and the Δv left. It is the same components as today's sections, with their section ids, so open/closed choices carry over. |
| S12-3 | Selection tab | Today's inspector for the selection (`ShipInspector`, `BodyInspector`, `FleetInspector`). When the selection is the active ship (or one of its nodes), the Selection tab shows the ship inspector **without Plan and Target**, with a line "Plan and Target are on the ★ tab" that switches tabs; a non-active ship keeps its read-only Plan (S5b-17). |
| S12-4 | Switching | **Selecting an object does not switch tabs**; the Selection tab's label changes and flashes once (the 5b flash style) so the change is seen. The tab switches automatically only when an action needs the other one: selecting one of the active ship's nodes, opening a tool, N's Add node ▾, or Fly / A switch to the ★ tab; "Inspect" (new, in a ship's, body's and fleet's context menu) and a double-click in the System or Fleets list switch to Selection. With no active ship the Selection tab shows. |
| S12-5 | Key | **V** toggles the tabs (free in `ui/keymap.ts`; listed in the shortcuts sheet). |
| S12-6 | Reveal | `Section`'s `reveal` (open for a selected node, tool or N) now also needs the ★ tab: `useView` gains `revealActive(reason)` that switches the tab and bumps the reveal key, so a section can never be revealed in a hidden tab. |

### Sticky section titles (F-010)

| #     | Topic | Decision |
| ----- | ----- | -------- |
| S12-7 | Sticky | Each section header is `position: sticky` in the inspector's scroll area: a header scrolled above the top sticks at the top, stacked under the headers above it; a header below the bottom sticks at the bottom, stacked above those after it. CSS only for the stacking: each header's `top` and `bottom` offsets are its index × the header height (set as CSS variables by the tab when it renders its sections), so no scroll listener. |
| S12-8 | Click | Clicking a stuck title opens the section if it is closed and scrolls the pane so the section's header is at the top under the headers above it (`scrollIntoView` with the computed offset), showing as much of the section as fits. Clicking an unstuck title toggles it as today. "Stuck" is read from the header's position against the pane at click time (pure helper `stuckSide(headerRect, paneRect, index, n, headerH)`), not tracked. |
| S12-9 | Limit | With the tabs, each tab has at most five sections, so the stacked headers take at most ~5 × 28 px; nothing is added to cope with more. |

### Numbers (F-101, F-102)

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S12-10 | Tabular figures | Readouts (`ui/layout/Readout.tsx`, `Rows`, the strip's and top bar's dates, the node editor's fields) use `font-variant-numeric: tabular-nums` and are right-aligned, so digits don't shift. |
| S12-11 | Fixed decimals | The formatters keep the decimals of a unit fixed by the **unit** (and the magnitude band of the auto units), not the value: a whole number prints its decimals (`412.0 km`, never `412 km` then `412.3 km`). `toFixed` already does this; the fix is the places that trim trailing zeros or switch bands near a boundary. Bands get **hysteresis-free fixed thresholds** checked in tests at each boundary (`99.95 km` → `100.0 km`, not `99.9 km` / `100 km` flicker). |
| S12-12 | Padded durations | `formatCountdown` and `formatDuration` pad the lower unit to two digits: `2 min 03 s`, `4 h 07 min`, `3 d 05 h`. Seconds keep one decimal below a minute only (`42.0 s`). |

### Map (F-002, F-004, F-005, F-104, F-106, F-108)

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S12-13 | ★ selects | Clicking the toolbar's ★ button (the active ship's) selects the active ship and switches the sidebar to the ★ tab; a second click (already selected) focuses it, like F. |
| S12-14 | Ships beat bodies | `pick` returns a ship whose marker is within the radius **even if it is occluded** by a body, as long as its marker is drawn (dimmed, 5b) or merged into the parent's label: the merged label's ships are listed in a small chooser (the context menu component, items "Select Kestrel", …) when more than one is under the click. Order stays nodes → ships → bodies. |
| S12-15 | Click a path | A click on any drawn trajectory (not a marker) within `PATH_PICK_PX` selects that ship. The trajectory layer already projects each drawn path's points for dashes; it records them per ship in `MapFrame.pathScreen` (offsets into one shared `Float32Array`), and `pickPath(frame, x, y)` finds the nearest segment. The active ship's path keeps its ghost (node placement); a click there selects the ship only when no ghost is shown. |
| S12-16 | Steady dashes | The dash phase is anchored to a fixed point of the path, not its first drawn point: the screen-space arc length is accumulated from the segment's **start time** sample, and the phase offset is `arcLength(firstDrawnPoint)` mod the dash period, so dashes stay put as the path's start advances. A test drives `screenDash` with a path whose first point advances and checks the dash pattern is unchanged on the overlap. |
| S12-17 | Clean burns | The ribbon is decimated in screen space before it is drawn: consecutive samples closer than 2 px are merged (keep first and last, and the burn's start, node and end), done in the layer from the same projection, with a test that a burn at system zoom produces a monotone polyline. If the zig-zag is float32 precision rather than sample density, the ribbon is built relative to its own centre sample (the `precision.ts` pattern). Step 3 checks which before building. |
| S12-18 | Frame ▾ target | `frameOptions` appends the active ship's target, when it is a body (or a ship's parent body), if not already listed, marked "◎ Moon (target)". |
| S12-19 | Ghost menu | Right-clicking the ghost opens a menu: **Add node here** (N), **Set alarm at this time ▸** (lead times, as the strip's), **Warp to this time**, and **Preview this time**. New `ContextTarget` kind `{ kind: 'path-time', shipId, t }`. The ghost is read from `frame.ghost` in the `contextmenu` handler before objects. |

### Timeline, menus and alarms (F-003, F-011, F-107, F-109, F-110, F-111, F-112)

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S12-20 | Strip click | Unchanged (F-007 declined). |
| S12-21 | F-001 check | Add a test with two near-identical circular orbits at docking distance over several orbits: confirm `rangeRate` oscillates once per orbit (real) and the band hides only the sideways part. Record the answer in the implementation notes; no further change unless it shows noise. |
| S12-22 | Warp-to readout | The ⏩ readout gets a reserved slot of fixed width in the controls group (empty when no warp-to runs), so the strip never resizes. |
| S12-23 | Menus fit | `Popover` gains `maxHeight` from the viewport (space below its anchor, or above if that is larger, minus a margin), flips upwards when there is more room above, and scrolls inside. Plan ▾ groups its tools under sub-headings (Orbit, Plane, Transfer, Rendezvous) that already exist in `toolText.ts`; no submenus. The same fit applies to `ContextMenu`. |
| S12-24 | Alarm wording | The plan-item trigger reads **"Node 2's burn start"** (the node's number in the plan), and the alarm list and notification say "Burn for node 2 starts in 5 min" as already designed. |
| S12-25 | No browser menu | `AppShell` prevents `contextmenu` on the app root, except in text inputs and textareas (so copy and paste still work). |
| S12-26 | Delete node | A node's menu (glyph and Plan list) adds **Delete node** (Del) and, for a running burn, **Stop burn**, through the existing actions and their rules (a running burn's node can't be edited, S11). |
| S12-27 | Rendezvous bookends | The rendezvous bar gets ⊂ and ⊃ bookends at its start and end, like a burn's ▸ ◂ (S11-24), falling back to the single ⊂⊃ glyph when too narrow. |
| S12-29 | Fullscreen (F-105) | A **⛶** button at the right of the top bar and the key **Z** toggle fullscreen on the document (`requestFullscreen` / `exitFullscreen`), listed in the shortcuts sheet. The button's state follows `fullscreenchange` (`aria-pressed`, title "Full screen (Z)" / "Leave full screen (Z)"), so the browser's own Esc or F11 keep it right. Where the Fullscreen API is missing or refused, the button is disabled with the reason as its title. The first Esc in fullscreen is the browser's (it leaves fullscreen); the game menu opens on the next. |
| S12-28 | Running rendezvous | A rendezvous with `t ≤ now < tEnd` is laid out from now: `stripLayout` keeps an event whose `tEnd > now` and draws its bar from x = 0 with no start bookend. `upcomingEvents` keeps the running rendezvous until its end (check `stackRendezvous` and fix there if it drops it). |

## Interfaces between the areas

The store carries the new view state; render and ui each build on it alone.

### `store/useView.ts` (additions)

```ts
export type InspectorTab = 'active' | 'selection';

interface ViewState {
  /** The right sidebar's tab (S12-1). Not saved. */
  inspectorTab: InspectorTab;
  /** Bumped when the Selection tab's object changes, for its one-time flash (S12-4). */
  selectionFlash: number;
  setInspectorTab(tab: InspectorTab): void;
  toggleInspectorTab(): void;
  /**
   * Switch to the ★ tab and reveal a section in it (S12-6): a selected node, an opened tool, N.
   * Replaces the ad-hoc reveal keys passed to PlanSection.
   */
  revealActive(reason: 'node' | 'tool' | 'add-node'): void;
}
```

`select(ref)` bumps `selectionFlash` when the ref changes, and calls `revealActive('node')` when the ref is a node of the active ship. `activate(id)` switches to `'active'`. With no active ship, `inspectorTab` reads as `'selection'` (a selector `effectiveInspectorTab(state, world)`).

### `ui/layout/contextItems.ts` / `ContextTarget` (additions)

```ts
type ContextTarget =
  | /* existing kinds */
  | { kind: 'path-time'; shipId: ShipId; t: number }; // the ghost (S12-19)
```

Node items gain Delete node and Stop burn (S12-26); ship, body and fleet items gain **Inspect** (S12-4).

### `render/mapFrame.ts` (additions)

```ts
interface MapFrame {
  /** Drawn trajectories in screen space, per ship (S12-15): points as x, y pairs. */
  pathScreen: {
    shipIds: ShipId[];
    start: Uint32Array; // offset of each ship's first point, in points
    count: Uint32Array;
    xy: Float32Array;   // grown, never shrunk; no per-frame allocation
  };
}
```

`render/picking.ts`: `pick` (S12-14 occlusion rule) and new `pickPath(frame, x, y, radiusPx = PATH_PICK_PX): ShipId | null`; `pickShipsAt(frame, x, y): ShipId[]` for the merged-label chooser.

### `ui/format.ts` (changes)

```ts
formatCountdown(s: number): string; // padded: "2 min 03 s", "4 h 07 min" (S12-12)
formatDuration(s: number): string;  // same padding
```

Signatures unchanged; outputs change, so snapshot-like assertions in tests move with them.

## Files to create and change

| File | Change |
| ---- | ------ |
| `app/store/useView.ts` | `inspectorTab`, `selectionFlash`, `setInspectorTab`, `toggleInspectorTab`, `revealActive`; `select` / `activate` hooks (S12-1, S12-4, S12-6). |
| `app/store/useView.test.ts` | Tab switching rules. |
| `app/ui/layout/Inspector.tsx`, `Inspector.module.css` | Tab bar and the two tabs. |
| `app/ui/layout/InspectorTabs.tsx` (new) | The tab bar: labels, flash, V. |
| `app/ui/panels/ActiveShipPanel.tsx` (new) | The ★ tab: compact header, Plan, Burn, Target. |
| `app/ui/panels/ShipInspector.tsx` | `omitActiveSections` prop: drop Plan and Target and show the pointer line (S12-3). |
| `app/ui/panels/PlanSection.tsx` | Reveal from `revealActive` instead of its own key. |
| `app/ui/panels/inspectorTabs.ts` (new) | Pure: tab labels (`tabLabels(world, view)`) and the effective tab. Tested. |
| `app/ui/layout/Section.tsx`, `Section.module.css` | Sticky headers, CSS offsets, stuck-click behaviour (S12-7, S12-8). |
| `app/ui/layout/stuck.ts` (new) | Pure `stuckSide` and `scrollTargetFor`. Tested. |
| `app/ui/format.ts` | Fixed decimals at band edges, padded durations (S12-11, S12-12). |
| `app/ui/layout/Readout.module.css`, `app/ui/panels/Rows.tsx` | Tabular figures (S12-10). |
| `app/ui/map/FlyButton.tsx` | ★ selects, second click focuses (S12-13). |
| `app/ui/map/frameOptions.ts`, `FrameMenu.tsx` | The target body (S12-18). |
| `app/render/picking.ts` | Occluded ships, `pickPath`, `pickShipsAt` (S12-14, S12-15). |
| `app/render/mapFrame.ts` | `pathScreen`. |
| `app/render/layers/TrajectoryLayer.ts` (or the layer that projects for dashes) | Fill `pathScreen`. |
| `app/render/input/pointerInput.ts` | Path click selects; ghost context menu; merged-label chooser (S12-14, S12-15, S12-19). |
| `app/render/screenDash.ts` | Dash phase anchored (S12-16). |
| `app/render/thrustRibbon.ts` | Screen-space decimation or centred precision (S12-17). |
| `app/ui/layout/contextItems.ts` | `path-time`, Delete node, Stop burn, Inspect (S12-19, S12-26, S12-4). |
| `app/ui/layout/Popover.tsx`, `Popover.module.css`, `ContextMenu.tsx` | Fit to the viewport and flip (S12-23). |
| `app/ui/planner/PlanMenu.tsx` | Group headings. |
| `app/ui/layout/AppShell.tsx` | Suppress the browser context menu (S12-25). |
| `app/ui/timeline/WarpToButtons.tsx`, `ui/layout/Timeline.module.css` | Reserved readout slot (S12-22). |
| `app/ui/timeline/stripLayout.ts`, `TimelineStrip.tsx` | Running rendezvous, bookends (S12-27, S12-28). |
| `model/sim/upcoming.ts` | Only if it drops a running rendezvous (S12-28). |
| `app/ui/alarms/AlarmForm.tsx`, `alarmText.ts` | Node wording (S12-24). |
| `app/ui/keymap.ts` | V, Z. |
| `app/ui/layout/TopBar.tsx`, `FullscreenButton.tsx` (new), `app/ui/useFullscreen.ts` (new) | Fullscreen (S12-29). |
| `app/ui/panels/targetDetails.test.ts` | The F-001 orbit test (S12-21). |
| `test/smoke/sidebar.mjs` (new) | The tabs and sticky titles in the browser. |
| `test/smoke/map.mjs`, `timeline` checks, `burns.mjs` | Picking, ghost menu, rendezvous bar, steady dashes (screenshot pair). |
| `docs/interface.md` | Inspector panel (tabs, sticky titles), Timeline (rendezvous bookends), Alarms wording, context menus. |
| `docs/decisions.md` | S12-1 to S12-29 logged from 528. |
| `src/app/ui/CLAUDE.md` | Mention the tabs and `stuck.ts`. |
| `planning/notes/playtest-feedback.md` | The triage table filled in from this plan. |

## Tests

- **`useView.test.ts`:** selecting a body keeps `'active'`; selecting an active ship's node switches to `'active'` and reveals Plan; `activate` switches to `'active'`; `toggleInspectorTab`; with no active ship the effective tab is `'selection'`; `selectionFlash` bumps only on a changed ref.
- **`inspectorTabs.test.ts`:** labels for ship, node ("Tern · node 2"), body, fleet, none; the active tab's label and disabled state.
- **`Inspector.test.tsx` (jsdom):** the ★ tab shows Plan, Burn and Target and nothing else; the Selection tab for the active ship has no Plan or Target and has the pointer line; for a non-active ship, a read-only Plan; V toggles; opening a tool from the Selection tab of the active ship switches tabs.
- **`stuck.test.ts`:** `stuckSide` for a header above, inside and below the pane, at each index; `scrollTargetFor` leaves room for the headers above.
- **`Section.test.tsx`:** a stuck title click opens and calls the scroll with the offset (mocked rects); an unstuck click toggles.
- **`format.test.ts`:** padded durations (`123 s` → `2 min 03 s`, `4 h 7 min` → `4 h 07 min`); band edges for distance and speed at each threshold in each unit system produce one string per value, no trimmed zeros.
- **`picking.test.ts`:** an occluded ship within the radius is picked over the body; `pickShipsAt` returns both ships of a merged label; `pickPath` finds the nearest ship's segment and returns null outside `PATH_PICK_PX`.
- **`screenDash.test.ts`:** advancing the first point keeps the dash pattern on the overlap (S12-16).
- **`thrustRibbon.test.ts`:** a 20-minute burn at system zoom gives a polyline with no backtracking (S12-17).
- **`frameOptions.test.ts`:** the target body is appended once and not duplicated.
- **`contextItems.test.ts`:** `path-time` items; node items include Delete node (refused for a running burn with the rule's text) and Stop burn for a running one; Inspect switches the tab.
- **`Popover.test.tsx`:** max height from a mocked viewport; flips when below is short.
- **`stripLayout.test.ts`:** a running rendezvous is laid out from x = 0 with no start bookend; bookends when wide; fallback glyph when narrow.
- **`alarmText.test.ts`:** "Node 2's burn start".
- **`targetDetails.test.ts`:** the once-per-orbit oscillation (S12-21).
- **Smoke (`sidebar.mjs`):** select a body with an active ship and see the ★ tab's Plan stays one click away; press V; scroll a long ship inspector and click a stuck title; open a tool from the Selection tab. **`map.mjs`:** click a ship behind the Moon; click a non-active ship's path; right-click the ghost and Add node here; right-click the map shell outside the canvas shows no browser menu (check `defaultPrevented`). **Timeline:** warp-to keeps the strip's width; the rendezvous bar stays during a rendezvous.

## Acceptance criteria

1. With any object selected, the active ship's Plan, node editor, tools and Target are one click (or V) away, and selecting things never hides them by itself.
2. In a long inspector, every section title is on screen at all times, and clicking a stuck one shows its section.
3. Watching a ship at warp, the inspector's numbers don't move sideways, and durations read with padded units.
4. The dashed planned path doesn't crawl or strobe at warp; a 20-minute burn is a clean ribbon at system zoom.
5. A ship behind or next to a planet can be selected by its marker or its path; right-clicking the ghost offers Add node here, Set alarm, Warp to and Preview; a node's menu offers Delete; no browser context menu appears anywhere in the game.
6. The ★ button selects the active ship; Frame ▾ offers the target body.
7. Plan ▾ and context menus always fit on screen; the strip never changes width during warp-to; a rendezvous bar is bookended and stays until the rendezvous ends.
8. The alarm form names the node it's for.
9. ⛶ and Z enter and leave fullscreen, and the button follows the browser's own exit.
10. `npm test`, `npm run lint`, `npm run build`, `npm run format:check` and `npm run smoke` pass; `npm run perf` and `npm run smoke:perf` show no frame-time regression from `pathScreen` and path picking (within 5% of `planning/notes/performance.md`).

## Suggested order of work

1. **Small fixes** (an afternoon): F-002, F-003, F-104, F-105, F-107, F-109, F-110, F-111, F-112, F-001's test. Each is independent.
2. **Numbers:** F-101, F-102 (format tests first; many test expectations move).
3. **Map visuals:** F-004 then F-005 (diagnose F-005 first, S12-17).
4. **Picking and menus:** F-106 (`pathScreen`, `pickPath`), F-108 (ghost menu), F-011 (`Popover` fit).
5. **Tabs:** store state, `ActiveShipPanel`, Inspector, reveal, V (F-009).
6. **Sticky titles** (F-010), after the tabs settle the section lists.
7. **Smoke, perf, docs**, the triage table in the notes, decisions log.

## Risks

- **Sticky stacking in CSS** depends on each section knowing its index and the header height; variable-height headers (badges, PREVIEW chips) could break the stack. Mitigation: a fixed header height token, with chips kept on one line.
- **Path picking cost** for 100 ships in the stress scene: a linear scan per click is fine; nothing runs per frame except filling `pathScreen`, which reuses the dash projection.
- **Tab confusion:** if players miss that the Selection tab changed, S12-4's flash and label are the answer; revisit in the next play-test.
- **Format churn:** changing durations and decimals touches many test expectations and smoke checks.

## Open questions

1. **S12-4, auto-switching:** settled by the user after the plan was written: keep S12-4 as written (selecting never switches tabs by itself). *Built so (decision 531).*
2. **F-105 fullscreen:** pulled into the sprint by the user (S12-29). *Built (decision 556).*
3. **More play-test sessions:** the session 1 template is empty. If sessions are added before the build, their items are triaged into this plan with the same rule. *None were added; the triage stands as above, and is copied with its outcomes into [notes/playtest-feedback.md](../notes/playtest-feedback.md#triage).*

## Implementation notes

One subsection per step, written as each step is built: what was built, decisions taken during the build (S12-30 onward), and deviations from the plan.

### Step 1: small fixes

Built F-002, F-003, F-104, F-105, F-107, F-109, F-110, F-111, F-112 and F-001's test, each with unit tests; smoke checks added to `shell.mjs` (no browser menu outside the map, ⛶ entering full screen and following the browser's exit) and `timeline.mjs` (the strip's width unchanged while the ⏩ readout shows).

| Item | What was built |
| ---- | -------------- |
| F-002 (S12-13) | The ★ button is enabled whenever there is an active ship: a click selects it, a second click (the ship itself selected) focuses it, as F does (`starClick` in `ui/map/flyState.ts`). With one of its nodes selected, the first click selects the ship. Switching to the ★ tab comes with the tabs in step 5. |
| F-003 (S12-22) | See S12-30. |
| F-104 (S12-18) | `frameTargetBody` (a body target, or a ship target's parent at the view time) and a `targetBody` argument to `frameOptions`; Frame ▾ marks it "◎ Moon (target)" wherever it is listed. |
| F-105 (S12-29) | `ui/useFullscreen.ts` (availability, toggle, a remembered refusal, `useFullscreen` on `fullscreenchange`), `layout/FullscreenButton.tsx`, and Z in the keymap (Panels). Esc's chain stops before opening the game menu while in full screen. |
| F-107 (S12-24) | `nodeTriggerText`: the form's choice and the alarm list read "Node 2's burn start". |
| F-109 (S12-25) | A `contextmenu` listener on the document (`layout/browserMenu.ts`, installed by `AppShell`), so the game menu, outside the shell, is covered too. Text inputs, textareas and editable text keep the browser's menu; checkboxes and other inputs don't. |
| F-110 (S12-26) | Delete node (Del) on a node's menu (map glyph, Plan row) and on a burn's strip glyph and event rows, through `deleteNode`; it selects the ship if the node was selected, like Del. Refusals: see S12-31. Stop burn was already offered for a running burn's end. |
| F-111 (S12-27) | `StripGlyph.rendezvous: { startShown }` when the bar is at least `BURN_BAR_MIN_PX` wide; the strip draws ⊂ and ⊃ in the burn bookends' style, else the single ⊂⊃. |
| F-112 (S12-28) | See S12-32. |
| F-001 (S12-21) | See S12-33. |

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S12-30 | Warp-to readout | The ⏩ readout floats just above the timeline, anchored to a slot of no width at the end of the Warp to group, instead of a reserved slot of fixed width. A fixed slot wide enough for "⏩ Burn start · node 1 · 4 h 07 min · ×10⁵" takes about 245 px, a third of the log-scaled strip at 1400 px, which shrank every strip item (the burns smoke's near burn was no longer a bar). Floating, it never changes the strip's width and costs it nothing. |
| S12-31 | Delete node refusals | Disabled for a non-active ship's node ("Fly this ship to edit its plan (A)", as the node editor) and for a running burn's node ("The burn is running: Stop burn ends it"). `deleteNode` itself stops a running burn (S11-14), so two items doing the same would be confusing; the Del key keeps that rule. |
| S12-32 | Running rendezvous | `upcomingEvents` does drop a running rendezvous, but adding it there broke the reload test: a running rendezvous's start depends on when the proximity search ran (a reload finds it from the reload's time), and the upcoming events must be identical after a reload (they also drive alarms and the next event). So `upcomingEvents` is unchanged, and a new `runningRendezvous(world, shipId)` in `model/sim/upcoming.ts` lists rendezvous with `tStart ≤ now < tEnd` for the strip only. `stripGlyphs` lays one out from x = 0 with no start bookend; its tooltip reads "ends in …". |
| S12-33 | F-001 answer | The flip is real. Two circular Earth orbits at 7000 km, the chaser 1 km behind with a 0.1 m/s radial nudge, sampled 200 times an orbit for four orbits: the range rate changes sign exactly twice an orbit (one oscillation per orbit), and closing / separating follows it. No noise, so no change to `rangeDirection`. Note: at docking distance the inertial relative speed is mostly the orbit's turning (n × 1 km ≈ 1.1 m/s), so the 5% band hides about a fifth of each orbit around the turns (the test allows under a quarter, in one stretch per turn). |

### Step 2: numbers

Built F-101 and F-102 (S12-10 to S12-12), format tests first: padded durations and countdowns, each band edge in each unit setting giving one unit and one count of decimals, and a value just under a threshold never showing the next band's first value. About 20 test files and two smoke checks (`fleets.mjs`'s alarm text, `planning.mjs`'s apoapsis) moved with the new strings.

| Item | What was built |
| ---- | -------------- |
| S12-10 | The readouts were already monospaced, tabular and right-aligned (`Rows`, the Plan and inspector lists, the strip's and top bar's dates). Only the fields were left: `QuantityField`'s input (node editor, tools) is now right-aligned. |
| S12-11 | `ui/format.ts`: see S12-34. Band thresholds (km → AU, m/s → km/s, kg → t, m → km, close m/s → plan Δv, 60 s → 1 min) are checked against the value as rounded for display (`shown()`), so `99.95 km` is `100.0 km`, `999.6 m/s` is `1.00 km/s`, `9999.6 kg` is `10.0 t`, `59.96 s` is `1 min 00 s`. |
| S12-12 | `formatCountdown` (in `foundation/math/time.ts`) and `formatDuration` pad the lower unit: `2 min 03 s`, `4 h 07 min`, `3 d 05 h`; seconds keep a decimal below a minute in durations only (`42.0 s`; a countdown stays `42 s`). See S12-36. |

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S12-34 | Fixed decimals | km always has one decimal, at any size (`412.0 km`, `6771.4 km`, `9999999.0 km`): the old whole-km band from 100 km was the F-101 jump (a periapsis going from `105 km` to `99.8 km`). A unit fixed in the settings prints the precision of the auto band below it: km/s with three decimals (`7.671 km/s`, whole m/s), t with three (`1320.500 t`, whole kg); auto t has one (`10.0 t`, no trimmed zeros). **Deviation:** AU fixed keeps 4 significant figures below 0.01 AU (`0.00004526 AU`), since three decimals would show `0.000 AU` for anything near a planet; its decade is chosen from the rounded value, so edges are clean. |
| S12-35 | Relative speed | The Target section's relative speed uses the close-range formatter (two decimals of m/s) up to 1 km/s, not only below 1 m/s, so docking speeds don't jump from `0.98 m/s` to `1 m/s` (`relativeSpeedText` in `panels/targetDetails.ts`). km/s from there; with km/s set, m/s below 1 m/s only (S10-23). Close-range speeds still change from 0.01 to 0.1 m/s at 1 km/s, where they hand over to plan Δv (decision 60); the edge is clean. |
| S12-36 | Countdowns under an hour | `formatCountdown` showed whole minutes only under an hour (`41 min`); padded, it gives `41 min 30 s`, as the plan's `2 min 03 s` example. So alarm notifications, strip tooltips, "in …" rows and a burn's duration in event labels (`4 min 10 s`) now show seconds there. `gameplay/game/actions.ts`'s own `formatHalfBurn`, which existed to add those seconds, is gone: the refusal uses `formatCountdown`. |

Docs (`docs/interface.md`'s formatting examples) are left for step 7.

### Step 3: map visuals

Diagnosed both in a headless Chrome (probing `activePath()` frame by frame) and with a float32 emulation of the ribbon's vertex shader on a Heavy Tanker's 2 km/s burn; both guesses in the triage were wrong.

| Item | Found and built |
| ---- | --------------- |
| F-004 (S12-16) | The dash phase was already anchored: a dashed piece is always a future segment, so its first point (the segment's start) doesn't move. The crawl is the dash distance itself: cumulative **screen** length (S4-11) changes whenever the camera moves, and a ship focus moves it every frame. LEO with a 0.6 km/s node, ship focus, ×1000: the distance at the planned ellipse's 16th sample changed by 10 px a frame and at its 128th by 90 px, against a 14 px period, so the far dashes strobed. Fixed with S12-37. |
| F-005 (S12-17) | Not float32: positions are origin-relative in float64 before float32, and float64 and float32 projections gave the same polyline. It is sample spacing on screen against the ribbon's width: the integrator's first steps split evenly gave steps of 10⁻⁵ to 10⁻³ px at any zoom (their directions in the shader are float32 noise), and once the burn is a few px long its 11 px ribbon's inner edge folds at every join (31 to 124 of 248 edge steps reversed from 1 × 10⁶ km out). Fixed with S12-38: no reversed edge step at any zoom in the same emulation. |

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S12-37 | Steady dashes | Replaces S12-16's mechanism. Dashes are laid out along the path's **arc length in space** (`SegmentPolyline.arc`, km from the polyline's first sample, written per vertex by `writeTrajectoryVertices`), times 2^level px per km, where the level is the whole log2 of the screen scale at the piece's geometric-mean vertex depth, kept per piece until the scale is 0.65 octave away (`dashScaleLog2`, `dashLevel`, `steadyDashDistancesInto` in `screenDash.ts`, replacing `screenLineDistances`). So the pattern is fixed to the path while the camera follows, orbits or time passes, and only re-lays at a zoom or a large change of depth, once an octave; on screen the period is 14 px within a factor of about 1.6 at the mean depth, and dashes shrink with distance as the path does. The draft path (`DraftLayer`) uses the same. |
| S12-38 | Clean burns | The ribbon's points are merged on screen before it is built: a point closer than `RIBBON_MIN_STEP_PX` = 3 px to the last kept one is dropped, the first and last always kept, never across a point behind the camera (`decimateOnScreen` in `thrustRibbon.ts`, in `TrajectoryLayer` and `DraftLayer`). Times and arcs move with the points, so `frame.paths` (ghost, picking, `burn()`) gets the same polyline. A burn shorter than 3 px on screen is a two-point piece. |

**Deviations:** S12-16's "phase from the start-time sample" was already true and did not fix the strobe (S12-37 replaces it). S12-17's node sample is not kept specially: with 3 px chords the node glyph is within a sagitta (a fraction of a px) of the ribbon, and the burns smoke's glyph-on-burn check (< 1 px) passes. The test of S12-17 uses an 18-minute burn (2.4 km/s). `docs/architecture.md`'s and decision 124's "dashed in screen space" are left for step 7; `docs/guides/render.md` is updated.

### Step 4: picking and menus

Built F-106 (S12-14, S12-15), F-108 (S12-19) and F-011 (S12-23), with unit tests (`picking`, `pathScreen`, `contextItems`, `menuFit`, `Popover`) and four checks in `map.mjs` (section 9): a ship behind the Moon's disc picked by its marker (through the chooser when Heron, in the same orbit, is under the click too), a click on Tern's path selecting Tern, and right-clicking the ghost then Add node here. Debug probes `pathScreen(id)` and `pickAt(x, y)`.

| Item | What was built |
| ---- | -------------- |
| F-106 (S12-14) | `pick` takes a drawn ship marker within the radius even when it is dimmed behind a nearer disc. `pickShipsAt` (S12-39) lists the ships under a click; a left click on a ship with more than one there opens the chooser, a new `ContextTarget` `{ kind: 'ships', ids }` with "Select ★ Kestrel", "Select Tern", …. |
| F-106 (S12-15) | `render/pathScreen.ts` (S12-40) and `pickPath` in `picking.ts`. Hovering a path away from the ghost hovers its ship (its trajectory highlights, pointer cursor); a click selects it. The active ship's coasting path keeps the ghost: a click there adds a node, as before; its last revolution, rest of orbit and burns, and any path in a preview, select it. |
| F-108 (S12-19) | The `contextmenu` handler checks `frame.ghost` first (within `PATH_PICK_PX`, not in a preview) and opens `{ kind: 'path-time', shipId, t }`: Add node here (N; selects the node), Set alarm at this time ▸, Warp to this time, Preview this time. See S12-42. |
| F-011 (S12-23) | `ui/layout/menuFit.ts`: `fitMenu` (below, or above when it doesn't fit below and above has more room; max height the room on that side less 8 px) and `clipBounds`. `Popover` and `ContextMenu` use it and scroll inside (`overflow-y: auto`). See S12-43. |

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S12-39 | The chooser | Only drawn markers count as "under the click" (dimmed ones included). A ship merged into its parent (within 6 px of its centre, no marker) is still picked by its part of the merged label (S5b-16), not counted at the parent's marker, so a click on Earth at system zoom still selects Earth. The merged label's "+N" part, which picked nothing before, is now a pick target (`PlacedLabel.ships`) that opens the chooser with every ship of the label. A right-click on a ship opens the nearest one's menu, as before, not the chooser. |
| S12-40 | `pathScreen` | **Deviation from the plan's interface.** Since S12-37 only dashed, burn and the active ship's pieces are projected each frame, so filling `pathScreen` from that projection would miss most solid paths, and projecting every piece every frame cost about +1.6 ms of `layer:trajectories` in the stress scene. So the layer records each drawn piece by reference (its own float32 scene vertices, no copy; main, last revolution, rest of orbit and elapsed pieces), and `projectPathScreen` projects them into the plan's `shipIds`/`start`/`count`/`xy` layout only when the frame's first pick needs it (a hover or click away from everything else). A frame without a pick pays nothing; buffers are grown, never shrunk; pieces are joined by a NaN point. `smoke:perf` (SwiftShader, 100 ships): `layer:trajectories` median 6.3–7.6 ms against 5.9–7.4 ms before, within run-to-run noise. |
| S12-41 | Path order | A path loses to everything else under the pointer: nodes, ship markers, discs, labels, body markers, approach markers, then the ghost. A path in front of a planet's disc picks the planet (paths don't know occlusion). A right-click on a path away from the ghost opens that ship's menu (an addition, consistent with the click). |
| S12-42 | Ghost menu | Set alarm at this time ▸ makes a **global time alarm** (time triggers are global only, decision 195): At this time, 1 min, 10 min, 1 h before (a lead reaching back past now is disabled), and Custom… opening the alarm form with that trigger. Warp to this time uses the strip's `warpToTime` and its refusal; Preview this time starts a kept preview. Add node here is refused off the active ship ("Fly this ship to edit its plan (A)"), which the ghost never offers anyway. |
| S12-43 | Menu bounds | A `Popover` fits the viewport **narrowed by every ancestor that clips its overflow**: its panel is absolutely positioned, so the inspector's scroll area, not the window, is what cut Plan ▾ off. `ContextMenu` (fixed) fits the window, flipping above the pointer; it re-fits when a submenu opens. Plan ▾ already grouped its tools under headings (`TOOL_GROUPS`, S7-21), so it is unchanged. |

**Deviations:** S12-40 (lazy projection instead of filling `pathScreen` from the dash projection). Plan ▾'s grouping was already built. The smoke checks went in `map.mjs` as planned, using the sandbox ships and a spawned low lunar ship. `docs/` (interface.md's context menus and picking, decisions log) are left for step 7.


### Step 5: tabs

Built F-009 (S12-1 to S12-6, and the ★ tab half of S12-13), with unit tests (`useView`, `inspectorTabs`, `Inspector`, `contextItems`, `FlyButton`) and `test/smoke/sidebar.mjs` (registered in `run.mjs`).

| Item | What was built |
| ---- | -------------- |
| Store (S12-1, S12-4) | `useView`: `inspectorTab` (starts, and resets on a load or new game, at `'active'`), `selectionFlash`, `setInspectorTab` (refuses `'active'` with no active ship), `toggleInspectorTab`, `revealActive`, and `effectiveInspectorTab(view, world)`. `select` and `focusOn` bump the flash on a change of object and reveal for the active ship's node; `activate` switches to ★, so Fly, A, the cycling keys and a notification's Fly all do; `openTool` and `requestAddNodeMenu` for the active ship call `revealActive`. |
| Tabs (S12-1, S12-5) | `layout/InspectorTabs.tsx` (ARIA tabs, arrows, "No active ship" disabled, the flash), `layout/Inspector.tsx` (one tab panel), pure `panels/inspectorTabs.ts` (`selectionName`, `tabLabels`, `shownTab`, `selectionIsActiveShip`). V in the keymap (Panels, `active-ship`), listed in the shortcuts sheet from the keymap. |
| ★ tab (S12-2) | `panels/ActiveShipPanel.tsx`: "★ Kestrel", design · status · Δv, Focus; then `PlanSection`, Burn and `TargetSection` with their section IDs. See S12-45. |
| Selection tab (S12-3) | `ShipInspector`'s `omitActiveSections`, set by the Inspector for the active ship or its node: no Plan or Target, and the line "Plan and Target are on the ★ tab" as a link button. |
| Switching (S12-4, S12-13) | **Inspect** in a ship's and a body's menu (after Focus) and first in a fleet's; a double-click in the System tree and the Fleets list's ship rows; both show the Selection tab. The toolbar's ★ shows the ★ tab on either click. |

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S12-44 | Reveal | `revealActive` opens the Plan section through its stored setting (`setSectionOpen('ship.plan', true)`) and switches the tab, instead of a key passed to `Section`'s `reveal`: a section in the other tab isn't mounted, and a reveal key seen at mount would reopen Plan at every tab switch after the player closed it. `activeReveal: { reason, seq }` stays in the store and re-runs the expanded node's scroll into view. A non-active ship's read-only Plan keeps its own reveal for its selected node. **Deviation:** `activeReveal` and `PLAN_SECTION_ID` are additions to the plan's interface. |
| S12-45 | Burn section | The ★ tab's Burn is a section of its own (`ship.burn`, open by default) holding the running burn's `BurnSection` (without its sub-heading), hidden while that burn's node is selected, since the node editor inline in Plan shows the same burn. The header's Δv is the ship's Δv now (as Details), not "Δv left after plan", which Plan shows. |
| S12-46 | V and Inspect | V does nothing without an active ship; with the right sidebar hidden, V shows it (on the tab it had) rather than toggling unseen. Inspect also shows a hidden right sidebar. |
| S12-47 | Flash | The Selection tab's label fades from the accent once (1.2 s, CSS, re-keyed per change), for any change to a different object, a clear included; reselecting the same object doesn't flash. N still selects the active ship as before (S10-25), which flashes the label; harmless, so unchanged. |

**Deviations:** S12-44's store additions. Smoke: the tab-name checks of `shell.mjs` and `usability.mjs` (1) look in the left sidebar only, since the inspector's tabs are tabs too; `usability.mjs` (14, 16), `planning.mjs` (3) and `rendezvous.mjs` (6) read Orbit, Details or Stack of the active ship, so they switch to the Selection tab first.

### Step 6: sticky titles

Built F-010 (S12-7, S12-8), with unit tests (`stuck.test.ts`; `Section.test.tsx`: numbering, renumbering, stuck clicks at the top and bottom with mocked rects, an unstuck toggle) and `sidebar.mjs` sections 7 to 9 (Tern's inspector, all open: every title on screen and uncovered at 0, 50 and 100 % scroll; stacked at the top; a click on the stuck, closed Orbit opening and showing it; a click on Details stuck at the bottom scrolling down to it; an unstuck click toggling), screenshots `sidebar-3-sticky-top.png` and `sidebar-4-sticky-click.png`.

| Item | What was built |
| ---- | -------------- |
| Sticky (S12-7) | `Section`'s header is `position: sticky`, `top: index × --section-header-height`, `bottom: (count − 1 − index) × …`, opaque, one line, 28 px (the new theme token). Works in both tabs and in the ship, body and fleet inspectors. |
| Click (S12-8) | Pure `layout/stuck.ts`: `stuckSide(header, pane, index, n, headerH)` and `scrollTargetFor(scrollTop, anchorTop, paneTop, index, headerH)`. A stuck click opens the section and, in a layout effect once it is open, scrolls the pane (`scrollTo`, instant) so the header sits in its own place under the headers above. |

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S12-48 | Numbering | The sections are numbered from the DOM, not by each tab: `useStickySections` (on the `Inspector`'s pane, `data-sticky-pane`) sets `--section-index` / `--section-count` and matching data attributes on every `section[data-section-id]`, renumbering from a `MutationObserver`, since Stack, Burn and Alarms come and go from the children's own renders. |
| S12-49 | Sticky range | A sticky header only sticks inside its parent box, so `Section`'s `<section>` is `display: contents` (its border and gap move to the header and a zero-height anchor before it) and every `Section` must be a direct child of its inspector's root element, as all are. The anchor marks the header's unstuck place, the scroll target. |
| S12-50 | Flush stack | Sticky offsets count from inside the pane's padding, so the inspector's vertical padding moved to its heading and tab panel: stuck titles sit flush with the pane's edges, with no strip of content above them. `stuckSide` reads the pane less its padding. |
| S12-51 | One line | The title, the PREVIEW chip (truncated with an ellipsis) and the badge don't wrap; the header actions (Plan ▾) keep normal wrapping so the menu inside them isn't widened, and a header with focus (an open Plan ▾) is raised over the headers stacked after it. |

**Deviations:** S12-48 (DOM numbering instead of variables set by each tab); the plan's "`scrollIntoView` with the computed offset" is a `scrollTo` of the pane. The run-app skill's description of `sidebar.mjs` is updated.

### Step 7: smoke, perf, docs, close

**Checks:** `npm test` (180 files, 1593 tests), `npm run lint`, `npm run build`, `npm run format:check` and `npm run smoke` (14 files, 303 checks, SwiftShader, 273 s) pass. `npm run perf` and `npm run smoke:perf` were run beside the commit before the sprint (`908bead`) on the same machine, which is about 30 % slower than sprint 11's: `advanceWorld` 2.55 / 5.6–5.9 / 22 ms against 2.54–2.58 / 6.0–6.1 / 22 before; Hohmann previews 16 ms against 16–17; the browser frame 15.1–15.4 / 26.7–27.5 ms (median / p95) against 16.3 / 28.3, `layer:trajectories` 5.7–5.9 against 6.0 median. No regression (criterion 10); recorded in [notes/performance.md](../notes/performance.md#sprint-12-step-7). SwiftShader frame times are only indicative.

**Acceptance criteria:**

| # | Covered by |
| - | ---------- |
| 1 | `sidebar.mjs` (the Moon selected keeps the ★ tab's Plan and Target; V; the Selection tab's line back to ★; N and the ★ button), `useView`, `Inspector` and `inspectorTabs` tests. |
| 2 | `sidebar.mjs` 7–9 (every title on screen at 0, 50 and 100 % scroll; stuck clicks at the top and bottom), `stuck` and `Section` tests. |
| 3 | `format.test.ts` (every band edge in every unit setting, padded durations); readouts tabular since S10-26. Not checked in the browser while warping. |
| 4 | `screenDash.test.ts` (the pattern fixed while the camera moves), `thrustRibbon.test.ts` (no reversed edge step for an 18-minute burn at system zoom); the burns smoke's ribbon checks. The plan's screenshot pair of steady dashes was not added: the strobe is easiest judged by eye at warp. |
| 5 | `map.mjs` 9 (a ship behind the Moon by its marker and the chooser, Tern's path, the ghost's Add node here), `shell.mjs` (no browser menu outside the map), `picking`, `pathScreen` and `contextItems` tests (the ghost's other items, Delete node and its refusals). |
| 6 | `FlyButton` test and `sidebar.mjs` (★ selects, shows the ★ tab); `frameOptions.test.ts` (the target body once). |
| 7 | `menuFit` and `Popover` tests; `timeline.mjs` 3 (the strip's width unchanged during warp-to); `stripLayout` tests (bookends, fallback, a running rendezvous from now) and `dockFlow.test.ts` (`runningRendezvous`). No browser check of a bar during a real rendezvous. |
| 8 | `alarmText` tests ("Node 2's burn start"). |
| 9 | `shell.mjs` (⛶ entering full screen and following the browser's exit). Z shares the toggle; F11 and a real exit are to be tried by hand. |
| 10 | As above. |

**Docs:** `docs/interface.md` (top bar ⛶, the right sidebar's tabs, sticky titles, Frame ▾'s target, dashes, a new "Picking and context menus" part of the map section, the ★ button, the ghost menu, the floating warp-to readout, rendezvous bookends and the running rendezvous, the node alarm wording, fixed decimals and padded durations, V and Z); `docs/architecture.md` (picking with ships beating bodies, `pickPath` and `pathScreen`; dashes by arc length in space at a stepped scale; ribbon decimation; the view store's tab); `docs/decisions.md` (528–578, with "Revised by" notes on 110, 124, 361, 406 and 431); `docs/guides/ui.md`, `store.md` and `render.md`; `planning/notes/playtest-feedback.md` (the triage table with outcomes; the F-001 follow-up and the sidebar leanings resolved); `planning/notes/performance.md`; `milestone-1-build-log.md` (also the missing sprint 11 entry), `milestones.md`, `milestone-1-sprints.md` (a Sprint 12 section); the root `CLAUDE.md`'s status.

**Left for a hand check:** the dashes at warp and a long burn's ribbon by eye on a GPU, 60 fps on a GPU, the strip during a real rendezvous, and full screen with F11.

