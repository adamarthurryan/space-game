# Play-test feedback (sprint 12)

A working file for collecting play-test notes before sprint 12 is planned. Capture fast while playing, triage afterwards. Each session gets its own section at the bottom; items keep their ID for good, so the sprint plan and commits can refer to them (`F-012`).

## How to run a session

1. Pick one or two **scripts** below (or play freely and say so). Note the build (`git rev-parse --short HEAD`) and the scenario.
2. Play for 20–40 minutes. Whenever something snags, write **one line** in the capture format. Don't stop to fix or design it.
3. At the end, spend five minutes on the **reflection prompts**, then add a screenshot or two of anything visual (put them in `planning/notes/playtest/` and link them).
4. Triage later, in one sitting, across all sessions (see [Triage](#triage)).

### Capture format

One line per item, written while playing:

```
- F-### [area] what happened → what I expected (or: why it bothered me)
```

Optional trailing tags, only if obvious at the time: `!` (it hurt: lost work, wrong result, had to restart), `?` (not sure it's a problem), `+` (something that worked well; keep it).

Areas: `map`, `camera`, `labels`, `timeline`, `clock`, `sidebar-left`, `inspector`, `plan`, `node-editor`, `burns`, `tools`, `porkchop`, `target`, `rendezvous`, `fleets`, `alarms`, `filters`, `saves`, `menu`, `keys`, `units`, `perf`, `text` (wording, tooltips), `other`.

Examples:

```
- F-901 [inspector] Opening a tool scrolls the Orbit section out of view → keep the section I was reading in place
- F-902 [timeline] Right-click "Warp to this time" lands a few seconds early on ×10⁷ ?
- F-903 [keys] N while hovering the target's orbit adds a node to the active ship's path, not where the ghost was !
- F-904 [porkchop] Hohmann windows list under the plot is great for a quick read +
```

### Scripts

Each covers a slice of the game. Do them in the default real-system sandbox unless noted.

| #   | Script                       | Steps |
| --- | ---------------------------- | ----- |
| S1  | First five minutes           | New game. Without the docs, find a ship, fly it, read its orbit, add a node, warp to it. Note every moment of "where is…?" |
| S2  | Lunar flight by hand         | LEO → trans-lunar injection → lunar orbit insertion using only the node editor and gizmo, and watch the finite burns fly (bars on the strip, thrust segments on the map). Then redo it with the planning tools. |
| S3  | Mars by porkchop             | Target Mars, open the porkchop, pick a cell other than the cheapest, apply, warp through departure, mid-course, capture. |
| S4  | Rendezvous and dock          | Near-target spawn; intercept, fine-tune closest approach, match velocity, arm Dock on rendezvous, warp. Undock and leave. |
| S5  | Fleet juggling               | Five or more ships in two fleets on different missions; use `[ ] { } I`, alarms, Show on timeline and filters to keep all of them moving without missing an event. |
| S6  | Save, quit, resume           | Save mid-transfer, reload, export, import, check that nothing changed. Use the autosave. |
| S7  | Busy system                  | Stress scene at ×10⁷; pan, zoom, select through the clutter; check labels and the frame rate. |
| S8  | Sidebar tour                 | Select one of each: ship (active, inactive, docked), body, fleet, node. For each, read the whole inspector top to bottom and note what you looked for and where you found it (or didn't). |

### Reflection prompts

Answer the ones that apply, a line or two each, at the end of the session:

- What did I do most often, and how many clicks or keys did it take?
- Where did I look for something and find it elsewhere (or not at all)?
- What did I have to remember or work out in my head that the screen could have told me?
- Which numbers did I read, and were they where my eye already was?
- Was I ever unsure what the game was doing (warp, preview, which ship was active, which node was selected)?
- What did I avoid doing because it was fiddly?
- In the sidebars: which sections did I open, which did I never open, and which did I close because they were in the way?
- What surprised me in a good way?

## Triage

Done once the sessions are in, before the sprint is planned. Every captured item gets a row; nothing is dropped silently.

Triaged for [sprint 12](../archive/sprint-12.md#triage) (sessions 0 of 2026-12-01) and built in it; the notes say what was done (S12-n are the sprint's decisions).

| ID    | Area      | Kind     | Sev | Size | Decision  | Note |
| ----- | --------- | -------- | --- | ---- | --------- | ---- |
| F-001 | target    | bug      | 2   | S    | 12 (done) | The speed-relative band (`rangeDirection()`) committed before the sprint; the sprint's test showed the remaining flip is the real once-per-orbit range oscillation, not noise (S12-33). |
| F-002 | map       | friction | 3   | S    | 12 (done) | The toolbar's ★ selects the active ship and shows the ★ tab; a second click focuses it (S12-13). |
| F-003 | timeline  | bug      | 3   | S    | 12 (done) | The ⏩ warp-to readout floats above the timeline, so the strip never resizes (S12-30). |
| F-004 | map       | bug      | 3   | M    | 12 (done) | The crawl was screen-length dash distances changing as the camera moved; dashes are now laid out along the path in space (S12-37). |
| F-005 | burns     | polish   | 3   | M    | 12 (done) | Sub-pixel integrator steps folded the ribbon; it is decimated on screen to 3 px steps (S12-38). |
| F-006 | timeline  | idea     | 4   | M    | later     | Log/linear switch on the strip. Not chosen for sprint 12. |
| F-007 | timeline  | friction | 3   | S    | no        | The user kept S6-30: a click on the strip during a preview moves the kept preview there (S12-20). |
| F-008 | map       | friction | 3   | S    | dup F-002 |      |
| F-009 | inspector | layout   | 2   | M    | 12 (done) | The right sidebar's ★ and Selection tabs, V, Inspect (S12-1 to S12-6). |
| F-010 | inspector | layout   | 2   | M    | 12 (done) | Sticky section titles; a click on a stuck one shows its section (S12-7, S12-8). |
| F-011 | plan      | bug      | 2   | S    | 12 (done) | Popovers and context menus fit the viewport (and the inspector's scroll area), flip and scroll (S12-23, S12-43). |
| F-012 | render    | idea     | 4   | M    | later     | Generic lumpy ovoids for small bodies; milestone 2 (minor bodies) is the natural home. |
| F-101 | inspector | polish   | 2   | S    | 12 (done) | Fixed decimals per unit, bands chosen from the rounded value (S12-11, S12-34). |
| F-102 | inspector | polish   | 3   | S    | 12 (done) | Padded durations and countdowns: `2 min 03 s`, `4 h 07 min` (S12-12, S12-36). |
| F-103 | porkchop  | idea     | 3   | M    | later     | Zoom inset. Not chosen for sprint 12. |
| F-104 | map       | friction | 3   | S    | 12 (done) | Frame ▾ lists the target body, "◎ Moon (target)" (S12-18). |
| F-105 | ui        | idea     | 4   | S    | 12 (done) | Pulled in by the user: ⛶ and Z (S12-29). |
| F-106 | map       | friction | 2   | M    | 12 (done) | Ships beat bodies, a chooser for several ships, and a click on a path selects its ship (S12-14, S12-15). Markers drawn in front of planets were not chosen. |
| F-107 | alarms    | clarity  | 3   | S    | 12 (done) | "Node 2's burn start" (S12-24). |
| F-108 | map       | friction | 3   | S    | 12 (done) | The ghost's menu: Add node here, Set alarm at this time ▸, Warp to this time, Preview this time (S12-19, S12-42). |
| F-109 | ui        | friction | 3   | S    | 12 (done) | No browser context menu anywhere but text fields (S12-25). |
| F-110 | map       | friction | 3   | S    | 12 (done) | Delete node on a node's menus (S12-26, S12-31). |
| F-111 | timeline  | polish   | 4   | S    | 12 (done) | ⊂ ⊃ bookends on the rendezvous bar (S12-27). |
| F-112 | timeline  | bug      | 2   | S    | 12 (done) | A running rendezvous stays on the strip until it ends (S12-28, S12-32). |

- **Kind:** `bug` (does the wrong thing), `friction` (works, but costs effort), `clarity` (works, but hard to read or understand), `layout` (sidebar or panel structure), `polish` (looks or feels off), `idea` (a new feature).
- **Sev:** 1 hurts play (lost work, wrong result), 2 slows every session, 3 noticeable, 4 cosmetic.
- **Size:** S under an hour, M a few hours, L a day or more.
- **Decision:** `12` (in the sprint), `layout` (absorbed by the sidebar restructure), `later` (named sprint or milestone), `no` (with a reason), `dup F-###`.

Rule of thumb for sprint 12: kinds `bug`, `friction`, `clarity` and `polish` at size S or M go in; `layout` items feed the sidebar design; `idea` and size L items go to `later` unless they are severity 1.

### Prompt for Claude to triage

> Read `planning/notes/playtest-feedback.md`. For every captured item not yet in the triage table, add a row with kind, severity, size and a proposed decision, using the rules in the Triage section. Check the code for each item marked `!` or `bug` and note the likely cause in one line. Group duplicates. Then list the `layout` items as an inventory of sidebar problems, and the items you are least sure about as questions for me.

## Sidebar design: early leanings

Settled in conversation while capturing, before the sidebar design step; to become sprint 12 decisions.

**Resolved by sprint 12:** the user chose **tabs in the right sidebar** over the split sidebar below (S12-1 to S12-6): a ★ tab for the active ship's Plan, Burn and Target and a Selection tab for the selection's inspector, with selecting never switching tabs by itself. Sticky titles were built as leaned (S12-7, S12-8).

- **F-009 → split right sidebar (leaning).** A fixed **active-ship panel** (Plan, nodes, tools) that stays whatever is selected, with the **selection's inspector** separate from it (below it, or in the left sidebar). Open, for the comprehensive sidebar review: where the selection inspector goes, how the space is shared, and what the active-ship panel shows when the selection *is* the active ship.
- **F-010 → sticky section titles.** A section title that would scroll out of the sidebar sticks to its top or bottom edge. Clicking a stuck title **opens the section and scrolls so the whole section is on screen** (or as much of it as fits, from its title down).

## Sessions

<!-- Copy this block for each session. -->

### Session 1 — YYYY-MM-DD

- **Build:** `abc1234`
- **Scenario / scripts:** S1, S8
- **Length:** 30 min

**Captured:**

- F-### [area] …

**Reflection:**

- …

**Screenshots:**

- …

### Session 0 — 2026-12-01 (early notes)

- **Build:** `8946f30`
- **Scenario / scripts:** free play
- **Length:** —

**Captured:**

- F-001 [target] With low relative radial velocity, the Target section's speed flips between "closing" and "separating" → a steady reading. Happens in a circular orbit about a body target, flickering almost frame by frame. A first fix (a ±1 m/s dead band, `8605028`) is in; see the review note below.
- F-002 [map] Clicking the active ship's label at the top of the map does nothing → it should select that ship
- F-003 [timeline] While warping, a label appears to the left of the timeline, so the strip resizes and flickers → put the label below the strip, or drop it
- F-004 [map] The dashed line on orbits sometimes flickers and strobes as time advances → a steady dash pattern
- F-005 [burns] A burn's thrust segment looks bad at wider zoom: a big squiggle on the trajectory line → a clean arc (or just the thicker, brighter stroke) at any zoom
- F-006 [timeline] Add a switch between a log and a linear time scale on the strip (small feature)
- F-007 [timeline] Clicking an empty part of the strip during a preview does nothing → it should end the preview (small feature)
- F-008 [map] Clicking the active ship's label or button above the map should select that ship (small feature; dup F-002)
- F-009 [inspector] layout: the active ship's controls (Plan, nodes, tools…) go away when something else is selected → keep them available in the sidebar whatever is selected
- F-010 [inspector] layout: accordion section titles scroll out of view → make the titles sticky, so a section's title and ▸/▾ stick to the top or bottom of the sidebar instead of leaving it, and every section can always be found and opened
- F-011 [plan] The Plan ▾ menu is large and sometimes doesn't fit on the screen → it should always fit (and scroll, flip upwards or split into submenus if it must)
- F-012 [3d] small bodies like eg deimos look funny rendered as spheres with textures. Is there another way placeholder way to represent these without needing models for each one? Perhaps a generic small body model? Or some sort of generic ovoid shape? 

### Session 0 — 2026-12-01 (early notes)

- **Build:** `8946f30`
- **Scenario / scripts:** earth to moon transfer and docking with ship in elliptical orbit w very low periapsis
- **Length:** —

**Captured:**

- F-101 [inspector] numbers eg periapsis altitude etc. change position distractingly when they go from whole numbers to decimal numbers - the number of decimal places should be fixed
- F-102 [inspector] numbers in hour/minute/second displays should have a fixed number of digits - ie. 2 min 03 sec or 4 h 07 min
- F-103 [plan] it's hard to precisely select a point in the porkshop planner. Perhaps  an inset showing a zoom of the currently selected area? 
- F-104 [map] a target body should be selectable from the frame menu - eg. if the moon is targeted by the active ship, moon should be an option in the frame menu
- F-105 [ui] there should be a fullscreen button and hotkey
- F-106 [map] it is hard to select a ship near to or behind a planet. 
- F-107 [alarm] setting an alarm for a node is unclear - the alarm text reads "this node" - what does that mean?
- F-108 [map] right clicking the ghost on an orbit should bring up menu to create node, create alarm, or warp to
- F-109 [ui] right clicking anywhere in the game window should be captured (ie. not bring up browser context menu)
- F-110 [map] right click menu for a node should include delete
- F-111 [timeline] rendevous indication bar should be bookended by the rendezvous start/stop glyphs
- F-112 [timeline] the rendevous indication bar disappears during a rendezvous


**Review of F-001's fix (`src/ui/panels/targetDetails.ts`):** the absolute 1 m/s band hides closing/separating for the whole final approach (rendezvous is under 2 m/s, S9), when it matters most. Prefer a band relative to the speed, e.g. hide only when `|rangeRate| < max(1 mm/s, 5% of relSpeed)` (motion mostly sideways), plus a unit test at docking speeds. Also: confirm whether the flip is numerical noise or a real oscillation sampled at high warp (near-identical orbits do oscillate in range once per orbit); a dead band only fixes the first. The file also needs `npm run format`.

**F-001 follow-up:** the speed-relative band was agreed and is drafted in the working tree (uncommitted): `rangeDirection()` in `targetDetails.ts` with tests, all checks passing. To be kept as a sprint 12 item or reverted. **Resolved by sprint 12:** kept (committed `82e4b7f`), and the flip at high warp was confirmed to be the real once-per-orbit oscillation, not noise (S12-21, S12-33), so no further change.

**F-103 further details:**
 - an inset that shows a zoomed in view of the area around the selected point
 - the inset can be rendered over top of the porkchop plot, near the corner opposite the selected point
 - user can mouse over the inset to preview fine-tuned selection
 - user can click in the inset to fine-tune select

**F-106 options:** 
 - render ship glyphs/markers in front of planets if the ship/glyph marker would otherwise be rendered if not obscured by the planet
 - allow clicking ship glyph / marker through planet (ie. ships are higher selection priority than ships)
 - allow selection of ship by clicking trajectory
