# Sprint 7 — Targets and the basic planning tools: detailed plan

This expands [sprint 7](milestone-1-sprints.md#sprint-7--targets-and-the-basic-planning-tools) of milestone 1. Module paths follow the source layout in [architecture.md](../../docs/architecture.md#layered-structure), and the rendering follows its [rendering conventions](../../docs/architecture.md#units-precision-and-rendering-scale). It builds on the pointer model of [sprint 5b](sprint-5b.md#41-the-pointer-model) (the target is a separate pointer, S5b-9 / decision 161), on preview scrubbing from [sprint 5](sprint-5.md), and on the context menus and the full ship inspector of [sprint 6](sprint-6.md).

**Status:** done. See the [implementation notes](#implementation-notes); the decisions are logged in [decisions.md](../../docs/decisions.md) as 224–263.

**Goal:** the Plan ▾ menu, with tools that produce ordinary nodes. By the end of the sprint the active ship can **target** a body or another ship, from a context menu, the inspector or the T key; the inspector shows the target's distance and relative velocity, and the map marks the target. While the timeline is **previewing**, the inspector shows the selection at the preview time (orbit, SOI, Δv and mass after the nodes passed, target distance and relative velocity), marked as previewed. A new layer, `src/planning/`, holds pure tools: **Change Pe**, **Change Ap**, **Circularise** (at Pe / Ap / after a time), **Change inclination**, **Change LAN**, **Match planes with target** (at AN / DN), and **Hohmann to target** (phase angle, next window, ejection from a parking orbit, optional capture). The **Plan ▾** menu in the active ship's inspector opens a tool's panel: parameters → a live **draft** drawn on the map → **Apply**, which adds ordinary, editable nodes through `game/actions.ts`. The tools are never suggested.

**Out of scope:** closest-approach markers, the target's ghost at arrival and the rendezvous tools (sprint 9); Lambert, Bi-elliptic, Intercept at time, Return from moon, Transfer to L-point and the porkchop dialog (sprint 8; their menu items stay hidden, as S5b-22 did for placeholder chrome); minor bodies and stations as targets (sprint 8 and later; the target type is ready for them); target knowledge checks (milestone 2: every orbit is known in the sandbox, but the check has its place in `game/actions.ts`); finite-burn correction of tool nodes (sprint 11); a mid-course plane correction for Hohmann (the porkchop planner covers it in sprint 8); saving targets (sprint 10, but they are world state from the start).

## Questions settled before the sprint

The user's answers, asked before the plan was written:

1. **Hohmann ejection:** Hohmann to target handles both a target orbiting the same body as the ship (LEO → Moon, heliocentric → Mars) and a target orbiting the ship's parent's parent (LEO → Mars): the heliocentric Hohmann is worked out, then the ejection burn is placed on the parking orbit (S7-15).
2. **Hohmann output:** the departure node, plus an optional capture node (a checkbox, on by default): circularise at the target's orbit for a ship target, or at the encounter's periapsis for a body target, only when the departure actually produces an encounter (S7-16).
3. **Tool preview:** a **draft in view state**. The tool's parameters are held in the store; the resulting nodes and path are computed from them and drawn in a "proposed" style; the world doesn't change until Apply (S7-18 to S7-20).
4. **Open question 10, for targets and tools:** both need the **active ship**. "Set as target" and T set the active ship's target; Plan ▾ appears only for the active ship, since tools edit the plan. Any ship's inspector shows its target, read-only (S7-3).

## Decisions made for this sprint

### Targets

| #    | Topic                  | Decision |
| ---- | ---------------------- | -------- |
| S7-1 | The target model       | As decision 161: **`Ship.target: TargetRef \| null`**, with **`TargetRef = { kind: 'body'; id: BodyId } \| { kind: 'ship'; id: ShipId }`** (`sim/target.ts`), sim state, saved with the world. `createShip` sets it to null. Minor bodies arrive as `kind: 'body'` in sprint 8 (they are bodies); stations add a kind with stations. |
| S7-2 | What can be targeted   | Any body, the Sun included, and any **coasting** ship other than the ship itself. A destroyed ship can't be targeted, and a ship's destruction (the impact handler) **clears every target that names it**. Whether a target suits a tool is the tool's business (S7-11), not the target's: targeting the Sun is allowed, and Hohmann then refuses it. |
| S7-3 | Who sets it            | The user's choice (settles open question 10 for targets and tools): only the **active ship** has its target set from the UI. `game/actions.setTarget(world, shipId, ref \| null)` takes any ship, since `game/` doesn't know which ship is active, and refuses only the S7-2 cases; the UI passes the active ship. Without an active ship, "Set as target" is shown disabled ("No active ship: press A to fly one"). Any ship's inspector shows its target read-only. |
| S7-4 | Setting it             | **Context menus** (S6-19) of a body (System tree row, map disc, marker, label) and a ship (row, map marker, label) gain **Set as target** (or **Clear target** when it already is the active ship's target). The **T key** targets the hovered object, else the selection (a node targets its ship); T on the current target clears it; T with nothing hovered or selected does nothing. The body and ship inspectors gain a **Set as target** button (as the context menu, with the same disabled state), and the active ship's **Target** section a ✕ to clear it. Targeting the active ship itself is refused silently in the UI (the item is absent). |
| S7-5 | Relative state         | **`targetRelative(world, shipId, t)`** (`sim/target.ts`): the target's state minus the ship's, computed in the frame of the **lowest common ancestor** of the two parents (`changeFrame`), never from heliocentric magnitudes, as architecture.md's precision rule asks. It gives `{ distance, relSpeed, rangeRate, relPos, relVel, frameId }` (km, km/s; `rangeRate` > 0 when separating). A ship target is placed from its **trajectory** at `t` (`trajectoryStateAt`), so the values hold in a preview; it is `null` past either trajectory's end. For a body target, `distance` is to its centre, and `altitude` (distance − radius) is added. |
| S7-6 | The Target section     | The ship inspector gains **Target**, after Fleet: the target's name (a link: click selects, double-click focuses), **distance** ("384 400 km", or "1.52 AU" beyond 0.1 AU) with altitude for a body, **relative speed** with the range rate ("1.02 km/s, closing"), and, for a target orbiting the same body as the ship, the **phase angle** (S7-14's convention). ✕ clears it (active ship only). With no target: "No target" and, for the active ship, a hint "Right-click a body or ship, or press T". |
| S7-7 | The target on the map  | The active ship's target is marked with a **reticle**: four short corner ticks, 18 px, in the active ship's colour, drawn by `MarkerLayer` at the target's projected position (a body's disc or marker, or a ship's triangle), and its label gains a "◎ " prefix. The target is **always visible** under the filters (added to `visibleSet`'s keep list, beside the focus, selection and active ship). Not pickable on its own (the object under it is). |
| S7-8 | Other inspectors       | A body or ship inspector of the active ship's target shows "◎ Target of ★ Kestrel" under its title. |

### The inspector in preview

| #     | Topic                  | Decision |
| ----- | ---------------------- | -------- |
| S7-9  | What is previewed      | While `useView.preview` is set, the **time-dependent** parts of the inspector are computed at the preview time instead of now. **Ship:** status (or "Impacted Moon" if destroyed by then), the **SOI** and **Orbit** (from the trajectory segment at that time: `segmentIndexAt` and `segmentStateAt`, so past nodes and SOI changes), the **mass, propellant and Δv left** after the nodes executed by then (the plan budget's spend up to that time), the **Target** section (S7-5 at that time), and **Upcoming events** (those after the preview time). **Body:** its orbital elements at that time (the mean elements with rates) and, if it is the active ship's target, the target rows. **Unchanged:** modules, engines, fleet, alarms, and the **Plan** list and its editor, which are not "at a time" (the node editor's T+ readouts stay relative to now). Past the ship's trajectory end: "Not predicted this far ahead" in place of the previewed sections. |
| S7-10 | Marking it             | Each previewed section's header gets a **PREVIEW** chip with the time ("PREVIEW · T+3 d 4 h"), in the preview tint of the map's border (S5-10), and the previewed values are drawn in that tint. When the preview ends, the sections return to now with no transition. `shipDetails(world, id, t)` already takes `t`; it gains the trajectory-based state and the budget spend so that `t ≠ now` is correct, and the inspectors pass `preview?.t ?? now`. |

### The planning layer

| #     | Topic                  | Decision |
| ----- | ---------------------- | -------- |
| S7-11 | Tool contract          | Each tool in `planning/` is a pure function **`(world, shipId, params) → ToolResult`**, with `ToolResult = { ok: true; nodes: PlannedNode[]; info: ToolInfo } \| { ok: false; error: string }`. **`PlannedNode = { t; dv: LocalDv; label }`**: a node without an ID, which `game/actions.ts` assigns when it adds it (this refines architecture.md's `→ (ManeuverNode \| ThrustArc)[]`: IDs come from the world's sequence, which a pure tool must not advance). `info` holds the tool's readouts (S7-21). Tools validate their own geometry (no apsis on a circular orbit, target in the wrong SOI) and return plain-language errors; they don't check game rules. All tools are dispatched through one exhaustive **`runTool(world, shipId, params)`** (`planning/tools.ts`), switching on `params.tool`. |
| S7-12 | Where a tool starts    | A tool works on the **path after the plan**: from the last enabled, reached node (or now), on the active trajectory, like "Add node ▾" (decision 132: "next" means after the plan's last node, so tools chain: after a Hohmann departure, "Circularise at next Pe" is the capture). `planning/path.ts` holds **`planStart(world, shipId)`** (`{ tFrom, segments }`), **`passageOnPath`** and **`stateOnPath(world, segments, t)`** (`{ parentId, state }`), moved from `game/actions.ts` (whose `addNodeAt` and `addApsisRefusal` then import them). A burn time is resolved on the path, so a burn after an SOI change is computed around the new parent. |
| S7-13 | Burn direction         | A tool computes the Δv as a **vector** in the pre-burn state's parent frame, then converts it to the node's local orbital frame with `vectorToDv(nodeBasis(…))`. Since execution rebuilds the vector from the same basis (decision 115), the executed burn is the computed one. |
| S7-14 | Reference plane        | Inclination, LAN, AN and DN are against the **parent's equator** (the ecliptic for the Sun), as the ship inspector's Orbit section and "Add node ▾ at AN/DN" already use (`fallbackPole`, S4-16). Altitudes are above the parent's mean radius. Angles in params are degrees in the UI, radians inside. **Phase angle** (Hohmann and the Target section) is the angle from the ship (or its parent, for an ejection) to the target, measured about the ship's orbit normal in its direction of motion, in (−180°, 180°]. |

### The tools

| #     | Tool                   | Decision |
| ----- | ---------------------- | -------- |
| S7-15 | Hohmann to target      | `planning/transfer.ts`. **Two cases**, decided at the plan start: **(a) same parent** — the target orbits the body the ship orbits (a body whose `parentId` is it, or a ship whose path is in that SOI then): a transfer from the ship's radius to the target's. **(b) Ejection** — the target orbits the ship's parent's parent (LEO → Mars; low lunar orbit → a ship in high Earth orbit; but a ship around the Moon targeting Mars is two levels away and refused): the heliocentric (or planetocentric) Hohmann from the **parent's** radius to the target's gives `v∞`, and the ejection burn is placed on the parking orbit. Anything else is refused: "Mars is the body you orbit", "Target a body orbiting Earth, or orbiting the Sun alongside Earth". The ship's orbit (case b: the parking orbit; case a: the transfer's starting orbit) must be **near-circular**, `e < HOHMANN_MAX_E = 0.05` ("Circularise first: a Hohmann transfer starts from a near-circular orbit"), and closed. Inward transfers work the same way (retrograde burns). **The window:** `f(tDep)` = the target's phase at `tDep + tof` minus 180°, where `tof` is half the transfer ellipse's period with `r2 = |target(tDep + tof)|` (three fixed-point passes, so an elliptic target is met where it will be). `f` is scanned forward from `tFrom` in steps of 1/72 of the synodic period, and the first sign change is refined with Brent: that is the **departure**. The search covers up to 1.5 synodic periods and the trajectory's end; past that: "No window before the end of the prediction". **Case a:** one node at `tDep`, along the velocity, of `v_transfer(r1) − |v|`. **Case b:** the parent's departure is `tDep`; `v∞ = |Δv1|` along ± the parent's velocity; the hyperbola from the parking radius `rp` has `e = 1 + rp·v∞²/μ`, and the burn is at the point of the parking orbit where the outgoing asymptote (`acos(−1/e)` ahead of periapsis) points along `v∞` projected into the parking plane, at the passage of that point nearest `tDep − t_SOI` (the hyperbola's time from periapsis to the SOI radius). Its magnitude `√(v∞² + 2μ/rp) − |v|` is then refined by a secant iteration (at most 5 passes, on the patched-conic path with the draft node) so the path's opposite apsis after SOI exit reaches `r2`. The plane is **not** matched: the readout gives the relative inclination, with a warning above 0.5° ("Planes differ by 1.85°: the transfer may miss; match planes first, or use the porkchop planner in sprint 8"). |
| S7-16 | Hohmann capture        | The user's choice: a **Capture** checkbox, on by default. **Ship target:** a second node at `tDep + tof`, circularising at the arrival radius. **Body target:** the draft path (plan + departure) is computed; if it enters the target's SOI, a node at the **encounter's periapsis** circularising there (retrograde); if it doesn't, no capture node, and the readout says "No encounter: capture not added". Case b with a body target is the usual one (LEO → Mars → low Mars orbit). |
| S7-17 | The orbit tools        | `planning/basic.ts`, with **`When`** = `'next-pe' \| 'next-ap' \| 'next-an' \| 'next-dn' \| { after: number }` (seconds from the plan start). **Change Pe** (new Pe altitude; default *at next Ap*): at the opposite apsis a pure prograde/retrograde burn from vis-viva; at another point, a burn **along the velocity**, its magnitude found with Brent on the resulting Pe; refused if unreachable from there ("A Pe of 400 km can't be reached from this point"), or if the new Pe is above the burn's altitude. **Change Ap** (new Ap altitude; default *at next Pe*): the same; a new Ap above the SOI is allowed (the path then exits) and marked in the readout. **Circularise** (*at next Pe*, *at next Ap*, *after time*): Δv = `v_circ · ĥ×r̂ − v` (includes the radial component away from an apsis). **Change inclination** (new inclination; *at next AN*, *at next DN*, or *soonest*, the default): the velocity is rotated about `r̂` by the change, so speed and LAN are kept; an orbit in the reference plane has no nodes, so there only *after time* is offered, and the burn point becomes the ascending node. **Change LAN** (new LAN; keeps the inclination): at the next crossing of the old and new planes (`ĥ_old × ĥ_new`, either direction), the velocity rotated about `r̂` into the new plane; refused on an equatorial orbit ("An orbit in the equator plane has no LAN"). Apsis-based *When*s are refused on a circular orbit (`hasApsides`, S5b-20) with the existing "Circular orbit" refusal. |
| S7-18 | Match planes           | `planning/plane.ts`. The target must orbit the same body as the ship at the burn (else "The Moon doesn't orbit the Sun": match planes is within one SOI). The target plane's normal is the body's **mean orbit normal** at that time (`meanOrbitNormal`) or, for a ship, `ĥ` of its path's segment then. The burn is at the next AN or DN of the ship's path **against that plane** (`timeToPassage` with the target normal as the pole), *soonest* by default, or *at AN* / *at DN*; the velocity is rotated about `r̂` by the relative inclination. Refused below 0.001° ("Already in the target's plane"). The readout shows the relative inclination and both nodes' Δv, so the cheaper one can be chosen. |

### The Plan ▾ menu and drafts

| #     | Topic                  | Decision |
| ----- | ---------------------- | -------- |
| S7-19 | The draft              | The user's choice: **`useView.toolDraft: { shipId; params: ToolParams } \| null`** holds only the **parameters**. `store/toolDraft.ts` computes the **`DraftPreview`** from it: the `ToolResult`, the nodes with draft IDs (`draft-0`, `draft-1`), and the ship's trajectory through `ship.plan` plus the draft nodes (`computeTrajectory`, with the ship's Δv, as the cache does), with its budget. It is recomputed when the params change (at once) and when the ship's trajectory key or the clock's `t` change (at most 4 times a second, since a tool starting from now moves with the clock). The world is never touched. A draft is **closed** by Apply, Cancel, Esc, the ship ceasing to be active or being destroyed, or another tool being opened. |
| S7-20 | Applying               | **`game/actions.applyTool(world, shipId, params)`** reruns the tool against the **current** world (never the draft's possibly stale nodes), checks the game rules (the ship can plan; the target is known — always true in milestone 1, the check is a stub; `MAX_NODES`; each node at least `MIN_NODE_LEAD` ahead and before the path's end, as `addNode` checks), and adds the nodes with `addNode`, **all or none**: if one is refused, those already added are deleted and the error returned. It returns the new node IDs; the UI selects the first, so its editor opens inline (S5b-17). **`game/actions.previewTool`** runs the same checks without changing the world, for the panel's error line. The nodes are ordinary nodes from then on: editable, draggable, deletable, alarmable. |
| S7-21 | The menu               | A **Plan ▾** button in the **Plan** section header of the **active** ship's inspector (absent for other ships). It opens a `Popover` menu grouped **Orbit** (Change Pe · Change Ap · Circularise · Change inclination · Change LAN), **Plane** (Match planes with target), **Transfer** (Hohmann to target); later tools are not listed. Items that need a target are disabled without one ("Needs a target: right-click a body or ship, or press T"). Nothing in the game proposes a tool: no hint, no prompt on events, no default selection. |
| S7-22 | The tool panel         | Choosing a tool opens its **panel inline at the top of the Plan section** (so the plan's totals stay in view, as the node editor does): the tool name; its fields (`QuantityField`s with units: altitudes `400 km`, angles `28.5°`, times `1h 30m`; *When* as a segmented control; Hohmann's Capture checkbox), pre-filled from the ship's path at the plan start (current Pe, Ap, inclination, LAN); the **result**: each node ("Burn 1 · in 3 d 4 h · 3.59 km/s"), the total Δv and the **Δv left** after it (red when over budget, as the plan's totals), and the **resulting orbit or encounter** (`resultText`, as for nodes: "Mars encounter, Pe 230 km, in 259 d"); the tool's **readouts** (Hohmann: current and required phase angle, departure date and "in 1 y 214 d", transfer time, relative inclination, warnings); and the **error** in place of the result when the tool or the rules refuse. **Apply** (Enter) is disabled while there is an error; **Cancel** (Esc). Fields are validated as typed, like the node editor's. |
| S7-23 | The draft on the map   | `TrajectoryLayer` draws the draft path **from the first draft node on**, in the active ship's colour lightened towards white, **dashed** with a shorter dash than the planned path (decision 124's screen-space dash), at full alpha; the active ship's own planned path stays as it is underneath. The draft nodes are hollow ◇ glyphs, **not pickable** and with no gizmo. The draft path gets its **Pe/Ap and SOI markers** and **encounter ghosts** (S5b-13) like any path, styled as draft. During a preview it is drawn from the preview time like the rest (decision 151). The timeline strip shows the draft nodes as hollow ◆ in the ship's colour, not interactive. |
| S7-24 | Debug handle           | `window.__spaceGame` gains `target(shipId?)` (the active ship's by default), `targetRelative(shipId?, t?)`, `toolDraft()` (params, result, draft node times and Δv, or null), `runTool(params)` (on the active ship, without applying), and `inspectorTime()` (the time the inspector shows). |

These are copied into [decisions.md](../../docs/decisions.md) as decisions 224–247, with the implementation choices made during the sprint as 248–263.

## Files to create and change

```
src/
  sim/
    target.ts               target.test.ts          TargetRef, setTarget, clearTargetsOf, targetStateAt,
                                                    targetRelative (S7-1, S7-2, S7-5)
    (ship.ts extended)                              Ship.target, createShip sets null
    (events.ts extended)    events.test.ts          the impact handler clears targets of the destroyed ship
    (maneuver.ts extended)  maneuver.test.ts        budgetAt(budget, t): mass, propellant, Δv left at t (S7-9)
  planning/                                         new layer: imports orbital/, sim/, math/, content/ only
    types.ts                                        PlannedNode, ToolResult, ToolInfo, When, ToolParams
    path.ts                 path.test.ts            planStart, passageOnPath, stateOnPath, burnTime (S7-12)
    burn.ts                 burn.test.ts            toPlannedNode (vector → LocalDv), rotateAbout,
                                                    alongVelocityFor (Brent on a resulting apsis) (S7-13)
    basic.ts                basic.test.ts           changePe, changeAp, circularise, changeInclination,
                                                    changeLan (S7-17)
    plane.ts                plane.test.ts           targetPlaneNormal, matchPlanes (S7-18)
    hohmann.ts              hohmann.test.ts         pure math: hohmann(μ, r1, r2), phase angles, synodic
                                                    period, ejection geometry (S7-15)
    transfer.ts             transfer.test.ts        hohmannToTarget: cases a and b, window, capture (S7-15, S7-16)
    tools.ts                tools.test.ts           ToolId, runTool exhaustive dispatch (S7-11)
    hohmann.mars.test.ts                            Earth→Mars on the real system (the "done when")
  game/
    (actions.ts extended)   targetActions.test.ts   setTarget refusals
                            toolActions.test.ts     previewTool, applyTool all-or-none, nodes editable after
    planning.done.test.ts                           the "done when": each tool vs its analytic Δv, applied
                                                    nodes edited, dragged in time, deleted, executed
  store/
    (useView.ts extended)   useView.test.ts         toolDraft, openTool, closeTool; draft closed on
                                                    activate / destroy
    toolDraft.ts            toolDraft.test.ts       DraftPreview, recompute rules (S7-19)
    (mapFilters.ts)         mapFilters.test.ts      the target kept visible (S7-7)
    (useWorld.ts extended)                          setTarget, applyTool wrappers
  render/
    (layers/MarkerLayer.ts)                         the target reticle (S7-7)
    targetReticle.ts        targetReticle.test.ts   reticle placement and size (pure)
    (layers/TrajectoryLayer.ts)                     the draft path (S7-23)
    (trajectoryMaterial.ts)                         the draft dash
    (layers/EncounterGhostLayer.ts, overlays/)      ghosts and markers of the draft path
    (overlays/labelLayout.ts)                       "◎ " prefix on the target's label
    (debugHandle.ts)                                S7-24
  ui/
    planner/
      PlanMenu.tsx          PlanMenu.test.tsx       Plan ▾, groups, disabled reasons (S7-21)
      ToolPanel.tsx         ToolPanel.test.tsx      fields, result, Apply / Cancel, Enter / Esc (S7-22)
      toolFields.ts         toolFields.test.ts      per-tool field specs and defaults from the path (pure)
      toolText.ts           toolText.test.ts        result and readout lines (pure)
    panels/
      TargetSection.tsx     TargetSection.test.tsx  the Target section (S7-6)
      targetDetails.ts      targetDetails.test.ts   distance, speed, range rate, phase texts (pure)
      PreviewChip.tsx                               the PREVIEW · T+… chip (S7-10)
      (shipDetails.ts)      shipDetails.test.ts     state from the trajectory at t, budget spend at t (S7-9)
      (bodyDetails.ts)      bodyDetails.test.ts     elements at t
      (ShipInspector.tsx, BodyInspector.tsx)        preview time, Target section, Set as target, "Target of"
      (PlanSection.tsx)                             Plan ▾ in the header, the ToolPanel above the list
    (layout/contextItems.ts) contextItems.test.ts   Set as target / Clear target (S7-4)
    (useMapKeys.ts)         useMapKeys.test.tsx     T (S7-4); Esc closes a draft first
    (timeline/stripLayout.ts, TimelineStrip.tsx)    draft node glyphs (S7-23)
test/smoke/
  planning.mjs                                      targets, preview inspector, Plan ▾, tools, Hohmann
```

Also change:

- `eslint.config.js` already lists `planning` between `sim` and `game` (decision S0-1); check the element patterns cover `src/planning/**`, and add the lint cases below.
- `game/actions.ts`: `passageOnPath` and `addNodeFrom` move to `planning/path.ts` (as `passageOnPath` and `planStart`); `addNodeAt`, `addApsisRefusal` and `snapRefusal` import them. `setTarget`, `previewTool`, `applyTool` added.
- `sim/world.ts`: nothing new in `World` (the target is on the ship); `rebuildDerived` unchanged.
- `store/useView.ts`: `toolDraft`, `openTool(params)`, `setToolParams(patch)`, `closeTool()`; `activate` of another ship closes the draft.
- `ui/panels/ShipInspector.tsx` and `BodyInspector.tsx`: read `preview?.t ?? now`, add the chips, the Target section and the buttons.
- `package.json`: add `planning.mjs` to the `smoke` script.
- `test/lint/layers.test.ts`: the new cases.
- Docs, at the end: [architecture.md](../../docs/architecture.md) (source layout: `sim/target.ts`, `planning/` files as built, `store/toolDraft.ts`, `ui/planner/`; Planning tools: the `ToolResult` contract and where tools start; Ships: `Ship.target`); [interface.md](../../docs/interface.md) (Maneuver planning tools: the panel, the draft, which tools exist; Rendezvous: setting a target, T, the reticle; Timeline: the inspector in preview, no longer "comes with targets"); [features.md](../../docs/features.md) (Planning tools: Hohmann's ejection and capture); [decisions.md](../../docs/decisions.md) (the S7 decisions; open question 10 updated: targets and tools need the active ship); [guides/](../../docs/guides/README.md) (a new `planning.md`, and `sim.md`, `ui.md`, `render.md` touched; the README's "planning/ has no code yet" removed); [milestone-1-sprints.md](milestone-1-sprints.md) (sprint 7's outcome); [CLAUDE.md](../../CLAUDE.md) (the current status).

## Interfaces and data models

Units as before: `km`, `s`, `kg`, `km/s`, radians. Times are sim seconds from the epoch.

### `sim/target.ts`

```ts
export type TargetRef = { kind: 'body'; id: BodyId } | { kind: 'ship'; id: ShipId };

/** Why the ship can't target ref, or null (S7-2): itself, unknown, a destroyed ship. */
export function targetRefusal(world: World, shipId: ShipId, ref: TargetRef): string | null;
export function setTarget(world: World, shipId: ShipId, ref: TargetRef | null): void;
/** Clears every ship's target that names the ship (on its destruction, S7-2). */
export function clearTargetsOf(world: World, shipId: ShipId): void;

/** The target's state at t in frame `frameId`, or null (a ship past its trajectory). */
export function targetStateIn(world: World, ref: TargetRef, frameId: BodyId, t: number): StateVector | null;

export interface TargetRelative {
  frameId: BodyId; // the common ancestor of the two parents
  relPos: Vec3; // target − ship, km
  relVel: Vec3; // km/s
  distance: number;
  /** distance − radius, for a body target. */
  altitude?: number;
  relSpeed: number;
  /** d|r|/dt, km/s; > 0 when separating. */
  rangeRate: number;
}
/** S7-5; null without a target, or past either trajectory. */
export function targetRelative(world: World, shipId: ShipId, t: number): TargetRelative | null;
```

`Ship` gains `target: TargetRef | null`.

### `sim/maneuver.ts` (addition)

```ts
/** The ship's mass, propellant and Δv left after the nodes with t ≤ tAt (S7-9). */
export function budgetAt(ship: Ship, budget: PlanBudget, tAt: number): {
  mass: number; propellant: Partial<Record<ResourceId, number>>; dvLeft: number;
};
```

### `planning/types.ts`

```ts
export interface PlannedNode { t: number; dv: LocalDv; label: string } // "Burn 1", "Capture"

export type When =
  | 'next-pe' | 'next-ap' | 'next-an' | 'next-dn' | 'soonest-node'
  | { after: number }; // s from the plan start

export type ToolParams =
  | { tool: 'change-pe'; altitude: number; when: When }
  | { tool: 'change-ap'; altitude: number; when: When }
  | { tool: 'circularise'; when: When }
  | { tool: 'change-inclination'; inclination: number; when: When }
  | { tool: 'change-lan'; lan: number }
  | { tool: 'match-planes'; at: 'soonest' | 'an' | 'dn' }
  | { tool: 'hohmann'; capture: boolean };
export type ToolId = ToolParams['tool'];

export interface ToolInfo {
  /** Label → value, already in internal units with a unit tag for formatting. */
  readouts: { key: string; value: number; unit: 'km' | 'km/s' | 'rad' | 's' | 'date' }[];
  warnings: string[];
}
export type ToolResult =
  | { ok: true; nodes: PlannedNode[]; info: ToolInfo }
  | { ok: false; error: string };
```

### `planning/path.ts`

```ts
export interface PlanStart {
  /** After the last enabled, reached node, or now. */
  tFrom: number;
  segments: readonly Segment[];
}
export function planStart(world: World, shipId: ShipId): PlanStart;
export function passageOnPath(world: World, segments: readonly Segment[], kind: PassageKind, tFrom: number, pole?: Vec3): number | null;
export function stateOnPath(world: World, segments: readonly Segment[], t: number): { parentId: BodyId; state: StateVector } | null;
/** The burn time for a When on the path, or an error ("No apoapsis ahead on the path", "Circular orbit"). */
export function burnTime(world: World, start: PlanStart, when: When): { t: number } | { error: string };
```

### `planning/burn.ts`

```ts
/** The node for a Δv vector at a pre-burn state (S7-13). */
export function toPlannedNode(sys: BodySystem, parentId: BodyId, t: number, pre: StateVector, dv: Vec3, label: string): PlannedNode;
/** v rotated about unit axis by angle (Rodrigues). */
export function rotateAbout(v: Vec3, axis: Vec3, angle: number): Vec3;
/** The signed speed change along v̂ that makes the resulting apsis equal r, or null (Brent). */
export function alongVelocityFor(mu: number, pre: StateVector, apsis: 'periapsis' | 'apoapsis', r: number): number | null;
```

### `planning/hohmann.ts` (pure math, no world)

```ts
export interface Hohmann { dv1: number; dv2: number; tof: number; aTransfer: number }
/** Signed: positive Δv prograde, for r2 > r1. */
export function hohmann(mu: number, r1: number, r2: number): Hohmann;
/** The target's lead angle at departure: π − n2·tof. */
export function hohmannPhase(mu: number, r1: number, r2: number): number;
export function synodicPeriod(mu: number, r1: number, r2: number): number;
/** Phase of `target` relative to `from`, about unit normal h, in (−π, π]. */
export function phaseAngle(from: Vec3, target: Vec3, h: Vec3): number;
export interface Ejection { e: number; vp: number; dv: number; asymptoteAngle: number; tToSoi: number }
/** Hyperbolic ejection from a circular orbit of radius rp to v∞, leaving at soiRadius. */
export function ejection(mu: number, rp: number, vInf: number, soiRadius: number): Ejection;
```

### `planning/basic.ts`, `plane.ts`, `transfer.ts`, `tools.ts`

```ts
export function changePe(world: World, shipId: ShipId, p: { altitude: number; when: When }): ToolResult;
export function changeAp(world: World, shipId: ShipId, p: { altitude: number; when: When }): ToolResult;
export function circularise(world: World, shipId: ShipId, p: { when: When }): ToolResult;
export function changeInclination(world: World, shipId: ShipId, p: { inclination: number; when: When }): ToolResult;
export function changeLan(world: World, shipId: ShipId, p: { lan: number }): ToolResult;

export function targetPlaneNormal(world: World, ref: TargetRef, parentId: BodyId, t: number): Vec3 | null;
export function matchPlanes(world: World, shipId: ShipId, p: { at: 'soonest' | 'an' | 'dn' }): ToolResult;

export const HOHMANN_MAX_E = 0.05;
export const PLANE_WARNING = 0.5 * DEG;
export type HohmannCase = 'same-parent' | 'ejection';
export function hohmannCase(world: World, shipId: ShipId, start: PlanStart): HohmannCase | { error: string };
export function hohmannToTarget(world: World, shipId: ShipId, p: { capture: boolean }): ToolResult;

/** S7-11: the one entry point, exhaustive over ToolParams. */
export function runTool(world: World, shipId: ShipId, params: ToolParams): ToolResult;
/** Which tools need a target (Plan ▾ disables them without one). */
export const NEEDS_TARGET: Readonly<Record<ToolId, boolean>>;
```

`hohmannToTarget` (and the capture check) computes trajectories with `computeTrajectory` on a copy of the plan plus draft nodes; it never writes to `world.derived`.

### `game/actions.ts` (additions)

```ts
export function setTarget(world: World, shipId: ShipId, ref: TargetRef | null): ActionResult;
/** The tool's result plus the rule checks of applyTool, without changing the world (S7-20). */
export function previewTool(world: World, shipId: ShipId, params: ToolParams): ToolResult;
/** Reruns the tool and adds its nodes, all or none; returns the new node IDs (S7-20). */
export function applyTool(world: World, shipId: ShipId, params: ToolParams): ActionResult<NodeId[]>;
```

### `store/useView.ts` and `store/toolDraft.ts`

```ts
// useView
toolDraft: { shipId: ShipId; params: ToolParams } | null;
openTool(shipId: ShipId, params: ToolParams): void; // defaults filled by ui/planner/toolFields
setToolParams(params: ToolParams): void;
closeTool(): void;

// toolDraft.ts
export interface DraftPreview {
  shipId: ShipId;
  params: ToolParams;
  result: ToolResult; // previewTool's
  /** The draft nodes as ManeuverNodes with IDs `draft-<i>`. */
  nodes: ManeuverNode[];
  /** The ship's trajectory through its plan and the draft nodes; null on error. */
  trajectory: Trajectory | null;
  budget: PlanBudget | null;
  /** The clock t and trajectory key it was computed for (S7-19's recompute rule). */
  computedAt: { t: number; key: string };
}
export const DRAFT_REFRESH_S = 0.25; // wall seconds between recomputes while only the clock moves
export function computeDraft(world: World, draft: { shipId: ShipId; params: ToolParams }): DraftPreview;
export const useToolDraft: UseBoundStore<StoreApi<{ preview: DraftPreview | null }>>;
```

The renderer reads `useToolDraft.getState().preview` in its sync step (like the filters), and draws the draft from it.

### `render/targetReticle.ts`

```ts
export const RETICLE_PX = 18;
/** The four tick segments around a projected point, sized to enclose a disc of radius rPx. */
export function reticleTicks(x: number, y: number, rPx: number): Float32Array; // 4 × 2 points
```

### `ui/` (pure modules)

```ts
// ui/planner/toolFields.ts
export interface FieldSpec { key: string; label: string; kind: 'altitude' | 'angle' | 'duration' | 'when' | 'checkbox' | 'node-choice'; options?: string[] }
export function toolFields(tool: ToolId, orbit: { equatorial: boolean; circular: boolean }): FieldSpec[];
export function defaultParams(world: World, shipId: ShipId, tool: ToolId): ToolParams;
export const TOOL_GROUPS: readonly { name: 'Orbit' | 'Plane' | 'Transfer'; tools: ToolId[] }[];
export const TOOL_NAMES: Readonly<Record<ToolId, string>>;

// ui/planner/toolText.ts
export function nodeLine(n: PlannedNode, now: number): string; // "Burn 1 · in 3 d 4 h · 3590.2 m/s"
export function readoutLines(info: ToolInfo): [string, string][];

// ui/panels/targetDetails.ts
export interface TargetDetails { name: string; distance: string; altitude?: string; speed: string; closing: boolean; phase?: string }
export function targetDetails(world: World, shipId: ShipId, t: number): TargetDetails | null;
```

## Tests

Analytic values, so each tool is checked against a number worked by hand (the "done when"). The synthetic system in `sim/testSystem.ts` gains a **circular, coplanar** variant (planets on circular orbits in the ecliptic, a moon on a circular equatorial orbit) for exact comparisons; the real system checks that the tools behave on eccentric, inclined orbits.

### `sim/target.test.ts`

1. `setTarget` stores a body and a ship ref; `targetRefusal` refuses the ship itself, an unknown ID and a destroyed ship.
2. `targetRelative` between a ship in LEO and the Moon equals the Moon's Earth-frame state minus the ship's, to 1e-9 relative; between ships in Mars orbit and Earth orbit it's computed in the Sun frame and matches heliocentric subtraction to 1e-6 relative.
3. Precision: two ships 100 m apart 1.5 AU from the Sun give a distance of 0.1 km to 1 mm (computed in their common parent's frame).
4. A ship target past its trajectory's end gives null; `rangeRate` is negative while closing.
5. An impact clears targets naming the destroyed ship (via the impact handler, in `events.test.ts`).
6. A world with targets survives a JSON round trip.

### `sim/maneuver.test.ts` (addition)

7. `budgetAt` before the first node is the full budget; after the first node it equals `massBefore` of the second; after the last it equals the plan's `dvLeft`.

### `planning/hohmann.test.ts` (pure math)

8. LEO (r = 6678 km) → GEO (42 164 km), μ = 398 600.4418: Δv1 = 2.425 km/s, Δv2 = 1.466 km/s (to 1 m/s), tof = 5 h 16 min.
9. **Earth → Mars**, heliocentric, r1 = 1 AU, r2 = 1.524 AU, μ☉: Δv1 = 2.945 km/s, Δv2 = 2.649 km/s (to 2 m/s), tof = 258.9 d (to 0.5 d), phase = 44.3° (to 0.2°), synodic period 779.9 d (to 1 d) for r2 = 1.5237 AU.
10. Inward (r2 < r1) gives negative Δvs with the same magnitudes as the swapped transfer.
11. `ejection`: from 300 km LEO to v∞ = 2.945 km/s: Δv = 3.590 km/s (to 2 m/s); the asymptote angle `acos(−1/e)` against a direct conic propagation.
12. `phaseAngle` signs and wrapping.

### `planning/path.test.ts`, `burn.test.ts`

13. `planStart` after a chain of nodes is the last enabled reached node; with none, now. `burnTime` finds the next Pe after the plan, refuses an apsis on a circular orbit with "Circular orbit", and resolves `{ after }` across an SOI change into the new parent.
14. `toPlannedNode` round trip: `applyNode` with the returned `dv` reproduces the input vector to 1e-12 km/s.
15. `alongVelocityFor` hits the requested apsis to 1 m, and returns null outside the reachable range.

### `planning/basic.test.ts` (circular system and eccentric cases)

16. **Change Ap** from a 300 km circular orbit to 35 786 km at next Pe: Δv equals the Hohmann Δv1 of test 8; executing the node gives Ap = 35 786 km ± 1 m.
17. **Change Pe** at next Ap on that transfer orbit to 35 786 km: Δv equals test 8's Δv2; result circular (e < 1e-9).
18. Change Pe at an arbitrary time hits the requested Pe; refuses a Pe above the burn's altitude.
19. **Circularise** at Ap of a 300 × 1000 km orbit: Δv = √(μ/ra) − va (vis-viva), to 1e-9 km/s; after time on an eccentric orbit, the result is circular at the burn's radius and has the burn point's direction.
20. **Change inclination** 28.5° → 0° at the next node of a circular orbit: Δv = 2·v·sin(Δi/2) to 1e-9; the result's i is 0 and its speed unchanged. An equatorial orbit offers only *after time*; the burn point becomes the AN.
21. **Change LAN** by 30° at i = 45°: the result keeps i = 45° (to 1e-9 rad) and has the new LAN; Δv = 2·v·sin(θ/2) with θ the angle between the planes; refused on an equatorial orbit.

### `planning/plane.test.ts`

22. Ship in LEO at i = 28.5° (Earth equator), target the Moon: the burn is at an AN/DN against the Moon's mean orbit plane, and after it the relative inclination is < 1e-6 rad; Δv = 2·v·sin(Δi/2) with Δi the relative inclination.
23. A ship target: the plane is the target's current segment's; refused for a target in another SOI and below 0.001°.

### `planning/transfer.test.ts` (circular system)

24. **Case a**, LEO → a circular moon: Δv1 matches `hohmann`, the departure is at the required phase angle (to 0.01°), and the path with the node enters the moon's SOI; with Capture, a second node at the encounter Pe circularises there (e < 1e-6 after it).
25. **Case a**, ship target in a higher circular orbit: two nodes, Δv1 and Δv2 matching `hohmann`, the second at `tDep + tof`; with Capture off, one node.
26. **Case b**, LEO around planet A → circular coplanar planet B: the heliocentric part matches `hohmann`; the burn's Δv matches `ejection` to 5 m/s before refinement; after refinement the path's heliocentric apsis after SOI exit is r2 to 0.1%, and the path enters B's SOI.
27. Refusals: the parent as target, a target two levels away, an eccentric parking orbit (e = 0.1), no window before the trajectory's end. The window search finds the first window, not the second, when started just after one.
28. Plane warning: an inclined target gives the warning and the relative inclination readout.

### `planning/hohmann.mars.test.ts` (real system: the "done when")

29. A ship in a 300 km circular orbit around Earth, target Mars, epoch 2030-01-01: the window found is in the known 2031 launch window (within ±30 d of 2031-01-01), the heliocentric Δv1 is within 10% of 2.95 km/s (real orbits are eccentric), the ejection Δv is 3.5–3.7 km/s, and the tool's readouts include Mars' relative inclination (1.8–1.9° against the ecliptic plane, near 1.85°).

### `planning/tools.test.ts`

30. `runTool` dispatches every `ToolId`; `NEEDS_TARGET` is true for match-planes and hohmann only; every tool refuses a destroyed ship; tools are deterministic (the same world gives the same nodes twice, and running a tool never changes the world: a deep comparison before and after).

### `game/targetActions.test.ts`, `game/toolActions.test.ts`, `game/planning.done.test.ts`

31. `setTarget` errors match `targetRefusal`; clearing with null always succeeds.
32. `applyTool` adds the tool's nodes with fresh IDs, in time order; when the second node of a Hohmann is refused (past the end, `MAX_NODES` reached), neither is added and the plan is unchanged.
33. `applyTool` reruns the tool against the current world: after the clock moves on, the departure node is at the new window, not the draft's.
34. **The "done when" (editable like hand-placed):** each tool's applied nodes can be edited with `editNode` (Δv and time), snapped (`snapNode`), deleted, carry a plan-item alarm (`setAlarmForEvent`), and execute: running the clock through them gives the predicted orbit (to sprint 4's tolerance), for Change Ap → Change Pe (LEO → GEO) and for Hohmann to the Moon with capture on the real system.

### `store/` tests

35. `toolDraft`: opening, changing params and closing; the draft closes when another ship is activated or the ship is destroyed. `computeDraft` gives the same nodes as `previewTool`, a trajectory through them, and leaves `world` deep-equal to before. Recompute: a param change recomputes at once; with only the clock moving, at most once per `DRAFT_REFRESH_S`.
36. `visibleSet` keeps the active ship's target when filters or search would hide it.

### Render tests

37. `reticleTicks`: four ticks enclosing the given disc radius, at least `RETICLE_PX` across.
38. The trajectory layer's draft path starts at the first draft node and uses the draft dash; draft node glyphs aren't in the pick list (`picking.test.ts`).

### `ui/` pure and component tests (jsdom)

39. `targetDetails`: distance in km below 0.1 AU and AU above, closing vs separating, the phase angle only for a same-parent target; computed at a given `t`.
40. `shipDetails` at a preview time past a node: the post-node orbit, the reduced Δv and mass; past an SOI exit: the new SOI; past the trajectory end: "Not predicted this far ahead".
41. `ShipInspector` in preview: PREVIEW chips on Orbit, Mass and propellant, Target and Upcoming events, none on Modules, Fleet or Plan.
42. `PlanMenu`: present only for the active ship; groups and items; target-needing items disabled with the reason; later tools absent.
43. `ToolPanel`: defaults from the path; typing a value updates the draft; an error disables Apply; Apply adds nodes and selects the first; Esc cancels; Enter applies.
44. `contextItems`: Set as target on bodies and ships (not the active ship), Clear target on the current target, disabled with no active ship. `useMapKeys`: T sets the hovered object, falls back to the selection, toggles off on the current target, is ignored in text fields; Esc closes a draft before ending a preview.

### `test/smoke/planning.mjs` (`npm run smoke`)

1. Fly a sandbox ship in LEO; right-click the Moon in the System tree → Set as target: the Target section shows the Moon's distance (≈ 384 000 km ± 10%) and relative speed; the map shows the reticle (`__spaceGame.target()`).
2. Press T over Mars' marker: the target changes; T again clears it.
3. Scrub the strip past the ship's first node: the inspector's Orbit shows PREVIEW and the post-node orbit; release: back to now.
4. Plan ▾ → Change Ap → 35 786 km → the draft path is drawn (`toolDraft()` has one node), the world plan is unchanged; Apply: the plan has one more node, its editor is open, and `toolDraft()` is null.
5. Plan ▾ → Circularise at next Ap → Apply: the plan totals show both nodes; warp through them (warp to node, play): the final orbit is near GEO (e < 0.001).
6. Target the Moon; Plan ▾ → Hohmann to target with Capture: two draft nodes, the draft path enters the Moon's SOI (an "at entry" ghost is listed), Apply.
7. Target Mars from a fresh LEO ship; Hohmann: the readout shows the phase angle and a departure date in the next window; Apply adds the ejection node; the trajectory crosses into the Sun's frame.
8. Match planes with the Moon from an inclined LEO ship: Apply, warp through: the relative inclination readout drops below 0.01°.
9. Cancel and Esc close a draft without changing the plan; activating another ship closes it.
10. No console errors or warnings.

### Lint rules

Added to `test/lint/layers.test.ts`:

| File path given          | Code                                                      | Expected                          |
| ------------------------ | --------------------------------------------------------- | --------------------------------- |
| `src/planning/ok.ts`     | `import { computeTrajectory } from '../sim/trajectory'`   | no errors                         |
| `src/planning/bad.ts`    | `import { addNode } from '../game/actions'`               | layer error (planning → game)     |
| `src/planning/bad.ts`    | `import { useView } from '../store/useView'`              | layer error (planning → store)    |
| `src/sim/bad.ts`         | `import { runTool } from '../planning/tools'`             | layer error (sim → planning)      |
| `src/game/ok.ts`         | `import { runTool } from '../planning/tools'`             | no errors                         |
| `src/planning/bad.ts`    | `const x = Math.random()`                                 | determinism error                 |

The draft is view state and never reaches `planning/`, `sim/` or `game/`; the target is sim state (S7-1).

## Acceptance criteria

Sprint 7 is done when all of these hold:

1. **Checks:** `npm test`, `npm run lint`, `npm run build`, `npm run format:check` and `npm run smoke` pass, with no lint warnings and no console errors or warnings in the smoke run. Earlier tests change only where they enumerate a ship's fields or the moved `passageOnPath`.
2. **Done when (analytic Δv):** every tool's result matches its analytic Δv in tests: Change Pe/Ap against vis-viva and the LEO → GEO Hohmann, Circularise, Change inclination and Change LAN against `2v·sin(θ/2)`, Match planes, and Hohmann to target including **Earth → Mars** (the pure transfer to 2 m/s, the ejection to 2 m/s, and the real-system window in 2031).
3. **Done when (editable nodes):** the nodes a tool creates are ordinary: they can be edited, dragged in time with the gizmo, snapped, deleted and alarmed like hand-placed ones, and they execute to the predicted orbit.
4. **Targets:** set from context menus, the inspectors and T, for the active ship only; distance and relative velocity computed in the pair's common frame; the reticle on the map; the target kept visible by the filters; cleared when a ship target is destroyed.
5. **Inspector in preview:** time-dependent sections show the preview time's values with the PREVIEW chip; plan editing and the static sections are unchanged.
6. **Plan ▾:** the menu, the inline tool panel with defaults, live result, Δv left, readouts and errors; the draft drawn on the map and the strip without changing the world; Apply all-or-none; Cancel and Esc.
7. **Never suggested:** nothing outside Plan ▾ mentions or opens a tool.
8. **Conventions:** tools are pure and deterministic, in `planning/`, called only through `game/actions.ts` (`previewTool`, `applyTool`) and the store's draft; `ToolParams` and `TargetRef` switches are exhaustive; the draft never reaches `sim/`, `planning/` or `game/`.
9. **Docs:** decisions S7-1 to S7-24, and the implementation choices, are logged in decisions.md; architecture.md, interface.md, features.md, the guides (with a new `planning.md`), milestone-1-sprints.md and CLAUDE.md are updated.

## Suggested order of work

1. **Targets in the sim:** `Ship.target`, `sim/target.ts`, `targetRelative`, the impact clean-up, `setTarget` and their tests.
2. **Targets in the UI:** the context-menu items, T, the inspector buttons, the Target section, the reticle and the filters' keep list.
3. **The inspector in preview:** `budgetAt`, `shipDetails` and `bodyDetails` at `t`, the PREVIEW chips.
4. **`planning/` foundations:** the lint cases, `path.ts` (moving `passageOnPath` out of `game/actions.ts`, with every sprint 4–5b node test still passing), `burn.ts`, `hohmann.ts`, the circular test system.
5. **The orbit tools** (`basic.ts`), then **Match planes** (`plane.ts`), each with its analytic tests.
6. **Hohmann to target:** case a, the window search, capture; then case b (ejection and refinement); the real-system Mars test.
7. **`runTool`, `previewTool`, `applyTool`**, and `planning.done.test.ts`.
8. **The draft:** `useView.toolDraft`, `store/toolDraft.ts`, the draft path, glyphs, markers and ghosts on the map, the strip glyphs.
9. **Plan ▾ and the tool panel.**
10. **Wrap-up:** the debug probes, `planning.mjs` in the `smoke` script, the docs, and a short walkthrough with screenshots (LEO → GEO, LEO → Moon with capture, LEO → Mars window).

## Open questions

None blocking. Two to watch during the build, to be raised if they bite:

1. **Hohmann to Mars may miss.** With Mars' 1.85° inclination and the eccentric orbits, a coplanar Hohmann from LEO often won't produce an encounter, so its capture node won't be added. The tool says so; Lambert and the porkchop planner fix it in sprint 8. If the smoke test's "crosses into the Sun's frame" turns out to be too weak a demonstration, a plane-change node at the transfer's midpoint could be considered then.
2. **Draft cost.** A draft starting from now is recomputed up to 4 times a second while the clock runs (S7-19). The Hohmann window search and refinement are the costliest; if they show in the frame time, the search can reuse the previous window as a bracket.

## Implementation notes

Choices made while building, beyond the decisions above. They are logged in [decisions.md](../../docs/decisions.md) as decisions 248–263; S7-1 to S7-24 are decisions 224–247.

1. **The reticle is DOM, not three.js.** S7-7 put it in `MarkerLayer`; it is a `<div>` of four corner ticks in the label overlay instead, sized and placed each frame by the labels stage (`render/targetReticle.ts`), which made it a pure, tested placement. The target's label doesn't get the "◎ " prefix: merged labels (decision 168) rewrite the label text, and the reticle already marks the target.
2. **Distances in the Target section** use `formatDistance`, which switches to AU at 10⁷ km (S2-18), not at 0.1 AU, so every distance in the inspector reads the same way.
3. **The body inspector in preview** shows its orbit at the preview time with the chip; it doesn't repeat the active ship's target rows, which the ship inspector shows.
4. **`planning/context.ts`** holds what every tool needs at its burn (`shipStart`, `contextAt`, `burnContext`: the pre-burn state, parent, radius and pole), the draft node IDs (`draft-<i>`) and `pathWith`, the ship's trajectory through its plan and extra planned nodes, computed with the cache's inputs but never stored. `orbitAngles` (inclination and LAN in the inspector's frame) is in `basic.ts`.
5. **An apsis at the burn's own radius** (raising Pe to the Ap's radius at the Ap, the second burn of LEO → GEO) is a tangent root that a bracket search misses: `alongVelocityFor` solves it directly as the circular speed, when the velocity is horizontal.
6. **A target plane is projected.** A body's mean orbit plane precesses (rates), so its normal at the burn differs slightly from the one the crossing was found with; `rotateInto` projects it onto the normals reachable at the burn (those perpendicular to r̂), refusing only beyond 10⁻³.
7. **Hohmann to a body aims at its centre**, so a coplanar transfer to the Moon hits it: the capture node is then not added, and the panel says "The transfer hits Moon: capture not added. Adjust the departure for a periapsis above the surface." The open question stays: aiming off-centre for a chosen periapsis would be a later refinement.
8. **The real 2031 Mars window.** On the real system the window is found on 13 January 2031, with Mars' plane 1.85° off and an ejection of 3.41 km/s, but v∞ is 2.32 km/s, not the circular 2.95: Earth is near perihelion and Mars near perihelion at arrival, so the transfer between the real radii is cheaper. `game/hohmann.mars.test.ts` checks the window to two months, v∞ in 2.2–3.1 km/s, the burn in 3.3–3.7 km/s and the plane in 1.8–1.9°. It is in `game/`, because `planning/` tests may not import `gen/`.
9. **The ejection refinement** moves the burn about 38 m/s from the analytic ejection Δv on the circular test system (the finite SOI and the planet's motion during the escape), and the coplanar case then meets the outer planet and captures there.
10. **`targetKnown`** refuses only a target that no longer exists; the orbit-uncertainty check of decision 33 arrives with the knowledge layer.
11. **Who refreshes the draft.** The renderer calls `refreshDraft` every frame in the ships stage, and a subscription to `useView.toolDraft` computes a new or changed draft at once; the store tests call `refreshDraft` directly.
12. **Draft markers** go through the trajectory marker overlay (Pe/Ap, SOI and hollow ◇ nodes, `kind: 'draft-node'`), flagged `draft` so `pickTrajectoryMarker` skips them; its encounter ghosts through `segmentGhosts`, shared with `encounterGhosts`.
13. **Esc** closes an open tool before it ends a preview or clears the selection.
14. **System tab rows** got the body context menu (S6-19 listed map bodies only), so a target can be set from the tree.
15. **Parsing:** `parseDistance` (`400`, `400 km`, `250000 m`, `1.5 AU`) and `parseAngle` (`28.5`, `28.5°`, `28.5 deg`) for the tool fields.
16. **Change inclination away from a node** is offered only on an orbit in the reference plane; elsewhere it is refused ("Use the next AN or DN: away from a node, a plane change also turns the LAN"), and the When select shows why.
