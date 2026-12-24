# Guide to the `system/` layer

`src/model/system/` is the model of the solar system: what is true about the place, as generated, separate from the game state in `sim/`. It is read-only during play, plain data, and usable without a world. Composition, geology and radiation belts will be added here in later milestones. It imports `math/` and `orbital/`.

| File | What it is |
|---|---|
| `body.ts` | `BodySystem` and `Body`: the tree, derived fields, validation, states, frame changes, per-frame positions |
| `testSystem.ts` | A synthetic star, planet and moon for tests (`sim/` tests may not import `scenarios/`); `circularSystem` adds an outer planet on circular coplanar orbits for the planning tests |

### `body.ts`

- Types: `BodyId`, `BodyClass` (`'star' | 'planet' | 'dwarf-planet' | 'moon'`), `BodyRotation` (pole, `w0`, `wRate`), `BodyInput` (what a generator supplies: `mu`, `radius`, `atmosphereHeight`, `orbit?`, `rotation?`), `Body` (adds `major`, `soiRadius?`, `childIds`), `BodySystem { epochJd, rootId, bodies }`.
- **`buildBodySystem(epochJd, inputs)`**: derives `major` (mass ≥ `MAJOR_MASS_THRESHOLD_KG`, 1e19 kg, or the root), the Laplace `soiRadius` of major bodies and `childIds` (by semi-major axis), then validates and throws listing every error. `validateBodySystem` returns the errors instead: one star root, positive `mu` and radius, no cycles, periapsis above the parent and apoapsis inside its SOI, and `childIds` matching the parent links.
- Queries: `getBody` (throws on an unknown ID), `bodyMass`, `soiRadiusOf` (Infinity for the root, 0 for a minor body), `majorChildren`, `ancestors`, `commonAncestor`.
- States: `bodyLocalState(sys, id, t)` (relative to the parent), `bodyWorldState` (heliocentric), **`bodyStateIn(sys, id, frameId, t)`** and **`changeFrame(sys, s, fromId, toId, t)`**.
- Per frame: `bodyOrder(sys)` (depth first, parents before children: the index order of the map's buffers) and **`bodyWorldPositionsInto(sys, order, t, out)`**, one Kepler solve per body and no allocation.
- Rotation: `bodyPole(b)` and `rotationAngle(b, t)`.
