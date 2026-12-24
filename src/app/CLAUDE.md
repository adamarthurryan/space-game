# app/

The browser: the only group that may use React, three.js or zustand. `store/` → `render/` → `ui/`.

- Change the world only through the action wrappers in `store/useWorld.ts`.
- Put logic in pure modules with their own tests, and keep components and three.js layers thin.
- Check visible changes with `npm run smoke` (`node test/smoke/run.mjs map ships` for some files; see `.claude/skills/run-app`).
