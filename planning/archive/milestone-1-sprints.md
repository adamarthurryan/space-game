# Milestone 1 — Orbital sandbox: sprints

This breaks [milestone 1](../milestones.md#1-orbital-sandbox) into sprints. Each sprint ends with something that can be demonstrated in the browser or proven by tests, and each builds on the one before. Sprints are units of scope, not fixed lengths of time. Module paths refer to the source layout in [architecture.md](../../docs/architecture.md).

## Scope boundaries

**In milestone 1:** the real solar system on rails, patched-conic coasting, maneuver nodes flown as finite burns, the planning tools (correcting their burns for finite thrust) and porkchop planner, fleets and the active ship, the timeline with preview scrubbing, alarms, targets, rendezvous with a target and intentional docking (decision 338; target-only rendezvous, decision 409), and saves. Sprint 11 added finite burns for nodes (decisions 183b, 443). Milestone 1 closed with sprint 11; the review is [notes/milestone-1-review.md](../notes/milestone-1-review.md).

**Not in milestone 1** (deferred to the milestone that owns it):

| Deferred                                                                  | Why                                                                                           | Milestone |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | --------- |
| Thrust arcs, low-thrust tools, a propellant budget per engine, steering modes for burns | Thrust segments and finite nodes arrived in sprint 11 (decisions 183b, 443), steered fixed in inertial space; arcs need electric engines, the job worker and a level of detail for spirals. | 3         |
| Crew dose, radiation layer, porkchop dose overlay                         | Radiation environment arrives with discovery.                                                 | 2         |
| True/known world split, orbit uncertainty bands                           | Every body is fully known in the sandbox.                                                     | 2         |
| Ship designer, construction                                               | Sandbox ships come from preset designs.                                                       | 2         |
| Cargo transfer, mining, economy                                           | Docking forms a stack, but nothing is exchanged.                                              | 3         |
| Fictional system generator                                                | The real solar system only.                                                                   | 2         |

## Sprint 0 — Foundations

**Goal:** an empty but correctly structured project.

- Vite + TypeScript + React + R3F + zustand. Vitest. ESLint with import rules enforcing the layer dependency rule (no React or Three.js below `store/`).
- `math/`: `vec3.ts` (float64), `units.ts`, `roots.ts` (bisection, Brent), `rng.ts` (`sfc32` with `fork`), `pqueue.ts`.
- Empty app shell: the layout from [interface.md](../../docs/interface.md#screen-layout) as placeholder panels (top bar, left sidebar, map, inspector, timeline).

**Done when:** `npm test` and `npm run lint` pass, a deliberate bad import fails lint, and the shell renders an empty 3D canvas.

## Sprint 1 — Orbital math and the real solar system (headless)

**Goal:** correct positions of every major body at any time, tested without rendering.

- `orbital/`: `elements.ts` (elements ↔ state vectors), `kepler.ts` (universal-variable propagation: elliptic, parabolic, hyperbolic), `propagate.ts`, `frames.ts` (body-to-body frame transforms), `soi.ts` (Laplace SOI radius).
- `sim/body.ts`: the body tree, position at `t` summed up the tree, the major/minor mass threshold.
- `gen/realSystem.ts`: the JPL approximate-positions table for the planets, mean elements for major moons. (A sample of asteroids as minor bodies can wait until sprint 8, when they become rendezvous targets.)

**Done when:** tests pass for Kepler textbook cases, state ↔ elements round trips, hyperbolic propagation, and planet positions at a reference epoch against JPL Horizons values within the table's stated accuracy.

## Sprint 2 — The map

**Goal:** watch the solar system move.

- `render/`: `Scene.tsx`, `BodyMesh.tsx`, `OrbitLine.tsx`. Camera-relative rendering (float64 subtraction, then float32). Bodies at true size when close, with a minimum screen size and labels when far. Orbit lines faded by distance; moon orbits hidden at system zoom.
- `render/camera/`: orbit controls around a focus object, logarithmic zoom, animated refocus, snapping to the ecliptic or the selected body's plane.
- A simple clock: pause, warp steps ×1 … ×10⁷, date readout. (It becomes `sim/clock.ts` with the event queue in sprint 3.)
- The System tab (body tree), click to select, double-click to focus. A minimal body inspector (physical data, elements, SOI radius).
- `render/picking.ts`: screen-space picking of bodies and labels. `render/overlays/`: the label overlay, decluttered by priority. Both follow the rendering conventions in [architecture.md](../../docs/architecture.md#units-precision-and-rendering-scale).
- **R3F review** (decision 53): at the end of the sprint, check how much of `render/` uses JSX for more than which objects exist. If it is mostly refs and imperative code, plan the switch to plain three.js for sprint 3.
  - **Outcome:** `render/` was mostly imperative, and the switch to plain three.js is decided for the start of sprint 3 (decision 90; the review is in [sprint-2.md](sprint-2.md#r3f-review)).

**Done when:** you can zoom from low Earth orbit to the whole system in a few scroll steps without jitter, focus Jupiter's moons, snap to a plane, and warp a year in a few seconds.

## Sprint 3 — Ships and trajectories

**Goal:** ships on patched-conic trajectories.

- **First: replace React Three Fiber with plain three.js** (decision 90), before trajectories add a second imperative line layer. Nothing outside `render/` changes, and the sprint 2 tests and smoke checks are the safety net.
  - `render/MapRenderer.ts`: a class that owns the `WebGLRenderer` (logarithmic depth), the scene and camera, a `ResizeObserver` (canvas size and device pixel ratio), and the `requestAnimationFrame` loop. It runs the frame stages in the order of `STAGE` (clock, body positions, camera, projection, layers, labels), sharing the `MapFrame`, and disposes everything in `dispose()`.
  - `render/layers/`: the bodies, orbit lines and markers as classes with `constructor(scene, frame, system)`, `update(frame, view)` and `dispose()`. The bodies layer rebuilds its meshes when the body system changes.
  - `render/Scene.tsx` stays a React component: it creates the renderer in an effect, disposes it on unmount, and renders the DOM label overlay. The camera rig's and `useMapPointer`'s listeners move into the renderer (or stay as hooks on its canvas element).
  - The pure modules (`camera/controller.ts`, `camera/framing.ts`, `projection.ts`, `picking.ts`, `precision.ts`, `overlays/declutter.ts`, `overlays/labelLayout.ts`, `orbitFade.ts`, `bodyStyle.ts`, `markerMaterial.ts`, `orbitLineObject.ts`) and their tests carry over unchanged.
  - Remove `@react-three/fiber` from the dependencies, and lift the three.js pin (decision 48), which existed only because R3F 9.8 uses the deprecated `THREE.Clock`.
- `sim/`: `events.ts` (priority queue of sim events, with handler registration), `ship.ts`, `trajectory.ts`, and the sprint 2 `clock.ts` and `world.ts` extended with next-event clamping and ships. World state is plain data (see [architecture.md](../../docs/architecture.md#technical-constraints)). `Segment` is `ConicSegment` only, storing its starting state vector, with a `kind` discriminant and exhaustive switches.
- Coasting propagation: find the earliest of SOI exit, SOI entry into a major child, impact, or horizon; transform to the new frame; stop at the segment cap.
- `store/useWorld.ts` (from sprint 2: the world object and its version counter); `game/actions.ts` as the entry point for player actions, with the clock controls moved behind it.
- **Minimal content:** `content/types.ts`, `resources.ts`, `registry.ts`, and `modules/backbones.ts`, `engines.ts` and `tanks.ts` only, with a few chemical entries. The content test (ID uniqueness, cross-references, sanity). Ship mass, propellant and Δv (rocket equation) derived from them. A handful of preset designs.
- A sandbox scenario: a few ships in Earth and lunar orbits, and a "spawn ship" debug action (design, parent body, orbit).
- `render/layers/TrajectoryLayer.ts` (a plain three.js layer, like the orbit lines): segments drawn in the focus body's frame, colour per ship, SOI transition markers, Pe/Ap markers.

- **Outcome:** done; see the implementation notes in [sprint-3.md](sprint-3.md#implementation-notes) and decisions 91–113.

**Done when:** `render/` has no React Three Fiber (no `@react-three/*` dependency) and the sprint 2 tests and smoke checks pass unchanged after the switch; a ship spawned on an Earth-escape orbit shows a trajectory that crosses into the Sun's frame correctly, a ship aimed at the Moon shows the SOI entry and the lunar flyby, and an impact ends the trajectory. A misspelt resource ID in content fails type checking, and a duplicate module ID fails the content test.

## Sprint 4 — Maneuver nodes

**Goal:** fly to the Moon by hand.

- `sim/maneuver.ts`: `ManeuverNode` (with `execution: 'impulsive'` only), plan execution as an event (Δv applied in the local orbital frame, propellant deducted), enable/disable, delete.
- Trajectory caching by ship state plus plan; recomputation of the active ship only while editing.
- `render/NodeGizmo.ts` (plain three.js; the handles are picked with a `Raycaster` from the renderer's pointer listeners, since there are no R3F pointer events): hover the trajectory to place a ghost node, click to create, six-handle gizmo with nonlinear drag sensitivity and fine/coarse modifiers, drag the node along the path to change its time.
- Inspector node editor: time and Δv fields with units, scroll nudges, "add at next Pe / Ap / AN / DN / time T", snap to Pe/Ap.
- Live feedback: Δv used and remaining (red when over budget), propellant used, burn duration warning, resulting orbit or encounter ("Moon encounter, Pe 230 km, in 3 d").

- **Detailed plan:** [sprint-4.md](sprint-4.md) (decisions S4-1 to S4-20).
- **Outcome:** done; see the implementation notes in [sprint-4.md](sprint-4.md#implementation-notes) and decisions 114–135. The clock's "Pause on" control (pause at node execution, SOI changes or impacts) was added at the user's request, ahead of sprint 5's warp drops. Sprint 10 turned it into Drop to ×1 on ▾ (decision 381).

**Done when:** you can plan and execute a trans-lunar injection and a lunar orbit insertion by hand, and the executed orbit matches the prediction.

## Sprint 5 — Timeline, time control and preview scrubbing

**Goal:** time is controlled from the timeline, and the future can be inspected.

- `ui/timeline/`: play/pause, warp steps, "warp to next event", "warp to node". The strip shows the active ship's upcoming events (nodes, SOI changes, impact), with hover details.
- Event-driven clock: `t` is clamped at the next event. (Warp drops at events were dropped: no event needs the player's intervention yet, and Pause on ▾ stays the only automatic stop; alarms add "drop warp" in sprint 6.)
- Preview scrubbing: `viewTime` as view state only, dragging the playhead, a tinted border and "PREVIEW" badge, Esc or release to return. Ghost positions of all objects at `viewTime`. Clicking an event jumps the preview to it.

- **Detailed plan:** [sprint-5.md](sprint-5.md) (decisions S5-1 to S5-16).
- **Outcome:** done; see the implementation notes in [sprint-5.md](sprint-5.md#implementation-notes) and decisions 136–152.

**Done when:** at ×10⁶ warp, the clock stops exactly at a node instead of passing it, and scrubbing to the arrival time shows the ship and the Moon in their arrival positions without changing the sim.

## Sprint 5b — Interface and usability review

**Goal:** review the interface built so far and fix what hides or misreports things, before sprints 6 to 9 add more on top.

- The pointer model: selection, focus, reference frame and active ship become separate. Ships are activated only with A or the map toolbar's Fly button. Frame ▾ sits in the map toolbar. Focusing an on-screen object moves only the centre. A ship's target is defined for sprint 7.
- Orientation: a top-down Earth–Moon start view, spawned ships flash, and ships are framed to their path.
- Map legibility: overlays behind bodies dimmed, the gizmo hidden at small scale, ship labels merged with their parent's, and the body entered drawn at the SOI-entry time.
- Plan editing: the node editor inline in the ship inspector, plan Δv in m/s, full-width fields, no Pe/Ap on circular orbits, standard popovers.
- The strip on a fixed 10-year scale, shaded past the prediction. Placeholder chrome hidden until its features exist.

- **Detailed plan:** [sprint-5b.md](sprint-5b.md) (findings F1 to F23, decisions S5b-1 to S5b-24).
- **Outcome:** done; see the implementation notes in [sprint-5b.md](sprint-5b.md#implementation-notes) and decisions 153–180. Three questions stay open (decisions.md open questions 10 to 12).

**Done when:** from the first view, a player can find a ship, fly it, plan a trans-lunar burn while seeing the plan's Δv left, and see the Moon where the ship meets it, without selecting anything changing the active ship. The strip's ticks don't move when the plan or the clock changes.

## Sprint 6 — Fleets, the active ship and alarms

**Goal:** manage several ships, and let alarms run the clock.

- `sim/fleet.ts` and the Fleets tab: create, rename and delete fleets, drag ships between them, "Unassigned". Ship rows with SOI, next-event countdown, remaining Δv, and status icons (alarm set, low propellant, impact predicted). Status filters: idle, docked, in trouble.
- The active ship: activated with A or Fly (sprint 5b), plus keyboard cycling (next/previous, next in fleet, next idle). Only the active ship's plan is editable; other plans are drawn as markers, and clicking one selects it, read-only (S5b-8). The full ship inspector for milestone 1 (modules, mass, propellant, Δv, engines, current orbit, fleet, node list, alarms).
- The timeline "Show" selector: active ship, selected ships or a fleet.
- `sim/alarms.ts`: the `Alarm` model, with plan-item, event-type (optional target, optional once) and time triggers; fleet scope resolved at evaluation time, lead times, pause or drop warp. Set from a timeline event, a trajectory marker, or a ship or fleet context menu. Notifications with "Go to". The alarm list popover. The default impact alarm.
- The Filters panel: map layers (orbits, trajectories all/active/fleet/none, nodes, labels, SOI spheres) and category toggles, plus search.

- **Detailed plan:** [sprint-6.md](sprint-6.md) (decisions S6-1 to S6-30).
- **Outcome:** done; see the implementation notes in [sprint-6.md](sprint-6.md#implementation-notes) and decisions 184–223. The Trajectories filter's "fleet" option became "Shown on timeline", and a click anywhere on the strip keeps a preview (S6-30), both at the user's request.

**Done when:** with three fleets of ships, a fleet-wide "SOI change" alarm fires for a ship added to the fleet after the alarm was set, an alarm on one node survives that node being edited, and a "next SOI entry into the Moon" alarm set from the timeline still fires after a node earlier in the plan is added.

## Sprint 7 — Targets and the basic planning tools

**Goal:** the Plan ▾ menu, with tools that produce ordinary nodes.

- Set target from the context menu or a key; the inspector shows target distance and relative velocity.
- The inspector in preview (from sprint 5): while the timeline is previewing, the inspector shows the selection's values at the preview time (orbit, SOI, Δv left after the nodes passed, target distance and relative velocity), marked as previewed.
- `planning/basic.ts`: Change Pe, Change Ap, Circularise (at Pe / Ap / after time), Change inclination, Change LAN.
- `planning/plane.ts`: Match planes with target (at AN/DN).
- `planning/transfer.ts` (first part): Hohmann to target, with phase angle and the next window.
- The Plan ▾ menu pattern: parameters → map preview → confirm → editable nodes, with tools run through `game/actions.ts`. The tools are never suggested.

- **Detailed plan:** [sprint-7.md](sprint-7.md) (decisions S7-1 to S7-24).
- **Outcome:** done; see the implementation notes in [sprint-7.md](sprint-7.md#implementation-notes) and decisions 224–263. Hohmann to a body aims at its centre, so a coplanar transfer to the Moon hits it and its capture isn't added (decision 254); targets and tools need the active ship (decision 226, settling part of open question 10).

**Done when:** each tool's result matches its analytic Δv in tests (including Earth→Mars Hohmann), and the nodes it creates can be edited like hand-placed ones.

## Sprint 8 — Lambert, transfers and the porkchop planner

**Goal:** interplanetary transfers.

- `orbital/lambert.ts` (Izzo's algorithm, multi-revolution where it is cheap), tested against published cases.
- Transfer tools: Intercept at time (Lambert), Bi-elliptic, Return from moon.
- ~~`orbital/lagrange.ts`, the Lagrange-points layer, and Transfer to L-point~~: dropped from the design (decision 298): under patched conics L-points would be arbitrary and misleading.
- The job worker: `store/jobs.ts` and `store/jobWorker.ts`, running named pure functions in chunks, with progress and cancellation.
- The porkchop dialog: total Δv by departure date and time of flight, computed as a job so the UI stays responsive. Click a cell to preview it on the map; Apply creates the departure node and optionally a capture node. The Hohmann estimate and next-window list beside it.
- A sample of numbered asteroids added to `gen/realSystem.ts` as minor bodies (instanced points, orbit lines on demand), as transfer and rendezvous targets.

- **Detailed plan:** [sprint-8.md](sprint-8.md) (decisions S8-1 to S8-24).
- **Outcome:** done; see the implementation notes in [sprint-8.md](sprint-8.md#implementation-notes) and decisions 298–337. Lagrange points were dropped from the design (decision 298). Hohmann to target gained an arrival periapsis (decision 311), and Lambert transfers are corrected on the arrival's B-vector (decision 322).

**Done when:** a porkchop plot for Earth→Mars shows the known launch windows in the right years, and applying a cell produces a Mars encounter.

## Sprint 8b — Body textures and small interface changes

**Goal:** bodies that look like themselves up close, and four small interface fixes. It doesn't depend on sprint 8 and can be built before it.

- Surface maps for the Sun, the planets and the major moons, plus small maps or a generic texture by type for the other moons. They are equirectangular WebP of about 10 MB in total (a target, not a hard limit), loaded only once a body's disc is big enough, and turned and spun from the IAU rotation elements. Earth and the Moon at 4k. Saturn's rings, Earth's clouds and night lights, and a limb glow or haze on every body with an atmosphere. This brings part of sprint 10's look-and-feel pass forward.
- One colour for planets and another for moons and dwarf planets on markers, orbit lines, labels and SOI rings.
- Ship colours by fleet: unfleeted ships share a player colour, and a grey is reserved for ships the player doesn't control.
- A right-click on the timeline strip offers Warp to this time.
- Held arrow keys orbit the camera like a drag, except in text fields and in the lists.

- **Detailed plan:** [sprint-8b.md](sprint-8b.md) (decisions S8b-1 to S8b-20).
- **Outcome:** done; see the implementation notes in [sprint-8b.md](sprint-8b.md#implementation-notes) and decisions 264–297. Every body of the real system has its own map (4.5 MB in all); the generic set serves fictional systems.

**Done when:** every body shows a map when zoomed in, with Earth's continents placed right for the time of day, and the texture folder is about 10 MB. Ships in a fleet share its colour. Warp to this time stops the clock there. The arrow keys orbit the camera.

## Sprint 9 — Rendezvous and docking

**Goal:** meet and dock with a ship or an asteroid.

- `orbital/approach.ts`: closest approaches and rendezvous intervals over a relative state in a frame local to the pair (a sieve on `r_rel · v_rel`, refined with Brent), tested against Hill–Clohessy–Wiltshire at 1 AU, 5 AU and LEO.
- `sim/proximity.ts`: **rendezvous** (within 500 m, from a minor body's surface, at under 2 m/s) between stack roots and minor bodies around the same body, with a radial-band filter, a sieve, search spans moved on by a `proximity-horizon` event, and incremental re-searches when a trajectory changes; approach lists for ship and minor-body targets.
- **Docking is intentional:** **Dock** while in rendezvous (Target section, context menus, inspectors, `D`), or **arming** (Dock on rendezvous), which docks exactly at the rendezvous's predicted start as a `dock` event, even at ×10⁷. Rendezvous pause or notify only through `approach`, `rendezvous` and `dock` alarms the player sets.
- `sim/stack.ts`: flat stacks flown by the docking ship at the total mass (mass-weighted state at docking, the root's engines, Δv and acceleration shown in the Stack section), anchoring to minor bodies, and **Undock** (active ship only) with no impulse, leaving both on the same path, in rendezvous. Statuses `'docked'` and `'anchored'`, and `isFlying` / `isAlive` everywhere.
- `planning/rendezvous.ts`: Match velocity at closest approach, Fine-tune closest approach and Intercept target, in Plan ▾'s Rendezvous group, same SOI only.
- The map and panels: CA 1, CA 2 and CA min markers with ✓ Rendezvous and the target's ghost (also on drafts), rings around ships in rendezvous with the active ship, the "Kestrel +2" stack label, members nested in the Fleets tab with the Docked filter, the strip's ◎, ⊂⊃ and ⊕, Frame pair, and the Near target spawn preset.

- **Detailed plan:** [sprint-9.md](sprint-9.md) (decisions S9-1 to S9-25).
- **Outcome:** done; see the implementation notes in [sprint-9.md](sprint-9.md#implementation-notes) and decisions 338–379. Docking became intentional (decision 338, superseding decision 4's automatic docking) and undocking has no impulse (decision 350). Sprint 10 later narrowed the rendezvous search to a ship and its target (decision 409).

**Done when:** tests show closest-approach accuracy at docking scale between ships millions of kilometres from the Sun, and a docking planned at ×10⁷ warp happens at the predicted time.

## Sprint 10 — Saves, performance and milestone close

**Goal:** a sandbox that can be kept and that holds up at scale.

- **×1 replaces the pause** (from `notes/todos.md`): no pause in the sim; Drop to ×1 on ▾, alarms and warp-to arrivals drop the warp to ×1 at the exact event time, and Space switches ×1 and the last warp. The true pause is the **game menu**, a full-screen overlay that stops the sim and makes the interface inert.
- **Saves** in the game menu: `{ version, seed, scenarioParams, world, view }` (`game/save.ts`) in IndexedDB (`store/saveDb.ts`, `store/saves.ts`), with the full world including bodies; save, save as, load, delete, a save list, an autosave, export and import of a file, and Ctrl+S. Saves from another version are refused, guarded by a schema test. A reload is identical number by number, which needed the event queue's tie keys and grid-anchored proximity searches.
- **Performance** with the stress scene (`gen/stressScenario.ts`: 100 ships, and 470 more real SBDB asteroids for 500 in all, also in normal play) at ×10⁷: stage timing and a dev overlay (`render/perfStats.ts`), `npm run perf` with sim budgets, and a browser frame report. The fixes were on the main thread, and nothing moved to the worker.
- **Target-only rendezvous** (the user's decision during the build): rendezvous are searched only between a ship and its target, Dock is with the target only, and undocking targets what the ship left.
- **Units** (km / AU, m/s / km/s, kg / t) in the game menu's Settings; **one keymap** (`ui/keymap.ts`) with a shortcuts sheet and new keys (N, `>`, G, 1, 2, L, O, `\`, Ctrl+S, `?`); and the **look-and-feel pass**: theme tokens checked by a test, monospaced readouts with dim units, and the **accordion inspector** (from `notes/todos.md`).
- The **milestone review** ([notes/milestone-1-review.md](../notes/milestone-1-review.md)), with [milestones.md](../milestones.md), [decisions.md](../../docs/decisions.md), the docs and the code guides brought up to date.

- **Detailed plan:** [sprint-10.md](sprint-10.md) (decisions S10-1 to S10-30).
- **Outcome:** done; see the implementation notes in [sprint-10.md](sprint-10.md#implementation-notes) and decisions 380–442. The sprint's three open questions were taken as recommended; target-only rendezvous (S10-30) was added at the user's request, and took a load of the stress scene from 0.4 s to 0.07 s. The performance numbers and the worker decision are in [notes/performance.md](../notes/performance.md). 60 fps in a real browser is to be checked by hand.

**Done when:** a saved game reloads to an identical state (same trajectories and event times), and the stress scene holds frame rate at maximum warp.

## Sprint 11 — Finite burns for nodes

**Goal:** nodes are flown as real burns, and the path drawn is the path flown.

Added after the assessment in [notes/non-impulsive-burns.md](../notes/non-impulsive-burns.md) (decision 183b). This plan assumes open question 13 is answered "always finite": every node is executed as a finite burn and there is no toggle. The toggle variant is listed at the end.

- **Decide first:** open question 13 (always finite, or a per-node toggle), and the steering of a finite burn. Proposed: thrust fixed in inertial space along the node's Δv direction, taken from the local orbital frame of the coasting state at the node's time (decision 115), so it is unchanged across an SOI boundary (decision 54).
- `orbital/integrate.ts`: Dormand–Prince RK45 for two-body gravity plus thrust, with mass falling linearly at full thrust. Dense output between accepted steps, event functions checked at every step and refined with Brent. Deterministic: fixed tolerances, no wall clock.
- `sim/trajectory.ts`: `ThrustSegment` (`kind: 'thrust'`, its parent, `tStart`, `tEnd`, the node it belongs to, the thrust direction, `m0` and `ṁ`, and `samples` of `t, r, v, a` per step for Hermite interpolation). `segmentStateAt` evaluates it. Coasting segments end at `'thrust-start'`. A thrust segment ends at the burn's end (`'thrust-end'`), an SOI change (the burn continues in a new thrust segment in the next frame), or an impact. Neither counts towards `MAX_SEGMENTS`.
- **Timing:** half the burn's Δv is delivered at the node's time (revised in step 5; the plan first centred it). Its duration is `planBudget`'s burn duration (decision 119), so the propellant and Δv spent are the same as for the impulsive node, and the budget (decision 117) is unchanged. SOI entry during a burn is checked against each major child, with the step capped so an entry can't be stepped over.
- **Execution** (decision 118 still holds): `'thrust-start'` re-bases the orbit to the burn's start; each thrust segment's end re-bases to its end state and deducts `ṁ × its duration` from the tanks at the engines' mixture; the node is removed at the burn's end. The inspector shows propellant and mass during a burn from the segment.
- **Rules** (`game/actions.ts`): adding, editing or snapping a node is refused if its burn would start less than `MIN_NODE_LEAD` from now, if it overlaps another enabled node's burn, or if the ship has no thrust. A node whose burn is running can't be edited; deleting or disabling it stops the burn now (re-base at now, deduct the propellant burnt so far). Planning tools keep producing nodes; each is then corrected (below).
- `planning/finite.ts`: correct a node so its finite burn meets the tool's own goal (an apsis, a circular orbit, a plane, the encounter, the approach), measured on the finite path: Newton on the Δv vector from the impulsive solution, minimum-norm steps, a finite-difference Jacobian (revised in step 5). Used only inside the planning tools of sprints 7–8: the tool panel shows each burn's times and the correction live, and Apply adds the corrected burns as ordinary nodes. Nodes and the node editor have no impulsive notion (revised during planning; see [sprint-11.md](sprint-11.md)). A long burn that doesn't converge makes the tool refuse.
- **Map:** thrust segments drawn from their samples, thicker and brighter than coasting, with the dashed planned style after the first node (decision 124). The node glyph stays at the node's time; small ticks mark the burn's start and end. The gizmo sits on the drawn path at the node's time and shows the frame of the reference state; its size follows the path after the burn. No ghost node or Pe/Ap markers on a thrust segment. Framing, path picking, encounter ghosts and the trajectory markers handle the new kind.
- **Timeline:** a burn is a bar from its start to its end, bookended by start and end glyphs, falling back to the single ◆ where the strip's scale is too small to show it. New upcoming events `burn-start` and `burn-end`. Warp to node stops `WARP_TO_NODE_LEAD` before the burn starts. Drop to ×1 on "node" drops the warp at the burn's start.
- **Node editor:** burn start, end and duration; "Long burn" as now; the Δv fields and gizmo edit the burn itself.
- **Content and sandbox:** a sandbox design with one vacuum engine and full tanks, so burns of tens of minutes can be tried. The lunar flight test, `gen/lunarMission.ts` and the smoke tests move to finite burns.
- **Docs:** `architecture.md` (Trajectories), `features.md` and `interface.md` (the node toggle), and the decision log.

- **Detailed plan:** [sprint-11.md](sprint-11.md) (decisions S11-1 to S11-89).
- **Outcome:** done; see the implementation notes in [sprint-11.md](sprint-11.md#implementation-notes) and decisions 443–522. Open question 13 was answered "always finite" (decision 443), so the toggle variant below was not built. During the build the user moved a node's time to the moment half its Δv is delivered (decision 444) and made the tools' correction goal-aware (decision 460): matching the impulsive end state left a miss growing with the burn. The Heavy Tanker's Hohmann to the Moon from 200 km LEO is refused as too long to correct with a fixed-attitude burn (decision 502). This closed milestone 1.

**Toggle variant** (not built): if open question 13 keeps the toggle, add `execution: 'impulsive' | 'finite'` to the node (with saves defaulting to `'impulsive'`), a toggle in the node editor, the trajectory key including it, and the second path (the impulsive one) computed and drawn faintly for finite nodes.

**Done when:** a hand-flown trans-lunar injection and lunar orbit insertion, executed as finite burns, give the predicted orbit (to the same tolerance as sprint 4); a burn that crosses an SOI boundary continues in the new frame; disabling a node mid-burn stops thrust at that moment with the right propellant left; a planning tool's correction brings a 30-minute burn's result to within 1 m/s of the impulsive solution (reinterpreted in step 5 with the goal-aware correction: within the tool's own tolerance of its goal); and an integrated burn evaluated between samples agrees with re-integration to 1 m.

## Sprint 12 — Play-test feedback and the sidebar

Added after milestone 1 closed, as a polish sprint before milestone 2 (Discovery): fix what the first play-tests found ([notes/playtest-feedback.md](../notes/playtest-feedback.md), F-001 to F-112) and restructure the right sidebar.

- **Detailed plan:** [sprint-12.md](sprint-12.md) (decisions S12-1 to S12-51).
- **Outcome:** done; decisions 528–578. The right sidebar has a ★ tab for the active ship's Plan, Burn and Target and a Selection tab for the selection (selecting never switches tabs; V toggles); section titles stick to the pane's edges; numbers keep fixed decimals and durations pad their units; dashes stay fixed to the path and burn ribbons are clean at any zoom; ships can be picked behind planets and by their paths; the ghost has a menu, nodes a Delete, menus fit the screen and the browser's menu never shows; full screen with ⛶ and Z. F-006, F-012 and F-103 went to later, and F-007 was declined.

## Questions raised by this breakdown

These belong in [decisions.md](../../docs/decisions.md) if they aren't answered here.

1. **Where do milestone 1 ships come from?** This plan assumes preset designs from a minimal content pipeline (backbones, engines, tanks), plus a "spawn ship" sandbox action, with the designer arriving in milestone 2.
2. **Is a minimal ship inspector enough for milestone 1?** Power, heat, shielding, cargo and crew are left out until their systems exist.
3. **Should saves come earlier?** They are in sprint 10, but moving them to sprint 6 would make longer test sessions easier and check the snapshot format sooner. *They stayed in sprint 10 (decisions 385–394).*
