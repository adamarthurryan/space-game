# surface/

What each generated planet and large moon looks like, made from its saved facts (sprint 16d; `S16d-<n>` in the code is a decision of `planning/sprint-16d.md`). Pure functions: facts → placed features → physical layers over the sphere → a colour map. Imports only `math/`, `orbital/` and `model/system/` (and may import `content/`), by lint.

**Being built.** Sprint 16d's step 1 agreed the types; every function but `frozenWater` throws (`notBuilt.ts`) until the step its message names, and nothing in the app calls them.

- `input.ts`: `SurfaceInput`, all a surface is made from, `SurfaceFrame`; `surfaceInputOf(system, id)` (null for a body that keeps a generic or real map) and `surfaceKey(input)`.
- `frozen.ts`: `frozenWater({ world, tilt, frame })` says where frozen water lies and how far (S16d-12): everywhere, polar caps, the night side, a belt along the equator, or only craters near the poles.
- `features.ts`: `surfaceFeatures(input)` gives the `Feature`s and each deposit's `DepositSite`.
- `layers.ts`: `surfaceLayers(…)` gives rows of `SurfaceLayers` (elevation, `UNITS` index, wear, temperature); `surfaceAt(…)` one point's.
- `paint.ts`: `paint(layers, input, band)` gives the pixels, `cloudMap(input, spec)` the cloud shell; `SURFACE_VERSION`, raised when the same input would give other pixels.

Rules:

- **A surface reads only `SurfaceInput`,** and `surfaceInputOf` only the `BodySystem` (S16d-18): never `generation/` or a body's history. A fact a surface needs and doesn't have goes on `WorldFacts`, saved.
- **Layers first, colour second** (S16d-9): only `paint.ts` and what it uses know a colour.
- **Every chance comes from `world.seed`** (S16d-17), through `createRng` and one `fork` per purpose, so that a new feature never moves an old one.
- **Noise is sampled on the sphere** (S16d-19), at each pixel's unit vector: no seam, no pinching at the poles.
- Nothing made here is saved. A deposit's place is worked out, not stored (S16d-4).
- Directions on a body come from `bodyOrientation` and `longitudeOf` (`model/system/orientation.ts`): radians, east longitudes.

Tests: `npx vitest run src/model/surface` (only `frozen.test.ts` until step 3); hand-made worlds are `testWorlds()` in `model/system/testSystem.ts`.
