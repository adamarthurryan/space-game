# sim/

The world: ships, stacks, maneuver nodes, trajectories, clock, events, alarms, docking. Imports `foundation/` and `system/`.

- `world.ts`: `World`, `createWorld`, `addShip`, `advanceWorld` (one frame), `rebuildDerived` (after a load).
- `trajectory.ts`: `computeTrajectory` gives patched conics and thrust segments. Segments have a `kind`: handle them with an exhaustive switch and `assertNever`.
- `maneuver.ts` and `burn.ts` (nodes flown as finite burns), `events.ts` (handlers), `proximity.ts` (approaches, docking), `alarms.ts`, `upcoming.ts`, `stack.ts`, `target.ts`, `fleet.ts`.
- A companion star is a major child like a planet, but its SOI is a large part of its distance and its mass is like its parent's: bound a body's speed with `peakOrbitSpeed`, not from the parent's μ (S16b-47 in planning/sprint-16b.md). `binaryFlight.test.ts` flies through one.
- `World` is plain data; everything in `world.derived` must be rebuildable from the rest. A saved shape change means bumping `SAVE_VERSION`.
- Results must not depend on when a search ran, so that a reloaded game has the same future.
- `advanceWorld` runs at up to ×10⁷ with 100 ships: check `npm run perf` after touching a hot path.
- Player rules don't belong here.

Tests: `npx vitest run src/model/sim`, on `system/testSystem.ts`, not real bodies. Background: "Trajectories", "Closest approach and docking detection", "Clock and event queue" and "Alarms" in docs/architecture.md.
