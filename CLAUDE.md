# Current Status

Milestone 1 (the orbital sandbox, sprints 0 to 12) is complete and closed. Milestone 2 (Discovery) is planned as sprints 13 to 23 in `planning/milestone-2-sprints.md`. Sprints 13 (star, disk and planets; `planning/sprint-13.md`), 14 (moons, small bodies and the system browser; `planning/sprint-14.md`) and 15 (histories; `planning/sprint-15.md`) are complete. Sprint 16 (deposits and life; `planning/sprint-16.md`) is complete. Sprint 16b (wide binaries, red giants, belts and rings; `planning/sprint-16b.md`) is complete. Sprint 16c (body-level diversity; `planning/sprint-16c.md`) is complete, reviewed with the user. Sprint 16d (generated surfaces; `planning/sprint-16d.md`) is complete, reviewed with the user (`planning/notes/16d-questions.md`). Sprint 16e (real units, cached maps and the sensors view; `planning/sprint-16e.md`) is built, all 16 steps, and **waits for its closing look with the user** (`planning/notes/16e-closing-look.md`): it isn't closed until their answers are in. Its decisions are 688 to 705, and the answers of look 2 are in `planning/notes/16e-questions.md`. Sprint 16f (climate, the map and the real worlds) follows it, and is to be planned in detail first. Open questions are under "Needed for milestone 2" in `docs/gameplay-ideas.md`.

# Scripts

- `npm run dev` — Vite dev server
- `npm run build` — type check (`tsc -b`) and production build
- `npm run preview` — serve the production build
- `npm test` — Vitest, once (`npm run test:watch` to watch)
- `npm run lint` — ESLint, including the layer and determinism rules
- `npm run format` / `npm run format:check` — Prettier (code only; Markdown is excluded)
- `npm run smoke` — headless-browser checks of the running app shell, map, ships, maneuver nodes, the timeline, the usability review, fleets, alarms and filters, targets and the planning tools, and textures and the porkchop planner, the sprint 8b changes, rendezvous and docking, finite burns (`burns.mjs`), the inspector tabs (`sidebar.mjs`), the sensors view and its picture, in parts of their own (`sensors-shell`, `-picture`, `-points`, `-eye`, `-heat`, `-smear`, `-edge`, `-pixels`, `-auto`, `-stack` and `-shadows`), generated systems, with a companion star, a red giant and bright rings, and the real belts (`generated.mjs`), the system browser and a system's moons and comets (`systems.mjs`), generated worlds' own maps (`surfaces.mjs`), maps kept on disk and made in the background (`cache.mjs`), the shaders against their TypeScript twins and six worlds close up against recorded pictures (`shaders.mjs`; `SHADERS_RECORD=1` records them anew), and saves (needs Google Chrome; see `.claude/skills/run-app`). One Vite server, files four at a time, the GPU if there is one (`SMOKE_GPU=0` for SwiftShader); `node test/smoke/run.mjs map ships` runs some, and `sensors` all the sensors view's parts. `npm run smoke:perf` — the stress scene's browser frame-time report (`perf.mjs`; `PERF_SEED=seed-4` for one generated world close up, `PERF_SENSORS=1` for the sensors view's picture), not in `smoke`. `node test/smoke/screens.mjs <dir>` (manual, not in `smoke`) writes screenshots of the main screens, three generated systems, six kinds of generated world close up and three worlds through three telescopes at 1440 × 900
- `npm run perf` — wall-clock timing checks: the stress scene's headless sim budgets, the tool-preview benchmark, the asteroids' trajectory cost, the cost of generated systems' rows, and the time to make surface maps (`src/**/*.perf.ts`, separate from `npm test`)
- `npm run systems` — statistics over many generated systems, by star type, with companions, evolved stars, rings and belts (`npm run systems -- --count 1000 --from 1 --prefix seed-`; `--csv` for one line per system, `--detail` for detailed body statistics beside the hand-classified Solar System, `--help` for the rest)
- `npm run describe -- <seed …> [--real] --out <dir>` — readable markdown tables of whole systems at the present day, one file each (star, companion, planets and their moons, deposits, belts, small bodies, history digest); `--real` for the Solar System, `--brief` for a short report (summary, resources, one table, the worlds worth reading about; written paragraphs come from the `--list` file), `--list` and `--omnibus` for a list with notes gathered in one file (`--help`)
- `npm run surfaces -- [seed | seed/body …] --out <dir>` — generated worlds' maps as PNG files, with a contact sheet for each kind of world (`--kind cratered --count 36`, `--level 0|1|2`, `--help`)
- `node scripts/surfaces/sizes.mjs <seed …>` — in Chrome, how long a system's maps take to make, pack and store with `--workers` n, and their sizes; `--mode sizes` compares ways of packing (`planning/notes/16e-sizes.md`; `--help`); by hand, with nothing else running
- `npm run orbits -- <seed …>` — runs generated systems' planets forward, each pulling on the others, and says which systems came apart (`--count`, `--orbits` or `--years`, `--inner <au>`, `--help`); by hand, not in `npm test`

For the rest of milestone 2, `docs/guides/generator.md` is a living guide to the system generator: at the end of each sprint, and at each look checkpoint, bring it up to date with what changed in `src/generation/systems/` (and with what was decided or planned for it), and update the "last brought up to date" line at its top. `docs/guides/world-rendering.md`, its companion from a world's saved facts to the screen, is kept up to date in the same way when `src/model/surface/` or how bodies are drawn (`src/app/render/`, `src/app/store/surfaces.ts` and `surfaceJob.ts`) changes.

Research references are gathered in `docs/bibliography.md`: each source, the facts taken from it and the files that use them. Whenever you consult a new outside source (paper, book, dataset, standard, web page), or take a new fact from one already listed, add it there in the same change, saying if it was quoted from memory or not checked. Keep the inline citation in the code as well.

Before finishing a change, `npm test`, `npm run lint`, `npm run build` and `npm run format:check` should pass, and `npm run smoke` too for visible changes.

# Project Description

The goal of this project is to create a space exploration game and orbital mechanics simulator. The game is to be a roguelike with randomly generated scenarios either in the real solar system or in a fictional solar system.

The core mechanic of the game is planning orbital mechanics and maneuvers.

The principle view of the game is a map of a solar system, with the position, trajectories maneuver notes of ships indicated.

# Project Structure

The concept and architecture of the game are documented in the `docs` folder:

- `gameplay-concept.md` — vision and setting, in brief
- `features.md` — game systems and rules, built or decided, each with its milestone (what the game does)
- `gameplay-ideas.md` — the inbox: unconfirmed ideas and open gameplay questions. Not rules; when one is settled, move it to `features.md` and log it in `decisions.md`
- `architecture.md` — technical design (how it is built)
- `interface.md` — UI design
- `guides/` — entries in this folder are only for use use of human coders and reviewers - they are not a source of architectural truth 
- `guides/README.md` — index of the code guides, one per layer as built: `math.md`, `orbital.md`, `system.md`, `surface.md`, `sim.md`, `scenarios.md`, `planning.md`, `game.md`, `store.md`, `render.md`, `ui.md`, `content.md`, `generator.md` for `systems/` and `world-rendering.md` for how generated worlds are made and drawn, across `surface/`, `store/` and `render/` (two living guides, kept up to date at the end of each sprint and at each look)
- `ideas/` — research notes on possible directions (e.g. `orbital-motion-models.md`, options beyond patched conics). Nothing in it is decided or scheduled
- `decisions.md` — open questions, and the decisions that later milestones build on

Development planning is in the `planning` folder:

- `milestones.md` — the high-level development milestones
- `milestone-2-sprints.md` — the current milestone's sprint list
- `notes/` — assessments and studies written for planning
- `archive/` — milestone 1's sprint plans, sprint list, build log and decisions. **Don't read it for new work**; open it only to look up a decision the code cites
- new sprint plans go in `planning/` itself, and are archived when their milestone closes

Source code is in `src/`, in five groups of layers, lowest first (see "Layered structure" in `docs/architecture.md`):

- `foundation/` — `math/`, `orbital/`, `content/`: pure tools and game data
- `model/` — `system/` (the solar system, read-only during play), `surface/` (how generated worlds look, from their saved facts; sprint 16d), `sensing/` (what a telescope's sensors make of a world; sprint 16e), `sim/` (ships, trajectories, clock, events)
- `generation/` — `scenarios/` (starting worlds); `systems/` (the procedural system generator)
- `gameplay/` — `planning/` (maneuver tools), `game/` (player actions, saves)
- `app/` — `store/`, `render/`, `ui/`

A layer may import only the layers below it; `npm run lint` enforces this.

# Working on one area

Each group and layer folder has a short `CLAUDE.md` with its entry points, rules and tests. Start there, and read only the layers it depends on, through their exports. In `docs/architecture.md` and `docs/interface.md`, read the sections for your area, not the whole file; search `docs/decisions.md` for a decision's number or topic rather than reading it through. A number that isn't there is in `planning/archive/decisions-milestone-1.md`, and `S<sprint>-<n>` in the code is decision n of `planning/archive/sprint-<sprint>.md`. When a change alters a layer's entry points or rules, update its `CLAUDE.md`.

# Tech Stack

The project is built using TypeScript, plain Three.js for the map (`render/`), React for the UI panels, and zustand for UI state. It is purely client-side and browser-based.
