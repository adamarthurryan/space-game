# Milestone 1 review: planned and built

Written at the close of [sprint 10](../archive/sprint-10.md) (S10-29), and completed at the close of [sprint 11](../archive/sprint-11.md). It compares what [milestone 1](../milestones.md#1-orbital-sandbox) and its [sprint breakdown](../archive/milestone-1-sprints.md) planned with what was built in sprints 0 to 11 (with 5b and 8b), lists the scope changes made on the way, the questions still open, the known limitations, and what carries into milestone 2.

**Milestone 1 is closed.** Sprint 11 (finite burns for nodes), added to the milestone during the build (decision 183b), was its last sprint. Everything the milestone planned is built, except Lagrange points, which were dropped (decision 298).

## The milestone as planned

The orbital sandbox: the 3D map with the real solar system on rails, impulsive maneuver nodes on patched-conic trajectories, the planning tools (orbit, plane, transfer, rendezvous) and the porkchop planner, fleets, the active ship, alarms, the timeline with preview scrubbing, rendezvous and **automatic docking**, saves, and a performance pass at scale. Designed so that thrust segments could be added without reworking trajectories.

## Sprint by sprint

| Sprint | Planned | Built, and how it differed | Decisions |
| --- | --- | --- | --- |
| 0. Foundations | Vite, TypeScript, React, R3F, zustand, Vitest; lint-enforced layers; `math/`; an empty app shell | As planned. The determinism lint (no `Math.random`, `Date`, … below `store/`) and the headless-browser smoke check were added. | 34–53 |
| 1. Orbital math and the real system | `orbital/` (Kepler, elements, propagation, frames, SOI), `sim/body.ts`, `gen/realSystem.ts`, tested against Horizons | As planned, headless. Accuracy is the JPL tables' (not a goal beyond them); the Saturnian satellite rows are kept as given (open question 8). | 54–74 |
| 2. The map | Bodies, orbit lines, labels, picking, camera, a simple clock, the System tab and body inspector, and an R3F review | As planned. The review found `render/` mostly imperative, so **React Three Fiber was replaced with plain three.js** at the start of sprint 3 (decision 90). | 75–90 |
| 3. Ships and trajectories | Plain three.js first; ships, patched-conic coasting, the event queue, minimal content, a sandbox and a spawn action | As planned: `MapRenderer` with frame stages and layers, `sim/ship.ts`, `sim/trajectory.ts`, `sim/events.ts`, `game/actions.ts`, Starship as content. | 91–113 |
| 4. Maneuver nodes | Nodes, plan execution as an event, trajectory caching, the node gizmo, the inspector's node editor | As planned, with a hand-flown lunar flight. **Pause on ▾** (pause at nodes, SOI changes, impacts) was added at the user's request, ahead of sprint 5. | 114–135 |
| 5. Timeline and preview | Play/pause, warp steps, warp-to, the event strip, an event-driven clock, preview scrubbing | As planned. Warp drops at events were dropped (the event-driven clock already stops at each event; decision 136). | 136–152 |
| 5b. Usability review (added) | Not in the original breakdown: a review of the interface before more was built on it | Separate pointers for selection, focus, frame and the active ship; a top-down start view; overlays dimmed behind bodies; the node editor inline; a fixed 10-year strip. Three questions left open (10–12). | 153–183 |
| 6. Fleets and alarms | Fleets, the active ship's keys, the full ship inspector, Show ▾, alarms with notifications, the Filters panel | As planned. Alarms are scheduled on the event queue, never checked per frame. The Trajectories filter's "fleet" option became "Shown on timeline". | 184–223 |
| 7. Targets and basic tools | Targets, the inspector in preview, Change Pe/Ap, Circularise, inclination/LAN, Match planes, Hohmann, Plan ▾ | As planned, with a new `planning/` layer of pure tools and drafts drawn on the map. Targets and tools need the active ship (decision 226). | 224–263 |
| 8b. Textures and small changes (added) | Not in the original breakdown: body textures, colours by class and fleet, Warp to this time, arrow keys | Built before sprint 8: surface maps for every body (4.5 MB), rings, clouds, atmospheres, generic surfaces. Brought part of sprint 10's look-and-feel pass forward. | 264–297 |
| 8. Lambert and the porkchop | `orbital/lambert.ts`, Intercept at time, Bi-elliptic, Return from moon, **Lagrange points**, the job worker, the porkchop, a sample of asteroids | All but Lagrange points, which were **dropped from the design** (decision 298). Hohmann gained an arrival periapsis; Lambert transfers are corrected on the arrival's B-vector. 30 asteroids from SBDB. | 298–337 |
| 9. Rendezvous and docking | Closest approaches, rendezvous, **automatic docking** below 500 m and 2 m/s, stacks, the rendezvous tools | Docking became **intentional** (decision 338): Dock while in rendezvous, or arm a ship to dock at the predicted start. Undocking has no impulse (decision 350). Rendezvous and tools apply only within one SOI (decision 339). | 338–379 |
| 10. Saves, performance, close | Saves, a performance pass at scale, units, keys, the look-and-feel pass, the review | All of it, plus **×1 replacing the pause** and the **accordion inspector** (both from `notes/todos.md`), and **target-only rendezvous** (decision 409). Saves reload number-for-number identical; the stress scene (100 ships, 500 asteroids) meets its sim budgets on the main thread, so nothing moved to the worker. | 380–442 |
| 11. Finite burns (added) | Added after the assessment in [non-impulsive-burns.md](non-impulsive-burns.md): thrust segments, integrated burns, "Match impulsive" | Every node is a finite burn (open question 13 answered "always finite"): Dormand–Prince thrust segments through SOI changes, fixed inertial steering, half the Δv at the node's time, burn events, Stop burn, the burn rules, ribbons and ticks on the map, bookended bars on the strip, the Burn section, and a Heavy Tanker. **No impulsive notion on nodes**: "Match impulsive" was dropped, and the planning tools instead correct their own burns to their goals on the finite path, live in the tool panel. Burns fly exactly as predicted; the stress scene's budgets hold. | 443–522 |

## Scope changes

- **React Three Fiber replaced with plain three.js** (decision 90). The sprint 2 review found the map mostly imperative; the switch was the first task of sprint 3 and changed nothing outside `render/`.
- **Lagrange points dropped** (decision 298). Patched conics can't reproduce L-point dynamics, so an object "at an L-point" on rails would be arbitrary and misleading. If they return, it would be with a restricted three-body model for the pairs that need it.
- **Intentional docking** (decision 338, superseding decision 4's automatic docking). Being close is never enough: the player docks, or arms a ship to dock at the predicted rendezvous. Undocking has no separation impulse (decision 350, superseding decision 7's).
- **Target-only rendezvous** (decision 409, sprint 10). Rendezvous are searched only between a ship and its target. A chance meeting with an untargeted object is vanishingly unlikely, and the all-pairs search left little headroom with 500 asteroids. Dock is with the target only, and an undocking ship targets what it left.
- **×1 replaces the pause** (decisions 380–384, superseding decision 2's "real time with pause"). Nothing pauses the game in play: Drop to ×1 on ▾, alarms and warp-to arrivals drop the warp to ×1 at the exact event time, and Space returns to the last warp. The game menu is the only true pause, and it blocks the interface.
- **Finite burns added as sprint 11** (decision 183b, revising decision 18). Thrust segments and finite execution of nodes moved into milestone 1; thrust arcs for low-thrust engines stay in milestone 3. **Always finite** (decision 443, the user's answer to open question 13): there is no per-node toggle, and nodes carry no impulsive notion (decision 461), so features.md's and interface.md's "finite execution" toggle and the plan's "Match impulsive" were dropped. Two decisions were revised by the user during the build: a node's time is when half its Δv is delivered, not the burn's midpoint in time (decision 444), and the tools' correction meets each tool's own goal rather than the impulsive end state (decision 460).
- **Two sprints added:** 5b (the usability review) and 8b (textures and small interface changes), each at the user's request.
- **More asteroids than planned.** Sprint 8 planned "a sample"; sprint 10 brought the real system to 500 SBDB asteroids, in normal play, for the stress scene.
- **No worker for the sim** (decision 400). The plan left open whether trajectory batches or the whole sim would move to the worker; the measurements said neither.

## Done-when checks

Every sprint's "done when" is met by tests or smoke checks (sprint 11's "within 1 m/s of the impulsive solution" was reinterpreted with the goal-aware correction: a 30-minute burn meets its tool's goal within the tool's own tolerance), with one thing left to do by hand: sprint 10's "the stress scene holds frame rate at maximum warp" is met by the headless sim budgets (`npm run perf`), and the browser report under software rendering gives a frame of about 13 ms median and 25 ms p95 ([performance.md](performance.md)). **60 fps in a real browser with GPU rendering is still to be checked by hand** on the user's machine.

## Open questions left

The ones raised in milestone 1. Questions 6, 10 and 12 are still in [decisions.md](../../docs/decisions.md#open-questions); 7, 8, 9, 11 and 13 have moved to the [archive](../archive/decisions-milestone-1.md):

- **6. Content and units:** may `content/` import `math/units.ts`? Still open; nothing has needed it yet.
- **7. Textbook test values:** the Vallado and Curtis cases were written from memory and should be checked against the books.
- **8. Saturnian moons and Triton:** JPL's current rows disagree with Horizons; the archived 2020 rows would match, if the phases ever matter.
- **9. Ships hidden by their parent:** focusing a ship on the far side of its parent keeps the camera's direction.
- **10. Editing a non-active ship:** everything but plan editing has been settled (alarms and fleets work on any ship; targets, tools, docking and the new keys need the active ship). Whether the inspector should edit a non-active ship's plan is open.
- **11. Getting the framed view back:** should F on the focused object reframe it?
- **12. The start view:** what it should be once scenarios exist. Sprint 10 added a second scenario (the stress test) with the same start view, and a load restores the saved camera.
- **13. Impulsive or finite nodes:** settled before sprint 11: always finite (decision 443).

Questions 1 to 5 belong to later milestones (ecosystem health, propulsion gates, construction, station control, flows). Sprint 10's own three questions were taken with their recommendations, and sprint 11's two (burns past the horizon are not reached; a burning target can't be docked with) with the plan's first option.

## Known limitations

- **Fixed-attitude burns.** A burn's thrust is fixed in inertial space along the node's Δv direction (decision 445). It is accurate for chemical burns of a few minutes, but a long burn wastes Δv as the orbit turns under it. Steering modes (prograde, tracking the local frame, toward a target) are milestone 3's, with thrust arcs.
- **Burns too long to correct.** The planning tools correct each burn with Newton's method from the impulsive solution, keeping the burn's direction fixed. For the longest burns this can fail: the Heavy Tanker's Hohmann to the Moon from a 200 km LEO (a 25-minute burn, a quarter of an orbit) is refused, because raising the far apsis along the burn sinks the path into Earth first (decision 502). Burns that reach the Moon exist (pitched up), but the correction doesn't find them; from 2 200 km it corrects, and the tanker's spawn preset starts there. Steered burns, or an optimiser over the burn's direction, would lift this in milestone 3.
- **One engine mode.** Every engine of a ship fires together at full thrust: no throttle, no choice of engines, and one propellant budget for the ship (decision 117). A propellant budget per engine is milestone 3's.
- **Burns past the horizon** (10 years) are not reached, like nodes before them; and a burn whose start has been pushed late by a docking keeps its duration but starts later, flagged "Starts late" (decision 453), rather than being re-planned.

## What carries into milestone 2

- **From `notes/todos.md`** (not edited here, as it is for human notes): the flag for ships the player doesn't control (NPC ships) is not built. The colours already reserve a grey for them (decision 275).
- **Thrust segments for milestone 3.** Thrust arcs can reuse the thrust segment, the integrator, the burn events and the ribbon; they add steering, a throttle and power-limited thrust. The fixed-attitude limit above is the first thing they lift.
- **Open questions 10 to 12**, and the start view in particular, once the generation-ship scenario exists.
- **Saves are versioned, not migrated.** Every change to the saved shape bumps `SAVE_VERSION` and refuses older saves. That holds while the game is in development; migration will be needed before saves must survive updates.
- **Performance headroom.** The sim's p95 is about half its budget, and the frame's p95 is now set by the trajectory layer's re-sampling, labels and React, not the sim. The next candidates are listed in [performance.md](performance.md). Moving the sim to a worker is to be looked at again with the economy (milestone 3).
- **Rendezvous are target-only.** Milestone 2's survey probes and milestone 3's mining by docking assume a target, which fits; any feature that needs chance encounters would need its own search.
- **The real system only.** The fictional system generator, the true/known world split, the radiation environment and the ship designer are milestone 2's, as planned. The 500 asteroids and the generic surfaces of sprint 8b are ready for a generated system.
