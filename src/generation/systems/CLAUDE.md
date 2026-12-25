# systems/

The procedural system generator (sprint 13, planned in `planning/sprint-13.md`). Imports only `math/`, `orbital/`, `content/` and `model/system/` (lint): no ships, clock or world, so systems can be generated and rated without a game.

- `generate.ts`: `generateSystem({ seed, epochJd })` → `{ system, summary, history }` (S13-1), pure. `STAGES` lists the stages in order; `runStages(seed)` runs them. Built: 1 (cloud) and 2 (disk); the conversion is a stand-in that makes the star alone, until `convert.ts`.
- `types.ts`: the public types (`GenParams`, `GeneratedSystem`, `HistoryEntry`, `SystemSummary`) and the private working ones (`WorkingSystem`, `WorkingBody`, S13-5). Working types never leave this folder.
- `seed.ts`: `seedProblem` / `normaliseSeed` (S13-2), and the streams: `stageRng(seed, stage)` and `bodyRng(stageRng, id)` (S13-3).
- `cloud.ts`: stage 1, the star: type by the mix, mass, luminosity, radius, temperature, age, metal content, early heat (S13-10 to S13-13).
- `disk.ts`: stage 2: mass, lifetime, edges, temperature law and ice lines (S13-14, S13-15).

Rules:

- **A stage is `(ws, rng) => ws`**: a pure function of the working system and its own stream, returning a new working system and leaving its input unchanged (S13-4). Test a stage alone from a hand-made input.
- **Every draw comes from the stage's stream, or a body's stream forked from it**, never from another stage's. Adding a draw must not change other stages or bodies.
- Distances inside the stages are in AU, masses in solar masses (star, disk) or Earth masses (bodies), times in years. Convert to km and GM only in the conversion.
- History entries are plain data (S13-6); body IDs are `gen-star`, `gen-p1`… (S13-9).
- Tunable draws are named constants at the top of each stage file.

Tests: `npx vitest run src/generation/systems`. The recorded seeds in `generate.test.ts` change whenever a draw is added; update them only on purpose.
