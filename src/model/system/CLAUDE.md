# system/

The model of the solar system, and what the system generator produces. Imports only `math/` and `orbital/` (and may import `content/`). It must be usable without a world: no ships, clock or events.

- `body.ts`: `buildBodySystem(epochJd, inputs)` derives and validates a `BodySystem`; `getBody`; positions (`bodyLocalState`, `bodyWorldState`, `bodyStateIn`, `bodyWorldPositionsInto`); `changeFrame`; `bodyMass` and `bodyDensity`.
- `Body.star` (`StarInfo`: type, luminosity, temperature) is set on stars only, the real Sun included (S13-8); validation checks it.
- `Body.world` (`WorldFacts`: surface, temperature, air and pressure, ice, ocean, volcanism, life) is a generated planet's or large moon's present day (S15-3 in planning/sprint-15.md, decision 636); the real system has none. Validation checks a positive, finite temperature, a pressure ≥ 0 when given, and an `atmosphereHeight` of 0 for an airless world.
- `Body.deposits` (`Deposit`: material, grade, hidden `concentration`, `tonnes`, `setting`, `rule`; S16-9 in planning/sprint-16.md, decision 645) is a generated body's true geology; the real system has none. Validation checks a known material (`content/materials.ts`), a grade its `DEPOSIT_BANDS` has, a concentration in (0, 1], positive finite tonnes, a known `DepositSetting` and a rule.
- `BodyClass` includes `'comet'` (S14-5), which only generated systems use. The classes don't change the physics: a body is major or minor by its mass.
- Read-only during play. Never store discovery, extraction or other changing state here.
- Plain data that survives a JSON round trip. It is saved whole, so a new field means bumping `SAVE_VERSION` (`gameplay/game/save.ts`).
- States move between frames through the lowest common ancestor, to keep precision at docking scale.
- Bodies under 10¹⁹ kg are minor and have no SOI.
- `testSystem.ts` (test support) has small synthetic systems. Prefer it to the real solar system.

Tests: `npx vitest run src/model/system`. Background: "Celestial bodies" in docs/architecture.md.
