# Current Status

Milestone 1, sprints 0 to 8, 5b and 8b are complete. Sprint 0 (foundations): the toolchain, the lint-enforced layer rules, the `math/` layer, and the app shell with an empty 3D canvas. Sprint 1 (orbital math and the real solar system, headless): `math/time.ts`, the `orbital/` layer (Kepler, elements, propagation, frames, SOI), `sim/body.ts` (the body tree), and `gen/realSystem.ts` with its JPL data in `gen/data/` and a pinned Horizons fixture in `gen/fixtures/`. Sprint 2 (the map): the sim clock and world (`sim/clock.ts`, `sim/world.ts`, `gen/scenario.ts`), the map in `render/` (bodies, markers, orbit lines, labels, picking, the camera controller), the System tab, the body inspector, the live timeline and the map keys. Its R3F review found `render/` mostly imperative, so React Three Fiber was replaced with plain three.js (decision 90). Sprint 3 (ships and trajectories): `render/` on plain three.js (`MapRenderer`, `stages.ts`, layers in `render/layers/`, input in `render/input/`); the minimal content pipeline in `content/` (Starship); `sim/ship.ts`, patched-conic coasting in `sim/trajectory.ts`, the event queue in `sim/events.ts` and `advanceWorld`; player actions in `game/actions.ts`; sandbox ships and spawn presets in `gen/sandboxShips.ts`; ships, trajectories and trajectory markers on the map; the Fleets list, the spawn form and the ship inspector. Sprint 4 (maneuver nodes): `sim/maneuver.ts` (nodes on `ship.plan`, the Δv budget, propellant deduction), trajectories through a plan (`'maneuver'` segment ends), node execution as an event, the clock's `pauseOn`, the trajectory cache, `orbital/passages.ts`, node actions in `game/actions.ts`, the active ship, the inspector's node editor and Plan section, the Pause on ▾ menu, dashed planned paths, the ghost node and the node gizmo (`render/NodeGizmo.ts`), and a hand-flown lunar flight in tests and the smoke test. Sprint 5 (timeline, time control and preview): upcoming events from trajectories (`sim/upcoming.ts`), warp-to on the clock (`clock.warpTo`, easing into a stop a minute before a node or just after another event) and its actions, the logarithmic event strip and warp-to buttons in `ui/timeline/`, and preview scrubbing (`useView.preview`): the map drawn at the preview time with ships placed from their trajectories, the route flown in the preview faded, map editing off, and the PREVIEW badge. Sprint 5b (interface and usability review): separate pointers for selection, focus, the reference frame (`useView.frame`, Frame ▾) and the active ship (set only by A or the Fly button); focusing an on-screen object moves only the centre, and ships are framed to their path; a top-down start view; spawned ships flash; overlays behind bodies dimmed, the gizmo shrinking and then hiding as the planned path gets small on screen, ship labels merged with their parent's, and the body entered drawn at the SOI entry (`render/encounterGhosts.ts`); the node editor inline in the ship inspector, read-only plans for non-active ships, `formatDv`, `hasApsides` for circular orbits, and a shared `Popover`; the strip on a fixed 10-year scale; placeholder chrome hidden. Sprint 6 (fleets, the active ship and alarms): fleets as sim state (`sim/fleet.ts`, `Ship.fleetId`) and the Fleets tab (`ui/fleet/`: groups, drag and drop, rows with countdowns and status icons from `sim/shipStatus.ts`, the idle and in-trouble filters), fleet selection and the fleet inspector, the cycling keys (`]` `[` `}` `{` `I`), the full ship inspector; alarms (`sim/alarms.ts`: ship, fleet and global scope, plan-item, event-type and time triggers, lead times, pause or drop to ×1) scheduled on the event queue ahead of ship events (the queue's rank), notifications with Go to, the default impact alarm; right-click context menus (`ui/layout/ContextMenu.tsx`), the alarm form and list (`ui/alarms/`), the ⏰ and ⚠ counts; Show ▾ with several ships and ⏰ on the strip, and a click anywhere on it keeping a preview; the Filters panel (`ui/filters/`, `store/mapFilters.ts`: layer and category toggles, search narrowing the lists and the map) and SOI spheres (`render/layers/SoiLayer.ts`). Sprint 7 (targets and the basic planning tools): ship targets as sim state (`sim/target.ts`, `Ship.target`) set for the active ship from context menus, the inspectors and T, with the Target section and the map reticle (`render/targetReticle.ts`); the inspector at the preview time (PREVIEW chips, `budgetAt`); the `planning/` layer (`path.ts`, `context.ts`, `burn.ts`, `basic.ts`: Change Pe/Ap, Circularise, Change inclination/LAN; `plane.ts`: Match planes; `hohmann.ts` and `transfer.ts`: Hohmann to target with the window, ejection and capture; `tools.ts`: `runTool`); `previewTool` and `applyTool` in `game/actions.ts`; the tool draft (`useView.toolDraft`, `store/toolDraft.ts`, `render/layers/DraftLayer.ts`) and Plan ▾ with the inline tool panel (`ui/planner/`). Sprint 8 (Lambert, transfers and the porkchop planner): Lagrange points dropped from the design (decision 264); `orbital/lambert.ts` (Izzo, multi-revolution); Lambert transfers in `planning/` (`lambertTransfer.ts`, `ejection.ts`, `aim.ts`: same-parent and ejection cases, an aim point for the arrival periapsis, corrections on the patched path and the arrival's B-vector), Intercept at time, Bi-elliptic (`biElliptic.ts`), Return from moon, and Hohmann's Arrival Pe; the porkchop planner (`planning/porkchop.ts`, `store/porkchop.ts`, `ui/planner/PorkchopPanel.tsx`) computed in the job worker (`store/jobs.ts`, `jobProtocol.ts`, `jobTable.ts`, `jobWorker.ts`); 30 asteroids from JPL SBDB (`gen/data/asteroids.ts`, class `'asteroid'`) with the System tab's Asteroids group and orbit lines on demand. See `planning/milestone-1-sprints.md` for the next sprints. Sprint 8b (body textures and small interface changes, built before sprint 8): surface maps for every body in `public/textures/` (made by `scripts/textures/`, credited in `public/textures/CREDITS.md` and ≡ → About), loaded lazily (`render/bodyTextures.ts`) and spun from the IAU rotation (`render/bodyOrientation.ts`); Saturn's rings, Earth's clouds and night lights, atmosphere shells (`render/planetRings.ts`, `earthMaterial.ts`, `atmosphereMaterial.ts`) and generic surfaces for bodies without a map; body colours by class and ship colours by fleet (`render/bodyStyle.ts`, `shipStyle.ts`); Warp to this time from a right-click on the strip; held arrow keys orbiting the camera (`store/orbitKeys.ts`). See `planning/milestone-1-sprints.md` for the next sprints.

# Scripts

- `npm run dev` — Vite dev server
- `npm run build` — type check (`tsc -b`) and production build
- `npm run preview` — serve the production build
- `npm test` — Vitest, once (`npm run test:watch` to watch)
- `npm run lint` — ESLint, including the layer and determinism rules
- `npm run format` / `npm run format:check` — Prettier (code only; Markdown is excluded)
- `npm run smoke` — headless-browser checks of the running app shell, map, ships, maneuver nodes, the timeline, the usability review, fleets, alarms and filters, targets and the planning tools, and textures and the porkchop planner, and the sprint 8b changes (needs Google Chrome; see `.claude/skills/run-app`)

Before finishing a change, `npm test`, `npm run lint`, `npm run build` and `npm run format:check` should pass, and `npm run smoke` too for visible changes.

# Project Description

The goal of this project is to create a space exploration game and orbital mechanics simulator. The game is to be a roguelike with randomly generated scenarios either in the real solar system or in a fictional solar system.

The core mechanic of the game is planning orbital mechanics and maneuvers.

The principle view of the game is a map of a solar system, with the position, trajectories maneuver notes of ships indicated.

# Project Structure

The concept and architecture of the game are documented in the `docs` folder:

- `gameplay-concept.md`, `scenarios.md`, `worldbuilding.md` — vision and setting
- `features.md` — game systems and rules (what the game does)
- `architecture.md` — technical design (how it is built)
- `interface.md` — UI design
- `guides/` — entries in this folder are only for use use of human coders and reviewers - they are not a source of architectural truth 
- `guides/README.md` — index of the code guides, one per layer as built: `math.md`, `orbital.md`, `sim.md`, `planning.md`, `gen.md`, `game.md`, `store.md`, `render.md`, `ui.md`, `content.md`
- `decisions.md` — open questions and the decision log for all docs

Development planning is in the `planning` folder:

- `milestones.md` — the high-level development milestones
- `milestone-1-sprints.md` — the sprints of milestone 1
- `sprint-0.md` — the detailed plan of sprint 0
- other sprints and milestones have similar files
- `notes/` — assessments and studies written for planning (`todos.md` is for human-written notes only)

Source code is in `src/`, one folder per layer (see "Layered structure" in `docs/architecture.md`). A layer may import only the layers below it; `npm run lint` enforces this.

# Tech Stack

The project is built using TypeScript, plain Three.js for the map (`render/`), React for the UI panels, and zustand for UI state. It is purely client-side and browser-based.
