# math/

General numerical tools. Imports nothing outside itself; knows nothing of orbits or bodies.

- `vec3.ts`: float64 `{x, y, z}` functions; the `…Into` variants write to an `out` and don't allocate.
- `units.ts`: constants and conversions. Internal units are km, s, kg, km/s and radians everywhere below `ui/`.
- `rng.ts`: the only source of randomness. `createRng(seed)`, and `fork(rng, 'name')` for one stream per subsystem, so new features don't reshuffle existing seeds; `forkTwice` is a fork of a fork, without the stream between.
- `roots.ts` (bisect, Brent), `time.ts` (Julian dates, sim time), `pqueue.ts` (the event queue).

Tests: `npx vitest run src/foundation/math`
