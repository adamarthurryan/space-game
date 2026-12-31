### Pluto Texture?

I'm seeing what I think is the pluto texture a lot eg. Kriaka VIII. If it's not Pluto it's another solar system body. Where else are solar system textures being used. I don't see them in the contact sheet, just on my laptop.

### Lava Worlds

Maybe. I like the darkside glow. The glow is maybe yellower than I'd expect... Clouds would probably have a relationship with the glowing areas? Ie clouds over the glowing areas. The clouds would be illuminated by the glow? Sunlight should make the glow less pronounced, not more. Ie. sunlight should not illuminate the glowing areas more than the non-glowing areas.

### Volcanic Worlds

Need some volcanoes perhaps? Evidence of ejecta or volcanic deposits around and down wind of volcanoes. Faults?

### Volcanic Plains

Seem pretty dark with the tan on black colour palette. Is this physically motivated?

### Oceans and Continents

The continental outlines are too sharp. Too fractal-looking. Perhaps a weathering process? 

Eileso V is not bad. I think the shallow water effect might be exaggerated? Still continental outlines are too sharp. Similarly the ice outline is sharp and jagged. It is a great effect though with the half-frozen world.

### Life on Land vs Ocean

Need to think about whether life is on land or just in ocean. Are we seeing any colour effect of life so far? Eg. Eileso V could have life coloring land. Maybe ocean as well?

### Ocean Worlds

What is the light coloured swirling texture? Is it land under the ocean? Probably not waves. Agree that clouds will be important to these worlds visually.

### Terrestrial Worlds

Generally all the terrestrial types have a lack of detail. They need more surface evidence of their indicated traits. 

### Experiment With Generated and Real Worlds

Prepare a cutsheet with an example of generated worlds of various types, compared to your own rendering of what such a world might look like, compared to a real picture from our solar system (if that type of world exists here).

For "your own rendering" I basically mean that the LLM / Claude is to generate an image of that world, as seen from space at the appropriate distance, in visible light. Then we can compare the classically generated images to the LLM-generated images. This is an experiment which may or may not be useful. We can try and iterate a little bit with different kinds of prompts to see if anything helpful can be produced.

### Overturned

Cialuda I is a volcanic planet, described as overturned, but I can see large impact basins. Is this an error?

### Craters 

Eg. Cialuda II. Could use some impact ejecta, eg. Tycho on Moon. 

On Cialuda VIII b I think I see some ejecta on a single light-colour crater, albeit a fairly unrealistic rendering. What causes that singular crater to be present?

### Colour patches

Also eg. Cialuda II. They seem to be lower resolution than the textures - jagged outlines.

### Two-faced

Not sure if I'm seeing it. Eg. Giavos V a

### Gaseous

Gaseous worlds generally look good, though I agree the storms look pasted on. The storms seem to be lower resolution than the surrounding texture?

Giavos VI is a lovely example.

### Iandarras

Described as "Shortlisted: A small planet losing the last of its ice today, next to one with seas and simple life." But I didn't find any planets with life or water. Is this due to changes in the generator this sprint?

### Arid worlds

Generally these are the best-looking of the terrestrial worlds. The water in craters effect is great. The patchyness is a bit jagged and abrupt, and they could show some signs of hydrological sculpting.

### Grey rocky worlds

Moon/mercury-like rocky worlds: I'm not seeing any of these. Is it just that the saturation is always cranked up? I expect to see some starker greyscale worlds.

### Questions and Answers

1. Colour strength: weaker, current or stronger? I recommend weaker, because land turns strongly orange in the game's light (close-wet.png).

Weaker is better, but may still be too strong. I'd like to see a cut sheet with options from zero to weaker.

2. Relief lighting (normal map): at true heights it's barely visible; at 5× craters look properly three-dimensional. I recommend trying exaggerated relief on the High setting only, since it needs more GPU memory and its frame cost is unmeasured.

Relief lighting is helpful. 5x looks a little strong. Try a cutsheet with options from 1x to 3x.

3. Map speed: disk cache, second worker or neither? I recommend neither until you've timed it on your laptop.

So far map speed is not an issue. Throw out the target for now - up to a reasonable limit of say 5 sec per world. I anticipate that maps might be pre-rendered. We may move to pre-generating systems, selecting the best, then generating content for each one: various resolution maps, text descriptions, etc. 

For this sprint leave the architecture as is and focus on getting maps that look good in-game. That work will carry over horizontally to the othe approach. Change the default Detail setting to High.

4. Basin size rule: leave the 1.9-radius cap alone? I recommend yes.

Yes.

5. Plant colour: Earth-like greens, shifted slightly by star type? I recommend yes.

Yes.

6. Other wavelengths and maps in the system browser: leave both out of this sprint? I recommend yes, noting the wavelengths idea for sprint 20.

Yes.