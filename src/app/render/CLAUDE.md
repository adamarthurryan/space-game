# render/

The map, in plain three.js (not React Three Fiber). Imports `store/` and below, never `ui/`.

- `Scene.tsx` hosts `MapRenderer.ts`, which runs the stages of `stages.ts` each frame over one shared `MapFrame` of plain arrays.
- `layers/`: one class per kind of object, with `update(frame, view)`, an optional `sync(world)` and `dispose()`. Rebuild three.js objects only when the set of entities changes, never per frame.
- Projection, picking, decluttering, fades and `camera/` are pure modules, tested without three.js.
- Positions are float64 and relative to a moving origin before they reach the GPU (`precision.ts`).
- Avoid allocating per frame. `perfStats.ts` times the stages.
- `debugHandle.ts` is the dev-only `window.__spaceGame` that the smoke tests drive.

Tests: `npx vitest run src/app/render` (`noEarth.test.ts` runs the stages on a generated system), and `npm run smoke`. Background: "Units, precision and rendering scale" in docs/architecture.md, and the map sections of docs/interface.md.
