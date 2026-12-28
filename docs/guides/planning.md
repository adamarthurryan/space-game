# The `planning/` layer

The maneuver planning tools (milestone 1, sprints 7 to 9, corrected for finite burns in sprint 11). This guide describes the code as it stands after milestone 2, sprint 16b. Pure TypeScript between `sim/` and `game/`: a tool reads the world and returns nodes, and never changes the world. `game/actions.ts` adds the rules and the nodes. The design is in [planning/archive/sprint-7.md](../../planning/archive/sprint-7.md) (S7-11 to S7-24), [planning/archive/sprint-8.md](../../planning/archive/sprint-8.md) (S8-2 to S8-19), [planning/archive/sprint-9.md](../../planning/archive/sprint-9.md) (S9-16 to S9-19), [planning/archive/sprint-11.md](../../planning/archive/sprint-11.md) (S11-18 to S11-22, S11-59 to S11-70, S11-87) and [architecture.md](../architecture.md#planning-tools).

## The contract

```ts
// What a tool's own solver returns: impulsive nodes, and per node what its finite burn must achieve.
type ToolSolution =
  | { ok: true; nodes: PlannedNode[]; info: ToolInfo; goals: (BurnGoal | null)[] }
  | { ok: false; error: string };
// What runTool returns: the nodes corrected for finite burns, and their burns (parallel to nodes).
type ToolResult =
  | { ok: true; nodes: PlannedNode[]; info: ToolInfo; burns: PlannedBurn[] }
  | { ok: false; error: string };
interface PlannedNode { t: number; dv: LocalDv; label: string } // no ID
```

- Every tool is `(world, shipId, params) → ToolSolution`, dispatched by `solveTool` (`tools.ts`), an exhaustive switch on `params.tool`. **`runTool`** calls it and corrects the result for finite burns (below), so callers outside `planning/` (`previewTool`, `applyTool`, the draft) only ever see corrected nodes. `NEEDS_TARGET` says which tools need `ship.target`.
- `ToolParams` (`types.ts`) is a discriminated union, one member per tool. Readout values stay in internal units; `ReadoutUnit` `'m'` and `'m/s'` only ask for metres in the display, and `'check'` is 1 or 0 (✓ or ✗). Adding a tool: a member there, a case in `solveTool` (the compiler lists it), an entry in `NEEDS_TARGET`, and in the UI `TOOL_NAMES`, `TOOL_GROUPS`, `defaultParams` and the panel's `Fields` (`ui/planner/`).
- Errors are plain sentences for the player ("Circular orbit", "Mars is the body you orbit"). Game rules (node count, time limits, target knowledge) are not checked here: `game/actions.ts` `previewTool` and `applyTool` do.

## Key files

| File | What it does |
|---|---|
| `types.ts` | `PlannedNode`, `When`, `ToolParams`, `ToolInfo`, `BurnGoal`, `PlannedBurn`, `ToolSolution`, `ToolResult` |
| `tools.ts` | `solveTool` (the impulsive dispatch), `runTool` (solve, time `{ after }`, correct), `NEEDS_TARGET` |
| `finite.ts` | The finite-burn correction (sprint 11): the goal builders `apsisGoal` (with `apsisMiss`), `circularGoal`, `planeGoal`, `velocityGoal` and `passageRetime`; `correctBurn` (fallbacks, Newton with `minNormStep`); `correctPlannedNodes` (a tool's nodes in time order, with `PlannedBurn`s); `afterBurn`, `lastBurnSegment`; the tolerances `APSIS_TOL`, `ECC_TOL`, `PLANE_TOL`, `SPEED_TOL` |
| `path.ts` | `planStart` (the path after the plan, from the end of the last reached burn), `passageOnPath`, `stateOnPath`, `burnTime` (a `When` → a time), `CIRCULAR_ORBIT`. Also used by "Add node ▾" |
| `context.ts` | `burnContext` / `contextAt`: the pre-burn state, parent, μ, radius, ĥ and pole at a burn; `pathWith` (the trajectory through the plan and extra planned nodes, never stored: the ship's own nodes as finite burns, the extra ones impulsive unless `{ finite: true }`); `draftNodeId`, `afterNode`, `encounterSegment` (the segment inside a target's SOI after the first draft node), `hasSoi`, `secant` |
| `burn.ts` | `toPlannedNode` (Δv vector → local frame, with the basis execution uses), `rotateAbout`, `apsisRadius`, `alongVelocityFor` (Brent on a resulting apsis, bracketed by a scan outwards from no change of speed, so it finds the smallest burn and not a false root near zero speed) |
| `basic.ts` | Change Pe, Change Ap, Circularise, Change inclination, Change LAN; `rotateInto` (rotate v about r̂ into a plane); `orbitAngles` (i and LAN in the inspector's frame) |
| `plane.ts` | Match planes with target; `targetPlaneNormal` |
| `hohmann.ts` | Pure math: `hohmann`, `hohmannPhase`, `synodicPeriod`, `ejection` |
| `transfer.ts` | Hohmann to target: `hohmannSetup`, `windowFrom`, `hohmannWindow`, the ejection burn, the Arrival Pe refinement (S8-14), the capture node or velocity match; Return from moon (S8-13) |
| `ejection.ts` | `ejectionBurn` (the burn on a parking path that leaves along a v∞, refused beyond `maxDeclination`), `ejectionCost` (the same burn's Δv in closed form, for the porkchop), `hyperbolaVelocity` |
| `aim.ts` | `impactParameter`, `aimOffset`, `bVector` and `wantedB` (the arrival hyperbola's miss vector), `defaultArrivalAltitude` |
| `lambertTransfer.ts` | Intercept at time and the porkchop's picked cell: `lambertCase`, the aim point, the differential correction (to the aim point, then to the B-vector at SOI entry; up to `LAMBERT_PASSES` = 16 Newton passes each, since from a wide orbit about a giant the first guess can miss by AU), the arrival. An encounter still more than 10 km from the one asked is refused ("The correction misses the arrival periapsis (…)"), never planned silently; `minTofs`, `cheapestTof` |
| `biElliptic.ts` | `biElliptic` (the math) and the Bi-elliptic tool |
| `porkchop.ts` | `porkchopSpec` (plain data for the worker), `porkchopRows` and `mergeRows` (the grid), `defaultPorkchopParams`, `nextWindows`, `cheapestNear`, `cellTimes` |
| `rendezvous.ts` | The Rendezvous tools (S9-16 to S9-19): `rendezvousSetup` (a ship or minor-body target in the plan start's SOI, else refused), `approachesOnPath` (`sim/proximity` `approachesOn` on the path after the plan or a draft path; distances from a minor body's surface, clamped at 0), Match velocity (one node at `t_ca − lead`), Fine-tune (a Lambert first guess, the cheapest over the revolutions that fit or no burn if better, then Newton on the miss vector at the re-searched approach, ≤ 6 passes, under 1 m), Intercept target (a 48 × 32 `porkchopRows` grid in process, cells whose arc dives through the parent masked by `interceptClearance`, golden sections, then `lambertTransfer` with the velocity match); `defaultInterceptTargetParams` |
| `testKit.ts` | Test-only: ships on the circular test system, `applyResult`, `orbitAfter`, `dvOf` |

## Patterns

- **Start from the plan's end.** `shipStart` → `burnTime` → `contextAt`. Never read `ship.orbit` directly: the plan may already change the orbit, or move the ship to another SOI.
- **Compute a vector, then convert.** Build the Δv in the parent frame (`sub(vNew, v)`), then `toPlannedNode(world.system, c.parentId, c.t, c.pre, dv, label)`. A plane change is `rotateAbout(v, r̂, angle)`; an apsis change is `scale(v̂, alongVelocityFor(...))`.
- **Reference plane:** inclination, LAN, AN and DN use `c.pole` (the parent's equator, or the ecliptic), as the inspector does. Match planes passes the target's normal as the pole to `passageOnPath`.
- **Need the path after a burn?** `pathWith(world, shipId, [node])`, then find the draft node's segment with `draftNodeId(0)` (`afterBurn` gives the segment after it). It's a full patched-conic computation: fine a few times per tool, not in a tight loop. While a tool solves, its own nodes are impulsive; the ship's plan before them is flown finite.
- **Say what each node promises.** A tool returns a `BurnGoal` per node (or null: flown as solved): `residual(path, nodeId)` measured on the finite path, `tol` (its own tolerance per residual), `name` and `unit` for the refusal, and optionally `until` (how far the path must reach), `fallback` (a coarser goal reached first when the burn loses this one), `freeTime` (plane goals only: an impulse turns the plane only about r̂) and `retime` (a node at a passage of the tool's own path moves there on the corrected path). Build it with the helpers in `finite.ts`; Hohmann, Lambert and Return from moon build their encounter goals in `transfer.ts` and `lambertTransfer.ts` (`encounterPeGoal`, `farApsisGoal`, `arrivalGoal`, the B-vector goal whose form is fixed by the tool's solution, S11-87).
- **The correction** (`correctPlannedNodes`, S11-18, S11-20): nodes in time order, each on the path with the earlier ones corrected; `passageRetime` first, then the fallback if the goal is lost or far off, then Newton on Δv (3 local components, plus time where `freeTime`) from forward differences, minimum-norm steps on the residuals scaled by their tolerances, a trust region of 0.5·|Δv| + 50 m/s, at most 10 iterations (S11-66). Each residual aims at zero, or at the impulsive solution's own miss if that is beyond tolerance (S11-61). A failure refuses: "This burn is too long for the tool to correct (the Ap is 12 km off)"; a correction needing more Δv than is left: "Not enough Δv for the finite burn: …". The corrected Δv is what the tool proposes, and the added nodes carry no trace of it.
- **"After a time" means the burn starts then** (S11-21, S11-70): `runTool` estimates t½ from the impulsive solution flown finite, re-solves the tool at `after + t½`, then up to two more corrected solves until the first burn starts within 1 ms of the time asked.
- **Refining on the patched path.** A conic answer (Hohmann, Lambert) is a first guess; the path through it crosses SOIs that move. Refine with `secant` on one number (a burn's size against an apsis or a periapsis), or with Lambert's Newton step on the three burn components, measuring the miss on `pathWith`. Keep steps small (a trust region), accept only improvements, and keep the first guess if the refinement wanders off. The exception is an encounter: `lambertTransfer.ts` refuses one that stays far from the periapsis asked, because the capture would be planned at the wrong height.
- **Work for the worker** takes plain data, not a `World`: build a spec on the main thread (`porkchopSpec`), and keep the per-cell function pure (`porkchopRows`), so the job table (`store/jobTable.ts`) can run it in chunks.
- **Determinism:** no `Math.random` or wall clock (the lint forbids them); the same world gives the same nodes. `game/toolActions.test.ts` checks that running every tool leaves the world byte-identical (a preview reads the trajectory cache but never writes it).
- **Cost:** a correction is a few dozen short integrations a node; Hohmann to the Moon with capture previews in 10–20 ms (`npm run perf` holds it under 50 ms). The porkchop grid stays impulsive; only the picked cell is corrected.

## Tests

- Analytic checks on the circular coplanar system (`system/testSystem.ts` `circularSystem`): LEO → GEO against the Hohmann Δvs, `2v·sin(Δi/2)` plane changes, the Hohmann phase and ejection.
- The real system in `game/` (written before `planning/` could import `scenarios/`): `hohmann.mars.test.ts` (the January 2031 window), `planning.done.test.ts` (tool nodes edited, snapped, alarmed and flown to the predicted orbit), `lambert.mars.test.ts` (the porkchop's windows against the published oppositions, and an applied cell meeting Mars) and `transfers.done.test.ts` (sprint 8's tools flown through).
- `game/generated.done.test.ts` (sprint 13): in four generated systems the stand-in mothership plans the porkchop's cheapest cell with capture to another planet, flies it, and ends in a low orbit there. `lambertTransfer.test.ts` keeps a copy of the wide-orbit case that needed more passes.
- `rendezvous.test.ts` (plan tests 16–19) builds passing ships by propagating an offset state back from the approach time, on the circular system plus a 5 km minor body; Intercept target is checked against a 400 × 300 brute-force grid with the same clearance mask.
- `porkchop.test.ts` checks that the grid is the same however it is chunked, and matches a direct Lambert solve per cell.
- `finite.test.ts` (sprint 11): a 30-minute Heavy Tanker burn from a tool meets the tool's goal within its tolerance; a tool's node is an ordinary node afterwards; a correction the ship can't pay for, or can't reach, refuses with the reason. `game/finiteBurns.done.test.ts` applies every kind of tool to the tanker on the real system and flies the lunar mission. `testKit.ts` `applyResult` corrects and adds a result's nodes, and `planningWorld` takes a design.
- **Known limit** (S11-69): the Heavy Tanker's Hohmann to the Moon from a 200 km LEO (a 25-minute fixed-attitude burn, a quarter orbit) is refused: the burns that reach the Moon are pitched up, and Newton's minimum-norm path doesn't find them. From 2 200 km it corrects; the tanker's spawn preset starts there.
