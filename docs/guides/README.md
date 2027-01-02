# Code guides

These guides describe the code in `src/` as of the end of sprint 16e, in milestone 2 (those of layers it left alone say sprint 16d): one guide per layer, covering its architecture, its common patterns, its key files and its core functions, with recipes for common changes. They are for human coders and reviewers. They are not a source of architectural truth: where they disagree with [architecture.md](../architecture.md), [features.md](../features.md) or [interface.md](../interface.md), those win, and the guide should be fixed.

## The layers

The layers, lowest first. A layer may import only the layers below it, plus `content/`; `npm run lint` enforces this (`eslint.config.js`). Three are held to less, so that worlds can be made, drawn and observed without a game: `surface/` and `systems/` may import only `math/`, `orbital/`, `system/` and `content/`, and `sensing/` only `math/`, `system/`, `surface/` and `content/`.

| Layer | Guide | What it is |
|---|---|---|
| `math/` | [math.md](math.md) | Float64 vectors, units, calendar and sim time, root finding, seeded RNG, priority queue |
| `orbital/` | [orbital.md](orbital.md) | Pure orbital mechanics: elements, Kepler, propagation, frames, SOI, passages, Lambert, closest approaches, the burn integrator |
| `system/` | [system.md](system.md) | The model of a star system, real or generated: the body tree, orbits on rails, frames, SOIs, and what is true of each body (its present day, deposits, rings), belts, spin and shape |
| `surface/` | [surface.md](surface.md) | How each generated world looks, from its saved facts: features, physical layers, colour maps, clouds, aurorae (sprint 16d) |
| `sensing/` | No guide of its own: its [CLAUDE.md](../../src/model/sensing/CLAUDE.md), and [section 17](world-rendering.md#the-same-worlds-in-real-units-the-sensors-view) of `world-rendering.md` | What a telescope's sensors make of a world, in real units (sprint 16e) |
| `sim/` | [sim.md](sim.md) | The world: ships, stacks, maneuver nodes and their finite burns, patched-conic trajectories with thrust segments, clock, events, alarms, proximity and docking |
| `scenarios/` | [scenarios.md](scenarios.md) | The real solar system from JPL data with 500 SBDB asteroids, the sandbox, stress and generated scenarios, spawn presets |
| `systems/` | [generator.md](generator.md) | The procedural system generator: the six stages, each body's history, worlds, traits, deposits, the statistics tools, and what is planned |
| `surface/` to `render/` | [world-rendering.md](world-rendering.md) | How a generated world is drawn, from its saved facts to the screen: its ground, clouds and aurorae, the maps, the worker, and the light in the shaders. A living guide, as `generator.md` is |
| `planning/` | [planning.md](planning.md) | The maneuver planning tools: pure functions from the world to nodes, corrected for finite burns |
| `game/` | [game.md](game.md) | Player actions and their rules, and the save format |
| `store/` | [store.md](store.md) | The zustand stores: the world and its version, view state, saves and settings, the system browser, the sensors view; the job workers and generated worlds' maps |
| `render/` | [render.md](render.md) | The three.js map: frame stages, layers, camera, picking, overlays; and the sensors view's own renderer |
| `ui/` | [ui.md](ui.md) | The React panels: shell, sidebar, inspectors, toolbar, timeline, the game menu, the system browser, the sensors view, the keymap |
| `content/` | [content.md](content.md) | Game data as typed TypeScript, importable from any layer: modules, designs, resources, raw materials, the shortlist of systems, telescopes |

In `src/` they are grouped into five folders, `foundation/` (`math/`, `orbital/`, `content/`), `model/` (`system/`, `surface/`, `sensing/`, `sim/`), `generation/` (`scenarios/`, `systems/`), `gameplay/` (`planning/`, `game/`) and `app/` (`store/`, `render/`, `ui/`). The guides name a file by its layer, without the group: `sim/world.ts` is `src/model/sim/world.ts`. See "Layered structure" in [architecture.md](../architecture.md). `knowledge/`, `economy/` and `routes/` are in the lint's layer list but have no code yet.

## Rules that hold across layers

- **Below `app/`, code is pure and deterministic.** No React, three.js or zustand, and no `Math.random`, `Date` or `performance.now` (use `math/rng.ts` and the sim clock). The lint enforces both. `test/lint/layers.test.ts` proves that the rules fire.
- **The world is plain data.** Everything in `World` except `world.derived` survives a JSON round trip, and `derived` is rebuildable from the rest. A save is that data (`game/save.ts`); changing its shape means bumping `SAVE_VERSION` (the schema test says so).
- **Internal units are km, s, kg, km/s and radians** everywhere below `ui/`. Content files use kg, m³, N and s. Display formatting is in `ui/format.ts`, in the units the player chose (`store/settings.ts`, through `useFormat()`).
- **Every player action goes through `game/actions.ts`**, called through `store/useWorld.ts`'s wrappers.
- **Code cites decisions** as `S<sprint>-<n>` (decision n of `planning/archive/sprint-<sprint>.md` for sprints 0 to 12, and of `planning/sprint-<sprint>.md` from 13 on) or by number in [decisions.md](../decisions.md), or, for those that only concerned milestone 1, in [decisions-milestone-1.md](../../planning/archive/decisions-milestone-1.md) under the same numbers. Keep the citations when you edit the code.
- **Tests sit next to the code** (`*.test.ts`, and `*.test.tsx` for components in jsdom), and `npm run smoke` checks the running app. `npm run perf` runs the wall-clock timing checks (`*.perf.ts`: the stress scene's sim budgets, the asteroids' trajectory cost, generated systems' rows and surface maps), separately; tests that measure wall time go there, not in `npm test`. Before finishing a change, `npm test`, `npm run lint`, `npm run build` and `npm run format:check` should pass, and `npm run smoke` too for visible changes.
