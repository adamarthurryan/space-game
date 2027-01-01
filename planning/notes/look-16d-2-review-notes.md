### Perfomance

 - systems will be pre-rendered, along with planet assets: multi-wavelength maps, depth maps, clouds (maybe), etc. maps for landing sites...


### Aurorae

 - aurorae are too bright, lovely though
 - aurorae should be drawn night and day side, ideally the day side is too bright to see them? like with heat glow... might need the exposure setting 
 - what governs placement of aurorae? magnetic pole is offset from rotation pole, by how much? is there a principle governing placement
 - generator or render pass needs to determine field strength and orientation - this will also have an effect on space weather
 - does aurora depend on space weather?
 - aurora could be even slower

### Suns

 - the suns need a dedicated render pass
 - chromosphere/photosphere/coronae
 - sunspots? model for stellar behavior?

### Cloud Evolution

 - is this possible from a performance standpoint? what would it take from a code perspective? 
 - clouds rotating over the surface is a start
 - slow evolution with warping
 - multiple layers of cloulds

### Depth Exaggeration

 - test whether this is still necessary or should be reduced. Is it just affecting shadows of surface features?

### Zoom limit

 - limit zoom of worlds in map view
 - should be somewhere in the range of the world filling the screen to the world 3x filling the screen say

### Atmospheric Depth

 - favour rendering true atmospheric depth and coming up with creative ways that filter or non-visual wavelength views could reveal under-cloud detail

### Different Views

 - as we go along with this sprint, it is becoming more clear that adjustments are being made to accomodate:
  - the human eye, as a perceptual organ distinct from a ccd camera
  - cultural expectations
  - information visibility
 - science-accurate, as through a telescope /ccd
 - artistic, with choice made for what looks good or right to the human eye

### Camera & Dynamic Range Effects

 - relevant for aurorae, worlds with sunlit and glowing sides, worlds farther from the sun
 - every world looks like its receiving the same amount of sunlight - what does this mean effectively? 
    - that the camera is adjusting it's exposure for each world? Kind of a subtle point... 
    - What if this was explicitly modelled? Ie the camera exposure adjusts dynamically depending on whether it is looking at the day or night side? Or at least depending on the distance from the sun? This could be exposed as a control.

 - a next sprint could make the camera more explicit and start modelling the effect of camera

### Landing

 - surveys could identify a limited number of pre-determined landing sites
 - could pre-render asset packs for top down maps of those sites at higher resolution

### Closeups

 - how could this work? How close is the current rendering algorithm capable of going? Could it make a very large surface and cloud texture? Could it make a texture for a small portion of a world zoomed in? Obviously there is a level of detail issue where closer zooms would need more detail. Leaving that out of scope, how close could we go with the current system?

### Moon / Mercury Color

 - iirc the conclusion was that rock colour was right but that correction needed to be made for an eye perceptual effect?
   - how was the correction made? by recoloring the rock or by applying a transformation after?
   - it would be interesting to keep that sort of effect as a separate layer - this could be useful in later work where we will be rendering the planets as imaged by various devices - telescopes in different wavelengths - possibly through bandpass filters

### Observation / Question / Lesson Learned?

  - it seems like whenever a difficulty was encountered in rendering, a good strategy was more granular modelling?