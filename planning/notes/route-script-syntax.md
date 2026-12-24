# Route script syntax draft

23 December 2026 · Adam

A route script is a short text file with one step per line. Most steps are the planning tools from milestone 1, and each lap solves them again for the current positions of the planets. Text is the stored form; a block editor can come later as a second view of the same lines.

**Status:** first draft for discussion. Keywords and defaults are proposals, and nothing here is built.

## Example: a water run to Mars

The mothership is parked in low Earth orbit, and a depot orbits Mars. Names and numbers are illustrative.

```text
route "Mars water run"
limit dv 14 km/s per lap
keep dv 300 m/s

repeat
  # Outbound
  refuel until full
  wait until window to Mars, dv under 6.5 km/s
  undock
  transfer to Mars, capture at 400 km
  match planes with "Mars Depot"
  intercept "Mars Depot", within 2 d
  match velocity
  dock

  # Load and return
  load water until full
  refuel until full
  wait until window to Earth, dv under 6.5 km/s
  undock
  transfer to Earth, capture at 400 km
  match planes with Mothership
  intercept Mothership, within 2 d
  match velocity
  dock
  unload water
```

## Language rules

- **One step per line.** A line is a verb, its object, then options separated by commas.
- **Steps run in order.** A maneuver step ends when its last burn ends. A dock, load or wait step ends when it is done.
- **Numbers carry units:** `400 km`, `300 m/s`, `2 d`. A number without a unit is an error.
- **Names with spaces go in quotes.** Names refer to bodies, ships, stations and depots.
- **`#` starts a comment.**
- **`repeat` is the only block.** Its steps are indented, and it can't contain another `repeat`. Steps above it run once, as setup.
- **There are no variables, conditionals or functions** in this version.

Because a line never contains another step, each line maps to one block in a later block editor, and `repeat` maps to the one container block.

## Steps

### Maneuvers

Nearly all of these wrap a tool that already exists in `src/planning/`.

| Step | Example | Existing tool |
| --- | --- | --- |
| Transfer | `transfer to Mars, capture at 400 km` | Porkchop and Lambert; needs a rule for picking the departure |
| Hohmann | `hohmann to Moon, capture at 100 km` | Hohmann |
| Return from moon | `return from moon, periapsis 400 km` | Return from moon |
| Match planes | `match planes with "Mars Depot"` | Match planes |
| Intercept | `intercept "Mars Depot", within 2 d` | Intercept target |
| Fine-tune | `fine-tune approach to 100 m` | Fine-tune closest approach |
| Match velocity | `match velocity` | Match velocity |
| Set an apsis | `set periapsis 300 km at apoapsis` | Change Pe, Change Ap |
| Circularise | `circularise at periapsis` | Circularise |
| Set the plane | `set inclination 28 deg` | Change inclination |

`transfer` is separate from `hohmann` because Hohmann doesn't handle inclined or eccentric targets well. `match velocity` and `fine-tune` act on the last object named by `intercept`.

### Waiting

| Step | Meaning |
| --- | --- |
| `wait until window to Mars` | Hold until the next good departure |
| `wait until window to Mars, dv under 6.5 km/s` | The same, skipping windows that cost more |
| `wait 3 d` | Hold for a fixed time |

The `dv under` figure covers the transfer and its capture. A waiting ship stays docked if it is docked, so `wait` normally goes before `undock`.

### Docking and cargo

| Step | Meaning |
| --- | --- |
| `dock` | Dock with the last object intercepted |
| `undock` | Leave the current dock |
| `load water until full` | Load, waiting for stock if there isn't enough |
| `load water 40 t` | Load a set amount |
| `load water, leave 20 t` | Load only what is above a reserve at this location |
| `unload water` | Unload all of it; `unload all` empties the hold |
| `refuel until full` | Fill the ship's own propellant tanks |

### Limits

| Line | Meaning |
| --- | --- |
| `limit dv 14 km/s per lap` | Don't start a lap forecast to cost more |
| `keep dv 300 m/s` | Never plan a burn that would leave less than this |

Limits go at the top, above `repeat`, and apply to the whole route.

## When a step fails

The ship stops where it is safe and raises an alarm, as `features.md` already specifies for routes. It doesn't improvise. Typical causes are no window under the limit, too little propellant, or a full destination. The player fixes the cause, then resumes from the failed step or takes the ship off the route.

## Preview before launch

Before a route goes live, the game runs it a few laps ahead. It shows each departure and arrival, the delta-v per lap, the cargo delivered, and the first step that would fail.

## Creating a route

The docs already plan a "Save as route…" command that turns a hand-flown plan into a program. It would write this script, so a player can get a working route without typing one.

## What this needs from the simulation

- **Longer look-ahead.** Predicted paths stop at 5 coasting segments and 10 years. One Earth–Mars round trip already uses about 5 segments, so the preview must plan step by step instead of drawing one long path.
- **Departure picking.** The porkchop planner waits for the player to choose a cell. `transfer` needs an automatic rule, such as the cheapest departure in the window.
- **Arrival plane control.** Transfers aim for a periapsis height, not an orbital plane. The `match planes` step after capture could therefore be very expensive in a low orbit. Aiming the arrival into the depot's plane would help.
- **Stations as targets.** Rendezvous currently works with ships and minor bodies only.

## How often a route delivers

With ideal circular orbits and Hohmann transfers, an Earth–Mars round trip takes about 2.7 years, including a wait of about 15 months at Mars. Windows from Earth open about every 2.1 years, so one ship misses every second window and starts a lap about every 4.3 years. Two ships could use every window.

That makes fleet size, stockpiles and depots real decisions. It also means scenario timescales need to suit the distances involved.

## Open questions

1. Should `transfer` pick the cheapest departure, the soonest one under the limit, or let the script say which?
2. If a hold isn't full when the window opens, should the ship wait for the next window or leave part-full?
3. Can several ships share one route, and if so, does the script or the game space them out?
4. Can the mothership be a route's endpoint if it later moves to another planet?

## Parked: conditionals

No clear use has come up yet, so they stay out. The likeliest first case is a ship arriving at an empty depot. A single option, such as `load water until full, for up to 30 d`, might cover that without branching.
