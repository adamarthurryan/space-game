# ui/

The React panels around the map. The top layer.

- `layout/` (shell, popovers, sections, the right sidebar's `Inspector` and `InspectorTabs`), `panels/` (inspectors, node editor, the ★ tab's `ActiveShipPanel`; tab labels in `inspectorTabs.ts`), `planner/`, `timeline/`, `fleet/`, `alarms/`, `filters/`, `map/` (toolbar), `menu/` (the game menu; `GeneratedForm.tsx`, the seed form of New game ▾ → Generated system…), `fields/` (inputs), `dev/`.
- Read the world through `store/` selectors, and change it only through the store's wrappers.
- The right sidebar has two tabs (S12-1 in planning/archive/sprint-12.md): ★ (the active ship's Plan, Burn, Target) and Selection. Selecting never switches tabs; actions that need the ★ tab call `useView.revealActive`.
- Section titles stick to the inspector's top or bottom (S12-7): `Inspector` numbers its sections (`layout/useStickySections.ts`), `Section` reads stuck clicks with the pure `layout/stuck.ts`. Keep a section header one line, `--section-header-height` tall, and a `Section` a direct child of its inspector's root element.
- Panel logic is in pure `*Details.ts`, `*Text.ts` and similar files, tested apart from the components.
- Display units: format with `useFormat()`, parse with `parse.ts`. Internal units never reach the screen.
- Colours and spacing come from the tokens in `theme.css` (`theme.test.ts` checks every CSS file). Shortcuts are listed in `keymap.ts`.
- Component tests start with `// @vitest-environment jsdom`.
- The body inspector shows a star's type, luminosity, temperature and mass (S13-30), and every body's density (S14-27), from `panels/bodyDetails.ts`.
- `panels/SystemTree.tsx` puts the star's asteroids and comets under group rows (`GROUPS`, collapsed; S8-22, S14-25). A new grouped class is one entry there.
- A world may have no Earth (generated systems, sprint 13): `layout/noEarth.test.tsx` checks the shell, lists and spawn form in one.

Tests: `npx vitest run src/app/ui`, and `npm run smoke`. The design is docs/interface.md: read the section for your panel.
