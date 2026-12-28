# Blind artist, round one (sprint 16d)

An experiment after look 1: an agent that had seen none of the game's maps or code drew four generated worlds from written descriptions alone (`worlds.md`), each with a renderer of its own. The aim was an independent picture to judge the game's surfaces against.

- `compare.png`: the game's maps of 2026-12-28 (commit 9c3e752, no clouds, air or relief lighting; the lava world still on the old shared map) over the artist's.
- `blind-1-cratered.png` to `blind-4-lava.png`: its pictures. The worlds are `seed-315` Litas III a, `seed-272` Kriakaba IV, `seed-2835` Raka IV and Raka I. The descriptions add details that the facts don't hold (clouds, plankton, rivers, plants).
- `notes.md`: what each world should look like and why, what did most for realism, cheapest first, and what still looks fake.
- The code (Python, numpy and Pillow): `w1.py` to `w4.py`, with `w3a.py` making world 3's land, over `common.py` and `weather.py`. `seeds.py` is a helper for trying seeds. For reference only: nothing in the game uses it, and it is slow (100 to 260 s a picture).

What the sprint takes from it is in `planning/sprint-16d.md`.
