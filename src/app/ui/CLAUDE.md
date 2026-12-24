# ui/

The React panels around the map. The top layer.

- `layout/` (shell, popovers, sections), `panels/` (inspectors, node editor), `planner/`, `timeline/`, `fleet/`, `alarms/`, `filters/`, `map/` (toolbar), `menu/` (the game menu), `fields/` (inputs), `dev/`.
- Read the world through `store/` selectors, and change it only through the store's wrappers.
- Panel logic is in pure `*Details.ts`, `*Text.ts` and similar files, tested apart from the components.
- Display units: format with `useFormat()`, parse with `parse.ts`. Internal units never reach the screen.
- Colours and spacing come from the tokens in `theme.css` (`theme.test.ts` checks every CSS file). Shortcuts are listed in `keymap.ts`.
- Component tests start with `// @vitest-environment jsdom`.

Tests: `npx vitest run src/app/ui`, and `npm run smoke`. The design is docs/interface.md: read the section for your panel.
