# Guide to the `game/` layer

`src/gameplay/game/` holds the player's actions and the rules that govern them. **Every change a player makes to the world goes through `game/actions.ts`**: spawning a ship, adding, editing, snapping or deleting a maneuver node, stopping a burn, the ×1 toggle, changing warp, setting Drop to ×1 on, warping to a node, event or time, fleets, alarms, targets, the planning tools, and docking. `sim/` provides the mechanisms; `game/` decides what is allowed. It imports the layers below it: mostly `sim/`, `planning/` and `system/`, and in `save.ts` the `ScenarioParams` type from `scenarios/`. Actions that change the world are called only through `store/useWorld.ts`; the read-only queries (`addApsisRefusal`, `snapRefusal`, `pathWithout`) are also imported directly by `ui/panels/` and `render/NodeGizmo.ts`.

This guide describes the code as it stands at step 10 of sprint 16e (milestone 2). Since milestone 1 the actions are unchanged; the save format has grown with the generated systems. The rule is set out in [architecture.md](../architecture.md) ("Rules that span layers live in `game/actions.ts`"); the rules themselves are in [features.md](../features.md). The code cites decisions as `S<sprint>-<n>` (S3-12 is decision 12 of `planning/archive/sprint-3.md`).

## 1. Architecture

```
ui/ and render/input ──▶ store/useWorld  act(w => actions.X(w, …)) ──▶ game/actions.ts ──▶ sim/
                              │  bumps `version` if result.ok                │ checks rules
                              ◀──────────────── ActionResult ────────────────┘ then mutates
```

`game/` has three source files today: `actions.ts`; `save.ts` (sprint 10), the save format, which is pure and has no actions; and `migrate.ts` (sprint 16e), which brings an older version's save over. `architecture.md` plans `progression.ts`, `scenario.ts` (goals and failure checks during a scenario) and `rules.ts` for later milestones. Note the split with `scenarios/scenario.ts`, which *builds* the starting world, while `game/scenario.ts` will hold the rules that run *during* it.

### The action contract

Every action is a plain function:

```ts
(world: World, ...args) => ActionResult<T>
type ActionResult<T = void> = { ok: true; value: T } | { ok: false; error: string };
```

- **Check, then change.** An action checks everything first, and changes the world only if every check passes. A refused action leaves the world unchanged, and the tests check that for each refusal.
- **The error is for the player.** `error` is a short sentence the UI can show as it is ("The node must be in the future", "Circular orbit"). The node editor shows it under the field; the warp-to buttons use it as their tooltip.
- **Mutate in place, then refresh.** Actions mutate the world's plain data and call `refreshShip` (or `addShip`) so the trajectory and the event queue follow. They never bump a version themselves; the store does that on `ok`.
- **No React, no store.** Actions take the world as an argument. Tests call them directly on `createSandboxWorld()`.

## 2. Common patterns

- **Rules here, mechanisms in `sim/`.** For example, `sim/` lets a plan have any nodes, and `computeTrajectory` applies whatever it is given. `addNode` adds the rules: at most `MAX_NODES`, at least `MIN_NODE_LEAD` in the future, not within `MIN_NODE_SEPARATION` of another node, each Δv component at most `MAX_NODE_DV_COMPONENT` (50 km/s), and not past the end of the trajectory or at or after an impact; and since sprint 11 the burn rules (`burnRefusal`, below).
- **Small guards shared across actions.** `plannable(world, shipId)` returns the ship or a failure (unknown, or destroyed); `checkTime` and `checkDv` return an error string or `null`. Actions chain them: `checkTime(…) ?? checkDv(…)`.
- **Refusal queries for the UI.** Where a menu item should be disabled before it is clicked, the action has a sibling query that returns the reason or `null`: `addApsisRefusal` for "Add node ▾ → At next Pe/Ap", and `snapRefusal` for the snap buttons. The action itself refuses with the same reason, so the menu and the action can't disagree.
- **Searching the planned path.** Passage-based actions work on the ship's current trajectory segments, segment by segment, with `orbital/passages.ts`'s closed-form times. They start after the end of the last enabled burn that is reached, or after now (`addNodeFrom`), so "At next Ap" after a burn means the apoapsis of the orbit after the burn.
- **Wrapping clock functions.** The clock actions are thin wrappers over `sim/clock.ts` (`toggleX1`, `warpUp`, `startWarpTo`, …) that give them the action contract.

## 3. Core functions

### Clock

- `toggleX1` (Space and the ×1 button: ×1 ↔ the last warp, S10-4), `warpUp`, `warpDown`, `setWarpIndex(i)` (refuses a non-finite step). There is no pause action: the game menu is the only true pause, and it is app state in `store/` (S10-1, S10-5).
- `setDropOn(type | 'all', on)`: which events drop the warp to ×1 (S4-7, S10-2).

### Ships

- **`spawnShip(world, { designId, name?, orbit })`** returns `ActionResult<ShipId>`. It refuses an unknown design or body, a minor body as parent (no SOI), a non-finite state, and a start outside the parent's SOI. The ship gets `ship-<seq>` and, without a name, `<Design> <seq>`.

### Docking (S9-1, S9-6, S9-13, S9-14)

- **`dockWith(world, shipId, withRef)`**: docks now with the ship's **target** (a ship or a minor body), while they are in rendezvous. Refuses a destroyed, docked or anchored ship ("… undock first"), a major body, a ship of its own stack, and anything but the target ("Tern is not Kestrel's target", S10-30).
- **`setDockArmed(world, shipId, armed)`**: arming needs a ship or minor-body target outside its own stack, and a flying ship. The sim docks at the next rendezvous (or at once if one is in progress); a new target clears it.
- **`undockShip(world, shipId)`**: a member, a root with members, or an anchored root; refuses a lone or destroyed ship. The undocking ship's target becomes what it left (S10-30), so the two keep their pair and Dock stays offered.
- As for targets, the UI passes the active ship; the actions check only the sim rules. `setAlarmForEvent` covers approach, rendezvous (with its object as `withRef`) and dock events.

### Fleets, alarms, targets and tools (sprints 6 and 7)

- Fleets: `createFleet`, `renameFleet`, `deleteFleet`, `assignShip`. Alarms: `addAlarm`, `editAlarm`, `deleteAlarm`, `setAlarmForEvent` (from a timeline event or a marker), `dismissNotification`, `dismissAllNotifications`. Every alarm drops the warp to ×1 when it fires; there is no action choice (S10-3).
- `setTarget(world, shipId, ref | null)`: a body, minor body or ship; adding, changing or clearing a target adds or drops the ship's rendezvous pair (S10-30).
- `previewTool` and `applyTool` run a planning tool with the rule checks (S7-11). Since sprint 11 the tool's result is already corrected for finite burns (`planning/tools.ts` `runTool`), and both check the burn rules on its nodes; `applyTool` adds exactly the previewed nodes, all or none.

### Maneuver nodes (S4-1, S4-15 to S4-18)

- **`addNode(world, shipId, { t, dv? })`** returns the new `NodeId` (`node-<n>`, numbered across ships) and keeps the plan sorted.
- **`addNodeAt(world, shipId, at)`**: `at` is a `PassageKind` (`'periapsis' | 'apoapsis' | 'ascending-node' | 'descending-node'`) or `{ t }`. It finds the next passage on the planned path after the last reached node. Nodes are measured against the parent's equator, or the ecliptic when the parent has no pole. Pe and Ap are refused on a circular orbit (`CIRCULAR_ORBIT`, S5b-20).
- **`editNode(world, shipId, nodeId, { t?, dv?, enabled? })`**: `dv` is a partial, merged into the node's. It re-sorts the plan. On a node whose burn is running, only `enabled: false` is accepted, and it stops the burn; anything else is refused ("The burn is running", S11-14, S11-49).
- `deleteNode(world, shipId, nodeId)`: on a running burn's node, it stops the burn.
- **The burn rules** (S11-13, S11-44): `burnRefusal(world, shipId, plan, check?)` computes a trial trajectory for the edited plan (`sim/events.ts` `trialTrajectory`, through the cache) and refuses a burn that would start less than `MIN_NODE_LEAD` from now ("The burn would start in the past: it starts 4 min 10 s before the node"), one that overlaps another enabled node's burn ("The burn overlaps node 2's", numbered in the edited plan), and any node on a ship with no thrust ("Tern has no engines"). Only the nodes in `check` (the one added or edited, a tool's nodes) are checked, against windows `node.t − t½ … + D` from the trial and the running burn's frozen window; disabling skips the rules. `addNode`, `editNode`, `snapNode` and `applyTool` use it.
- **`stopBurn(world, shipId)`** (S11-14): ends the running burn now through `sim/burn.ts` `stopBurn` (re-base, the propellant burnt so far), then removes the node and its alarms. Refused when nothing is burning. Docking, arming and undocking refuse with `WAIT_FOR_BURN` ("Wait for the burn to end") while either side burns.
- **`snapNode(world, shipId, nodeId, 'periapsis' | 'apoapsis')`**: moves the node to the nearest Pe or Ap of the path it sits on, which is the path *without* the node (`pathWithout`). It considers the nearest passage, earlier or later, and the next one, keeps those on the same segment and in the future, and takes the closest.
- `pathWithout(world, ship, nodeId)`: the trajectory with one node left out. `render/NodeGizmo.ts` uses it too, to slide a node along its path during a time drag.
- `addApsisRefusal(world, shipId, kind)` and `snapRefusal(world, shipId, nodeId)`: the refusal queries above.

### Warp-to (S5-3 to S5-5)

`warpToEvent(world, e)` warps to one upcoming event (the strip's click).

- **`warpToNode(world, shipId, nodeId)`**: starts a warp-to that stops `WARP_TO_NODE_LEAD` (60 s) before the burn's start and drops to ×1 there (S10-2, S11-16), so the node can still be edited; the burn starts a minute later unless the player warps. On a running burn it warps to the burn's end. It refuses a disabled or unreached node, or a burn starting less than a minute away ("The burn starts in less than a minute").
- **`warpToNextEvent(world, shipId | null)`** returns the `UpcomingEvent` it is heading for. With a ship, its next event; with `null`, the earliest event of any ship. A burn stops a minute before its start; any other event stops just after it is handled. It refuses when there are none.
- **`warpToTime(world, t)`** (sprint 8b): a warp-to of kind `'time'` that drops to ×1 at `t`, labelled with the date to the minute (`warpTimeLabel`). It refuses a time already passed (`warpToTimeRefusal`, which the strip's menu uses to disable its item).
- `cancelWarpTo(world)`: refuses when no warp-to is running.

### Saves (`save.ts`, S10-6 to S10-10)

- `SAVE_VERSION` (9) is bumped by hand whenever the saved shape changes; the comment on it says what each version added (4 to 8 came in milestone 2: bodies' `world`, deposits, rings and belts, traits and gases, and the facts a surface is made from; 9, in sprint 16e, worlds' `field`, `salt` and `onceMolten`). A change to the generator doesn't bump it (decision 636): a generated scenario's params hold the `GENERATOR_VERSION` that made it, and as the save holds the whole system, it loads whatever today's generator would make. `SaveFile = { version, seed, scenarioParams, world, view }`, where `world` is a `SavedWorld` (the `World` without `derived`, bodies included) and `view` a `ViewHint` (active ship, selection, focus, frame, Show ▾, the left tab and the camera pose), declared here as plain data because `game/` can't import `store/`.
- **`toSave(world, scenario, view)`** deep-copies the world without `derived`. **`fromSave(file)`** brings a file of version 8 over first (`migrate.ts`, below), then checks the version (`versionRefusal`: "Saved by an older version of the game (save v1, game v2): it can't be loaded", or "a newer version"), the top-level and world keys, the seed and the scenario kind (`SCENARIO_KINDS`: `sandbox`, `stress`, `generated`), deep-copies, attaches `emptyDerived()` and calls `rebuildDerived`; any failure is `{ ok: false, reason }` and leaves the current world alone.
- **`encodeSaveJson` / `decodeSaveJson`**: JSON with −0, ±Infinity and NaN tagged (`{"$n":"-0"}`, …), for export and import. IndexedDB keeps them by structured clone.
- **`saveShape(value)`** walks a value into a shape description (records keyed by ID collapsed, by property name in `RECORD_KEYS`; array elements merged) and throws on anything that isn't plain data (a `Map`, a class instance, a function, a typed array, NaN or `undefined`). `save.schema.test.ts` compares the kitchen sink's shape with `save.schema.json`: a mismatch fails with "The saved world's shape changed: bump SAVE_VERSION and update save.schema.json".
- **`saveKit.ts`** (test support, also used by the perf benchmark): `kitchenSinkWorld` (the sandbox plus a docked stack, an anchored root, a destroyed ship, alarms of every trigger kind, notifications, targets, an armed ship, a warp-to, and Lark, saved mid-burn after its burn left the Moon's SOI; and on real bodies what only generated ones have, present-day worlds and deposits, with rings, belts, background groups and a star's phase), `simRegistry`, `runFrames`, and `worldsEqual` / `firstDifference` (number by number with `Object.is`, reporting the first differing path), with `worldView` and `queueView` for the parts that legitimately differ (versions, approaches already over).
- **The "done when"** (`reload.done.test.ts`, S10-10): the sandbox, the stress scene, the kitchen sink and a generated system, each saved mid-flight and round-tripped through JSON, give equal trajectories, queue order, upcoming events, approaches and rendezvous, and stay equal number by number over 600 frames at ×10⁷ (300 for the stress scene's "along the run" case), with burns, a docking and alarms on the way; and the kitchen sink flown through Lark's `burn-end` and a later burn, equal every 100 frames.

**Changing the saved world:** when `save.schema.test.ts` fails, bump `SAVE_VERSION`, update `save.schema.json` to the new shape (the test's diff shows it; `saveShape` of the kitchen sink's file gives it whole), and extend the kitchen sink if the new state isn't in it. Saves from other versions are refused (decision 29), but for version 8, which `migrate.ts` brings over by making the seed's system again and comparing it (S16e-8).

## 4. Testing

Tests run the actions on `createSandboxWorld()` and check both outcomes:

- `actions.test.ts`: spawning (the new ship gets a trajectory and one queued event) and each refusal leaving the world unchanged; the clock actions.
- `nodeActions.test.ts`: numbering across ships, sorting, clashes, nodes after an impact, a full plan, re-sorting on edit, nodes about to execute, deletion, `addNodeAt` at each passage kind (including an escape's apoapsis in the Sun's frame), circular-orbit refusals, snapping, and `setDropOn`.
- `timeActions.test.ts`: warp to node and to next event, stepping through a trans-lunar injection (before the node, then exactly at the Moon SOI entry), and every refusal.
- `dockActions.test.ts`: docking, arming and undocking, their refusals, and alarms on the new event types.
- `rendezvous.done.test.ts`: sprint 9's "done when" (plan tests 20 and 21): from 300 km behind Kestrel in LEO, Intercept target, Fine-tune and Match velocity reach a rendezvous, and an armed docking at ×10⁷ happens exactly at the time predicted before warping, on the mass-weighted state; Intercept target with Capture alone arrives in rendezvous; the same three tools from a heliocentric orbit near Bennu anchor the ship there; and the closest approach between two ships at 1 AU, found by `sim/proximity` on their trajectories, matches the HCW reference to micrometres and milliseconds.
- `save.test.ts`, `save.schema.test.ts` and `reload.done.test.ts` (sprint 10): see `save.ts` above.
- `stress.perf.ts` (`npm run perf`, not part of `npm test`): the stress scene's sim budgets (S10-19). It lives in `game/` because `sim/` can't import `scenarios/`.
- `finiteBurns.done.test.ts` (sprint 11; sprint 4's `lunarFlight.test.ts` moved here): a hand-flown trans-lunar injection and lunar orbit insertion on Starship, flown as finite burns through the actions, give the predicted lunar orbit (within 1 km, in practice 3e-12 km) and Δv left; Stop burn mid-burn leaves the right propellant; every kind of planning tool applied to the Heavy Tanker meets its goal on the finite path; the tanker reaches a closed lunar orbit with tool-placed nodes.
- `generated.done.test.ts` (sprint 13): in four generated systems, the stand-in mothership plans and flies a transfer to another planet and is captured there.
- `burnActions.test.ts` (sprint 11): the burn rules, Stop burn through Delete and Disable, a ship with no engines, docking and undocking refused while burning.

## 5. Recipes

**A new player action:**

1. Write `export function doThing(world: World, …): ActionResult<T>` in `actions.ts`. Check everything first, using `plannable` and the other guards, and return `fail('A sentence for the player')` on refusal.
2. Mutate the world's plain data, then call `refreshShip(world, id)` for each ship whose orbit, plan, propellant or status changed.
3. Add a wrapper to `store/useWorld.ts`: `doThing: (…) => act((w) => actions.doThing(w, …))`.
4. Test the success and every refusal, including that a refusal changes nothing.

**A menu item that may be unavailable:** write a `…Refusal(world, …)` query that returns the reason or `null`, use it in the action's own refusal, and have the UI call it to disable the item with the reason as its title.

**A new rule on an existing action:** add the check to the action (or to a shared guard such as `checkTime`), with a refusal test. Don't move the check into `sim/`, which must stay a mechanism usable without the rules.
