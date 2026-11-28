# The `planning/` layer

The maneuver planning tools (milestone 1, sprint 7). Pure TypeScript between `sim/` and `game/`: a tool reads the world and returns nodes, and never changes the world. `game/actions.ts` adds the rules and the nodes. The design is in [planning/sprint-7.md](../../planning/sprint-7.md) (S7-11 to S7-24) and [architecture.md](../architecture.md#planning-tools).

## The contract

```ts
type ToolResult = { ok: true; nodes: PlannedNode[]; info: ToolInfo } | { ok: false; error: string };
interface PlannedNode { t: number; dv: LocalDv; label: string } // no ID
```

- Every tool is `(world, shipId, params) → ToolResult`, dispatched by `runTool` (`tools.ts`), an exhaustive switch on `params.tool`. `NEEDS_TARGET` says which tools need `ship.target`.
- `ToolParams` (`types.ts`) is a discriminated union, one member per tool. Adding a tool: a member there, a case in `runTool` (the compiler lists it), an entry in `NEEDS_TARGET`, and in the UI `TOOL_NAMES`, `TOOL_GROUPS`, `defaultParams` and the panel's `Fields` (`ui/planner/`).
- Errors are plain sentences for the player ("Circular orbit", "Mars is the body you orbit"). Game rules (node count, time limits, target knowledge) are not checked here: `game/actions.ts` `previewTool` and `applyTool` do.

## Key files

| File | What it does |
|---|---|
| `types.ts` | `PlannedNode`, `When`, `ToolParams`, `ToolInfo`, `ToolResult` |
| `path.ts` | `planStart` (the path after the plan), `passageOnPath`, `stateOnPath`, `burnTime` (a `When` → a time), `CIRCULAR_ORBIT`. Also used by "Add node ▾" |
| `context.ts` | `burnContext` / `contextAt`: the pre-burn state, parent, μ, radius, ĥ and pole at a burn; `pathWith` (the trajectory through the plan and extra planned nodes, never stored); `draftNodeId` |
| `burn.ts` | `toPlannedNode` (Δv vector → local frame, with the basis execution uses), `rotateAbout`, `apsisRadius`, `alongVelocityFor` (Brent on a resulting apsis) |
| `basic.ts` | Change Pe, Change Ap, Circularise, Change inclination, Change LAN; `rotateInto` (rotate v about r̂ into a plane); `orbitAngles` (i and LAN in the inspector's frame) |
| `plane.ts` | Match planes with target; `targetPlaneNormal` |
| `hohmann.ts` | Pure math: `hohmann`, `hohmannPhase`, `synodicPeriod`, `ejection` |
| `transfer.ts` | Hohmann to target: `hohmannCase`, `findWindow`, the ejection burn and its refinement, the capture node |
| `testKit.ts` | Test-only: ships on the circular test system, `applyResult`, `orbitAfter`, `dvOf` |

## Patterns

- **Start from the plan's end.** `shipStart` → `burnTime` → `contextAt`. Never read `ship.orbit` directly: the plan may already change the orbit, or move the ship to another SOI.
- **Compute a vector, then convert.** Build the Δv in the parent frame (`sub(vNew, v)`), then `toPlannedNode(world.system, c.parentId, c.t, c.pre, dv, label)`. A plane change is `rotateAbout(v, r̂, angle)`; an apsis change is `scale(v̂, alongVelocityFor(...))`.
- **Reference plane:** inclination, LAN, AN and DN use `c.pole` (the parent's equator, or the ecliptic), as the inspector does. Match planes passes the target's normal as the pole to `passageOnPath`.
- **Need the path after a burn?** `pathWith(world, shipId, [node])`, then find the draft node's segment with `draftNodeId(0)`. It's a full patched-conic computation: fine a few times per tool, not in a tight loop.
- **Determinism:** no `Math.random` or wall clock (the lint forbids them); the same world gives the same nodes. `game/toolActions.test.ts` checks that running every tool leaves the world byte-identical.

## Tests

- Analytic checks on the circular coplanar system (`sim/testSystem.ts` `circularSystem`): LEO → GEO against the Hohmann Δvs, `2v·sin(Δi/2)` plane changes, the Hohmann phase and ejection.
- The real system in `game/` (planning tests may not import `gen/`): `hohmann.mars.test.ts` (the January 2031 window) and `planning.done.test.ts` (tool nodes edited, snapped, alarmed and flown to the predicted orbit).
