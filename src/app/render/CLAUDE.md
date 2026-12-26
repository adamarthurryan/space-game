# render/

The map, in plain three.js (not React Three Fiber). Imports `store/` and below, never `ui/`.

- `Scene.tsx` hosts `MapRenderer.ts`, which runs the stages of `stages.ts` each frame over one shared `MapFrame` of plain arrays.
- `layers/`: one class per kind of object, with `update(frame, view)`, an optional `sync(world)` and `dispose()`. Rebuild three.js objects only when the set of entities changes, never per frame.
- Projection, picking, decluttering, fades and `camera/` are pure modules, tested without three.js.
- Positions are float64 and relative to a moving origin before they reach the GPU (`precision.ts`).
- Avoid allocating per frame. `perfStats.ts` times the stages.
- `bodyStyle.ts` gives each body's colours and maps. A star is coloured by `StarInfo.temperature` (S13-29). A body with a `world` (generated planets and large moons) takes its generic map and tint from its present-day surface and temperature (`worldSurface`, S15-33, S15-34; a gaseous planet's map by mass, `SUB_NEPTUNE_MAX_EARTH_MASSES`), and its atmosphere shell from its main gas, hazy from 10 bar (`worldAtmosphere`, S15-35); `main: 'none'` means no shell. The maps in colour (`COLOUR_LOOKS`: ocean, continental, lava) are multiplied by a near-white `mapColor`, the tint being only the flat sphere's before the map loads. Generated small bodies and small moons (IDs `gen-…`, no `world`) are tinted by density, `smallBodyTint` (S14-26), as are large moons' icy and cratered surfaces. Every generated tint varies a little by ID. Real bodies keep their own maps and tints, or `genericLook` by class, mass and density. Paths that need only the marker's colour use `bodyColor` (cheap; `bodyStyle` allocates). The six procedural generic maps are made by `scripts/textures/generic.py`.
- `viewFilters.ts`: which orbits, trajectories and nodes the Filters panel lets the layers draw; asteroids' and comets' orbits are on demand (S8-22, S14-25).
- `camera/framing.ts`: a planet's view fits its outermost major moon, but stops at a gap of more than 3 × between moons, so a far captured one doesn't widen it. The main star's ignores a companion star; the companion's shows the main star (S16b-24). `maxDistance(sys)` is the farthest zoom: 5e10 km, or 5.2 × a companion's semi-major axis, so its whole orbit fits (S16b-48). The clip planes are here too.
- `debugHandle.ts` is the dev-only `window.__spaceGame` that the smoke tests drive (`stress()` and `generated(seed)` start those scenarios).

Tests: `npx vitest run src/app/render` (`noEarth.test.ts` runs the stages on a generated system), and `npm run smoke`. Background: "Units, precision and rendering scale" in docs/architecture.md, and the map sections of docs/interface.md.
