# planning/

The maneuver planning tools: pure functions from the world to proposed nodes. They never change the world.

- `tools.ts`: `runTool` solves a tool and corrects its burns; `solveTool` is the impulsive dispatch. `types.ts`: `ToolParams`, `ToolResult`, `PlannedNode`.
- Solve impulsively, then `finite.ts` corrects each burn so that, flown as a finite burn, it meets the tool's own goal.
- `context.ts` and `path.ts` give the state and path at a burn. One file per tool or family otherwise.
- Errors are plain sentences shown to the player. Game rules (node count, time limits) are checked in `game/actions.ts`, not here.
- A new tool: a member of `ToolParams`, a case in `solveTool`, an entry in `NEEDS_TARGET`, then its fields and text in `app/ui/planner/`.

Tests: `npx vitest run src/gameplay/planning`, with `testKit.ts`; flights on the real system are in `game/*.done.test.ts`. Background: "Planning tools" in docs/architecture.md.
