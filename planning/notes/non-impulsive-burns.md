# Non-impulsive burns: an assessment

Written after sprint 5b. It assesses the difficulty and impact of adding non-impulsive burns, and whether the architecture as built blocks or hinders them. The work it leads to is [sprint 11](../archive/milestone-1-sprints.md#sprint-11--finite-burns-for-nodes) (finite nodes); thrust arcs stay in milestone 3.

## Summary

Two features hide under "non-impulsive burns", and their difficulty differs a lot:

| Feature | Engines | Burn length | Difficulty |
| --- | --- | --- | --- |
| **Finite nodes**: a node flown as a real burn centred on its time | chemical, nuclear thermal | minutes to hours | Moderate: about one sprint |
| **Thrust arcs**: a burn window with a steering mode and a throttle | electric | days to months | Large: about 2–3 sprints, mostly rendering, editing and speed |

No architectural decision blocks either of them. The architecture planned for them, and most of that planning holds.

## What already helps

- **Exhaustive `Segment` switches.** Every consumer switches on `kind` with `assertNever`. Several also read `seg.r0`/`seg.v0` directly (`ui/panels/planDetails.ts`, `game/actions.ts` `circular`, `render/trajectoryGeometry.ts`); TypeScript rejects those on a union whose other member lacks them. Adding `ThrustSegment` makes the compiler list every place to change.
- **Ship positions come from the trajectory, not from `ship.orbit`.** The map (`render/mapFrame.ts` through `shipPointAt`), the preview, and the markers use `trajectoryStateAt`/`segmentStateAt`. With `segmentStateAt` implemented for thrust segments, ships are placed correctly at any warp and in preview. The exception is `shipStateAt` (`sim/ship.ts`), used by `ui/panels/shipDetails.ts`, which propagates a conic from the orbit.
- **The event-driven clock** with one pending event per ship. A thrust segment ends in an event like any other, so warp across a long burn costs nothing per frame.
- **The executed path is the predicted one (decision 118).** Execution reuses the segment's stored numbers, so an integrated end state applies just as exactly, provided the integration is deterministic. It is: no `Math.random`, no wall-clock time.
- **Footholds:** `planBudget` already computes burn durations, the node editor shows "Long burn", the trajectory cache key exists, and `docs/architecture.md` already sketches `ThrustSegment`, `ThrustArc` and `execution: 'finite'`.

## Challenges

### State and model

1. **Mass isn't part of the state.** `OrbitState` has no mass, and propellant is deducted only at node events. A re-base in the middle of a burn (the horizon, a save, an edit, an SOI change) needs the propellant at that time. For a finite node at full thrust, mass is linear in time (`m0 − ṁ·(t − tStart)`), so a thrust segment can carry `m0` and `ṁ` and needs no per-sample mass.
2. **The Δv budget assumes every engine fires together (decision 117).** The trajectory spends a scalar `dvAvailable` at one combined Isp. That holds for finite nodes, which fire every engine, and the burn length follows in closed form from the rocket equation, so the budget and propellant deduction are unchanged. It breaks for thrust arcs that name one engine (`ThrustArc.engineId`), or a ship with both chemical and electric engines: the budget then has to become propellant per resource, with Δv derived from it. This touches `computeTrajectory`, `trajectoryKey`, `planBudget` and `refreshShipDerived`. **This is the main hindrance for arcs.**
3. **Burns that last.** The current rule, refusing to edit "a node about to execute" (`MIN_NODE_LEAD` = 1 s), is for instants. A burn from t₁ to t₂ needs rules for edits while it is running, deleting or disabling it then (stop the engines now), overlapping burns, and a centred burn that would start before now.
4. **Steering for finite nodes is unspecified.** Either the thrust stays fixed in inertial space along the impulsive Δv, or it follows the local orbital frame. The choice changes the result and the UI. Body frames are non-rotating and parallel (decision 54), so a fixed inertial direction survives an SOI change unchanged.
5. **Ship status.** About 23 checks of `status === 'coasting'` in 16 files gate trajectories, the inspector, the map and actions. Keep `status` as it is and let the segment's `kind` say the engines are on. A new `'thrusting'` status would break all of those checks.

### Trajectory calculation

1. **A new integrator.** `findSegmentEnd` is closed-form: impact and SOI exit from `timeToRadius`, SOI entry by conservative advancement with a step bound from the conic's periapsis speed. A thrust segment needs `orbital/integrate.ts` (Dormand–Prince RK45), event checks at every step (radius crossings, each child's SOI distance, with the step capped so an entry can't be stepped over), and root refinement on the dense output.
2. **States between samples.** `samples` stores `t, r, v` per accepted step. Cubic Hermite interpolation of position from `r` and `v` is good; velocity from it is a degree worse. Storing the acceleration too allows quintic Hermite for both. Alternatively, store the integrator's dense-output coefficients.
3. **New transitions in `computeTrajectory`.** Coasting segments end at `'thrust-start'`. A thrust segment can end at its burn's end, an SOI change (the burn continues in the next frame), or an impact. A burn centred on a node starts half its duration earlier: possibly in the previous segment, in another SOI, before an earlier burn has ended, or before now. Thrust segments need their own rule for counting towards `MAX_SEGMENTS` (like node segments, they shouldn't).

### Efficiency

A rough, unoptimised RK45 benchmark (two-body gravity, prograde thrust, mass flow, one Moon-distance check per step):

| Case | Steps | Time | Sample memory |
| --- | --- | --- | --- |
| Nuclear-thermal-like, 300 kN on 300 t, 15 min | 28 | 0.1 ms | negligible |
| Ion spiral, 1 mm/s², 30 days, tol 1e-10 | 45k | 150 ms | 2.9 MB |
| Same, tol 1e-7 (drag quality) | 11k | 50 ms | 0.7 MB |
| Ion spiral to Earth SOI exit, 77 days | 54k | 160 ms | 3.5 MB |

- **Finite nodes are effectively free**, even recomputed every frame of a gizmo drag. A Starship trans-lunar injection lasts about 4 minutes.
- **Thrust arcs are not.** Realistic electric acceleration is about 0.1 mm/s², ten times slower: about 0.5M steps, over 1 s and about 35 MB per trajectory, before real SOI-entry checks (a Kepler solve per child per step). The cache keeps 4 trajectories per ship, and `rebuildDerived` re-integrates every arc when a save loads. Arcs need:
  - the job worker (`store/jobs.ts`, `store/jobWorker.ts`, planned for sprint 8, not yet built);
  - the coarse-tolerance integration during drags that the architecture already plans;
  - stored samples thinned for drawing;
  - probably re-basing during an arc, so the flown part isn't re-integrated at every edit (the cache key holds the orbit at the arc's start).

### UI and UX

- **Rendering assumes conics.** Sampling in anomaly, the last-revolution and current-orbit windows, Pe/Ap markers, gizmo sizing (`render/nodeGizmoMath.ts`), ship framing (`render/camera/framing.ts`), ghost-node picking (`render/pathPicking.ts`), and the live first piece in `render/layers/TrajectoryLayer.ts` all go through `conicGeometry`/`anomalyAt`. Thrust segments need sample-based polylines with the "thick and glowing" style of `docs/interface.md`. Spirals of hundreds of revolutions need a level of detail; a 128-point piece can't show one.
- **The timeline assumes instants.** Strip glyphs and `sim/upcoming.ts` events are points. Burns need a span on the strip, and burn start/end events. Warp-to stops 60 s before `node.t`; for a burn it must stop before the burn starts.
- **Editing.** For finite nodes: where the gizmo sits (the node's time is mid-burn), and what the editor shows (burn start, end and duration). For arcs: sweep-to-create along the path, start and end handles, steering mode and throttle, and rules for nodes inside an arc. Arc editing is the largest single piece of UI work.
- **The gameplay gap.** A finite burn misses where the impulsive plan hit. The planning tools (sprints 7–8) will produce impulsive Δv, so a solver that adjusts a finite burn until it matches the impulsive result is needed for long burns to be playable. It isn't planned in the docs yet.
- **Content.** There is one engine kind (`'chemical'`) and no power model. Arcs need electric engines with a `power` field, and solar-electric thrust needs the 1/r² flux.

## Do architectural decisions block or hinder?

**Block:** none.

**Hinder:**

1. The scalar, combined-Isp Δv budget (decision 117) for thrust arcs. It needs to become a budget per resource. Finite nodes are unaffected.
2. Mass missing from `OrbitState`, and propellant deducted only at events (decisions 96, 119). Mid-burn re-bases must deduct propellant up to `t`.
3. The worker isn't built yet, and the cache key includes the orbit at the segment's start, so long arcs mean repeated full re-integration on the main thread.
4. The conic assumption in every render helper: wide but mechanical, and the compiler finds the places.

**Help:** exhaustive segment switches, the event-driven clock, positions read from the trajectory, exact execution of the prediction, determinism, and plain-data saves whose derived data (`world.derived`) is rebuilt on load.

## Impulsive or finite: one mode for editing?

`docs/features.md` and `docs/interface.md` describe finite execution as a per-node toggle, with the real path drawn next to the impulsive prediction. Should editing just use finite nodes always?

**The case for always finite:**

- One truth: the path drawn is the path flown. A toggle means two paths to read, and a player who forgets it is set gets a different result from the one they planned.
- For chemical engines the cost is negligible (a few dozen integrator steps per burn), so there is no speed reason to keep an impulsive mode.
- Short burns differ from impulsive ones by little, so nothing is lost where impulsive was good enough, and long burns are shown honestly where it wasn't. A toggle would only matter for the burns where finite is the right answer anyway.
- The node's model (a time, a Δv in the local frame) stays the same. Only its execution changes, so the editor, the gizmo and the planning tools keep their inputs.

**Reasons to keep impulsive somewhere:**

1. **Planning tools are impulsive by nature.** Hohmann, plane changes and Lambert (sprints 7–8) give an impulsive Δv. With finite-only execution their nodes miss by the finite-burn error unless they are corrected, so the tools need a "match the impulsive result" correction step. With a toggle, the tools could output impulsive nodes and leave the miss to the player, which is worse.
2. **The dialled Δv isn't the orbit change.** Gravity losses and the turning of the velocity vector during the burn mean the resulting orbit differs from what an impulse of that Δv would give. That's the physics, but it makes the gizmo less intuitive for long burns. The "Long burn" warning stays useful.
3. **Burn timing adds constraints the impulsive model avoids.** A centred burn can start before now, overlap the previous burn, or straddle an SOI boundary. These need rules either way, but an impulsive mode would let a player sidestep them.
4. **Teaching value.** Seeing the impulsive ideal next to the real burn explains gravity losses. That could be an optional faint overlay while editing, not an execution mode.
5. **Tests and fixtures.** The lunar flight tests, `gen/lunarMission.ts` and the smoke tests assume exact impulses. Always-finite changes their expected numbers, so it means one round of test churn, not a lasting cost.
6. **Zero-thrust ships.** A ship without engines can't burn at all; finite execution refuses its nodes, where the impulsive model silently applies them. That is arguably a fix.

**Recommendation:** finite always, with no toggle. Keep the impulsive model inside the code as the planning tools' first guess and as the target of the correction step, not as a way to fly. Optionally draw the impulsive path faintly while a node is being edited. This is open question 13 in [decisions.md](../../docs/decisions.md); sprint 11 is written for this choice, and lists what the toggle variant would add.
