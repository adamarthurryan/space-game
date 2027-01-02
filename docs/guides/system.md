# Guide to the `system/` layer

`src/model/system/` is the model of a star system, real or generated: what is true about the place, separate from the game state in `sim/`. It is read-only during play, plain data, and usable without a world: it knows no ships, clock or events. It imports `math/`, `orbital/` and `content/`.

This guide describes the code as it stands at the end of sprint 16e (milestone 2). The rules for each field, with every check, are in the folder's [CLAUDE.md](../../src/model/system/CLAUDE.md), and the design is in [architecture.md](../architecture.md#celestial-bodies). The code cites decisions as `S<sprint>-<n>` (S16b-1 is decision 1 of `planning/sprint-16b.md`; sprints 0 to 12 are in `planning/archive/`).

## 1. Architecture

| File | What it is |
|---|---|
| `body.ts` | `BodySystem` and `Body`: the tree, derived fields, what is known of each body, validation, states, frame changes, per-frame positions |
| `orientation.ts` | The body-fixed frame: `bodyOrientation(body, t)`, `longitudeOf`, and `starTilt`, a body's tilt to its star (moved here from `render/` in sprint 16d) |
| `shape.ts` | The shapes of minor bodies, by their size, density and ID: `shapeOf(body)`, `heightAt(shape, direction)` (sprint 16d) |
| `record.ts` | `SystemRecord`, how a generated system was made: its summary and every body's history, with the types they need (moved here from the generator in sprint 16e). Not saved; `store/systemRecord.ts` has the current game's |
| `recordFacts.ts` | What can be worked out from a record: `massLost`, `interiorHeat`, `lifeUnderIce` |
| `magnetism.ts` | Where a generated world's magnetic axis points, drawn from its surface's seed, for its field and its aurorae alike |
| `testSystem.ts` | Synthetic systems and worlds for tests (see Testing) |

Two generators build a `BodySystem`, both through `buildBodySystem`: `scenarios/realSystem.ts` from JPL's data, and `systems/convert.ts` from a seed. Everything above reads it: `surface/` to work out how worlds look, `sim/` to fly in it, `render/` and `ui/` to show it. A save holds the whole system.

```
BodySystem { epochJd, rootId, bodies, belts?, background? }
  └─ Body = BodyInput (from a generator)  id, name, class, parentId, mu, radius, atmosphereHeight, orbit?, rotation?,
       │                                  star?, world?, deposits?, rings?
       └─ derived once, then stored       major, soiRadius?, childIds
```

## 2. Common patterns

- **Derive once, then store** (S1-10). `major`, `soiRadius` and `childIds` are worked out by `buildBodySystem` and kept as plain data.
- **Validate on the way in.** `buildBodySystem` throws with every problem found, so the code above can trust a system. A new field needs its checks in `validateBodySystem`.
- **Don't assume the real Solar System.** A generated system has no `earth`, `moon` or `sun`: use `rootId`, and look other bodies up. It may have a second star, and a body may lack any of the optional fields.
- **Facts only.** What a player knows, or has mined, will be kept elsewhere by body ID. Nothing here changes during play.

## 3. Key files and core functions

### `body.ts`: the tree

- Types: `BodyId`, `BodyClass` (`'star' | 'planet' | 'dwarf-planet' | 'moon' | 'asteroid' | 'comet'`; only generated systems have comets), `BodyRotation` (pole, `w0`, `wRate`), `BodyInput`, `Body`, `BodySystem`. The class doesn't change the physics: a body is major or minor by its mass.
- **`buildBodySystem(epochJd, inputs, belts?, background?)`** derives `major` (mass ≥ `MAJOR_MASS_THRESHOLD_KG`, 1e19 kg, or the root), the Laplace `soiRadius` of major bodies and `childIds` (by semi-major axis), then validates and throws listing every error. `validateBodySystem` returns the errors instead: one star as the root, positive `mu` and radius, no cycles, periapsis above the parent and apoapsis inside its SOI, `childIds` matching the parent links, and the checks of each optional part below.
- **A second star** (S16b-1): a body of class `'star'` other than the root is a wide companion, a child of the root on rails like a planet. Its SOI is capped at its Hill radius at periapsis (`hillAtPeriapsis`), as Laplace's formula fails for masses alike. The root stays fixed at the origin.
- Queries: `getBody` (throws on an unknown ID), `bodyMass`, `bodyDensity`, `soiRadiusOf` (Infinity for the root, 0 for a minor body), `majorChildren`, `ancestors`, `commonAncestor`.
- States: `bodyLocalState(sys, id, t)` (relative to the parent), `bodyWorldState` (relative to the root), **`bodyStateIn(sys, id, frameId, t)`** and **`changeFrame(sys, s, fromId, toId, t)`**, through the lowest common ancestor to keep precision (S1-11).
- Per frame: `bodyOrder(sys)` (depth first, parents before children: the index order of the map's buffers) and **`bodyWorldPositionsInto(sys, order, t, out)`**, one Kepler solve per body and no allocation.
- Rotation: `bodyPole(b)` and `rotationAngle(b, t)`.

### `body.ts`: what is true of a body

Most of these are filled by the system generator, and [generator.md](generator.md) says where they come from.

| Field | On | What it holds |
|---|---|---|
| `Body.star` (`StarInfo`) | Stars, the real Sun too | Type, luminosity, temperature, and `phase` (`subgiant`, `red-giant`) for an evolved star |
| `Body.world` (`WorldFacts`) | Generated planets and large moons | The present day: surface, temperature, air by gas, water, ice, volcanism, life, surface age, cratering, traits, and what is going on. Since sprint 16d also all that a surface is made from: `seed`, `water`, `dried`, `ice.capEdge`, `cratering.dated` and `cratering.lavaCover`; and since sprint 16e the magnetic `field`, the ocean's `salt` and `onceMolten` |
| `Body.deposits` (`Deposit[]`) | Generated bodies | Material, grade, tonnes, setting and the rule that placed it. `concentration` and `rarity` are hidden numbers: don't show `rarity` anywhere |
| `Body.rings` (`Rings`) | Planets, real or generated | Edges, kind, composition, mass, optical depth. Only drawn: nothing collides with them |
| `BodySystem.belts` (`Belt[]`) | The system | Asteroid and Kuiper belts as whole populations: edges, mass, counts by size, composition |
| `BodySystem.background` (`BackgroundGroup[]`) | The system | Asteroids outside the belts (drifters, Trojans, scattered bodies), as statistics. Neither the sim nor the map reads it |

Ordered lists of the allowed values are exported beside the types (`WORLD_TRAITS`, `ONGOING_PROCESSES`, `LIFE_STATES`, `OCEAN_STATES`, `SURFACE_TYPES`, `DEPOSIT_SETTINGS` …). Compare life with `lifeReached(life, stage)`, as each state includes those before it.

### `orientation.ts`

`bodyOrientation(body, t)` gives a body's axes in ecliptic ones, `longitudeOf(basis, direction)` an east longitude in radians, and `starTilt(system, id)` the tilt to the star, a moon's being measured against its planet's orbit. The map turns spheres by it and `surface/` places seasons by it.

### `shape.ts`

- `hasShape(body)`: whether a body is lumpy and not a ball (asteroids, comets, dwarf planets, moons under the major-body mass), without making its shape.
- `shapeOf(body)`: three axes and smooth lumps, by chance from its ID and radius, or null for a round body. Made when first asked for, kept in a `WeakMap`, never saved. How far it is from round follows from its size and density (`shapeKept`).
- `heightAt(shape, direction)`: how far the ground is, over `radius`, and which way it faces.
- `radius` stays the mean radius, and **the sim, picking and the target reticle go by that ball**, not by the shape.

## 4. Testing

`npx vitest run src/model/system`. Tests here and in `sim/` use the synthetic systems of `testSystem.ts`, not real bodies:

- `syntheticSystem()`: a star, a planet and a moon; `circularSystem()` adds an outer planet on circular coplanar orbits, for the planning tests;
- `binarySystem()`: with a companion red dwarf at 300 AU; `ringedSystem()`: with a ringed giant and a belt;
- `testWorlds()`: hand-made present-day worlds (Earth, Mars, Io, Europa, Titan and others), for code that reads `WorldFacts`.

## 5. Recipes

**A new fact about a body:** add the field to its type in `body.ts` with its checks in `validateBodySystem`, and fill it in the generator (`systems/convert.ts`). The system is saved whole, so bump `SAVE_VERSION` (see [game.md](game.md)), and the generator's `GENERATOR_VERSION`. Add it to `testWorlds()` or `ringedSystem()`, and to the save tests' kitchen sink. How a world looks from its facts is in [surface.md](surface.md).

**A new trait, process or other listed value:** add it to the type and to its ordered list, and its words in `ui/panels/worldText.ts`.
