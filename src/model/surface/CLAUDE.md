# surface/

What each generated planet and large moon looks like, made from its saved facts (sprint 16d; `S16d-<n>` in the code is a decision of `planning/sprint-16d.md`). Pure functions: facts → placed features → physical layers over the sphere → a colour map. Imports only `math/`, `orbital/` and `model/system/` (and may import `content/`), by lint.

**Being built.** Four families are drawn so far: old ice (`cratered-ice`), cratered rock (`cratered`), wet worlds (`continental`, `arid`, `ocean`) and giants (`gaseous`). `familyOf(world)` is null for the rest, which the map shows with the shared generic maps, and `surfaceLayers` throws for them: never draw one family as another. The app makes the maps in a worker (`app/store/surfaceJob.ts`), layers in chunks of rows and then the painting in steps. `cloudMap` throws until sprint 16d's step 9 (`notBuilt.ts`), and `SurfaceFeatures.sites` is empty until its step 10.

- `input.ts`: `SurfaceInput`, all a surface is made from; `surfaceInputOf(system, id)` (null for a body that keeps a generic or real map) and `surfaceKey(input)`. `frame.ts`: `surfaceFrameOf`, the facing and leading points of a locked body; the leading one is 90° **west** of the facing one.
- `features.ts`: `surfaceFeatures(input)` gives the `Feature`s, for any kind of world: basins and ice scars, lava plains, seas, ice caps, a giant's storms.
- `layers.ts`: `surfaceLayers(…)` gives rows of `SurfaceLayers` (elevation, `UNITS` index, wear, `mix`, temperature); `surfaceAt(…)` one point's, as on a map 2048 wide. `mix` is how much of a unit's darker second material is in it (dust in ice, iron-rich rock). `units.ts` lists the units; add at the end.
- `kinds/`: a family's `Prepare` makes its ground ready once for a map's width, then gives one place's values. `ground.ts` has the types and `levelFor(share, value)`, the level that covers exactly a share of the sphere. `wetGround.ts` finds the sea's and the lava's levels, for the map and for the features alike; `giantFacts.ts` what a giant's heat, mass and spin make of it (haze, winds, bands, storms), for its layers and its colours.
- `craters.ts`: how many craters, how old, their shapes on rock and ice, when a basin on ice sinks to a scar (`relaxationOf`), and the grid that finds those near a place. `relief.ts`, `noise.ts`, `sphere.ts`, `climate.ts` (temperature by place): what every family builds on.
- `frozen.ts`: `frozenWater({ world, tilt, frame })` says where frozen water lies and how far (S16d-12): everywhere, polar caps, the night side, a belt along the equator, or only craters near the poles.
- `paint.ts`: `paint(layers, input, band)` gives the pixels, of a **whole** map (it reads relief from the ground round about); `startPainting` does the same in `paintSteps` steps; `palette.ts` the colours and the one stretch; `SURFACE_VERSION` (`version.ts`), raised when the same input would give other pixels.

Rules:

- **A surface reads only `SurfaceInput`,** and `surfaceInputOf` only the `BodySystem` (S16d-18): never `generation/` or a body's history. A fact a surface needs and doesn't have goes on `WorldFacts`, saved.
- **Layers first, colour second** (S16d-9): only `paint.ts` and `palette.ts` know a colour.
- **The sea covers the facts' share** (`water.cover`), and lava on a world with seas its share of the *dry* ground. A giant has no ground: its `mix` is how deep and dark its clouds are, and its elevation 0.
- **Every chance comes from `world.seed`** (S16d-17), through `createRng` and one `fork` per purpose, so that a new feature never moves an old one.
- **Every size of map is the same world.** A small map leaves out the finest craters and octaves, and no more: draw craters largest first, and take levels and places from what doesn't depend on the width.
- **Noise is sampled on the sphere** (S16d-19), at each pixel's unit vector: no seam, no pinching at the poles. For a field asked at every pixel use `octavesOf(noise, …)`, made once, which keeps what a row's neighbours share; `fbm` is for places in no order.
- Nothing made here is saved. A deposit's place is worked out, not stored (S16d-4).
- Directions on a body come from `bodyOrientation` and `longitudeOf` (`model/system/orientation.ts`): radians, east longitudes.

Tests: `npx vitest run src/model/surface`, on small maps, with the hand-made inputs of `testInputs.ts` (from `testWorlds()` in `model/system/testSystem.ts`). Generated worlds are checked in `generation/scenarios/generatedSurfaces.test.ts`, as this layer may not import the generator. Timings: `npm run perf` (`surface.perf.ts` here, whole systems in `generation/scenarios/generatedSurfaces.perf.ts`). To look: `npm run surfaces -- --kind cratered --out <dir>`.
