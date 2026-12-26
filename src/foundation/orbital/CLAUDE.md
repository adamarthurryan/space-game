# orbital/

Pure orbital mechanics on numbers and `Vec3`s. Imports only `math/`. No body IDs, ships or world: code that needs those belongs in `model/`.

- State and elements: `elements.ts`, `frames.ts`. Two bodies: `kepler.ts`, `propagate.ts` (any conic; also mean elements, for bodies on rails).
- `soi.ts` (`laplaceSoiRadius`; `hillAtPeriapsis`, the cap on a non-root star's SOI, S16b-1; `peakOrbitSpeed`, a body on rails' fastest speed, from its mean motion so it holds for a companion star: S16b-47), `passages.ts` (time to an anomaly), `approach.ts` (closest approaches), `lambert.ts`, `integrate.ts` (Dormand–Prince, for burns).
- The world frame is heliocentric ecliptic J2000. All body frames are parallel to it, so a frame change is a translation.
- Hot paths use the `…Into` functions, which don't allocate. Handle ellipses, parabolas and hyperbolas alike.

Tests: `npx vitest run src/foundation/orbital`. Background: "Celestial bodies" and "Trajectories" in docs/architecture.md.
