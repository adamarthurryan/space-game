# Current Status

Milestone 1, sprints 0 to 11 are complete. See `planning/milestone-1-sprints.md` for the next sprints.

# Scripts

- `npm run dev` — Vite dev server
- `npm run build` — type check (`tsc -b`) and production build
- `npm run preview` — serve the production build
- `npm test` — Vitest, once (`npm run test:watch` to watch)
- `npm run lint` — ESLint, including the layer and determinism rules
- `npm run format` / `npm run format:check` — Prettier (code only; Markdown is excluded)
- `npm run smoke` — headless-browser checks of the running app shell, map, ships, maneuver nodes, the timeline, the usability review, fleets, alarms and filters, targets and the planning tools, and textures and the porkchop planner, the sprint 8b changes, rendezvous and docking, finite burns (`burns.mjs`), and saves (needs Google Chrome; see `.claude/skills/run-app`). One Vite server, files four at a time, the GPU if there is one (`SMOKE_GPU=0` for SwiftShader); `node test/smoke/run.mjs map ships` runs some. `npm run smoke:perf` — the stress scene's browser frame-time report (`perf.mjs`), not in `smoke`. `node test/smoke/screens.mjs <dir>` (manual, not in `smoke`) writes screenshots of the main screens at 1440 × 900
- `npm run perf` — wall-clock timing checks: the stress scene's headless sim budgets, the tool-preview benchmark, and the asteroids' trajectory cost (`src/**/*.perf.ts`, separate from `npm test`)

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
- `milestone-1-build-log.md` — quick build log of milestone 1 sprints
- `sprint-0.md` — the detailed plan of sprint 0
- other sprints and milestones have similar files
- `notes/` — assessments and studies written for planning 

Source code is in `src/`, one folder per layer (see "Layered structure" in `docs/architecture.md`). A layer may import only the layers below it; `npm run lint` enforces this.

# Tech Stack

The project is built using TypeScript, plain Three.js for the map (`render/`), React for the UI panels, and zustand for UI state. It is purely client-side and browser-based.
