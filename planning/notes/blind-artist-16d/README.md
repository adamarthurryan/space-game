# Blind artist (sprint 16d)

## Round one

An experiment after look 1: an agent that had seen none of the game's maps or code drew four generated worlds from written descriptions alone (`worlds.md`), each with a renderer of its own. The aim was an independent picture to judge the game's surfaces against.

- `compare.png`: the game's maps of 2026-12-28 (commit 9c3e752, no clouds, air or relief lighting; the lava world still on the old shared map) over the artist's.
- `blind-1-cratered.png` to `blind-4-lava.png`: its pictures. The worlds are `seed-315` Litas III a, `seed-272` Kriakaba IV, `seed-2835` Raka IV and Raka I. The descriptions add details that the facts don't hold (clouds, plankton, rivers, plants).
- `notes.md`: what each world should look like and why, what did most for realism, cheapest first, and what still looks fake.
- The code (Python, numpy and Pillow): `w1.py` to `w4.py`, with `w3a.py` making world 3's land, over `common.py` and `weather.py`. `seeds.py` is a helper for trying seeds. For reference only: nothing in the game uses it, and it is slow (100 to 260 s a picture).

## Round two: the continental world

Round one's continental world (`seed-2835` Raka IV) got its land from simulated river erosion: slow, and its coasts were evenly scalloped. Two more agents each tried a way without simulation, from the same description. Each chose its best seed and view. To run the code, put `common.py` and `weather.py` from this folder beside it.

- `compare-round-2.jpg`: the game's map after step 6a, both new worlds, and round one.
- `round-2-plates/`: plates, mountain belts and rifts first, then rain and colour. About 4 s a map if compiled (partly guessed).
- `round-2-rivers/`: rivers drawn as a branching tree, then the land shaped round them. About 3 s a map if compiled (partly guessed).

## Round three: mountains

`round-3-mountains/`: another agent tried five ways to draw a young collision belt, a young coastal belt and an old worn one (`techniques.png`, `belts.png`). It chose folds along the belt with spurs steered down the slope; `notes.md` has the recipe. The plains and sea are only stand-ins.

Image-generator pictures of the same four worlds are in `../16d-image-generator-experiment/`, with `compare.jpg` putting all of them side by side. The user has decided that they are references only: an image generator won't make the game's maps.

What the sprint takes from all this is in `planning/sprint-16d.md`.
