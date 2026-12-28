# Guide to the `system/` layer

`src/model/system/` is the model of the solar system: what is true about the place, as generated, separate from the game state in `sim/`. It is read-only during play, plain data, and usable without a world. Discovery, mining and other changing state never go here. It imports `math/`, `orbital/` and `content/` (the raw materials). The real solar system (`scenarios/realSystem.ts`) and the system generator (`generation/systems/`) both produce a `BodySystem`, and everything above reads it.

This guide describes the code as it stands after milestone 2, sprint 16b. The design is in [architecture.md](../architecture.md) ("Celestial bodies"); the code cites decisions as `S<sprint>-<n>` (S16b-1 is decision 1 of `planning/sprint-16b.md`).

| File | What it is |
|---|---|
| `body.ts` | `BodySystem` and `Body`: the tree, derived fields, what bodies are like, validation, states, frame changes, per-frame positions |
| `testSystem.ts` | Synthetic systems for tests (`sim/` tests may not import `scenarios/`): `syntheticSystem` (a star, planet and moon), `circularSystem` (an outer planet too, on circular coplanar orbits, for the planning tests), `binarySystem` (a companion M dwarf at 300 AU) and `ringedSystem` (a giant with bright rings and a major moon, and a belt) |

## The body tree

- Types: `BodyId`, `BodyClass` (`'star' | 'planet' | 'dwarf-planet' | 'moon' | 'asteroid' | 'comet'`; only generated systems have comets), `BodyRotation` (pole, `w0`, `wRate`), `BodyInput` (what a generator supplies: `mu`, `radius`, `atmosphereHeight`, `orbit?`, `rotation?`, and the optional facts below), `Body` (adds `major`, `soiRadius?`, `childIds`), `BodySystem { epochJd, rootId, bodies, belts? }`. The class doesn't change the physics: a body is major or minor by its mass.
- **`buildBodySystem(epochJd, inputs, belts?)`** copies the inputs, derives `major` (mass ≥ `MAJOR_MASS_THRESHOLD_KG`, 1e19 kg, or the root), the `soiRadius` of major bodies and `childIds` (by semi-major axis), then validates and throws listing every error.
- `validateBodySystem` returns the errors instead: one star root, positive `mu` and radius, no cycles, periapsis above the parent and apoapsis inside its SOI, `childIds` matching the parent links, and the rules of each fact below.
- **Companion stars** (S16b-1, decision 651): a star other than the root must orbit the root and have `star` info. Its SOI is the smaller of Laplace's and its Hill radius at periapsis (`hillAtPeriapsis`). Every other body's is Laplace's exactly. The root stays fixed at the origin.

## What bodies are like

All optional plain data, set by the generator or the real system and never changed during play:

| Field | On | What it holds |
|---|---|---|
| `star: StarInfo` | Stars, the real Sun included | Type (M, K, G, F), luminosity, temperature, and `phase` (`'subgiant'` or `'red-giant'`), absent on the main sequence |
| `world: WorldFacts` | Generated planets and large moons | The present day: surface type, temperature, air (main gas, pressure, oxygen), ice, ocean, volcanism, surface life. `pressure` is undefined for a body with no surface |
| `deposits: Deposit[]` | Generated bodies | The true geology: material, grade, the hidden `concentration`, tonnes, setting, and the rule that placed it (decision 645). A deposit is a kind of deposit in one setting, not a single ore body |
| `rings: Rings` | Planets, generated or real | Inner and outer edge, bright or faint, composition, mass, optical depth. Render-only: nothing collides with them |

**Belts** are on the system, not a body: `BodySystem.belts` is a list of `Belt`s, ordered outward, each a population round a star (edges, typical e and i, mass, counts by size, composition shares). The named asteroids in a belt are ordinary bodies.

The unions have matching arrays for validation and tests (`SURFACE_TYPES`, `ATMOSPHERE_GASES`, `DEPOSIT_SETTINGS`, `RING_KINDS`, `BELT_CLASSES`, …).

## Functions

- Queries: `getBody` (throws on an unknown ID), `bodyMass`, `bodyDensity` (kg/m³), `soiRadiusOf` (Infinity for the root, 0 for a minor body), `majorChildren`, `ancestors`, `commonAncestor`.
- States: `bodyLocalState(sys, id, t)` (relative to the parent), `bodyWorldState` (relative to the root star), **`bodyStateIn(sys, id, frameId, t)`** and **`changeFrame(sys, s, fromId, toId, t)`**. They go through the lowest common ancestor, to keep precision at docking scale.
- Per frame: `bodyOrder(sys)` (depth first, parents before children: the index order of the map's buffers) and **`bodyWorldPositionsInto(sys, order, t, out)`**, one Kepler solve per body and no allocation.
- Rotation: `bodyPole(b)` and `rotationAngle(b, t)`.

## Testing

`body.test.ts` covers building, every validation error, the companion's SOI, frame changes and JSON round trips on the synthetic systems. The real system is checked against Horizons in `scenarios/realSystem.test.ts`.

## Recipes

**A new fact about bodies:** add an optional field to `BodyInput` with its types here, and a `…Problems` check called from `validateBodySystem`. Keep it plain data. The system is saved whole, so bump `SAVE_VERSION` and add an example to the kitchen sink (see [game.md](game.md)). Then set it in the generator's conversion, the real system, or both, and treat it as optional everywhere it is read.
