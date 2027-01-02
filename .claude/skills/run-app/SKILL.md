---
name: run-app
description: Launch the space game in a browser and check that it works. Use when asked to run, start, screenshot or smoke-test the app, or to confirm a UI or rendering change works in the real app (not just in unit tests).
---

# Run and check the app

## Automated check (use this first)

```bash
npm run smoke
```

`test/smoke/run.mjs` starts one Vite server on port 5199 (with `--bypass-lock`, so it runs beside
`npm run dev`; `SMOKE_PORT` to change it) and runs the smoke files against it as child
processes, four at a time (`SMOKE_JOBS`): `shell`, `map`, `ships`, `maneuvers`, `timeline`,
`usability`, `fleets`, `planning`, `textures`, `burns`, `rendezvous`, `sidebar`, `sensors` (in parts, `sensors-shell` and so on), `generated` and `systems`; then `transfers` and `saves`
alone, because they check wall-clock timings that fail under load. Each file's output is printed
when it finishes. `node test/smoke/run.mjs map ships` runs only those files; `node
test/smoke/map.mjs` runs one file with its own server. Each file drives the installed Google
Chrome headless through `playwright-core`, prints a FAIL line per failed check and a one-line
summary (`SMOKE_VERBOSE=1` prints a PASS line for every check too), and exits non-zero on any
failure. Screenshots go to `test/smoke/out`. The shared server, browser and console watch are in
`test/smoke/lib.mjs`.

Chrome renders with the machine's GPU (ANGLE's OpenGL backend) when `/dev/dri/renderD128`
exists, and with SwiftShader otherwise (CI, cloud sessions), one file at a time.
`SMOKE_GPU=1` or `0` forces either. SwiftShader draws the map at about 2 fps: the whole run takes
about 13 minutes there against about 2 on the GPU, and its slow frames can fail the timing checks
(the ×10⁷ ratio in `map`, the porkchop's frame gap, a warp-to's arrival).

`npm run smoke:perf` runs `perf.mjs` (below), which is not in `npm run smoke`.

- `shell.mjs` checks the app shell: the five layout regions, and the WebGL canvas filling the map
  area with each side panel open and closed and after a window resize.
- `map.mjs` checks the map (sprint 2's acceptance criteria): the System tab, selection and
  refocus, Jupiter's moons labelled and apart, the E and P snaps, zooming out 21 notches from low
  Earth orbit, no jitter at ×10⁵, a year at ×10⁷, picking Mars by its label, and (sprint 12) a ship behind
  the Moon picked by its marker, a click on Tern's path selecting it, and the ghost's right-click
  menu's Add node here.
- `ships.mjs` checks ships and trajectories (sprint 3's acceptance criteria): the sandbox ships
  in the Fleets tab, spawning Earth escape, To the Moon and Suborbital through the form, the
  re-base into the Sun's frame at ×10⁶, the lunar segment and its SOI marker at Moon focus, an
  impact destroying a ship, no jitter at a ship focus, and picking Kestrel's marker.
- `maneuvers.mjs` checks maneuver nodes (sprint 4's acceptance criteria): spawning LEO (lunar
  plane), the ghost node and click-to-create, gizmo handle drags (100 px = 100 m/s, Shift ×0.1),
  the typed TLI giving a Moon encounter, "Add node ▾ → at next Pe" and a circularising LOI, the
  warp dropping to ×1 exactly at each node and the lunar orbit matching the prediction, the Drop to ×1 on
  menu, and an over-budget plan.
- `timeline.mjs` checks the timeline (sprint 5): the strip's glyphs, warp-to, and preview scrubbing.
- `usability.mjs` checks the interface review (sprint 5b): the start view and hidden chrome, the spawn flash and merged label, A and Fly, focus keeping the distance, circular orbits, the inline node editor, the encounter ghost, the gizmo shrinking and hiding at small scale, Frame ▾, read-only plans, the fixed strip scale and its shading, the frame following the active ship, and (sprint 10) Space switching ×1 and the last warp, the game menu (Esc, ≡, the inert app root, the held clock, About and credits, Resume), and the units setting (Settings → Distance: AU changing the inspector's periapsis and the map's Pe/Ap texts, and Auto bringing them back), the keymap, and the accordion inspector (Orbit collapsing and opening, remembered; Details opening to the Δv).
- `fleets.mjs` checks sprint 6: three fleets made in place and filled by dragging, a rename, Move to ▸, row countdowns, the cycling keys, the three alarm "done when" cases (a fleet alarm covering a ship added later, a node alarm following its edited node, a once Moon SOI entry alarm surviving an earlier node), the default impact alarm, Show ▾ and ⏰ on the strip, and the Filters panel (moons off, SOI spheres, Trajectories: Active ship, search, Reset).
- `planning.mjs` checks sprint 7: Set as target from the System tab with the Target section and the reticle, T to set and clear a target, the inspector's PREVIEW sections past a node, Plan ▾ → Change Ap with its draft and Apply, Change Ap then Circularise flown to a geostationary circle, Hohmann to the Moon and to Mars, Match planes flown, and Cancel, Esc and flying another ship closing a draft.
- `textures.mjs` checks sprint 8b: ships in a fleet sharing its colour and an unfleeted ship the player colour, Warp to this time from a right-click on the strip (stopping at ×1 there, the stop marked), held arrows orbiting the camera but not while the System tree has focus, and again after a click on the map; the Sun's map asked for at once and Earth's up close, Earth turning, its clouds, night lights and atmosphere, Saturn's rings and Titan's atmosphere, with close-up screenshots `textures-2-earth.png` to `textures-6-venus.png`.
- `transfers.mjs` checks sprint 8: the 500 asteroids (S10-16) and the System tab's Asteroids group, collapsed, the Earth → Mars porkchop computed off the main thread with its minimum in the 2030–31 window, a picked cell's draft meeting Mars and applied, Intercept at time to the Moon (encounter Pe near 300 km), Bi-elliptic, Return from moon, a porkchop to Bennu ending with a velocity match, and closing the porkchop forgetting its job.
- `rendezvous.mjs` checks sprint 9: Near target from the spawn form (5 km behind Tern), the CA 1 marker and the target's ghost, Fine-tune closest approach then Match velocity at closest approach giving a rendezvous, a rendezvous alarm from the Fleets row's Add alarm… dropping to ×1 exactly at the predicted start with its notification, the rendezvous ring after Frame pair, Dock from the Target section (the member nested under its root's row, the root's label "Wren +1" and no label for the member), and Undock leaving both in rendezvous, with screenshots `rendezvous-1-in-rendezvous.png` to `rendezvous-3-undocked.png`.
- `saves.mjs` checks sprint 10's saves (test 11) with real IndexedDB: Save as "Smoke" from the game menu, a day's warp, Load (with the unsaved-changes question) giving back the same time, trajectory, plan, next event and camera pose, the autosave made before it, a page reload and a load again, Export and Import, a save of another version greyed with Delete only, and Ctrl+S. Debug-handle probes `nextEvent()`, `saveList()`, `patchSave(id, newId, patch)` and the `saves` store.
- `burns.mjs` checks sprint 11's finite burns (test 27): a Heavy Tanker's long burn as a ribbon with start and end ticks (`burn(nodeId)`), the strip's bookended bar near and single ◆ far, the drop to ×1 at the burn's start, the Fleets row's 🔥 Burning, Stop burn mid-burn leaving the ignition stock less ṁ·t, Change Ap's live burn row and its corrected node flown to the goal, and a burn leaving the Moon's SOI continuing in Earth's frame, with screenshots `burns-1-ribbon.png` to `burns-4-soi.png`.
- `sidebar.mjs` checks sprint 12's inspector tabs: selecting the Moon keeping the ★ tab's Plan and Target, V toggling, the active ship's Selection tab without Plan or Target and its line back to ★, N from the Selection tab opening Add node ▾ in the ★ tab, Inspect and a double-click in the System tab showing the Selection tab, the toolbar's ★ showing the ★ tab, and the sticky section titles of a long ship inspector (every title on screen at the top, middle and bottom of the scroll, clicks on titles stuck at the top and bottom showing their sections, an unstuck click toggling), with screenshots `sidebar-1-active-tab.png` to `sidebar-4-sticky-click.png`.
- `sensors-*.mjs` check sprint 16e's sensors view, each on a page and a scene of its own; `node test/smoke/run.mjs sensors` runs them all, and `sensors-heat` one. What they share is in `sensorsLib.mjs`. Wait for a picture with `drawn(page)` (the handle's `settled`: it is of what is set now, with all its maps), not with a sleep.
  - `sensors-shell`: S, M, the tabs and Esc, the map drawing nothing behind it while the clock runs, a clicked body as the target and a clicked ship as the one looked from, settings remembered by sensor, telescope and ship, the map left as it was, the ways in, and 1000 × 600. `SENSORS_SHOTS=<dir>` writes more pictures, at twice the pixels.
  - `sensors-picture`: a crescent at a short and a long exposure, the histograms, the grain (held by `holdGrain`), the halo.
  - `sensors-points`: a point's width and light against the optics, Jupiter hidden behind the Earth, the wheel, a drag and a double click.
  - `sensors-eye`, `sensors-heat`, `sensors-smear`: the eye getting used to the light, temperatures, and what moves in an exposure.
  - `sensors-edge`: the haze of a generated world at its night edge, and no lone lit dots there.
  - `sensors-pixels`: what a real pixel counts and for how long, dark filters, the grain, the frames of a mosaic.
  - `sensors-auto`: the automatic exposure: smear, a star, lava, nothing to see, and a part of the picture marked by a click.
- `generated.mjs` checks sprint 13's generated system: New game ▾ → Generated system… with seed 42 (a red dwarf, eleven planets), the seed in the menu, no Earth and the stand-in "Mothership" flown at its planet, the star's inspector (type, luminosity, temperature, mass) and its colour on the borrowed Sun map (`bodySphere(id).color`, `.light`), a planet up close in the generic map of its present-day surface, tinted, with no shell for no air (`bodySphere(id).generic`), a planet under nitrogen with a blue shell (`.atmosphereStyle`), the system zoomed out with its labels, the planet's Deposits section with the developer setting on (sprint 16), and the stand-in's porkchop transfer to the next planet meeting it and applied; then (sprint 16b) that system's companion star focused from the tree and framed with the main star, its whole orbit at the farthest zoom, a porkchop towards it, and ×10⁷; and a red giant up close, its farthest zoom, a transfer planned round it, and ×10⁷; the companion's own light (`bodySphere(id).fills`), the red giant's phase, radius and lost mass in the inspector, a bright-ringed giant lit and from behind (`setCamera`), and the real system's belts, drawn, named and turned off by their layer (`belts()`), with screenshots `generated-1-start.png` to `generated-11-belts.png`. The red giant, the ringed giant and the moons are the first seeds that have them (`find.mjs`), so a change of the generator doesn't break the check. Flying the transfer is in `src/gameplay/game/generated.done.test.ts`.
- `systems.mjs` checks sprint 14: the game menu's System browser making 300 systems while a button answers, its rows against `npm run systems -- --csv` for the same seeds, sorting, filtering, the detail pane from the keyboard, Cancel, the unsaved-changes question, Open on the map with the row's numbers of planets, moons and small bodies, a comet and a moon in the System tab and the inspector, the browser as it was on coming back, and 1 000 rows scrolled (time to the rows in view, with the map's drawing held), and (sprint 16) the Materials column's text alternative against the report, the table's fit beside the detail pane at 1 400 px, the "Has rich" filter and the detail pane's deposit lines, with screenshots `systems-1-table.png` to `systems-8-deposits.png`.
- `perf.mjs` (`npm run smoke:perf`, not in `npm run smoke`) is sprint 10's browser frame-time report (S10-19): it loads the stress scene (100 ships, `stress()`), runs 20 s of wall time at ×10⁷ with the Fleets tab open, and prints the median, p95 and max of the frame, each stage and layer, the sim counters and the React commits, from `perf()` (`PERF_RUN_MS` to change the run). It fails only on page errors, never on the numbers, and writes `perf-1-stress.png`. In a dev build the backquote key shows the same numbers in the performance overlay.
- All of them fail on any console error, warning or failed request, except SwiftShader's "GPU stall due
  to ReadPixels" message, which the screenshots themselves cause, and the sensors view's own small reads.

- `shaders.mjs` compares the shaders with their TypeScript twins (add one to `TWINS`), and six
  generated worlds close up with the pictures in `test/smoke/shaders/`, always in SwiftShader. Its
  header explains the differences it reports and `SHADERS_RECORD`, `SHADERS_PART` and `SHADERS_OUT`.

Screenshots are written to `test/smoke/out/` (git-ignored): read them to look at the result.

`test/smoke/screens.mjs` is not part of `npm run smoke`: it screenshots the main screens, the
system browser, three generated systems (sprint 14) and three worlds through three telescopes (sprint 16e) at 1440 × 900 for a look-and-feel review
(S10-28), into the folder given as its argument or in
`SCREENS_DIR` (default `test/smoke/out/screens`): `node test/smoke/screens.mjs <dir>`. Run it
before and after a visual change and compare the pictures. It checks nothing.

`map.mjs` reads the dev-only debug handle `window.__spaceGame` (`src/app/render/debugHandle.ts`):
`camera()`, `body(id)` (screen position, disc, depth), `labels()`, `orbitNormal(id)`,
`simTime()`, `ship(id)`, `ships()`, `trajectory(id)`, `trajectoryVertices(id)`,
`trajectoryMarkers()`, `plan(id)`, `nodeScreen(id)`, `gizmo()`, `ghost()`, `activePath()`,
`activeShip()`, `trajectoryKey(id)`, `timeline()`, `preview()`, `clock()`, `frame()`, `flash()`, `fly()`,
`encounterGhosts()`, `approaches()`, `freeze(on)`, `frozen()`, `lastDrop()`, `perf(reset)`, `stress()`, and the `view` and `world` stores. Use it from your own Playwright scripts too.

There is no in-game pause (sprint 10, S10-1): the clock always runs, at ×1 at least, and the game
menu is the only true pause. Smoke steps that need a still world call `freeze(page, true)` from
`lib.mjs` (the debug handle's `freeze`, which stops the clock stage without the menu's overlay),
and `warpUntilDrop(page, warpIndex)` runs until the warp drops to ×1 (an event, an alarm or a
warp-to's arrival) and freezes the clock there, so the drop's time can be checked exactly.

When a sprint adds something visible, add its checks to the smoke file for that area (or a new
file using `lib.mjs`, added to the `smoke` script) rather than writing a separate driver.

## Gotchas

- **Browser:** there is no `chromium-cli` here. The script uses Chrome's install location
  (`channel: 'chrome'`); set `CHROME_PATH` if Chrome is elsewhere (in cloud sessions,
  `CHROME_PATH=/opt/pw-browsers/chromium`).
- **Headless WebGL** needs `--use-angle=swiftshader --enable-unsafe-swiftshader` (already in the
  script).
- **Stale dependency cache:** after changing a dependency, Vite must be started with `--force`
  (the script does), or it serves the old pre-bundled copy.
- **Port in use:** if a previous dev server is still running, stop it with
  `lsof -ti:5199 -sTCP:LISTEN | xargs -r kill`. Don't use a broad `pkill -f`.

## Manual dev server

`npm run dev` serves on Vite's default port (5173). To drive it by hand, copy the launch and
measurement code from `test/smoke/shell.mjs`.
