# scenarios/

Starting worlds. Imports `foundation/` and `model/`.

- `scenario.ts`: `ScenarioParams` (kept in saves), `createScenario(params)`, `createSandboxWorld()`.
- `sandboxShips.ts` (the ships, spawn presets, `presetOrbit`, `orbitFromInput`), `stressScenario.ts` (100 ships, for performance).
- `realSystem.ts` and `data/`: the real solar system. It is a **placeholder for play testing**: don't design other layers around it, and don't copy its structure into the generator.
- `data/asteroids.ts` is 7,000 lines of data: don't read it whole. Data files are verbatim transcriptions in the source's units; convert in `realSystem.ts`.
- `lunarMission.ts` is test support. The smoke tests type its `SMOKE_TLI`.
- Rules that run *during* a scenario belong in `gameplay/game/`.

Tests: `npx vitest run src/generation/scenarios`. Many tests in other layers build `createSandboxWorld()`, so run them all after changing it.
