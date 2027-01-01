# model/

The state of the game and how it advances. Deterministic, plain data, no frameworks (lint).

- `system/`: the solar system. True about the place, and read-only during play.
- `surface/`: how each generated world looks, worked out from `system/` alone (sprint 16d). Never saved.
- `sensing/`: what a telescope's sensors make of a world, in real units (sprint 16e; signatures so far). Knows no ships.
- `sim/`: ships, trajectories, clock and events. Everything that changes.
- Planned: `knowledge/` (what the player has discovered) and `economy/` (stockpiles, production, what has been mined). Both key their state by body ID and never write to `system/`.

What the player is *allowed* to do is not here: it is in `gameplay/game/`.
