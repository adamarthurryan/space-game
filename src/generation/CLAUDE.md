# generation/

What builds a starting state. Deterministic: randomness only through `math/rng.ts`, one fork per subsystem.

- `scenarios/`: starting worlds, with ships; it may import `systems/` (the generated scenario).
- `systems/` (built in sprints 13 and 14): the procedural system generator, and the statistics that compare many systems. It may import only `math/`, `orbital/`, `content/` and `model/system/` (lint), so that systems can be generated and rated without a game. Its evolving working bodies are private types, converted to the `system/` model by its last step. Direction: "World generation" in docs/features.md, and "Generation pipeline" in docs/architecture.md. You don't need `sim/`, `gameplay/` or `app/` to work on it.
