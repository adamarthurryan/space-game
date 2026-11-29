# The `planning/` layer

The maneuver planning tools (milestone 1, sprints 7 to 9). Pure TypeScript between `sim/` and `game/`: a tool reads the world and returns nodes, and never changes the world. `game/actions.ts` adds the rules and the nodes. The design is in [planning/sprint-7.md](../../planning/sprint-7.md) (S7-11 to S7-24), [planning/sprint-8.md](../../planning/sprint-8.md) (S8-2 to S8-19), [planning/sprint-9.md](../../planning/sprint-9.md) (S9-16 to S9-19) and [architecture.md](../architecture.md#planning-tools).

## The contract

```ts
type ToolResult = { ok: true; nodes: PlannedNode[]; info: ToolInfo } | { ok: false; error: string };
interface PlannedNode { t: number; dv: LocalDv; label: string } // no ID
```

- Every tool is `(world, shipId, params) → ToolResult`, dispatched by `runTool` (`tools.ts`), an exhaustive switch on `params.tool`. `NEEDS_TARGET` says which tools need `ship.target`.
- `ToolParams` (`types.ts`) is a discriminated union, one member per tool. Readout values stay in internal units; `ReadoutUnit` `'m'` and `'m/s'` only ask for metres in the display, and `'check'` is 1 or 0 (✓ or ✗). Adding a tool: a member there, a case in `runTool` (the compiler lists it), an entry in `NEEDS_TARGET`, and in the UI `TOOL_NAMES`, `TOOL_GROUPS`, `defaultParams` and the panel's `Fields` (`ui/planner/`).
- Errors are plain sentences for the player ("Circular orbit", "Mars is the body you orbit"). Game rules (node count, time limits, target knowledge) are not checked here: `game/actions.ts` `previewTool` and `applyTool` do.

## Key files

| File | What it does |
|---|---|
| `types.ts` | `PlannedNode`, `When`, `ToolParams`, `ToolInfo`, `ToolResult` |
| `path.ts` | `planStart` (the path after the plan), `passageOnPath`, `stateOnPath`, `burnTime` (a `When` → a time), `CIRCULAR_ORBIT`. Also used by "Add node ▾" |
| `context.ts` | `burnContext` / `contextAt`: the pre-burn state, parent, μ, radius, ĥ and pole at a burn; `pathWith` (the trajectory through the plan and extra planned nodes, never stored); `draftNodeId`, `afterNode`, `encounterSegment` (the segment inside a target's SOI after the first draft node), `hasSoi`, `secant` |
| `burn.ts` | `toPlannedNode` (Δv vector → local frame, with the basis execution uses), `rotateAbout`, `apsisRadius`, `alongVelocityFor` (Brent on a resulting apsis) |
| `basic.ts` | Change Pe, Change Ap, Circularise, Change inclination, Change LAN; `rotateInto` (rotate v about r̂ into a plane); `orbitAngles` (i and LAN in the inspector's frame) |
| `plane.ts` | Match planes with target; `targetPlaneNormal` |
| `hohmann.ts` | Pure math: `hohmann`, `hohmannPhase`, `synodicPeriod`, `ejection` |
| `transfer.ts` | Hohmann to target: `hohmannSetup`, `windowFrom`, `hohmannWindow`, the ejection burn, the Arrival Pe refinement (S8-14), the capture node or velocity match; Return from moon (S8-13) |
| `ejection.ts` | `ejectionBurn` (the burn on a parking path that leaves along a v∞, refused beyond `maxDeclination`), `ejectionCost` (the same burn's Δv in closed form, for the porkchop), `hyperbolaVelocity` |
| `aim.ts` | `impactParameter`, `aimOffset`, `bVector` and `wantedB` (the arrival hyperbola's miss vector), `defaultArrivalAltitude` |
| `lambertTransfer.ts` | Intercept at time and the porkchop's picked cell: `lambertCase`, the aim point, the differential correction (to the aim point, then to the B-vector at SOI entry), the arrival; `minTofs`, `cheapestTof` |
| `biElliptic.ts` | `biElliptic` (the math) and the Bi-elliptic tool |
| `porkchop.ts` | `porkchopSpec` (plain data for the worker), `porkchopRows` and `mergeRows` (the grid), `defaultPorkchopParams`, `nextWindows`, `cheapestNear`, `cellTimes` |
| `rendezvous.ts` | The Rendezvous tools (S9-16 to S9-19): `rendezvousSetup` (a ship or minor-body target in the plan start's SOI, else refused), `approachesOnPath` (`sim/proximity` `approachesOn` on the path after the plan or a draft path; distances from a minor body's surface, clamped at 0), Match velocity (one node at `t_ca − lead`), Fine-tune (a Lambert first guess, the cheapest over the revolutions that fit or no burn if better, then Newton on the miss vector at the re-searched approach, ≤ 6 passes, under 1 m), Intercept target (a 48 × 32 `porkchopRows` grid in process, cells whose arc dives through the parent masked by `interceptClearance`, golden sections, then `lambertTransfer` with the velocity match); `defaultInterceptTargetParams` |
| `testKit.ts` | Test-only: ships on the circular test system, `applyResult`, `orbitAfter`, `dvOf` |

## Patterns

- **Start from the plan's end.** `shipStart` → `burnTime` → `contextAt`. Never read `ship.orbit` directly: the plan may already change the orbit, or move the ship to another SOI.
- **Compute a vector, then convert.** Build the Δv in the parent frame (`sub(vNew, v)`), then `toPlannedNode(world.system, c.parentId, c.t, c.pre, dv, label)`. A plane change is `rotateAbout(v, r̂, angle)`; an apsis change is `scale(v̂, alongVelocityFor(...))`.
- **Reference plane:** inclination, LAN, AN and DN use `c.pole` (the parent's equator, or the ecliptic), as the inspector does. Match planes passes the target's normal as the pole to `passageOnPath`.
- **Need the path after a burn?** `pathWith(world, shipId, [node])`, then find the draft node's segment with `draftNodeId(0)`. It's a full patched-conic computation: fine a few times per tool, not in a tight loop.
- **Refining on the patched path.** A conic answer (Hohmann, Lambert) is a first guess; the path through it crosses SOIs that move. Refine with `secant` on one number (a burn's size against an apsis or a periapsis), or with Lambert's Newton step on the three burn components, measuring the miss on `pathWith`. Keep steps small (a trust region), accept only improvements, and keep the first guess if the refinement wanders off.
- **Work for the worker** takes plain data, not a `World`: build a spec on the main thread (`porkchopSpec`), and keep the per-cell function pure (`porkchopRows`), so the job table (`store/jobTable.ts`) can run it in chunks.
- **Determinism:** no `Math.random` or wall clock (the lint forbids them); the same world gives the same nodes. `game/toolActions.test.ts` checks that running every tool leaves the world byte-identical.

## Tests

- Analytic checks on the circular coplanar system (`sim/testSystem.ts` `circularSystem`): LEO → GEO against the Hohmann Δvs, `2v·sin(Δi/2)` plane changes, the Hohmann phase and ejection.
- The real system in `game/` (planning tests may not import `gen/`): `hohmann.mars.test.ts` (the January 2031 window), `planning.done.test.ts` (tool nodes edited, snapped, alarmed and flown to the predicted orbit), `lambert.mars.test.ts` (the porkchop's windows against the published oppositions, and an applied cell meeting Mars) and `transfers.done.test.ts` (sprint 8's tools flown through).
- `rendezvous.test.ts` (plan tests 16–19) builds passing ships by propagating an offset state back from the approach time, on the circular system plus a 5 km minor body; Intercept target is checked against a 400 × 300 brute-force grid with the same clearance mask.
- `porkchop.test.ts` checks that the grid is the same however it is chunked, and matches a direct Lambert solve per cell.
