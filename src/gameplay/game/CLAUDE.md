# game/

Player actions and their rules, and the save format. Imports everything below `app/`.

- `actions.ts`: **every** change a player makes goes through here. It checks the rules and then calls `sim/` or `planning/`. The app calls it through `store/useWorld.ts`.
- `save.ts`: `toSave`, `fromSave`, `SAVE_VERSION`. `fromSave` accepts the scenario kinds in `SCENARIO_KINDS`; add a new kind there. Changing the shape of the saved world means bumping the version; `save.schema.test.ts` compares it with `save.schema.json`. A generator change doesn't bump it (decision 636): the generated params' `generator` records that. Version 4 (sprint 15) added bodies' `world` and the params' `generator`; version 5 (sprint 16) bodies' `deposits`; version 6 (sprint 16b) rings, belts, a star's phase and non-root stars (the kitchen sink has Saturn's rings, a belt and a phase on the Sun); version 7 (sprint 16c) worlds' `surfaceAge`, `traits` and `ongoing`, deposits' `rarity`, the surface `cratered-ice` and the air's `gases` (a record by gas, in `RECORD_KEYS`; Mars in the kitchen sink has a trait, a process and two gases) and the system's `background` groups; version 9 (sprint 16e) worlds' `field`, `salt` and `onceMolten`. Version 8 is migrated (`migrate.ts`, S16e-8): the seed's system is made again, and its three facts copied only if every world is otherwise as saved, else the save is refused. `canLoad` says which versions may load; others are listed greyed with Delete only (`store/saves.ts`' `loadable`).
- `saveKit.ts` is test support.
- `*.done.test.ts` are whole-game acceptance tests of the sprints. `stress.perf.ts` (`npm run perf`) holds the performance budgets.

Tests: `npx vitest run src/gameplay/game`. Background: "State management and persistence" in docs/architecture.md; the rules themselves are in docs/features.md.
