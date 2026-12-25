# content/

Game data as typed TypeScript: module types (one file per kind in `modules/`), resources and ship designs. Importable from any layer, and imports nothing outside itself.

- Look things up through `registry` (`registry.ts`), never by importing a data file elsewhere.
- Units here are kg, m³, N and s, not the internal km.
- IDs are saved in worlds: don't rename one casually.
- The `stand-in-mothership` design and its parts (gas-core engine, hydrogen tank, structure) serve only sprint 13's generated scenario, until sprint 18's mothership (S13-33). The Starship preset is the sandbox's.
- Rules used only by the system generator belong in `generation/systems/`, not here.

Tests: `npx vitest run src/foundation/content` checks IDs, references and value sanity. Background: "Content files" in docs/architecture.md.
