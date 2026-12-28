# Continental world, plates and climate first

Seed 6, seen from longitude 148, latitude 4. `run.sh python3 map.py 1024 6`, `colour.py 6`, `render.py 148 4 1024 2 [clouds.png]`.
`other-seeds.png` shows seeds 5, 9, 12, 14 from two sides at half map size. Seed 5 had been seen as a rough map, the others were not looked at before.

## What such a world looks like, and why
Photographs of the Sahara, Arabia, Iran and Australia from far off:
- Tone comes in large provinces (500 to 2000 km) of different rock, with their own texture and sharp or feathered edges.
  Sand is smooth, pale and even. Old uplands are dark, with pale dry valleys fraying their edges. Shields are plain and red-brown.
- Coasts are mostly plain: long, nearly straight or gently curved. Ragged stretches are local, where folded or drowned
  hard ground meets the sea. Facing shores of a rift sea match, and rift seas end in points.
- Pale shoals are patchy, wide on low sandy shores and absent on steep ones.
- Green comes in a belt set by latitude and wind, its edge breaking into patches and following valleys.
- Never seen: an outline round every coast, one bay size everywhere, rivers as clear lines (bar a Nile), mountains as height.

## Techniques (map 2048 x 1024)
Coarse grid is 512 x 256, 1/16 of the pixels. "Octave" is one 3-D gradient noise lookup at every map pixel;
a C version (`bench.c`) took 56 ms per octave for the full map, 27 ns each.

| Step | Work | Gained |
|---|---|---|
| 12 warped plates, each pair of neighbours tested once; closing or opening speed from spin axes | coarse, about 25 borders | belts, forelands, rift seas with facing shores; the most important step |
| 9 old plates, worn joins | coarse | highlands that ignore today's borders; hides the football pattern |
| 11 bent bowls, plus gulfs before ranges | coarse | separate seas that aren't cracks |
| Sea as a signed distance, level set by counting to 22% | 1 sort (a histogram would do) | roughness is a true distance, so it can differ by coast |
| Coast kinds: smooth, middling, ragged, fold-toothed, block-faulted | 12 octaves, 1 cell noise (27 cells), 4 fold octaves | ends the even scallop |
| Rain: 26 steps upwind per coarse pixel, dried by distance and high ground; 1 blur | coarse, 26 x 3 samples | wet belt, dry lee, patchy edge |
| Branching gullies: stripes laid along the slope, each octave turned by the last | 5 octaves of 8 corners with sine and cosine | frayed dark uplands, green valleys. Not water flow |
| Wind streaks | 14 samples | sand edges and dune grain, faint at this scale |
| Beds round shields, massifs, sand seas, pans, 9 lava fields | 17 octaves | provinces that differ |
| 16 river lines with deltas, traced up a blurred height | a few thousand points | one or two faint green lines, sediment at mouths |

Total per map pixel: about 38 octaves, 1 cell noise, 5 gully octaves, 14 samples, and arithmetic.
Estimate in compiled code: 2.1 s noise (from the benchmark), then guessed 0.3 cell, 0.7 gullies, 0.4 streaks, 0.4 rest:
**about 4 s, a little over the 3 s aim**. Only the noise figure is measured. Fewer pixels near the poles would save
about a third. The Python draws lava and deltas over the whole map; real code would use small boxes.
Python measured: 13 to 18 s for map.py and 13 to 15 s for colour.py, one core. The pictures take longer and are not counted.
Every step is a single pass: no erosion, no water flow, nothing repeated until it settles. The river lines do climb a height field.

## Tried and changed
- Features found from "which plate am I on" were cut dead where three plates meet; per-pair features with a taper fixed it.
- Strong block faulting looked like chipped glass: halved. Clean fold lines looked like wood grain: finer, rougher, weaker.
- Rain straight from the march gave green scallops parallel to the shore: blurred, then broken up by large noise.

## Relief
Shading uses true slopes at a 6000 km radius, times 1.6. Nearly all visible relief is colour.

## What still looks fake
- Fold belts: at 15 km a pixel they read as felt or mottled cloth more than as ranges.
- The green belt is flat inside and rather solid; its hue hardly changes.
- River valleys are barely visible, weaker than the description asks. Some lines simply stop.
- Rift seas on some seeds are ribbons of even width, like wide rivers. A few islands and lakes are plain ovals.
- Close up the ground is soft: the map is a little coarser than the picture.
- Clouds curl too much in the tropics. Mean opacity is 22%, near a third only if thin cloud counts.
- The Sun's reflection is drawn, but falls on land in this view (it shows in other-seeds.png).
- One seed and one view were picked by eye for the main pictures.
