# render/

The map, in plain three.js (not React Three Fiber). Imports `store/` and below, never `ui/`.

- `Scene.tsx` hosts `MapRenderer.ts`, which runs the stages of `stages.ts` each frame over one shared `MapFrame` of plain arrays.
- `layers/`: one class per kind of object, with `update(frame, view)`, an optional `sync(world)` and `dispose()`. Rebuild three.js objects only when the set of entities changes, never per frame.
- Projection, picking, decluttering, fades and `camera/` are pure modules, tested without three.js.
- Positions are float64 and relative to a moving origin before they reach the GPU (`precision.ts`).
- Avoid allocating per frame. `perfStats.ts` times the stages.
- `bodyStyle.ts` gives each body's colours and maps. A star is coloured by `StarInfo.temperature`; generated planets are tinted by kind and temperature from `planetLooks.ts`, which runs the generator again on the scenario's seed (the kind isn't saved, S13-7) and falls back on mass and density (S13-29). Generated moons and small bodies (IDs `gen-…`) are tinted by density alone, `smallBodyTint` (S14-26). Real bodies keep their own maps and tints.
- `viewFilters.ts`: which orbits, trajectories and nodes the Filters panel lets the layers draw; asteroids' and comets' orbits are on demand (S8-22, S14-25).
- `camera/framing.ts`: a planet's view fits its outermost major moon, but stops at a gap of more than 3 × between moons, so a far captured one doesn't widen it.
- `debugHandle.ts` is the dev-only `window.__spaceGame` that the smoke tests drive (`stress()` and `generated(seed)` start those scenarios).

Tests: `npx vitest run src/app/render` (`noEarth.test.ts` runs the stages on a generated system), and `npm run smoke`. Background: "Units, precision and rendering scale" in docs/architecture.md, and the map sections of docs/interface.md.
