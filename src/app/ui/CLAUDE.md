# ui/

The React panels around the map. The top layer.

- `layout/` (shell, popovers, sections, the right sidebar's `Inspector` and `InspectorTabs`), `panels/` (inspectors, node editor, the ★ tab's `ActiveShipPanel`; tab labels in `inspectorTabs.ts`), `planner/`, `timeline/`, `fleet/`, `alarms/`, `filters/`, `map/` (toolbar), `menu/` (the game menu; `GeneratedForm.tsx`, the seed form of New game ▾ → Generated system…), `systems/` (the system browser, a wide page of the menu), `fields/` (inputs), `dev/`.
- Read the world through `store/` selectors, and change it only through the store's wrappers.
- The right sidebar has two tabs (S12-1 in planning/archive/sprint-12.md): ★ (the active ship's Plan, Burn, Target) and Selection. Selecting never switches tabs; actions that need the ★ tab call `useView.revealActive`.
- Section titles stick to the inspector's top or bottom (S12-7): `Inspector` numbers its sections (`layout/useStickySections.ts`), `Section` reads stuck clicks with the pure `layout/stuck.ts`. Keep a section header one line, `--section-header-height` tall, and a `Section` a direct child of its inspector's root element.
- Panel logic is in pure `*Details.ts`, `*Text.ts` and similar files, tested apart from the components.
- Display units: format with `useFormat()`, parse with `parse.ts`. Internal units never reach the screen.
- Colours and spacing come from the tokens in `theme.css` (`theme.test.ts` checks every CSS file). Shortcuts are listed in `keymap.ts`.
- Component tests start with `// @vitest-environment jsdom`.
- The body inspector shows a star's type, luminosity, temperature and mass (S13-30), every body's density and a moon's direction, with or against its planet's spin (S14-27), from `panels/bodyDetails.ts`. A body with a `world` (generated planets and large moons) has a World section for everyone (S15-37; words in the pure `panels/worldText.ts`, units by `formatTemperature` and `formatPressure`). With Settings → Developer → Show generator history on, a generated body's History section follows, closed at first (`store/generatedHistory.ts`; "The generator has changed since this save…" when the versions differ).
- `panels/HistoryList.tsx`: a body's history, sorted by time, one line per entry, shared by the inspector and the browser's History expanders. Its words are in the pure `historyText.ts` (`timeText`, `entryLine`: stage 6 by `ruleText`, stages 1 to 5 by `STAGE_EVENTS`, which `historyText.test.ts` checks against the generator's source; `changesText`, a stage 6 entry's changed values). A new event logged by stages 1 to 5 needs a line there.
- `panels/SystemTree.tsx` puts the star's asteroids and comets under group rows (`GROUPS`, collapsed; S8-22, S14-25). A new grouped class is one entry there.
- `systems/` (S14-28 to S14-37 in planning/sprint-14.md): `SystemBrowser.tsx` (range, filters, layout), `SystemTable.tsx` (draws only the rows in view, from the fixed `ROW_HEIGHT`; one tab stop, arrow keys select), `SystemDiagram.tsx` (planets coloured by `lookOf`: the present-day surface, or the kind with none; tokens `--color-surface-*`) and `SystemDetail.tsx` (runs `generateSystem` again for the selected seed; each planet's and large moon's `worldLine`, and a History expander per body, S15-39). Columns and words are in the pure `systemText.ts`; the row window and the diagram's scale in the pure `browserLayout.ts`. System distances there are always in AU, to match the diagram; radii follow the unit settings.
- A menu page's button carries `data-opens="<page>"`, so Back gives it the focus.
- A world may have no Earth (generated systems, sprint 13): `layout/noEarth.test.tsx` checks the shell, lists and spawn form in one.

Tests: `npx vitest run src/app/ui`, and `npm run smoke`. The design is docs/interface.md: read the section for your panel.
