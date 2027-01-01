# Guide to the `scenarios/` layer

`src/generation/scenarios/` builds the starting world. Today that means the real solar system at any epoch from 3000 BC to 3000 AD, from transcribed JPL data, the milestone 1 sandbox scenario with its three ships and the spawn presets, the stress scene (sprint 10), and since sprint 13 a scenario in a generated system, with one ship. The system itself is made by the layer below, `systems/` ([generator.md](generator.md)). It imports `foundation/`, `model/` and `systems/`. `store/useWorld.ts` calls `createScenario(SANDBOX_PARAMS)` to make the initial world, and the game menu's New game ▾ and the system browser call it with the parameters of the scenario chosen.

The real solar system is a placeholder for play testing: don't design other layers around it.

This guide describes the code as it stands at step 10 of sprint 16e (milestone 2). The data and frames are discussed in [architecture.md](../architecture.md) and [gameplay-concept.md](../gameplay-concept.md); the code cites decisions as `S<sprint>-<n>` (S1-3 is decision 3 of `planning/archive/sprint-1.md`; from sprint 13 on, the plans are in `planning/`).

## 1. Architecture

| File | What it is |
|---|---|
| `realSystem.ts` | `generateRealSystem(epochJd)`: the 31 bodies of the real solar system plus the 500 SBDB asteroids, with the rings, the belts and the background groups, as a `BodySystem` |
| `data/asteroids.ts` | The 500 asteroids from JPL's Small-Body Database, verbatim (`data/fetch_sbdb.py`) |
| `data/jplPlanets.ts` | JPL Tables 2a and 2b (approximate planet positions), verbatim |
| `data/satellites.ts` | JPL planetary satellite mean elements, verbatim |
| `data/physical.ts` | GM, radius, atmosphere height and IAU rotation for every body, verbatim |
| `data/rings.ts` | The four giants' rings, by body ID (S16b-22) |
| `data/belts.ts` | The main belt and the Kuiper belt as whole populations (S16b-22) |
| `data/background.ts` | The asteroids outside the belts, as populations (sprint 16c): near-Earth asteroids, Trojans, the scattered disc |
| `fixtures/horizons.ts`, `fixtures/horizonsAsteroids.ts` | JPL Horizons state vectors pinned for tests (no network in tests) |
| `fixtures/table2Errors.ts` | The tables' published error bounds, for the tests |
| `fixtures/fetch_horizons.py`, `fixtures/fetch_horizons_asteroids.py` | The one-off scripts that captured the fixtures |
| `scenario.ts` | `ScenarioParams`, `createScenario(params)`, `startScenario(params)` (the world with its generated system's record, sprint 16e), `createSandboxWorld()`, `SANDBOX_PARAMS`, `STRESS_PARAMS`, `generatedParams(seed)` and `SANDBOX_EPOCH_JD` |
| `generatedScenario.ts` | `createGeneratedWorld(seed, …)`: a generated system with the stand-in mothership, its record, and where that ship starts (`standInHome`) |
| `stressScenario.ts` | `createStressWorld(seed, { ships })`: the 100-ship stress scene (S10-17) |
| `sandboxShips.ts` | The sandbox ships, the spawn presets, and `orbitFromInput` (the spawn form's orbit) |
| `lunarMission.ts` | `findTli` and `SMOKE_TLI`: a scanned trans-lunar injection, for tests only |

The flow at startup is:

```
store/useWorld ─▶ createScenario(SANDBOX_PARAMS) ─▶ createSandboxWorld()
                    ├─ generateRealSystem(SANDBOX_EPOCH_JD)   2030-01-01 00:00 TDB
                    │     ├─ planetMeanElements(row, epoch)     × 9 (Mercury … Pluto)
                    │     ├─ satelliteMeanElements(row, epoch)  × 21 moons
                    │     └─ buildBodySystem(epoch, inputs)     system/body.ts
                    ├─ createWorld(system, 0)
                    └─ addShip(createShip(…)) for Kestrel, Tern and Heron
```

A generated scenario takes the other branch of `createScenario`:

```
createScenario(generatedParams(seed)) ─▶ createGeneratedWorld(seed, epochJd, impactLead)
                    ├─ generateSystem({ seed, epochJd })        systems/generate.ts → { system, record }
                    ├─ createWorld(system, 0)
                    ├─ standInHome(system, record.summary)      which body the ship orbits, and how high
                    └─ addShip(createShip(…)) for the Mothership, and the default impact alarm
```

### The real system

- **Bodies.** The Sun; Mercury to Neptune and Pluto; and 21 moons: the Moon, Phobos and Deimos, the four Galileans, Mimas to Iapetus, Miranda to Oberon, Triton and Charon. Phobos and Deimos are under the 1e19 kg threshold, so they are minor (no SOI, no ships). Every other body is major.
- **Planets (S1-3, S1-4).** Each Table 2a/2b row is evaluated at the epoch and stored as the elements at t = 0 plus linear rates. The table's extra terms for the outer planets are linearised at the epoch, which is good near it (the tests measure how good). Earth sits on the Earth–Moon barycentre's orbit, and Pluto on its system barycentre's.
- **Moons (S1-18).** The satellite rows are read as given: P is the sidereal period (of the mean longitude), so n = 2π/P − ω̇ − Ω̇. The apse advances and the node regresses at their fitted periods. Each row has a reference plane (the ecliptic, the planet's equator, or a Laplace plane by its pole). The planet's equator uses the pole the planet spins about, so the Uranian moons come out prograde. The elements are propagated from J2000 to the scenario epoch.
- **Asteroids (S8-20, S8-21, S10-16).** 500 asteroids from JPL's Small-Body Database (`data/asteroids.ts`, fetched by `data/fetch_sbdb.py`), around the Sun: sprint 8's 30 curated ones, kept exactly as first fetched (`SBDB_SAMPLE_FETCHED`), then the 300 largest numbered main-belt asteroids by diameter, the 150 brightest numbered near-Earth asteroids by H and the 20 largest numbered Jupiter trojans (`SBDB_FETCHED`), with no duplicates. Their osculating elements are used as mean elements with no rates, carried to the epoch with n. μ is SBDB's GM, else the diameter at 2.0 g/cm³; a missing diameter comes from H at an albedo of 0.14 (`diameterFromH`), or 50 m for Kamoʻoalewa. Ceres keeps the class `'dwarf-planet'`, the rest are `'asteroid'`; 20 are over 10¹⁹ kg and get SOIs. A name another body has gets the number ("52 Europa", "85 Io"); an asteroid with only a provisional designation has the ID `a<number>` and the designation as its name. `fixtures/horizonsAsteroids.ts` checks six of them against Horizons. The script fetches sequentially with retries, can cache answers (`SBDB_CACHE`), and needs `ssd-api.jpl.nasa.gov` in the session's network.
- **Rings, belts and background groups (S16b-22, sprint 16c).** The four giants have `Body.rings`, and the system has `belts` and `background`, as a generated one does. These are whole populations with counts by size, apart from the 500 asteroids, which are bodies. `background.test.ts` holds the generator's rules up against the real figures. The Sun has `SUN_STAR` as its `StarInfo`.
- **Physical data and spin (S1-9, S1-16).** GM is the body's own (not its system's). Rotation keeps the IAU pole's constant terms and the linear prime meridian, W = W₀ + Ẇ·d, evaluated at the epoch.

## 2. Common patterns

- **Data verbatim, conversion in code (S1-15).** Every file in `data/` is a transcription in the source's own units (au, degrees, days, deg per century), with its URL and retrieval date in the header. Every unit conversion happens in `realSystem.ts`. To check or update a number, compare it with the source directly.
- **Deterministic.** The same epoch gives a deep-equal `BodySystem`, `createSandboxWorld()` gives the same world every time, and `createStressWorld(seed)` the same world for the same seed. The sandbox epoch is fixed so screenshots and smoke checks are reproducible (S2-1). Random generation uses `math/rng.ts` streams, one fork per subsystem (the stress scene forks `'stress'`, and the generator forks its own). A generated scenario is the same for the same seed and `GENERATOR_VERSION`.
- **Pinned fixtures, no network.** Tests compare against Horizons vectors stored in `fixtures/horizons.ts`. The Python script that captured them is kept for reference and never run by the test suite.
- **Generators produce plain inputs.** Generators build `BodyInput[]` and `OrbitState`s, then hand over to `sim/` (`buildBodySystem`, `createShip`, `addShip`). Validation is `sim/`'s: `buildBodySystem` throws listing every problem.
- **Test-only modules are marked.** `lunarMission.ts` (like `system/testSystem.ts`) is used by tests and the smoke test only. It is not a planning tool; those are in `planning/`.
- **No Earth needed.** A spawn preset needs the real Earth or Moon, so `presetRefusal` says why it can't be used in another system, and the spawn form disables it with that reason (S13-28).

## 3. Key files and core functions

### `realSystem.ts`

- `REAL_SYSTEM_RANGE_JD`: 3000 BC Jan 1 to 3000 AD Dec 31, the tables' validity.
- **`generateRealSystem(epochJd)`**: throws `RangeError` outside the range.
- `planetMeanElements(row, epochJd)`, `satelliteMeanElements(row, epochJd)` and `asteroidInput(row, epochJd, takenNames)`: the conversions, exported for tests.

### `scenario.ts`

- `SANDBOX_EPOCH_JD` = 2 462 502.5 (2030-01-01 00:00 TDB).
- **`createSandboxWorld()`**: the real system at that epoch, the clock at 0, the sandbox ships as `ship-1` to `ship-3`, and the default impact alarm (global, 1 h before, dropping to ×1).
- **`ScenarioParams`** (S10-6): `{ kind: 'sandbox'; epochJd } | { kind: 'stress'; ships; seed } | { kind: 'generated'; seed; epochJd; generator }`, what a scenario was made from. `useWorld` keeps it beside the world and a save stores it. `createScenario(params)` builds the world; `scenarioSeed(params)` is the stress scene's number, and 0 for the others: a generated system's seed is text, and stays in its params.
- **`generatedParams(seed)`** builds a generated scenario's params at the sandbox's epoch with today's `GENERATOR_VERSION` (S15-5). Always build them with it: the version tells whether running the generator on the seed again would still give this system.

### `generatedScenario.ts` (S13-26 to S13-35, decisions 638 and 641)

The ship is a stand-in until sprint 18 brings the real mothership and its arrival: one `stand-in-mothership` (about 20.5 km/s) on a circular orbit in the map's plane, so that a transfer leaves in plane.

- **`standInHome(sys, summary)`** → `{ parentId, radius, kind }` chooses where it starts. Among planets with room for its orbit, and from which a trip to a neighbour fits its Δv (`neighbourTripDv`, a Hohmann estimate), it takes the innermost rocky planet of at least 0.3 Earth masses, else the innermost sub-Neptune, else the most massive planet. With no such trip it chooses in the same way among all planets with room; with no room at any planet, a low orbit of the most massive large moon with room; and failing that an orbit round the star, clear of every planet. A companion star is never a home.
- `standInOrbitRadius(sys, summary, id)`: the orbit's radius at a planet, or null with no room. It is the clear radius nearest the preferred one (`preferredOrbitRadius`: a low orbit, or a tenth of a giant's SOI, as leaving a giant's low orbit costs too much), outside every moon's orbit with a margin and within a quarter of the SOI. `nearestClear` is the pure search.
- `standInRadius(sys, id)`: a low orbit clear of the atmosphere. The spawn form uses it for its default altitude where there is no Earth.
- `standInOrbit(sys, home)`: the `OrbitState`.

### `stressScenario.ts`

- **`createStressWorld(seed = 1, { ships = 100 })`** (S10-17), seeded through `fork(rng, 'stress')`, with all 500 asteroids: 40 ships in Earth orbit (LEO to GEO, with 6 co-orbital pairs within 50 km, each follower targeting its leader), 15 lunar, 15 on heliocentric transfers towards Mars and Venus, 10 at Jupiter, 10 prospectors 5 km behind minor bodies they target (the last anchored to its body), and 10 on escape and flyby paths. About half have 1–3 nodes. Since sprint 11 the last 4 free Earth orbiters are Heavy Tankers ("Tanker n") with one long burn each (1–2.5 km/s at 30 min to 6 h, fork `'tankers'`, after the other nodes, so the rest of the scene is unchanged; S11-88). 6 fleets, 3 docked stacks and the anchored root; alarms: the default impact alarm, a global SOI change, an Earth-fleet rendezvous and node alarms. `opts.ships` scales the mix (`stressMix`). The ships are put into the world directly, and `derived` is rebuilt once, as a load does. It is New game ▾ → Stress test (100 ships) in every build, the debug handle's `stress()`, and the scene of `npm run perf` and `test/smoke/perf.mjs`.

### `sandboxShips.ts`

- **`sandboxShips(sys)`**: Kestrel (400 km circular, 51.6°, Earth), Tern (300 × 35 786 km, 28.5°, Earth) and Heron (100 km circular lunar orbit). All are Starships, at t = 0 (S3-13).
- `OrbitInput`: an orbit as the spawn form's fields: parent, periapsis altitude, e, i, Ω, ω, ν, and the reference plane (`'equator'` or `'ecliptic'`).
- **`orbitFromInput(sys, input, t)`**: turns those fields into an `OrbitState`, rotating from the parent's equator into ecliptic axes when asked.
- Spawn presets (S3-14): `SPAWN_PRESETS` lists LEO (400 km), LEO (lunar plane), low lunar orbit (100 km), Earth escape (v∞ 3 km/s), To the Moon, Suborbital (impacts within one orbit), and Heavy Tanker (2200 km, lunar plane; sprint 11). An entry may carry a `designId`, which the spawn form selects with it (S11-85). `presetInput(sys, preset)` gives the form's fields for the fixed ones. The three computed presets depend on where the Moon is at `t`, so `presetOrbit(sys, preset, t)` computes them as a state:
  - `'to-the-moon'`: a transfer from a 200 km periapsis in the Moon's plane, its apoapsis aimed at the Moon's position at arrival by fixed-point iteration, then offset to give a lunar flyby near 1000 km;
  - `'leo-lunar-plane'`: a 200 km circular orbit in the Moon's plane under the Moon, the parking orbit for a trans-lunar injection by hand (S4-19);
  - `'heavy-tanker'`: the same at `HEAVY_TANKER_ALTITUDE` (2200 km), the lowest where a tool's 20-minute departure to the Moon can still be corrected for the finite burn (S11-69).
  `isComputedPreset(p)` tells the two kinds apart.
- `presetRefusal(sys, preset)`: why a preset can't be used in this system ("Needs Earth and the Moon"), or null.

### `lunarMission.ts`

- `findTli(sys, start, opts)`: scans departure times over one orbit and prograde Δv over a range, bisects each bracket of lunar periapsis altitude around 200 km, and returns the cheapest `Tli { dt, dv, lunarPeriapsisAltitude, tEnter }` in the 100 to 300 km band. Times are rounded to seconds and Δv to 1 mm/s, so the smoke test can type them. With `propulsion` (sprint 11, S11-51) it scans impulsively for the window, then flies the node as a finite burn over ±5 time steps and −10/+30 m/s around it.
- `tliNode(start, tli)` makes the node; `lunarArrival(sys, start, node, propulsion?)` evaluates a single-node plan; `starshipPropulsion()` is a full Starship's.
- `SMOKE_TLI` is the result for the lunar-plane preset at the sandbox epoch, flown as a finite burn (`{ dt: 3600, dv: 3.141397 }`, 11 m/s more than the impulsive answer), which the smoke tests type into the node editor.

## 4. Testing

`realSystem.test.ts` is the main check of the whole orbital stack against reality:

- the 31 bodies, their parents and classes, and which are major;
- validity at 20 epochs across the range, and refusal outside it;
- each planet within the tables' published error of Horizons at five epochs from 1000 BC to 2950, and Earth on the Earth–Moon barycentre;
- the linearisation error over spans of years;
- each moon's distance (and angle, where the fit allows) from its parent against Horizons at J2000 and 2025;
- sanity checks: periods against Kepler's third law, the Moon's regressing node and advancing perigee, spin rates and poles (Venus and Uranus backwards, Earth's sidereal day);
- the body tree's exact sums, velocities against finite differences, and JSON round trips on the real data.

`asteroids.test.ts` checks the 500 rows (unique IDs, numbers and names; the 30 unchanged, in order, with pinned values; each list in its orbit range; elements in range; the H estimate; the 20 major ones), and six against Horizons at their element epoch and ten years on. `asteroids.perf.ts` (`npm run perf`) checks that a main-belt crossing with their SOIs stays within 4× the time without them. `stressScenario.test.ts` checks that a seed gives the same world, the ship mix, the fleets, stacks and anchored root, and that every ship has a trajectory.

`generatedScenario.test.ts` checks the stand-in's home over a thousand seeds (a few seconds): that there is one, clear of moons and well inside the SOI; and the cases with no room, a companion star or a hot giant. `aurorae.test.ts`, `depositSites.test.ts` and `generatedSurfaces.test.ts` test `surface/` on real and generated worlds, and live here because that layer may not import a generator; `generatedSurfaces.perf.ts` times whole systems' maps.

`sandboxShips.test.ts` checks each ship's orbit and each preset's outcome (Earth escape in 2 to 6 days, To the Moon entering the Moon's SOI and flying by above the surface, Suborbital impacting within a period), and round trips of `orbitFromInput`. `lunarMission.test.ts` checks that `findTli` finds a low lunar periapsis and that `SMOKE_TLI` still gives a Moon encounter.

## 5. Recipes

**Updating a data row:** change the transcription in `data/` to match the source exactly, in the source's units, and update the header's retrieval date. Run `npm test`: the Horizons comparisons will show whether the result still fits.

**A new real body:** add its physical row to `data/physical.ts` and its elements to `data/satellites.ts` (or the planet table), with sources. The contents test counts the bodies, so update it too.

**A new spawn preset:** add its ID to `SpawnPreset` and `SPAWN_PRESETS`. A fixed orbit gets a case in `presetInput`; one that depends on time gets a function called from `presetOrbit` and an entry in `ComputedPreset`. Add an outcome test in `sandboxShips.test.ts`.

**A new scenario:** add a kind to `ScenarioParams` and a `create…World()` beside `createSandboxWorld` that builds a system, a world and its ships the same way, a case in `createScenario`, and its name in `ui/menu/saveText.ts`. The scenario is saved: add the kind to `SCENARIO_KINDS` in `game/save.ts`, and bump `SAVE_VERSION` if the saved shape changes (see the game guide). Rules that run during the scenario (goals, failure) belong in `game/`, not here.
