# scenarios/

Starting worlds. Imports `foundation/`, `model/` and `generation/systems/`.

- `scenario.ts`: `ScenarioParams` (kept in saves: `sandbox`, `stress`, `generated`), `createScenario(params)`, `createSandboxWorld()`, `generatedParams(seed)`. A generated scenario's params are `{ kind: 'generated', seed, epochJd, generator }`, `generator` being the `GENERATOR_VERSION` that made it (S15-5 in planning/sprint-15.md): build them with `generatedParams`, so it is today's.
- `generatedScenario.ts`: a generated system (S13-26 in planning/sprint-13.md) with the stand-in mothership (its own design, `stand-in-mothership`, ~ 20.5 km/s: S13-33) and the default impact alarm. `standInPlanet(system, summary)` (innermost rocky planet ≥ 0.3 M⊕, else the innermost sub-Neptune (sprint 15), else the most massive, among planets whose SOI has room and from which `neighbourTripDv`, an estimated Hohmann trip and capture to a neighbour, fits `STAND_IN_TRIP_DV`; so no hot giants unless nothing else fits: S13-35), `standInRadius` (a low orbit), `standInOrbitRadius` (the low orbit, or a tenth of a giant's SOI: S13-34; clear of every moon and its SOI, since the generator keeps moons out of 7 to 15% of a giant's SOI: S14-13), `standInOrbit(sys, summary, id)` (circular, in the map plane, so transfers leave in plane). The spawn form reuses `standInRadius` for its default altitude with no Earth.
- `sandboxShips.ts` (the ships, spawn presets, `presetOrbit`, `orbitFromInput`, `presetRefusal`: presets need Earth and the Moon), `stressScenario.ts` (100 ships, for performance).
- `realSystem.ts` and `data/`: the real solar system. It is a **placeholder for play testing**: don't design other layers around it, and don't copy its structure into the generator.
- `data/asteroids.ts` is 7,000 lines of data: don't read it whole. Data files are verbatim transcriptions in the source's units; convert in `realSystem.ts`.
- `lunarMission.ts` is test support. The smoke tests type its `SMOKE_TLI`.
- Rules that run *during* a scenario belong in `gameplay/game/`.

Tests: `npx vitest run src/generation/scenarios`. `generatedScenario.test.ts` checks the stand-in over a thousand seeds (a few seconds). Many tests in other layers build `createSandboxWorld()`, so run them all after changing it.
