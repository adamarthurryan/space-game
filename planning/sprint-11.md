# Sprint 11 — Finite burns for nodes: detailed plan

This expands [sprint 11](milestone-1-sprints.md#sprint-11--finite-burns-for-nodes) of milestone 1. Module paths follow the source layout in [architecture.md](../docs/architecture.md#layered-structure); the trajectory changes revise [Trajectories](../docs/architecture.md#trajectories). It builds on the assessment in [notes/non-impulsive-burns.md](notes/non-impulsive-burns.md) (decision 183b), on patched-conic coasting (decisions 97, 98), nodes and their execution (decisions 115–121), the planning tools (sprints 7–8), stacks and docking (sprint 9), and saves and determinism (sprint 10, decisions 385–394, 413–416).

**Status:** planned.

**Goal:** nodes are flown as real burns, and **the path drawn is the path flown**. Every enabled node is a burn of the ship's engines at full thrust, centred on the node's time, fixed in inertial space along the node's Δv direction, integrated numerically through gravity, mass loss and SOI changes. The trajectory holds **thrust segments** next to conics; the event queue ignites and ends burns; the map draws burns as bright ribbons and the timeline as bars. A node *is* its burn: the editor, the gizmo, the map and the timeline show and edit the real burn, and nothing outside the planning tools knows of impulsive burns. The planning tools still solve impulsively inside, then correct each node they propose so its finite burn does what the tool promised; the tool panel shows the burn times and the correction live, and Apply adds the corrected burns as ordinary nodes. A sandbox **heavy tanker** with one vacuum engine makes burns of tens of minutes easy to try. Milestone 1 closes with this sprint.

**Out of scope:** thrust arcs, steering modes, throttle, electric and nuclear engines, and a propellant budget per engine (milestone 3, decision 183b). Burns that track the local frame. A per-node impulsive/finite toggle. Any impulsive notion on nodes or in the node editor and map: no "Match impulsive" button, no stored impulsive target, no "Δv lost" readout, no impulsive ghost path (S11-19). Moving the integrator to the worker (finite chemical burns cost well under a millisecond, see the notes' benchmark).

## Questions settled before the sprint

The user's answers, asked before the plan was written:

1. **Open question 13: always finite** (S11-1). Every node is executed as a finite burn. There is no toggle and no `execution` field. The impulsive model stays inside `sim/trajectory.ts` as an option only planning code sets, for the tools' own solutions and the target of their correction.
2. **Steering: fixed inertial** (S11-3). The thrust direction is the node's Δv direction, from the local orbital frame of the **coasting** state at the node's time, fixed in world axes for the whole burn, so it is unchanged across an SOI boundary (decision 54).
3. **No impulsive notion on nodes or in the interface** (S11-18 to S11-22; revised after the first draft, which had a "Match impulsive" button and a stored target). Editing a node edits the actual burn, with its start and end on the map and the timeline and its real path drawn. Only the planning tools, whose algorithms are impulsive, correct for the finite burn: the correction is computed live while the tool is open and shown in the tool panel with the burn times, and Apply adds the corrected burns. Correcting at ignition instead was considered and rejected: the path drawn before the burn would then not be the path flown.
4. **The long-burn ship is a heavy tanker with one Raptor Vacuum** (S11-26), built from existing content.

## Decisions made for this sprint

### Model

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S11-1  | Always finite | Open question 13 is answered "always finite" (decision log entry). `ManeuverNode.execution` is **removed** (it only ever held `'impulsive'`). Every enabled node the trajectory reaches is a burn. `computeTrajectory` gains a planning-only option `impulsive?: ReadonlySet<NodeId>`: those nodes are applied as an instant Δv at `node.t`, exactly as today. Nothing in `sim/` or `game/` sets it. |
| S11-2  | Timing | The burn is **centred on `node.t`**: `tStart = node.t − D/2`, `tEnd = node.t + D/2`. `D` is the duration at full combined thrust of the Δv the trajectory applies (decision 117's spend, unchanged): `D = m·(−expm1(−Δv/ve)) / ṁ`, with `m` the flying mass before the burn (the stack's, S9-12) after the earlier burns, `ve = Isp·g0`, `ṁ = ΣF/ve`. So the propellant and Δv spent equal the impulsive node's, and `planBudget`'s numbers are unchanged. A node with zero Δv has no burn and is passed with nothing applied. |
| S11-3  | Steering | Fixed inertial. The **reference state** is the coasting state at `node.t`: the conic segment in which the burn starts, propagated to `node.t` without thrust, relative to that segment's parent. The direction is `dvToVector(nodeBasis(ref), node.dv)` normalised, in world axes (frames are parallel, decision 54). The gizmo and the editor show the frame of the reference state. |
| S11-4  | Mass | Mass is linear in time at full thrust: `m(t) = m0 − ṁ·(t − tStart)`. A thrust segment carries `m0` (at its own start) and `ṁ`; `OrbitState` stays mass-free. Gravity is the parent's alone (two-body, as for conics); acceleration `a = −μ r/|r|³ + (F/m(t))·û / 1000` (km/s²). |
| S11-5  | Ship status | `status` keeps its values (`'coasting'` still means "flying"); the notes' advice: a `'thrusting'` status would break about 23 checks. A ship whose current segment is a thrust segment is **burning**: `isBurning(world, shipId)` in `sim/stack.ts`, used by the rules, the Fleets row icon and the inspector. |
| S11-6  | The running burn | At ignition the burn's numbers are **frozen** on the ship as `ship.burn: ActiveBurn \| null` (saved): node ID, `tStart`, `tEnd`, the direction, `m0`, `ṁ`, the thrust, the Δv applied, and the propellant per resource at ignition. A trajectory that starts inside a running burn (after an SOI change, a load, a re-base) continues it from these numbers, not from the plan, so the end time can't move once the engines are lit. |

### Trajectories

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S11-7  | Segment kinds | `Segment = ConicSegment \| ThrustSegment`. Conic segments' `'maneuver'` end becomes **`'thrust-start'`** (with `endNodeId`); `dvApplied` and `dvVector` move to the thrust segment. A thrust segment ends at **`'thrust-end'`**, `'soi-exit'`, `'soi-enter'` or `'impact'`; after an SOI change the burn continues in a new thrust segment in the next frame with the same direction and mass law. Neither `'thrust-start'` conics nor thrust segments count towards `MAX_SEGMENTS` (decision 116 for `'maneuver'`, extended). There is no `'propellant-out'`: the duration comes from the Δv applied, which the budget already limits. |
| S11-8  | Integrator | `orbital/integrate.ts`: Dormand–Prince 5(4) with FSAL and its 4th-order dense output, fixed tolerances (relative 1e-11; absolute 1e-6 km and 1e-9 km/s), an initial step from the standard heuristic, step growth limited to ×5 and shrink to ×0.2, a hard `maxStep`. Event functions are checked at every accepted step and refined with Brent on the dense output (`math/roots.ts`). Deterministic: no wall clock, no randomness, and a fixed sequence of operations. |
| S11-9  | Events in a burn | Impact (`|r| = R + atmosphere`, inbound), SOI exit (`|r| = R_soi`, outbound, not within `MIN_SEGMENT_S` of a start on that boundary) and SOI entry into each major child that passes the belt test. Entry can't be stepped over: `maxStep` is capped at `min over children of (|r − r_c| − R_c) / v_rel,max` with a floor of `R_c / (100·v_rel,max)` (decision 97's conservative bound), re-evaluated each step. Ties: thrust-end, then impact, then exit, then entry. |
| S11-10 | Samples | A thrust segment stores `samples: Float64Array` of `[t, rx, ry, rz, vx, vy, vz, ax, ay, az]` per accepted step (stride 10), from its start to its end inclusive, with at least 16 intervals per segment (the step is capped at `duration/16`) so the drawn ribbon is smooth. `segmentStateAt` finds the interval by binary search and interpolates **quintic Hermite** (from r, v, a at both ends) for position and velocity. `derived` isn't saved, so typed arrays are fine. |
| S11-11 | Overlaps and late starts | The rules (S11-13) refuse overlapping burns and burns starting before now, but mass changes (docking, undocking) can lengthen burns afterwards. So `computeTrajectory` never fails: a burn that would start before the previous burn's end, or before the trajectory's start, **starts late** at the later of those, keeps its duration, and is flagged `late: true` on its first thrust segment. The editor shows "Starts late: overlaps the previous burn" or "… the start has passed". Docking and undocking already re-base the flying root at now (`dock`, `undock` in `sim/stack.ts`), so "before the trajectory's start" means "before now". |
| S11-12 | Cache key | `trajectoryKey` adds the flying mass, total thrust and combined Isp (they now set burn durations; Δv alone doesn't), and the running burn when there is one. Numbers are written exactly, as before. |

### Rules and execution

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S11-13 | Rules (`game/actions.ts`) | Adding, editing, snapping or applying a node is refused with a reason if: its burn would start less than `MIN_NODE_LEAD` after now ("The burn would start in the past: it starts 4 min 10 s before the node"); its burn overlaps another enabled node's ("The burn overlaps node 2's"); the ship has no thrust ("Tern has no engines"). Burn windows come from a trial trajectory with the edit applied, so the durations are exact. Disabled nodes have no burn and never overlap. |
| S11-14 | A running burn | A node whose burn has started can't be edited, snapped, disabled or moved ("The burn is running"). **Stop burn** (the editor's button, Delete and Disable on that node, the context menu) ends the burn **now**: the orbit is re-based at now from the thrust segment, the propellant is set from the ignition stock less `ṁ·(now − tStart)` at the engines' mixture, `ship.burn` is cleared, and the node is removed with its alarms. Docking, undocking and arming are refused while either side is burning ("Wait for the burn to end"); an armed dock whose time falls inside a burn is skipped. |
| S11-15 | Events | The ship event `'node'` becomes **`'burn-start'`** and **`'burn-end'`** (still one pending ship event per ship). `burn-start` (segment 0 is a conic ending at `'thrust-start'`): set `ship.burn` from the next segment, re-base the orbit at `tStart`, refresh. `burn-end` (segment 0 is a thrust segment ending at `'thrust-end'`): set the propellant to the ignition stock less `ṁ·D` (clamped as `burnPropellant` does: an empty tank reads 0), remove the node and its alarms, clear `ship.burn`, re-base at the end state. A thrust segment ending at an SOI change goes through `'soi-change'` as now (re-base, and the propellant set to the stock at that time); an impact destroys the stack as now. Stale events are ignored as before. Execution reuses the segment's integrated end state, so **the flown path is the predicted one** (decision 118). |
| S11-16 | Drops and warp-to | `DroppableEvent` keeps `'node'` ("Node execution" → "Burn start"): the warp drops to ×1 at the **burn's start**. Warp to node stops `WARP_TO_NODE_LEAD` (60 s) before the burn's start; `nextWarpStop` and the ◆⏭ / G keys use the burn start too. A warp-to during a burn stops at its end. |
| S11-17 | Alarms | Plan-item alarms and the `'node'` event-type trigger fire their lead time before the **burn's start** (the moment that matters). The alarm text reads "Burn for node 2 starts in 5 min". Saves keep the trigger kinds. |

### Planning

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S11-18 | The tools' correction | Internal to `planning/` (no action, no button). `planning/finite.ts` `correctBurn`: for a proposed node k, find the Δv vector x (in the reference frame's local components) such that the finite burn's velocity at its end equals the velocity of the impulsive path (earlier nodes finite as flown, node k impulsive with the target Δv) at the same time. Newton on the 3-vector residual with a forward-difference Jacobian (step 1e-6 of \|x\|, at least 1e-7 km/s), a step halving when the residual grows, at most 8 iterations. Converged at a residual under **1 mm/s**. The position residual is reported too (it is second order for a centred burn). A failure makes the tool refuse: "This burn is too long for the tool to correct (12 m/s off)". The corrected Δv is what the tool proposes. |
| S11-19 | Nodes are burns | `ManeuverNode` has no impulsive field: its `dv` is the burn's Δv (the rocket-equation Δv the engines deliver, along the fixed direction), and its `t` the burn's centre. A node added by a tool is indistinguishable from one placed by hand; editing it later (fields, gizmo, snap) just edits the burn, and nothing re-corrects it. |
| S11-20 | Tools: live correction and Apply | `previewTool` runs the tool, then corrects its nodes in time order: node k is corrected against the path with nodes 1…k−1 already corrected and node k impulsive with the tool's Δv. The draft drawn is the corrected, finite path. Because the panel recomputes as fields change, the correction is live (a few dozen short integrations per node, well under a frame for chemical burns; the porkchop grid itself stays impulsive and only the picked cell is corrected). `applyTool` adds exactly the previewed, corrected nodes, all or none, as now. Tools still solve on impulsive paths internally (`pathWith` passes the tool's own nodes in `impulsive`). |
| S11-21 | "Now" in the tools | A tool's `{ after: s }` timing (and "As soon as possible" in the fields) now means the **burn** starts that long after the plan start: the node's time is pushed later by half its burn. Tools that pick a time (apsides, nodes, closest approaches, windows) keep it as the node's time, and are refused under S11-13 if the burn would then start in the past. |
| S11-22 | The tool panel | Each proposed node's rows in the inline tool panel (`ui/planner/`) gain **burn start**, **end** and **duration**, and the **finite correction**: the corrected burn's Δv and how much it differs from the tool's impulsive solution ("Burn 3.182 km/s · +32 m/s for gravity loss · 21 min 40 s"). A tool whose burns overlap or start in the past (S11-13) shows the refusal in the panel, as other refusals do. Readouts come from `ToolResult.burns` (S11-20), not from a separate computation. |

### Interface, content and tests

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S11-23 | Map | Thrust segments are drawn from their samples as a **screen-space ribbon** (`render/thrustRibbon.ts`: a quad strip expanded in the vertex shader, 3 px, the ship colour at full brightness with additive glow, logdepthbuf), with the dashed planned style after the first node (decision 124) as alternating gaps. The node glyph stays at `node.t`; small ticks across the path mark the burn's start and end. The gizmo sits on the drawn path at `node.t`, shows the reference frame (S11-3) and is sized from the path after the burn. No ghost node and no Pe/Ap markers on a thrust segment (clicking one adds nothing). Framing, path picking, encounter ghosts, approach markers and trajectory markers handle the new kind; the ship marker rides the thrust segment (`segmentStateAt`). |
| S11-24 | Timeline | The node's time stays the burn's centre (settled after the second draft). On the strip a burn is **one item**, drawn to scale when it fits: a **bar** from the burn's start to its end, **bookended** by a start glyph `▸` and an end glyph `◂` in the ship's colour, with the node's ◆ at `node.t` when the bar is at least three glyphs wide. The axis is logarithmic and fixed (S5b-23), so the scale at a burn depends on how far ahead it is: the bar is used when `xOf(tEnd − now) − xOf(tStart − now) ≥ 2·GLYPH_WIDTH_PX + GLYPH_GAP_PX` (both bookends fit without touching), and otherwise the burn **falls back to the single ◆ glyph** at `node.t`, as today. A burn far ahead is a ◆ and becomes a bar as it nears; the width only grows while time runs, so it never flickers between the two. A running burn's bar starts at the left edge (now) with its start bookend clipped. The bar takes the strip row from its start to its end for stacking (`stripLayout.ts`), and its hover, click (select the node), right-click (Warp to burn start, alarms) and warp-to behave as the ◆ does. Upcoming kinds: `'node'` becomes `'burn-start'` and `'burn-end'`, both with `nodeId` and `nodeT`, for the event lists, alarms and warp-to; the strip folds the pair into its one item. A disabled node is listed as a `'burn-start'` with `enabled: false` at `node.t` and is always the hollow ◇. Labels: "Burn start · node 2 · 4 min", "Burn end · node 2". |
| S11-25 | Node editor and inspector | The editor gains burn **start**, **end** and **duration** (preview-aware), and "Starts late" when flagged; the Δv fields and the gizmo edit the burn itself. "Long burn" stays. While running: a progress bar, Δv left in the burn, and **Stop burn**. The ship inspector reads mass and propellant during a burn from the segment (`m(t)`, stock less `ṁ·(t − tStart)`), live and in preview. The Fleets row shows a 🔥 status icon and "Burning" while a burn runs. |
| S11-26 | Content and sandbox | A new design **Heavy Tanker** (`'heavy-tanker'`): the Starship backbone, **one `raptor-3-vac`**, the Starship tanks full and no payload (about 1 690 t wet, 1.6 m/s² at ignition, ṁ ≈ 724 kg/s), so a 3 km/s burn lasts about 22 min and a full-tank burn about 37 min. A spawn preset uses it. No new content types. The lunar flight test, `gen/lunarMission.ts` (`SMOKE_TLI` rescanned for finite burns), and the smoke tests move to finite burns. |
| S11-27 | (Removed) | The first draft's impulsive ghost path is dropped with S11-19. |
| S11-28 | Saves | `SAVE_VERSION = 2`: `ManeuverNode` loses `execution`; `Ship` gains `burn`. The kitchen-sink world gains a ship mid-burn (after an SOI change during the burn); `save.schema.json` is updated; saves from version 1 are refused as before (decision 417). |

## Files to create and change

**Create:**

- `src/orbital/integrate.ts`: `dormandPrince`, `DenseStep`, `IntegrateOptions`, `IntegrateEvent`, `hermite5`.
- `src/orbital/integrate.test.ts`: order and tolerance checks, events, determinism.
- `src/sim/burn.ts`: `ActiveBurn`, `BurnPlan`, `burnWindow`, `burnDirection`, `integrateBurn` (the thrust segments of one burn from a start state), `massAt`, `propellantAt`, `stopBurn`.
- `src/sim/burn.test.ts`, `src/sim/thrustTrajectory.test.ts` (trajectories through burns: SOI crossing, impact, late starts, running burns), `src/sim/burnExecution.test.ts` (events, stop burn, reload mid-burn).
- `src/planning/finite.ts`: `correctBurn`, `correctPlannedNodes` (internal to the planning tools); `src/planning/finite.test.ts`.
- `src/game/finiteBurns.done.test.ts` (the "done when", with `game/lunarFlight.test.ts` moved to finite burns).
- `src/render/thrustRibbon.ts` (+ test for the vertex layout and dashes), `src/render/burnTicks.ts` (start and end ticks, + test).
- `src/ui/panels/BurnSection.tsx` (inside the node editor: burn start, end and duration, Starts late, progress and Stop burn while running; + test).
- `test/smoke/burns.mjs`: the tanker's long burn, a tool's live correction and burn times in the panel, a burn across the Moon's SOI, Stop burn, the strip's bookended bar for a near burn and the single ◆ for a far one.

**Change:**

- `sim/trajectory.ts`: `ThrustSegment`, `Segment` union, `SegmentEnd` split into `ConicEnd` and `ThrustEnd`, `segmentStateAt`, `transitionState`, `computeTrajectory` (propulsion and `impulsive` options, burns, the running burn), `trajectoryKey`.
- `sim/maneuver.ts`: `ManeuverNode` (no `execution`), `planBudget` (burn start and end per node from the trajectory, `late`), `budgetAt` (partial burns), `nodeDvVector` reused for the direction.
- `sim/ship.ts`: `Ship.burn`; `shipStateAt` reads the trajectory (the notes' exception).
- `sim/events.ts`: `'burn-start'` and `'burn-end'` ship events and handlers; `soi-change` and `impact` on thrust segments; `refreshShipDerived` passes the propulsion.
- `sim/stack.ts`: `isBurning`; dock, undock refuse while burning; `stackStats` gives `ṁ` and thrust.
- `sim/proximity.ts`: track windows of thrust segments (sampled through `segmentStateAt`); armed docks inside a burn skipped.
- `sim/upcoming.ts`, `sim/alarms.ts`, `sim/shipStatus.ts`, `sim/clock.ts` (labels only), `sim/world.ts` (nothing expected beyond types).
- `planning/context.ts` (`pathWith` with `impulsive`), `planning/path.ts` (`burnTime` and `{ after }` timing, S11-21), `planning/types.ts` (`ToolResult.burns`), `planning/tools.ts` (`runTool` corrects, S11-20), and every tool that reads `seg.r0`/`v0` (`transfer.ts`, `lambertTransfer.ts`, `porkchop.ts`, `basic.ts`, `plane.ts`, `rendezvous.ts`): they narrow to conics, or read states with `segmentStateAt`.
- `game/actions.ts`: the rules (S11-13), `stopBurn`, `applyTool` adding the corrected nodes (S11-20); `game/save.ts` (`SAVE_VERSION`), `save.schema.json`, `saveKit.ts`.
- `content/designs.ts` (Heavy Tanker), `gen/sandboxShips.ts` (preset), `gen/lunarMission.ts` (`tliNode` without `execution`, the rescanned constants).
- `render/trajectoryGeometry.ts`, `layers/TrajectoryLayer.ts`, `nodeMarkers.ts`, `NodeGizmo.ts` and `nodeGizmoMath.ts`, `pathPicking.ts`, `camera/framing.ts`, `encounterGhosts.ts`, `approachMarkers.ts`, `trajectoryMarkers.ts`, `overlays/trajectoryMarkerLayout.ts`, `layers/DraftLayer.ts`, `mapFrame.ts`, `debugHandle.ts` (`burn(id)` probe).
- `ui/panels/NodeEditor.tsx`, `planDetails.ts`, `PlanSection.tsx`, `shipDetails.ts`, `ShipInspector.tsx`; `ui/timeline/TimelineStrip.tsx`, `stripLayout.ts`, `eventText.ts`, `warpTo.ts`; `ui/fleet/` (the burning icon); `ui/layout/DropOnMenu.tsx`; `ui/alarms/alarmText.ts`; `ui/layout/ContextMenu.tsx` items (Stop burn); `ui/keymap.ts` (Delete on a running node stops it); `ui/planner/` (the tool panel's burn rows, S11-22).
- `package.json`: `smoke` gains `burns.mjs`. Existing smoke scripts (`maneuvers.mjs`, `planning.mjs`, `transfers.mjs`, `rendezvous.mjs`, `timeline.mjs`, `saves.mjs`) and `constants.test.ts` updated for burn windows.
- Docs: `architecture.md` (Trajectories: the segment union, thrust segments as built, the plan representation without `execution`, caching; Clock and event queue: the burn events; source layout), `features.md` (maneuver nodes are finite burns; the tools correct their proposals), `interface.md` (the node editor, the toggle removed, the map's burn ribbon, the strip's bars), `decisions.md` (open question 13 answered; the S11 decisions), `guides/` (`orbital.md`, `sim.md`, `planning.md`, `render.md`, `ui.md`), `milestones.md`, `milestone-1-sprints.md`, `notes/milestone-1-review.md` (milestone closed), `CLAUDE.md` (status).

## Interfaces and data models

### `orbital/integrate.ts`

```ts
/** y' = f(t, y); y has `n` components. Writes into `dy`, allocates nothing. */
export type Derivative = (t: number, y: Float64Array, dy: Float64Array) => void;

export interface IntegrateOptions {
  rtol: number; // 1e-11
  /** Per component, or one value for all. */
  atol: number | Float64Array;
  /** Bounds the step at the current state (the SOI-entry bound, duration/16). */
  maxStep: (t: number, y: Float64Array) => number;
  /** Hard cap on accepted steps; exceeding it throws (a bug, not a game state). */
  maxSteps?: number; // 100 000
}

/** Sign change of g between steps ⇒ an event, refined with Brent on the dense output. */
export interface IntegrateEvent {
  id: string;
  g: (t: number, y: Float64Array) => number;
  /** +1: only rising crossings (outbound), −1: falling, 0: both. */
  direction: 1 | -1 | 0;
  /** Ignore crossings before this time (MIN_SEGMENT_S after a boundary start). */
  notBefore?: number;
}

export interface IntegrateResult {
  /** Accepted step ends, including t0 and the stop time. */
  steps: { t: number; y: Float64Array; dy: Float64Array }[];
  tEnd: number;
  /** The event that stopped it, or null at t1. Ties: the order of `events`. */
  event: string | null;
}

export function dormandPrince(
  f: Derivative, t0: number, y0: Float64Array, t1: number,
  events: readonly IntegrateEvent[], opts: IntegrateOptions,
): IntegrateResult;

/** Quintic Hermite on [t0, t1] from position, velocity and acceleration at both ends. */
export function hermite5(
  t0: number, r0: Vec3, v0: Vec3, a0: Vec3,
  t1: number, r1: Vec3, v1: Vec3, a1: Vec3,
  t: number, out: StateVector,
): StateVector;
```

### `sim/trajectory.ts`

```ts
export type ConicEnd = 'soi-exit' | 'soi-enter' | 'impact' | 'horizon' | 'thrust-start';
export type ThrustEnd = 'thrust-end' | 'soi-exit' | 'soi-enter' | 'impact';
export type SegmentEnd = ConicEnd | ThrustEnd;

export interface ConicSegment {
  kind: 'conic';
  parentId: BodyId;
  r0: Vec3;
  v0: Vec3;
  tStart: number;
  tEnd: number;
  endEvent: ConicEnd;
  endTargetId?: BodyId;
  /** The node whose burn starts here ('thrust-start'). */
  endNodeId?: NodeId;
}

export interface ThrustSegment {
  kind: 'thrust';
  parentId: BodyId;
  tStart: number;
  tEnd: number;
  endEvent: ThrustEnd;
  endTargetId?: BodyId;
  nodeId: NodeId;
  /** The whole burn, across its segments. */
  burnStart: number;
  burnEnd: number;
  /** Unit thrust direction, world axes (S11-3). */
  dir: Vec3;
  /** N, kg at this segment's tStart, kg/s. */
  thrust: number;
  m0: number;
  mdot: number;
  /** km/s: the Δv of the whole burn (decision 117's spend). */
  dvApplied: number;
  /** The reference state at node.t (S11-3), its parent's frame; on the first segment only. */
  ref?: { parentId: BodyId; r: Vec3; v: Vec3 };
  /** S11-11. */
  late?: boolean;
  /** [t, r, v, a] per step, stride 10 (S11-10). */
  samples: Float64Array;
}

export type Segment = ConicSegment | ThrustSegment;

export interface Propulsion {
  /** Flying mass now (the stack's), kg; total thrust, N; combined Isp, s. */
  mass: number;
  thrust: number;
  isp: number;
}

export interface TrajectoryOptions {
  maxSegments?: number;
  horizonCap?: number;
  plan?: readonly ManeuverNode[];
  dvAvailable?: number;
  /** Required with a plan that has enabled nodes; without thrust no burn is reached. */
  propulsion?: Propulsion;
  /** The ship's running burn (S11-6). */
  burn?: ActiveBurn | null;
  /** Planning only (S11-1): these nodes are instant Δv at node.t. */
  impulsive?: ReadonlySet<NodeId>;
}

/** The first state of a segment, for either kind. */
export function segmentStart(seg: Segment): StateVector;
export const isConic: (s: Segment) => s is ConicSegment;
```

### `sim/burn.ts`

```ts
export interface ActiveBurn {
  nodeId: NodeId;
  tStart: number;
  tEnd: number;
  dir: Vec3;
  thrust: number; // N
  mdot: number; // kg/s
  m0: number; // flying kg at tStart
  dvApplied: number; // km/s
  /** The root's propellant per resource at ignition, and the engines' mixture. */
  propellant0: Partial<Record<ResourceId, number>>;
  mixture: Partial<Record<ResourceId, number>>;
}

/** Start, end and duration of a burn of `dv` km/s from `mass` kg (S11-2). */
export function burnWindow(nodeT: number, dv: number, mass: number, p: Propulsion):
  { tStart: number; tEnd: number; duration: number; mdot: number };

/** Unit direction in world axes from the reference state (S11-3). */
export function burnDirection(sys: BodySystem, parentId: BodyId, ref: StateVector, dv: LocalDv): Vec3;

/** The thrust segments of a burn from `start` (inside it or at its start) to its end or an end event. */
export function integrateBurn(sys: BodySystem, start: OrbitState, burn: BurnPlan): ThrustSegment[];

export const massAt: (seg: ThrustSegment, t: number) => number;
export function propellantAt(burn: ActiveBurn, t: number): Partial<Record<ResourceId, number>>;

/** Ends the running burn at `t` (S11-14): re-base, propellant, clear; the caller removes the node. */
export function stopBurn(world: World, shipId: ShipId, t: number): void;
```

### `sim/maneuver.ts` (changes)

```ts
export interface ManeuverNode {
  id: NodeId;
  t: number;
  enabled: boolean;
  dv: LocalDv;
}

export interface NodeBudget {
  // … as now, plus:
  /** The burn on the trajectory; null when disabled, zero or not reached. */
  burn: { tStart: number; tEnd: number; late: boolean } | null;
  running: boolean;
}
```

### `sim/events.ts` (changes)

```ts
export type ShipEvent =
  | { type: 'soi-change' | 'impact' | 'trajectory-horizon'; shipId: ShipId; trajectoryVersion: number }
  | { type: 'burn-start' | 'burn-end'; shipId: ShipId; nodeId: NodeId; trajectoryVersion: number };
```

### `planning/finite.ts`

```ts
export interface Correction {
  /** The corrected burn's Δv (what the tool proposes) and the tool's impulsive Δv. */
  dv: LocalDv;
  impulsiveDv: LocalDv;
  /** km/s and km at the burn's end, after correction. */
  residual: { dv: number; dr: number };
  iterations: number;
}

/** Corrects proposed node `k` so its finite burn reproduces `target` applied impulsively (S11-18). */
export function correctBurn(
  sys: BodySystem, start: OrbitState, plan: readonly ManeuverNode[], k: NodeId,
  target: LocalDv, opts: { propulsion: Propulsion; dvAvailable: number; burn?: ActiveBurn | null },
): { ok: true; value: Correction } | { ok: false; error: string };

/** The tool's nodes, corrected in time order after the ship's plan (S11-20). */
export function correctPlannedNodes(world: World, shipId: ShipId, nodes: readonly PlannedNode[]):
  { ok: true; nodes: PlannedNode[]; burns: PlannedBurn[] } | { ok: false; error: string };
```

### `planning/types.ts` (additions)

```ts
/** What the tool panel shows per proposed node (S11-22). */
export interface PlannedBurn {
  tStart: number;
  tEnd: number;
  duration: number;
  /** km/s: |corrected Δv|, and |corrected| − |impulsive|. */
  dv: number;
  correction: number;
}

// ToolResult (ok) gains `burns: PlannedBurn[]`, parallel to `nodes`, whose Δv is the corrected one.
```

### `game/actions.ts` (additions)

```ts
export function stopBurn(world: World, shipId: ShipId): ActionResult;
/** Why a node can't take this edit (S11-13), from a trial trajectory; null if it can. */
export function burnRefusal(world: World, shipId: ShipId, plan: readonly ManeuverNode[]): string | null;
```

## Tests

### `orbital/integrate.test.ts`

1. Two-body only (no thrust): a LEO orbit, a Molniya orbit and a hyperbola over one period (or 1 day) agree with `propagate` to 1e-6 km.
2. Constant thrust in free space (μ = 0) matches the rocket equation in closed form: Δv = ve·ln(m0/m1) and the position integral, to 1e-9 relative.
3. Events: a radius crossing found to 1e-6 s; a moving sphere's entry found with the step bound and not stepped over on a grazing pass at 2% of its radius; the direction filter; `notBefore`.
4. `hermite5` between samples agrees with a re-integration to the sample time within **1 m** (the "done when"), on a 30-min tanker burn.
5. Determinism: two runs give identical `Float64Array`s (`Object.is` per element).

### `sim/burn.test.ts`, `sim/thrustTrajectory.test.ts`, `sim/burnExecution.test.ts`

6. `burnWindow` gives the same propellant as `planBudget`'s impulsive spend (1e-9 relative); the burn is centred on the node.
7. A trajectory through one node: a conic ending at `'thrust-start'`, one thrust segment, a conic from its end state. The end velocity differs from the impulsive one by a gravity loss that shrinks as thrust grows (a ×100 thrust gives a result within 1 mm/s of impulsive).
8. **A burn that crosses an SOI boundary** (an escape burn from low lunar orbit sized to exit mid-burn, or an Earth-SOI entry during a capture burn) continues in the next frame with the same direction, and the stitched states agree across the boundary to 1e-9 relative.
9. A burn ending in an impact ends the trajectory with `'impact'`.
10. Late starts (S11-11): docking extra mass lengthens a burn into the next; the second starts at the first's end, `late: true`.
11. Execution: advancing through a burn at ×10⁷ executes it at the predicted times, and the ship's orbit after `burn-end` equals the predicted segment start number for number; propellant equals the budget's.
12. **Stop burn** mid-burn: the orbit is the thrust segment's state at now, the propellant equals the ignition stock less `ṁ·(now − tStart)` per resource, the node is gone, and the new trajectory coasts from now.
13. A reload mid-burn (after an SOI change in the burn) gives the same segments and future as the original (`saveKit` comparison).
14. A ship with no engines can't add a node; stacks burn at the total mass and dock and undock are refused while burning.

### `planning/finite.test.ts`

15. **`correctBurn` brings a 30-minute tanker burn's result to within 1 m/s of the impulsive one** (the "done when", reworded; in practice under 1 mm/s), and reports the position residual.
16. A node added by a tool carries no trace of the correction: editing its Δv afterwards changes only the burn, and the plan saves like a hand-placed node.
17. A burn too long for its orbit (an hour-long burn in LEO) makes the tool refuse with the "too long to correct" reason.
18. Each planning tool (Change Pe, Circularise, Hohmann with capture, Intercept, Match velocity) applied to the tanker gives nodes whose finite paths reach the tool's goal within the tool's own tolerance; the preview equals the applied plan, and `ToolResult.burns` gives each burn's times and correction.

### `game/finiteBurns.done.test.ts` (the "done when")

19. **The lunar flight** (`lunarFlight.test.ts` moved here): a hand-flown TLI and LOI on Starship, executed as finite burns, give the predicted lunar orbit's Pe and Ap within **1 km** (sprint 4's tolerance), and Δv left equals the budget's.
20. The same flight with the Heavy Tanker, its nodes placed by tools (the scanned TLI, then Circularise at the lunar Pe), reaches the Moon and a closed lunar orbit as the tool panel promised.
21. Disabling a node mid-burn (Stop burn) leaves the right propellant (test 12, through the action).

### Other tests

22. `save.schema.test.ts` and `reload.done.test.ts` with the kitchen sink's mid-burn ship; the stress scene's reload still identical.
23. `upcoming.test.ts`: burn-start and burn-end; `warpTo.test.ts`: stops 60 s before the burn's start; `alarms.test.ts`: lead from the burn's start.
24. Render: `trajectoryGeometry`, `thrustRibbon` (vertex layout, dashes after the first node), `burnTicks`, `nodeGizmoMath` (sized from the path after the burn), `pathPicking` (no ghost on thrust), `framing`, `encounterGhosts`.
25. UI: `NodeEditor` and `BurnSection` (timing, Starts late, Stop burn while running), the tool panel's burn rows (times, correction, refusals), `stripLayout` and `TimelineStrip` (a burn near now is a bar with both bookends and the ◆; the same burn far ahead falls back to the single ◆; the threshold is exactly two glyphs and the gap; a running burn's bar is clipped at now; bars stack in rows like glyphs; one strip item per burn, not two), Fleets row icon.
26. `npm run perf`: the stress scene's budgets still hold with every node a burn (a node edit's median ≤ 4 ms, `rebuildDerived` ≤ 1.5 s).
27. `test/smoke/burns.mjs` and the moved smoke scripts.

## Acceptance criteria

- Every node is executed as a finite burn centred on its time, and the executed orbit equals the predicted one (tests 11, 19).
- A hand-flown TLI and LOI executed as finite burns give the predicted lunar orbit within 1 km (test 19).
- A burn that crosses an SOI boundary continues in the new frame (test 8).
- Stopping a node mid-burn stops thrust at that moment with the right propellant left (tests 12, 21).
- The planning tools' correction brings a 30-minute burn's result to within 1 m/s of the impulsive solution (test 15); the tool panel shows burn times and the correction live, and Apply adds the corrected burns as ordinary nodes (test 18).
- An integrated burn evaluated between samples agrees with re-integration to 1 m (test 4).
- The map draws burns as ribbons with start and end ticks, the strip as bookended bars to scale (a single ◆ when too small to show), and the editor shows and edits the real burn with its timing; nodes and the editor carry no impulsive notion (smoke `burns.mjs`).
- Saves round-trip mid-burn (test 13, 22); the stress budgets hold (test 26).
- The docs, the decision log (open question 13 answered) and `CLAUDE.md` reflect what was built; the milestone review records milestone 1 as closed.
- `npm test`, `npm run lint`, `npm run build`, `npm run format:check`, `npm run perf` and `npm run smoke` pass.

## Suggested order of work

1. **The integrator** (S11-8, S11-10): `orbital/integrate.ts` and `hermite5` with tests 1–5. Nothing else depends on the game yet.
2. **Thrust segments in the trajectory** (S11-1 to S11-4, S11-7, S11-9, S11-11, S11-12): `sim/burn.ts`, `computeTrajectory`, `segmentStateAt`, the key, `planBudget`. Remove `execution`. Fix every compiler error from the union by narrowing; the map draws thrust segments as a plain polyline for now. Tests 6–10.
3. **Execution and rules** (S11-5, S11-6, S11-13 to S11-17): the events, `ship.burn`, Stop burn, the action rules, docking refusals, upcoming events, warp-to and alarms. Move the lunar flight test and the other node tests to burns (expected numbers change once). Tests 11–14, 19, 21, 23.
4. **Saves** (S11-28): the version, the schema, the kitchen sink, the reload test mid-burn (tests 13, 22).
5. **Planning** (S11-18 to S11-22): `planning/finite.ts`, the tools correcting in preview and applying the corrected nodes, `ToolResult.burns` and the panel's burn rows, `{ after }` timing. Tests 15–18, 20.
6. **Map** (S11-23): the ribbon, ticks, gizmo, picking, framing, ghosts, markers.
7. **Timeline, editor and inspector** (S11-24, S11-25), the Fleets icon, the content and preset (S11-26).
8. **Smoke and performance**: `burns.mjs`, the moved scripts, `npm run perf`.
9. **Milestone close**: the docs, the decision log, the guides, the review note and `CLAUDE.md`.

## Risks

- **Test churn.** Every test and smoke script that executes a node changes its expected numbers. Step 3 moves them all at once, and `SMOKE_TLI` is rescanned (the constants test keeps it honest). Expect the lunar periapsis to move by a few km for Starship's 4-minute TLI.
- **Planning tools on finite paths.** Tools that chain nodes (Hohmann with capture, Lambert with capture, bi-elliptic) are corrected one node at a time; a capture computed on the impulsive departure path may need its time nudged once the departure is finite. If a tool's goal drifts beyond its tolerance, the tool re-solves its later nodes on the matched path (one extra pass), noted in the implementation notes.
- **The SOI-entry bound during a burn** can force tiny steps when a burn passes close to a moon's SOI. The step floor (S11-9) keeps the count bounded; `maxSteps` throws on a bug, not a game state.
- **Determinism.** The integrator must give the same numbers after a reload. A running burn reads only frozen numbers (S11-6), and the reload test runs mid-burn (test 13).
- **Ribbon rendering** is the first non-1 px line in the map. If the vertex-expanded ribbon fights the log depth buffer or the dash shader, fall back to three parallel 1 px lines offset in screen space for this sprint.

## Open questions

None blocking. Recorded for the build (the plan assumes the first option):

1. **Burns past the trajectory's horizon** (10 years) are not reached, like nodes today.
2. **Dock refusal while burning** (S11-14) also covers the target side: a target that is burning can't be docked with until its burn ends.

## Implementation notes

### Step 1: the integrator

**Built.** `orbital/integrate.ts`: `dormandPrince` (Dormand–Prince 5(4), FSAL, Hairer's DOPRI5 dense output and starting step, growth ×5 and shrink ×0.2 with safety 0.9, no growth straight after a rejection, `maxStep` re-read every step, `maxSteps` and step underflow throw) and `hermite5`. Events: g is evaluated at every accepted step end; a sign change in the event's direction is refined with Brent (`xtol` 1e-9 s) on the dense output, and the step is then **re-taken exactly to the event's time**, so the state returned there has the 5th-order step's accuracy, not the dense output's. A `notBefore` window opening inside a step starts the bracket at `notBefore`. A start exactly on g = 0 is not a crossing. `orbital/integrate.test.ts`: tests 1–5 plus the guards (14 tests).

**Measured** (S11-8's tolerances):

- 30-min tanker-like burn (2.7 MN, 1 690 t, Isp 380 s, prograde from 400 km, `maxStep` = duration/16): 51 steps, no rejections, about 310 evaluations; `hermite5` at ¼, ½ and ¾ of every interval against re-integration: 1.0e-7 km and 9e-9 km/s at worst (the 1 m "done when" with four orders to spare).
- Rocket equation in free space, 30 min: 31 steps, 7e-11 relative in velocity and 2e-11 in position.
- Coasting against `propagate`: LEO, one period, 137 steps, 1.3e-5 km; Molniya, one period, 225 steps, 7.1e-4 km; hyperbola, one day, 162 steps, 4.8e-5 km.
- Events: the first radius crossing within 9e-7 s of Kepler; the stop time within 1e-6 s of the integrated path's own crossing in every case; the grazing sphere (2% of its radius) is stepped over without the bound and found to 1e-6 s with it, in 24 steps.

**Decisions and deviations.**

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S11-29 | Test 1's tolerance | The plan's 1e-6 km over a whole period can't be met: S11-8's absolute tolerance bounds the **local** error (1e-6 km a step), which dominates the relative one at these radii, and the global error grows with the steps. Tightening `rtol` changes nothing; even `atol` 1e-12 leaves 1e-5 km on the Molniya orbit. S11-8's tolerances are kept (burns last under an hour, and test 4's 1 m is met by far); test 1 bounds the error at 1e-4 km (LEO, hyperbola) and 1e-3 km (Molniya). Event times against Kepler carry the same integration error (7e-5 s after 8 h of coasting), so test 3 measures the event finder against the integrated path (`|g| / |ġ|` < 1e-6 s). |
| S11-30 | Interface | Small changes to the sketch: `rtol` and `atol` are optional, defaulting to the exported `BURN_RTOL` and `BURN_ATOL` (a 6-component [r, v] state; any other size passes its own); steps are `IntegrateStep` with their own arrays (`dy` of a [r, v] state holds the acceleration for `hermite5`); the result also gives `evaluations` and `rejected` for the performance notes; integration is forward only (`t1 ≥ t0`). The 16-interval minimum (S11-10) is the caller's `maxStep` (duration/16), not built in. |

### Step 2: thrust segments

**Built.** `sim/burn.ts`: `ActiveBurn`, `BurnPlan`, `burnWindow`, `burnDirection` (the node's Δv direction from the reference state, through `nodeDvVector`), `massFlow`, `massAt`, `propellantAt` and `integrateBurn` (one burn from a start state into thrust segments; impact, SOI exit and entry events; the entry step bound; samples per S11-10). `stopBurn` is left to step 3. `sim/trajectory.ts`: `ConicEnd`, `ThrustEnd`, `ThrustSegment`, the `Segment` union, `isConic`/`isThrust`, `segmentStart`, `segmentStateAt` (binary search and `hermite5` on a thrust segment), `transitionState` (a thrust segment's last sample, exactly), `burnSegment` and `afterBurnIndex`, `computeTrajectory` with `propulsion`, `burn` and `impulsive`, late starts, and `trajectoryKey` with the propulsion and the running burn. `sim/maneuver.ts`: `execution` removed; `NodeBudget.burn` (start, end, late) and `running` (the trajectory starts in that node's burn). `stackPropulsion` in `sim/stack.ts`; `refreshShipDerived`, `pathWithout` and `pathWith` pass it. Every reader of `r0`/`v0` narrows to conics or uses `segmentStart`; render draws a thrust segment as a polyline sampled in time, with no Pe/Ap markers on it. `sim/burn.test.ts` and `sim/thrustTrajectory.test.ts`: tests 6–10, plus a running burn, the key, a zero burn and Hermite against re-integration (18 tests).

**Measured.**

- Starship TLI (`SMOKE_TLI`, 3.131 km/s; 1 800 t, 15.45 MN, Isp 365 s): a 243 s burn, 21 sample intervals. Against the impulsive node at the burn's end: 3.0 m/s apart (2.0 m/s slower) and 55 km. The lunar periapsis moves from 201 km (impulsive) to 43 900 km: `SMOKE_TLI` needs its rescan (step 3/7). `computeTrajectory` through it: 1.9 ms, against 1.4 ms impulsive.
- Test 7 (0.5 km/s at 2 m/s², about 4 min): ×100 thrust ends within 1 mm/s of impulsive; Hermite between samples agrees with re-integration within 1 m (asserted; step 1 measured 1e-7 km).
- `npm run perf`: the budgets hold. Node edit median 1.30 ms (p95 2.11); `rebuildDerived` 79–104 ms; `advanceWorld` median 2.32 ms, p95 5.76, max 26.4.

**Decisions and deviations.**

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S11-31 | Which nodes are flown | Every enabled finite node in the plan is flown, in t order, whatever its time: executed nodes leave the plan, so one still there hasn't flown, and a burn whose start has passed starts late at the trajectory's start (S11-11). Only impulsive (planning) nodes keep the old rule: after the start, and one at or before a segment's start is passed. Without `propulsion` no finite node is reached. |
| S11-32 | Zero burns | A node with nothing to apply (a zero Δv, no Δv left, no thrust) still ends the conic at `node.t` with a zero-length thrust segment (`dvApplied` 0), as a zero node ended a segment before. So every reached node has a `'thrust-start'` conic and a thrust segment: anchors, the upcoming list, `planBudget`'s `reached` and execution need no special case. Every burn has its `'thrust-start'` conic, of zero length for a late start. |
| S11-33 | Impulsive nodes | Represented as a zero-length thrust segment at `node.t` with two sample rows (the state before and after), so the segment shape is the same for both models and `transitionState` gives the post-burn state. |
| S11-34 | Execution until step 3 | The `'node'` ship event fires at the burn's **end**: `eventSegmentIndex` passes over the `'thrust-start'` conic and the burn's segments up to its last (so an SOI change inside the burn isn't executed on its own), and the handler re-bases the orbit on the last thrust segment's end state and deducts the propellant with `burnPropellant`. An impact inside a burn is queued at its time. The upcoming list still shows the node at `node.t` (warp-to and alarms unchanged); the Drop to ×1 on node happens at the burn's end. Until step 3 a re-base inside a burn (docking, the horizon) would fly the burn again late, from the re-base. |
| S11-35 | Plan start | `planStart` starts after the last reached burn's end (or the node's time if later), not at the node's time; no passages are searched on thrust segments. |
| S11-36 | Planning before step 5 | `pathWith` flies the ship's own nodes as burns and the tool's nodes impulsively (S11-20's model, ahead of the correction), so the draft is drawn impulsive. `lunarArrival` (the `SMOKE_TLI` scan) stays impulsive until the rescan. The planning test kit's `applyResult` returns `pathWith`'s path, where the tools' goals are met; tests that fly a tool's nodes in the world are skipped until step 5: Change Ap → Change Pe (`basic`), Match planes after the node (`plane`), `planning.done` (LEO → GEO), `transfers.done` (Intercept, Bi-elliptic, Return from moon) and `lambert.mars` (the 2031 cell). |
| S11-37 | Entry in a burn | The belt filter (S10-20) needs a conic, so a burn checks only the children whose radial band meets `|r0| ± (|v0| + Δv left)·span`. The entry bound's closing speed is the ship's speed plus the Δv left plus the child's fastest speed. |
| S11-38 | Module cycle | `MIN_SEGMENT_S` moved to `sim/burn.ts` (re-exported by `trajectory.ts`); `burn.ts` imports only types from `trajectory.ts`, so there is no runtime cycle. |
| S11-39 | Map until step 6 | A thrust segment's `conicGeometry` is the osculating conic at its start (for framing and windows); its piece is sampled in time through `segmentStateAt`. An enabled node's anchor is on its `'thrust-start'` conic at `node.t`, the reference state: the glyph and gizmo frame are right, but the glyph sits on the coasting path, off the drawn burn by the burn's own displacement. |
| S11-40 | Saves until step 4 | `"execution"` removed from `save.schema.json`; `SAVE_VERSION` stays 1 (step 4 bumps it). A version-1 save with the field still loads, carrying it unused. |

**Tests changed** (numbers that move with finite burns): node execution times read from the burn's end (`nodeExecution`, `timeControl`, `world`, `warpTo`, `alarms`, `dockFlow` (the burn centred to end at the rendezvous's start), `timeActions`); rendezvous ended "during the burn" instead of at the node (`proximity`, `stack`); `planStart` after the burn (`path`); `preview`, `framing` and `trajectoryGeometry` for the extra segments; `maneuver` passes propulsion; `trajectoryPlan` now tests the impulsive option. The lunar flight passes unchanged in substance (finite TLI and LOI, Pe/Ap within 1 km).

### Step 3: execution and rules

**Built.** `Ship.burn` (`ActiveBurn | null`, `null` from `createShip`); `isBurning` and `burnEndAt` in `sim/stack.ts`. `sim/events.ts`: the `'burn-start'` and `'burn-end'` ship events replace `'node'`; the pending event is always segment 0's end (`eventSegmentIndex` gone). `burn-start` freezes the burn from the predicted first thrust segment (`activeBurnOf`), with the root's stock and mixture, and re-bases at its start; `burn-end` sets the stock from `propellantAt`, removes the node and its alarms, clears the burn and re-bases on the integrated end state; `soi-change` and `impact` on a thrust segment set the stock to that time. `refreshShipDerived` passes the running burn; a trial trajectory (`trialTrajectory`) goes through the ship's cache. `sim/burn.ts` `stopBurn`; `game/actions.ts` `stopBurn`, `burnRefusal` (S11-13) in `addNode`, `editNode`, `snapNode` (through `editNode`) and the tools' rules, Delete and Disable on a running node stopping it, `WAIT_FOR_BURN` for docking, arming and undocking; armed docks wait out burns (`nextDock`). Upcoming `burn-start`/`burn-end` (with `nodeT`, `nodeNumber`), warp-to stops, alarms leading the burn's start with "Burn for node 2 starts in 5 min", Drop to ×1 on "Burn start". Minimal UI: the node editor locks a running burn's fields and Snap ("The burn is running"), Delete reads Stop burn, Warp to burn end; Stop burn on a running burn's end in the context menu; the strip keeps one ◆ per burn, at its start. `game/lunarFlight.test.ts` is now `game/finiteBurns.done.test.ts` (tests 19, 21); `sim/burnExecution.test.ts` (tests 11, 12, 14's sim part) and `game/burnActions.test.ts` (the rules, test 14). `SMOKE_TLI` rescanned; `maneuvers.mjs`, `timeline.mjs` and `usability.mjs` moved to burns.

**Measured.**

- Rescanned TLI (full Starship, 1 800.6 t, 15.45 MN, Isp 365 s): `SMOKE_TLI = { dt: 3600, dv: 3.141726 }`, 11.2 m/s more than the impulsive 3.130535; lunar periapsis 200.4 km from a spawn at t = 0, 200.5 km at 5 s, 201.3 km at 30 s. Each scan (impulsive, then finite around it) takes about 1.2 s.
- Lunar flight (test 19): TLI burn 243.8 s (centred on 3600 s), LOI burn 33.7 s; predicted lunar orbit 199.9 × 200.9 km (e 2.4e-4). Executed against predicted: Pe and Ap within 3e-12 km; Δv left equals the budget's within 6e-13 km/s. In the browser (`maneuvers.mjs`): 8.8e-10 km.
- `npm run perf`: node edit median 1.31 ms (p95 1.57, max 2.50); `rebuildDerived` 68–74 ms; `advanceWorld` median 2.34 ms, p95 5.30, max 20.0 (`burn-start` handler median 0.74 ms, `burn-end` 0.50).

**Decisions and deviations.**

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S11-41 | State during a burn | The running burn's node stays in the plan until `burn-end` (filtered from the flown nodes, S11-31). While `ship.burn` is set, `orbit` and `propellant` are both at `orbit.t`: ignition, an SOI change and Stop burn set the stock from `propellantAt` with the orbit, so the propulsion and Δv available stay consistent. The continued burn has no `ref` or `late` (they are on the planned segment only). |
| S11-42 | Zero burns | A burn of zero duration (zero Δv, no Δv left) is executed at `burn-start`: the node and its alarms go, nothing is frozen, and the warp drops as for any burn. |
| S11-43 | Armed docks in a burn | S11-14's "skipped" is refined: a docking time inside either side's burn moves to that burn's end if the rendezvous lasts that long, else the rendezvous is skipped (`burnEndAt`). It is what a re-search at the burn's end gives anyway, but predicted. A tools-only rendezvous (`rendezvous.done`) now docks at the Match velocity burn's end. |
| S11-44 | Burn windows in the rules | `burnRefusal(world, shipId, plan, check?, cache?)`: windows are `node.t ± D/2` with D from the trial trajectory (not where a late start moved them), the running burn by its frozen window. Only the nodes in `check` (the one added or edited, a tool's nodes) are checked, so an old late node doesn't block unrelated edits. Zero burns never overlap. "No engines" refuses any add or edit, a zero node included. Disabling skips the rules. The node number in "overlaps node 2's" is in the edited plan. Half a burn reads "4 min 10 s", "29 s". |
| S11-45 | Trial trajectories | An edit's trial goes through the ship's trajectory cache, so the refresh after it is a hit (the drag's cost is unchanged); a tool's preview looks but leaves `derived` alone (`toolDraft` checks the world is untouched). |
| S11-46 | Upcoming and labels | `UpcomingEvent` gains `nodeT` and `nodeNumber`; labels "Burn start · node 2", "Burn end · node 2", "(disabled)" on a disabled node's `burn-start` at its time. Alarm notifications use `alarmEventLabel` ("Burn for node 2 starts"). Fleets rows read "Burn in …". Set alarm on either end of a burn makes a plan-item alarm (it leads the start). Until step 7 the strip draws `burn-start` only, as ◆ at the burn's start. |
| S11-47 | Warp-to | Warp to node stops 60 s before the burn's start ("Burn start · node 1"); on a running burn it goes to its end (kind `'event'`). Refusals read "The burn starts in less than a minute". |
| S11-48 | Budget while burning | `planBudget` spends what is left of a running burn (propellant `ṁ·(tEnd − now)`, its Δv and duration), never over budget; `dvPlanned` counts that Δv. `budgetAt`'s partial burns stay for step 7. |
| S11-49 | Stop burn | `editNode` with only `enabled: false` on the running node, and `deleteNode` on it, call `stopBurn`; any other edit, and Snap, are refused. `sim/burn.ts` imports `trajectoryStateAt` at run time: a cycle with `trajectory.ts` through functions only (amends S11-38). |
| S11-50 | Integrator guards | A burn piece under 1 µs is a point (`MIN_BURN_SPAN`): steps of a sixteenth of it fell below t's resolution and threw. `dormandPrince` ends at t1 when capped steps leave less than t's resolution to go. |
| S11-51 | TLI rescan | `findTli` with `propulsion` (`starshipPropulsion()`, a full Starship) scans impulsively for the window, then finitely over ±5 time steps and −10/+30 m/s around it. `lunarArrival` takes the propulsion. |
| S11-52 | Saves until step 4 | `save.schema.json` gains `"burn": "null"` for the kitchen sink's ships; `SAVE_VERSION` stays 1. A version-1 save without the field loads (`ship.burn ?? null`). |
| S11-53 | One more skip | `planner.test.tsx` "Fine-tune: the distance in metres…" is skipped until step 5: Fine-tune's default "After 1 s" puts its burn's start in the past, refused by S11-13, until `{ after }` times the burn's start (S11-21). Eight tests are skipped now. |
| S11-54 | Later burns' masses | A burn after another starts from the stack mass re-summed from the stock `propellantAt` left, where the prediction subtracted `ṁ·D`: equal to rounding, so a later burn's duration, and what follows, can move by a few 1e-5 s over days (`fleets.mjs` 6 compares within 1 ms). The executed burn itself is the predicted one number for number. |

**Smoke.** `maneuvers.mjs` (the drops at each burn's start, then through the LOI's burn), `timeline.mjs` (the ◆ at the burn's start, warp to its end), `usability.mjs` and `fleets.mjs` (the rescanned Δv, "Burn in", the alarm leading the burn's start) pass, as do `shell`, `map`, `ships`, `textures`, `transfers`, `saves` and `perf`. Failing until step 5: `planning.mjs` 5 and 8 (Change Ap then Circularise, Match planes, flown as uncorrected finite burns, as S11-36's skipped tests) and `rendezvous.mjs` 3 (Fine-tune's default refused, S11-53).

**Tests changed.** Execution times read from the burn's start where the warp drops (`nodeExecution`, `timeControl`, `warpTo`, `world`, `alarms`, `alarmFlow`, `timeActions`, `NodeEditor`, `WarpToButtons`), the end where the node leaves the plan; `upcoming` lists both ends; `stack`'s stack burn runs with drops off and compares the stock to rounding; `reload.done` expects both burn events; strip, tooltip, context-menu, Fleets and Drop to ×1 texts.

### Step 4: saves

**Built.** `SAVE_VERSION = 2`; `save.schema.json` records `Ship.burn` as `null | ActiveBurn` (`ManeuverNode` already without `execution`, S11-40). The kitchen sink gains **Lark**: a Starship circling 20 km inside the Moon's SOI, a 1 km/s radial burn (101.7 s) that leaves the SOI 66 s in; the kitchen sink is built 0.3 s after the exit, so Lark is saved mid-burn, re-based in Earth's frame, with a later node 2 h on. `reload.done.test.ts` gains test 13: the kitchen sink reloaded through JSON and both copies flown at ×10³ through Lark's burn-end, the later burn's start and end, equal number by number every 100 frames and firing the same events. The schema test checks the mid-burn ship. The saves smoke test expects a version-2 export and greys a version-1 save. `derived` stays out of saves (`toSave` copies only `SAVED_WORLD_KEYS`; `saveShape` throws on a typed array, so the schema test would catch samples leaking in).

**Measured.** All three reload scenes (sandbox, kitchen sink, stress) identical at once, over 600 frames at ×10⁷ and when reloaded along the run; no reload drift found. `npm run perf`: `rebuildDerived` 72–79 ms; node edit median 1.48 ms (p95 2.45, max 3.25); `advanceWorld` median 2.50 ms, p95 5.51, max 19.2.

**Decisions and deviations.**

| #      | Topic | Decision |
| ------ | ----- | -------- |
| S11-55 | Later burns' masses | S11-54's drift fixed: `Propulsion.stock` (`PropulsionStock`: the root's dry mass, the other members' wet masses, the root's stock and mixture) comes with `stackPropulsion`, which `refreshShipDerived` now uses too. With it, `computeTrajectory` re-sums the mass and Δv after each finite burn from the stock `propellantAt` leaves (`stockMass`, `usablePropellant`, `rocketDv`), in `stackStats`'s order, so a later burn's `m0`, window and path are what execution will compute after `burn-end`, number for number (a test in `burnExecution.test.ts`: before, during and after burn 1; it failed by an ulp of `m0` before). A zero burn leaves the stock alone; an impulsive (planning) node drops back to `m0 − ṁ·D`. The stock is in `trajectoryKey`. |
| S11-56 | Kitchen-sink IDs | Lark is spawned after Dart, so the later ships' IDs move by one and Finch's nodes by two: `KITCHEN_SINK_VIEW` and `store/saves.test.ts` follow (`ship-9`, `node-3`). |
| S11-57 | Records in the shape | `propellant0` and `mixture` (by resource) join `RECORD_KEYS`, so the schema doesn't list resource names. |
| S11-58 | Version 1 | Refused as before (decision 417); the `ship.burn ?? null` fallback for version-1 saves (S11-52) is gone. |
