# content/

Game data as typed TypeScript: module types (one file per kind in `modules/`), resources and ship designs. Importable from any layer, and imports nothing outside itself.

- Look things up through `registry` (`registry.ts`), never by importing a data file elsewhere.
- Units here are kg, m³, N and s, not the internal km.
- IDs are saved in worlds: don't rename one casually.
- `materials.ts` (S16-8 in planning/sprint-16.md): the 15 raw materials deposits hold (`rawMaterials`, groups, `graded`, `RAW_MATERIAL_IDS` in order) and `DEPOSIT_BANDS`, each grade's band of the hidden number (S16-12; a graded material has lean and rich, and light metals also bulk, as every rock holds some, S16c-35). Separate from `resources` (what ships carry) until milestone 3; imported directly by `model/system/` and the generator, not through `registry`.
- `shortlist.ts`: the system browser's picked systems, a seed and a line saying why (`SHORTLIST`, `shortlistReason(seed)`), imported directly. It follows `planning/notes/systems-16c-close/`. `SHORTLIST_GENERATOR_VERSION` is the generator it was picked for; `generation/systems/shortlist.test.ts` fails when `GENERATOR_VERSION` moves on, so check the lines and then set it.
- The `stand-in-mothership` design and its parts (gas-core engine, hydrogen tank, structure) serve only sprint 13's generated scenario, until sprint 18's mothership (S13-33). The Starship preset is the sandbox's.
- Rules used only by the system generator belong in `generation/systems/`, not here.

Tests: `npx vitest run src/foundation/content` checks IDs, references and value sanity. Background: "Content files" in docs/architecture.md.
