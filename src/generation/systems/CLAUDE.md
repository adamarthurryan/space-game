# systems/

The procedural system generator (sprint 13, planned in `planning/sprint-13.md`). Imports only `math/`, `orbital/`, `content/` and `model/system/` (lint): no ships, clock or world, so systems can be generated and rated without a game.

- `generate.ts`: `generateSystem({ seed, epochJd })` → `{ system, summary, history }` (S13-1), pure. `STAGES` lists the stages in order; `runStages(seed)` runs them. Built: 1 (cloud), 2 (disk), 3 (cores) and 4 (migration); the conversion is a stand-in that makes the star alone, until `convert.ts`.
- `types.ts`: the public types (`GenParams`, `GeneratedSystem`, `HistoryEntry`, `SystemSummary`) and the private working ones (`WorkingSystem`, `WorkingBody`, S13-5). Working types never leave this folder.
- `seed.ts`: `seedProblem` / `normaliseSeed` (S13-2), and the streams: `stageRng(seed, stage)` and `bodyRng(stageRng, id)` (S13-3).
- `cloud.ts`: stage 1, the star: type by the mix, mass, luminosity, radius, temperature, age, metal content, early heat (S13-10 to S13-13).
- `disk.ts`: stage 2: mass, lifetime, edges, temperature law and ice lines (S13-14, S13-15).
- `cores.ts`: stage 3: cores placed outward from the inner edge (S13-16), recipe by zone (S13-17), mass from the feeding zone's solids, growth time, gas and ice giants (S13-18), e and i (S13-21). `coreOutcome(star, disk, a, draws)` is the pure rule for one core; `drawCore(bodyRng)` makes all of a body's draws up front, so pushing a core outward re-evaluates without new draws. Tuned so that about half of systems have a gas giant (more round heavier stars) and each has 2 to `MAX_PLANETS` (14).
- `spacing.ts`: the spacing rule (12 mutual Hill radii, S13-16): `mutualHillRadius`, `hillSeparation`, `spacedEnough`, `minOuterDistance`, and `spacingViolations(bodies, starMass)` for migration (S13-20) and the tests. Holds `EARTH_MASSES_PER_SUN`.
- `migration.ts`: stage 4 (S13-19 to S13-21): one event at most, `none`, `compact-chain`, `hot-giant` or `grand-tack`, picked by `chooseMigration` from the stage's first draw, with odds by whether the system has a gas giant (chains boosted round M dwarfs), falling back to `none` when `migrationPossible` says the event can't happen there. `applyMigration(ws, kind, draws, rng)` applies one event (for tests); `resolvePairs` then removes or merges the smaller of each pair too close (S13-20): ejected or collided by the larger's Safronov number, a collision adding its ingredients to the larger. Every system keeps `MIN_PLANETS` (2): a hot giant needs a planet beyond it, the grand tack's thinning spares the heaviest, and a too-close pair in a two-planet system is pushed apart ('scattered'). Survivors of a giant's move get their e and i stirred (the baseline e and i come from stage 3). Bodies leave stage 4 sorted by distance; `migrationGiant` names the giant that moved.
- `physical.ts`: radius from mass and ingredients (S13-22; solid after Zeng 2016, Neptunian and Jovian exponents from Chen & Kipping 2017, anchored to Neptune and Jupiter), density, surface gravity.

Rules:

- **A stage is `(ws, rng) => ws`**: a pure function of the working system and its own stream, returning a new working system and leaving its input unchanged (S13-4). Test a stage alone from a hand-made input.
- **Every draw comes from the stage's stream, or a body's stream forked from it**, never from another stage's. Adding a draw must not change other stages or bodies.
- Distances inside the stages are in AU, masses in solar masses (star, disk) or Earth masses (bodies), times in years. Convert to km and GM only in the conversion.
- History entries are plain data (S13-6); body IDs are `gen-star`, `gen-p1`… (S13-9).
- Tunable draws are named constants at the top of each stage file.

Tests: `npx vitest run src/generation/systems`. `cores.test.ts` and `migration.test.ts` each run all the stages over a thousand seeds (about half a second) for spacing, counts, the gas-giant share and the migration mix. The recorded seeds in `generate.test.ts` change whenever a draw is added; update them only on purpose.
