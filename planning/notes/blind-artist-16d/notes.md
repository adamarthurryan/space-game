# Blind renders: notes

Each world has its own renderer (`w1.py`, `w2.py`, `w3a.py` + `w3.py`, `w4.py`) over shared helpers (`common.py`: view, noise, cells, shadows, air; `weather.py`: winds). numpy and Pillow only. No outside images. Everything works on a screen-aligned hemisphere at 2 x 2 samples per pixel, on one core.
Run `python3 w1.py 1024 2 out.png`; for world 3, `python3 w3a.py 19` first (it writes `w3map.npz`, about 55 s).
Full-size times: world 1 about 100 s, world 2 about 175 s, world 3 about 100-120 s plus the terrain, world 4 about 260 s (over the couple of minutes asked for).

## 1. Grey cratered moon

What it looks like: impacts are the only sculptor, and each one wipes out part of what was there, so the surface is a record of overlaps and not a texture. Dust scatters light so that the lit side is flat, almost without limb darkening: there you see brightness (lava, rays, fresh rims). Shape only appears near the terminator, in hard black shadow. The eye goes first to the dark lava, then the rayed crater, then the ragged terminator.

What did most, cheapest first:
1. Moon-dust light law (mostly Lommel-Seeliger) instead of Lambert: one line, and the globe stops looking like plaster.
2. Shadows marched over the height map, on a true black sky.
3. Lava as a flood level in real basin topography, so shores follow drowned craters and rims stand out as islands.
4. About 100,000 craters stamped oldest first, N(>D) ~ D^-2 down to one sample, each erasing what it lands on; shape changes with size (bowl, flat floor and terraces, peak, ring), and wears with age.
5. Rays as separate broken streaks, stronger on one side.

Still fake: rays look slightly brushed on, with no chains of secondary craters. The big basins hardly read as basins: later craters bury their rims, so the 1,300 km one is mostly just its lava. The main sea is too round and evenly dark. Small craters on the bright side are too alike. Lava covers 4.1% of the facing half, not 6%.

## 2. Half-frozen ocean world

What it looks like: with the star fixed overhead at one place, air rises there for ever, so thick cloud sits under it; it flows out aloft and is bent into a jet toward the cold side, drawing cloud into streamers. The sea is nearly black-blue and shows by cloud, glint and haze. Ice starts where sunlight fails, so its edge follows the terminator but is torn by eddies. The eye sees the white bank first, then the streamers, then the broken ice edge.

What did most, cheapest first:
1. Single-scattering air, with light reddened on its long path near the terminator.
2. Wide, soft glint, seen partly through thin cloud.
3. Ice as rafts of four sizes, each kept or dropped by comparing its random number with a "cold" field: open water, brash, floes and sheet come from one rule.
4. Large noise stirred longest and small noise least, along a wind field.
5. Streamers as cloud released from the bank at 12 past times and carried by the outflow.

Still fake: some streamers look like marbled paper, with outlined edges and a few faint beaded lines. The small low clouds look like grains. Larger floes are too angular. The bank lacks towering storms with shadows. The ice is a little putty-coloured in twilight, and the glint is hard to tell from the thin cloud over it.

## 3. Continental world

What it looks like: an old dry land is shaped by water even where there is none now: valleys join downhill, and coasts are drowned valleys. Colour follows rock, sediment and then water, so green hugs coasts and one or two great rivers. From this far, rivers are green threads, not blue lines. The eye sees white cloud and blue sea first, then tan land.

What did most, cheapest first:
1. Restrained land colours, with valleys darker and ridges lighter, taken from the terrain itself.
2. Thin physically based air: blue veil and a fine blue limb.
3. Raising the sea after erosion: drowned valleys give bays and inlets at once, for free.
4. Stirred weather (as in world 2) with cyclones, and separate layers for thick cloud, thin cirrus and small cumulus.
5. Stream-power erosion with true drainage on a map grown from 256 to 1024 cells: the most work and the largest gain. Valleys, rivers and green corridors all come from it.

Still fake: coasts have too regular a scallop of similar bays, and their pale fringe is too even, like an outline. Volcanoes are only small dark patches. Deltas are hard to find. Land is soft close up (the map is about one cell per final pixel). Two storms are too similar. Relief is exaggerated several times over.

## 4. Lava world

What it looks like: a skin of cooling rock on melt breaks into slabs, which break again, but not everywhere: some old slabs stay whole. In sun it is dull charcoal and the glow has to compete with daylight; past the terminator the same cracks become the only light. The eye sees the glowing lakes in shadow first, then follows the cracks back into daylight.

What did most, cheapest first:
1. Blackbody colour from temperature, in the same exposure as the sunlight: glow fades in day and rules at night by itself.
2. Glow blurred at three widths as lit haze.
3. Ash fans in wind-aligned coordinates, darkening the ground and burying cracks.
4. Plates broken in a hierarchy: only some plates are divided again, and each has its own tone and height. This is what ended the "football" look of plain cells.
5. Gaps between rafts for the broken belts, instead of drawn crack lines, which looked like veins or wire.

Still fake: cracks still join at cell-like angles. The lakes are stringy swirls, not plates drifting on melt. Glow in full sunlight is more visible than the text asks. Volcanoes have little visible height. Very little is yellow. The fans fade into streaks too evenly.

## Across all four

Order matters more than detail: things that happen in sequence (impacts, erosion then flooding, cloud carried by wind) look real, while independent noise layers do not. The cheap wins common to all are the correct light law, real cast shadows, physically based air, restrained colour, and supersampling with a trace of grain.
