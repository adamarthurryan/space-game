# Gameplay Ideas

The inbox: **ideas that aren't confirmed, and gameplay questions that need an answer.** Nothing here is a rule. What is built or decided is in [features.md](features.md), and the vision is in [gameplay-concept.md](gameplay-concept.md).

**How it is used:** add ideas and questions freely. When one is confirmed or answered, move it to features.md, log it in [decisions.md](decisions.md), and delete it here. The first version, from the planning conversations of 23 December 2026, is [archived](../planning/archive/gameplay-ideas-2026-12-23.md).

## Needed for milestone 2

These block planning or building the next milestone.

**Arrival**

- Every arrival can be captured (decision 610), but how wide is the Δv margin? Too narrow is unforgiving; too wide makes the arrival a formality.
- Does the guarantee count only a burn at the star, or also captures at a giant planet?
- A lost ship means a new system (decision 622). Should loading a save be able to undo the loss?
- Can the player use a giant planet to help the capture, by a close burn or a gravity assist? Patched conics allow both. Aerobraking would need atmospheric flight.
- The planning tools assume a closed starting orbit in most cases, and refuse burns too long to correct (decision 502). Does the arrival need a capture tool of its own?

**Discovery**

- The final report is scored on correct claims, wrong claims and what was missed (decision 623). How are they weighed, and do deposit quality, resources spent or time count too?
- _Idea:_ impactor probes: crash an expendable probe at a chosen spot for one exact sample.
- What are the rewards of research beyond finding resources?

**Ship design**

- What is in the mothership's starting stock: refined materials, high-tech parts, or both? How much?
- How is structural mass worked out from size and thrust?
- Is physics alone enough to stop one design being best at everything?
- How much engineering detail should the player see?

## Overall shape and goals

- _Leaning, from the user, 31 December 2026:_ the real Solar System will probably not be part of the final game. Nothing is taken out yet, and it stays the measure the generator is tested against, but no more work goes into how its planets look.
- _Idea:_ doing both, leaving a colony behind and launching the ship, is the hardest and best ending.
- How do the ways to lose a run fit together: ecology failure, loss of control, or one leading to the other?
- How long should a run last in game years?

## Resources, ecology and logistics

- _Idea:_ production has three tiers:

| Tier | What it does | Where it happens |
| --- | --- | --- |
| Bulk | Collects ice, rock and regolith | Almost anywhere |
| Processing | Splits water, smelts metal, refines chemicals | Plants that need real power |
| Fabrication | Makes chips, precision parts and other vitamins | Only on the mothership at first |

- _Idea:_ crew are a second, softer limit on growth: units run alone but break down and need people to fix them.
- _Idea:_ late-game abundance is acceptable as the reward for doing well.
- _Idea:_ deliveries arrive in bursts as windows open, which rewards stockpiles and halfway depots.
- _Idea:_ a preview runs a route a few laps ahead before it goes live.
- Which materials does the ecology need that aren't all available on one body?
- Should crew numbers firmly limit extraction, or only slow it?
- Which vitamins exist, and what does making each one locally require?
- _Later:_ lithium, deuterium and helium-3 join the materials if fusion is added (decision 615).
- _Parked:_ conditionals in route scripts, until a concrete use comes up; a block editor, until the text language has settled. The draft language is [route-script-syntax.md](../planning/notes/route-script-syntax.md).
- **Harvesting living seas** (the user's idea, sprint 16b). A deep ocean world with life has lean phosphate in its plankton since sprint 16c. Floating mats could be skimmed as a harvest that renews itself slowly, unlike an ore body that runs out. Questions for milestone 3: how fast it grows (a world without land weathers little rock, so its seas are likely starved of phosphorus, and what sinks is lost to the deep); whether it also yields nitrogen and carbon; and what harvesting does to the life, which joins the dilemma of decision 620.
- **More kinds of air as deposits** (the user's idea, sprint 16b). Carbon dioxide, nitrogen and, since sprint 16c, methane in the air are deposits. Not covered: oxygen in a living world's air, which is a refined material, not a raw one, so taking it straight from the air would skip a step; and the air of giants and sub-Neptunes (hydrogen, helium, some methane and ammonia), which hold no deposits because nothing there is in reach without atmospheric flight (after milestone 3).

## Ships

- _Idea:_ survey instruments need mass and power, so better science takes a bigger or more specialised ship.
- _Idea:_ different environments favour specialised designs over one general-purpose ship.

## System generation

- _Idea:_ never steer a system towards a target. Generate many seeds and keep those that suit, rather than, say, adding comets to raise the water.
- _Idea:_ tell the story. The history log could become a text or cinematic account of the system's evolution, unlocked piece by piece through survey and research.
- _Later:_ a difficulty rating, with a minimum and maximum set by the player (decision 606). It could measure Δv to key resources, travel time, how hidden they are, or several of these. Unwinnable systems could be a hardcore mode.
- _Examples to reproduce:_ Mercury cooled early, Mars lost most of its air, Venus had a runaway greenhouse, and Earth kept its oceans.
- _Idea, not scheduled:_ an **Oort cloud**, the far shell of icy bodies that long-period comets come from. Today one comet in five simply comes in from any direction. A companion star, which would stir the cloud, now only cuts short the comets' orbits.
- _Idea, not scheduled:_ **belts stirred from outside.** A giant that swept through (a grand tack) or a companion star should leave a belt's orbits more stretched and tilted, its bodies colliding faster and grinding to dust. Today a belt is as stirred as its named bodies' orbits, whatever its history (S16b-19 in [sprint-16b.md](../planning/sprint-16b.md)).
- _Idea, for the survey sprints:_ **single bodies drawn from the statistics.** Belts and the groups outside them (drifters, Trojans, scattered bodies; decision 676) are only counts by size and a mix of kinds. Surveying could draw single bodies from them, each from the system's seed, the group and the body's number, so the same search always finds the same asteroid and nothing needs saving until it is found. In a system without a belt, that is how a rare metal asteroid would turn up.
- _Idea, not scheduled (the user's, from sprint 16c's closing look):_ **systems chosen in batches.** A program scores a thousand systems for rare features and picks a varied set; a person or Claude picks some 15 from it by hand; and again, up to a thousand or so playable systems. Each planet could have a written description, and one for each stage of its discovery.
- _From sprint 16c's look, not scheduled:_
  - **life shaping air and climate** (E2): simple life adding methane, oxygen-making life removing it, life speeding weathering; and **Gaian steering**, life holding a planet's climate in the habitable range by its carbon dioxide. Few generated planets may be affected;
  - **other surface liquids:** methane and ethane lakes, liquid nitrogen, past or present, as colour and for 16d's surfaces. Needs a model of each liquid's state;
  - **weird rain:** diamonds on giants, rock or sapphire on hot locked giants, methane or nitrogen rain. Colour only;
  - **space weather** beyond the XUV: stellar wind, flares and coronal mass ejections stripping air near red dwarfs;
  - **a "cool" score**, beside a difficulty score, for ranking and choosing systems (decision 606): habitable moons, volcanic and lava worlds, ocean worlds, Io–Europa–Ganymede families. Preferred to tuning every system to be interesting;
  - **the deposits revisit**, before sprints 19 and 20: a trace or rarefied tier so most materials exist somewhere (a trace, bulk grade for rare earths, uranium and platinum above all, since all rock holds some), how widespread a deposit is, harvesting biomass from living oceans, deposits under the ice and from cryovolcanoes, the Solar System by that measure. Also **different geology for each concentrated ore**, so that they don't all follow from long-lived plates (rich sulfide, rare earths, uranium, platinum and phosphate now come mostly together): for example, rich copper sulfides form near the surface and erode away, so they should need plates still active or stopped lately. And **salts from dried basins**: the rule counts continental worlds as having dry basins but not arid ones (land with small seas, decision 674), which arguably should count too.
- _Weak points of the generator, left at sprint 16c's close_ ([sprint-16c.md](../planning/sprint-16c.md), steps 16c to 16f):
  - **When air is lost depends on the step length** on worlds whose volcanoes still blow: a step adds all its gas, then takes the loss. A true balance would leave many of them a thin air.
  - **Light worlds under steam:** 48 planets under 1 Earth mass in a thousand systems keep it, beyond the evidence. The smallest known is twice Earth's radius.
  - **Drifters are probably too icy:** 19% for the Sun, from comets' share of the impacts, though few icy ones are known near Earth.
  - **How Trojans go with a giant's mass and distance** is our own reasoning, checked only on Neptune.
  - **Comets without a source:** a system with no planet able to fling bodies out has no scattered group, yet has comets.
  - **Speed:** a system's row takes some 5.5 ms, within a budget of 10 (`npm run perf`; 5 until 1 January 2027). Not critical for now, the user says.
- _Idea, not scheduled:_ **moons spiralling in** toward their planet, as Phobos is, to break up into rings.
- _Idea, not scheduled:_ **rebuild the core-formation stage** (stage 3). Gas giants are in about 48% of systems, against roughly 10 to 30% of Sun-like stars surveyed and fewer round red dwarfs. Cores reach 10 Earth masses too fast (a median of 0.06 Myr), and swapping in a published growth rate alone puts giants in the wrong places (step 9c in [sprint-16c.md](../planning/sprint-16c.md)). It needs these together: planetesimal and pebble accretion, seeds that take time to form, a mass at which a core cuts off its pebbles, giants migrating through the gas (some lost to the star), and a giant's final mass set by the gas it can reach. It should keep cold giants with large moon families, and changes every system.
- **Other kinds of star** (discussed during sprint 15; decision 625):
  - _Built in sprint 16b:_ **wide binaries** and **red giants** (decisions 651 to 653; see [features.md](features.md#world-generation)). Icy moons that thaw into seas near a red giant came in sprint 16c.
  - _Idea, not scheduled:_ **white dwarfs**. The remains of stars of about 1 to 8 solar masses, beyond today's range, so the history needs a parent star that lived and died: a main-sequence stage, a giant stage that clears everything to a few AU and widens the survivors' orbits about twofold, then a dim, Earth-sized star (1/100 to 1/10 000 of the Sun's light). Shattered asteroids falling onto the star are observed, so broken metal cores would be plentiful: a "graveyard" system rich for deposits. The warm zone is at about 0.01 AU, so warm planets are tidally locked and heated, and sunlight is nearly useless for power. Large: it needs a stellar-death stage.
  - _Idea, not scheduled:_ **close binaries**, with planets round both stars or round one. Patched conics handle neither well.
  - _Parked:_ **neutron stars**. A supernova and the star's kick destroy or eject most planets; the few known pulsar planets probably formed from debris afterwards. Deadly radiation (milestone 3) and almost no light: an exotic scenario rather than a variety of system.

## What generated systems lack

From a talk with the user on 31 December 2026: what does the real solar system have that ours don't, that would add to play or to research? **The cost of making systems up** is that a world holds only what the rules can make, so a careful player could learn the rules and have nothing left to find. **The gain** is that every world has a whole, consistent past with a true answer that nobody can look up, and one rule adds a thing to every world that should have it. Claude's list, which the user asked to keep; none of it is confirmed.

- **Evidence** _(first, in Claude's view):_ samples, dating, isotopes, trapped gases, layered ground. The histories are rich, but a player has almost no way to uncover them.
- **Particular places** _(second):_ lava tubes, craters in lasting shadow, layered cliffs, landslides, ore bodies with a shape and depth. Surveys, landing and bases all need them.
- **The star's activity, and events during play** _(third):_ solar weather (see "Events and failures"), radiation belts, eruptions, impacts, a comet breaking up. History now stops at the present day.
- **Insides:** ice thickness by place, underground water, quakes, uneven gravity (which also disturbs low orbits), local magnetism.
- **Air by height and in motion:** air described level by level, as Venus is mild some 50 km up; seasons, dust storms, lightning. Other liquids are under "System generation".
- **Between bodies:** gas and dust from one coating or feeding another, as Io feeds Jupiter's belts; meteorites from other worlds; meteor streams.
- **Small bodies with character:** rubble piles, contact binaries, asteroids with moons.
- **Visitors** from other stars, and a true Oort cloud.
- **Oddities without a known answer,** as Iapetus's ridge is. Ours always have one, as the generator wrote it.

_Ways to fill the gaps:_ work out fine detail for a place only when it is surveyed, always the same from the seed; write a few oddities by hand into the pre-rendered systems, to fit their histories; let evidence fit more than one past, so that there is a question to settle.

## Exploration and discovery

- _Idea:_ knowledge comes in tiers:

| Vantage point | What it reveals |
| --- | --- |
| Mothership telescopes | Orbits, rough sizes, some masses, atmospheres, surface ice |
| Flyby | Close images, magnetic field, rough terrain |
| Orbit | Full maps, mineral surveys, gravity maps |
| Landing | Confirmed composition at one site |

- _Idea, for a future sprint (the user's, 2 January 2027; not decided):_ **the map shows a world by what is known of it.** Knowledge comes from looking through a telescope or sensor. A distant, blurry picture gives blurry knowledge of the ground and clouds on the side that faced the ship, and the map then wears a blurry surface there. The other side is featureless grey, or a colour based on what has been seen so far. The real Solar System isn't known from the start either: its surfaces have to be discovered too (the user's answer, the same day).
  - _Claude's notes, not confirmed:_ for each world, keep a coarse grid of the finest detail that each patch has been seen at, with its date, in place of whole pictures; the map then draws from the smaller copies of its maps that exist already, at that detail. Only lit ground counts, and grain and smear limit detail as well as distance. Ground stays known, while clouds go out of date. Watching a turning world fills in its other side. Heat and later bands would each have a grid of their own.
  - _Open:_ what unseen ground looks like; what old clouds look like; whether it is part of sprint 17 or a sprint right after it, as 17 is already the riskiest change.
- _Idea, unscheduled and undecided (the user's, 2 January 2027):_ **replaying the discovery of the real Solar System.** The user isn't sure that it will have a place in the finished game. One way to play it would be to recreate its discovery: first through telescopes on the Earth, limited by atmospheric seeing, then by launching space probes, with finer resolution and detail as they go, replaying the history of uncrewed spaceflight. It would rest on the idea above, the map that shows a world by what is known of it.
  - _Claude's notes, not confirmed:_ it would need telescopes on a planet's ground, with seeing (a blur of about an arcsecond, from memory) and day, night and weather; a starting date in the past; and probes (sprint 20) and launches from the Earth.
- _Idea:_ a body's history leaves clues, such as old river channels, an odd density or a magnetic field. Players bet on where deposits are, then find out by going there.
- _Idea:_ higher tech needs more specific elements, so it demands deeper exploration.
- _Idea:_ finding a rich deposit can allow local vitamin production and change the whole supply chain.
- _Idea:_ cheap, expendable probes do the scouting.
- _Idea, for the survey sprints:_ **instruments read the same world the map is painted from.** A generated world's surface is worked out as physical layers first (`src/model/surface/`: height, ground type, temperature, age and wear, molten rock), and the visible map is one reading of them (S16d-9). `surfaceAt` gives any one place. So radar could read height, roughness and ground type, under haze and cloud; an altimeter height; a spectrometer ground type. What the layers don't hold yet:
  - **Minerals:** rock is only "bare rock" or "lava". Since sprint 16d's step 10 the surface model knows how pale and how rusted a whole world's rock is, and where pale crust and salt lie; ores and minerals by place would be more.
  - **Below the surface:** ice depth, crust thickness, buried water, gravity, local magnetism.
  - **Change over time:** temperature is a yearly mean, without day, night or seasons. The thermal sensor works out the day for itself; sprint 16f moves that into the model (decision 702).
  - **Fine detail:** a pixel is about 20 km on an Earth.
  - _From the user, December 2026:_ future sprints will show the same worlds in different ways: radio, microwave and infrared; more bandpass filters. (The eye, a CCD, three filters, heat from 8 to 12 µm and exposures were built in sprint 16e, decisions 692 to 703.) So keep what a world is (layers, make-up, temperatures, sky) apart from how it is seen (colours, white balance, exposure, glow), and don't trade either for speed.
  - _From the user, December 2026:_ worlds may later be drawn from closer and in more detail, so features stay defined on the globe itself and not by a map's size; and clouds may one day move, so they stay apart from the ground, with their winds and rules usable on their own.

- _Ideas from sprint 16e_ (none scheduled, unless it says so):
  - ships own particular telescopes and instrument packages, chosen among in the Sensors view; its left sidebar may become a list of telescopes or sensors (the user's, 1 January 2027);
  - what a telescope needs becomes its cost and its limits: cold optics mean a sunshield or a cooler, limits on which way it may point from the star, time to cool down (the user's);
  - an exposure kept as an observation (sprint 17). That exposures take game time is built (decision 697);
  - a mosaic taken frame by frame, each taking its own time (the user's, look 2);
  - glare in the eye from what is outside the picture, and after-images (the user's, pinned at look 2); Jupiter's moons, which look fainter by eye than observers report, as a screen's pixel can't be as bright as a star (pinned too);
  - more bands are settled and scheduled (decision 705). Still only proposals of [16e-bands.md](../planning/notes/16e-bands.md): how high each cloud stands, in heat; separate filters within heat, which would tell oxygen and carbon dioxide; spectra; frost by season;
  - the red of a lunar eclipse: the light that a planet's air bends into its shadow. A step of its own; not decided.

## Landing and surface operations

- _Idea:_ each site has its own geology and resources.
- _Idea:_ heat shields or parachutes matter where there is an atmosphere.
- _Idea:_ route scripts gain `land` and `launch` steps.
- How does a landing site line up with the ship's orbit and the body's rotation?
- How many sites does a body have, and are they fixed or found by survey?
- _Open, to settle before landing sites are built (milestone 3):_ **a landing site must not move.** A world's geography is never saved, but worked out again from its facts, so a change to the drawing code changes it in old saves too, and a base could end up under the sea. Either save the height and ground round each site once it is used (simpler, and Claude's suggestion), or keep to the drawing rules a save began with.

## Events and failures

Nothing is decided yet. The kinds to consider: equipment failures, astrophysical events, ecological and environmental events, and social and political events.

- How often should events happen, and can the player prevent or prepare for them?
- Which social and political events grow out of morale and cohesion, and which are random?
- How do events behave at high time warp?
- _From the user, December 2026:_ **solar weather.** The game should have a model of solar weather, with its events, and aurorae should respond to it.
  - _To work out when it is planned:_ one model could serve the aurorae, the particle storms, crew dose and storm warnings already in `features.md` (milestone 3), and the stripping of air near red dwarfs (under "System generation"). It would start from what is known of each star: its type, age, spin and flare activity.
  - _What is there today:_ each aurora has one steady brightness, in real units, so a storm needs only to change that number and the ring's size. Real storms brighten aurorae ten times or more and push the ring towards the equator.

## Screens

- _Idea:_ going from orbit to surface feels like zooming in, not switching apps.
- _Idea:_ the mothership screen covers ecology, crew, fabrication and construction.
- Are ship design and logistics full screens, or tools opened from the others?

## People, morale and politics

- _Idea:_ failure comes in stages, with warning: morale dips, factions form, then the player loses control of some of the crew's choices.
- _Idea:_ a habitable planet nearby raises both hope and impatience.
- What restores morale: progress, discoveries, settlement, or living conditions?
- How does pressure to settle interact with a player who wants to launch?
- How deep should the political model go: one cohesion score, or named factions?

## Choosing the target system

A possible pregame step, not a firm decision: the player studies nearby generated systems through telescopes and picks where to send the generation ship. The choice is a bet on incomplete data, and arrival reveals the rest.

| Likely visible from 10–15 parsecs | Hidden until arrival |
| --- | --- |
| Star type, age, metal content and flare activity | Moons |
| Large planets, with hot Jupiters the easiest | Small bodies |
| Atmospheres of some Earth-sized planets: water, oxygen, possible signs of life | Geology |
| Dust disks that hint at asteroid or comet belts | Ore deposits |

- _Idea:_ the seeds the generator makes can supply the list of candidates. The system browser (sprint 14) already lists and filters them, but shows everything about each.
- _Idea:_ a hot Jupiter is a warning sign, since its migration may have cleared out rocky planets in the habitable zone.
- How many candidates should be offered? A few well-described ones may work better than a full catalogue.
- Can the player spend time or resources to observe a candidate more closely?
- The generator creates living worlds (decision 619). What does life mean for settling and mining there? To be decided with milestones 3 and 4 (decision 620). Options: a dilemma, since using the world harms its life and divides the crew; a prize; or a hazard.
- _Open question, not scheduled:_ what could **sentient life** mean in play? The generator makes it since sprint 16c (decision 672), by chance, in about 4% of systems on the surface and as many under the ice, and nothing depends on it: neighbours to meet, trade with, or leave alone?

## Science to check

- **Psyche may not be mostly metal.** It came up as a rich metal source, but a [2020 assessment](https://pmc.ncbi.nlm.nih.gov/articles/PMC7375145) estimates roughly 30–60% metal by volume, with the rest probably rock.
- **Nitrogen may not be scarce enough.** Titan is a rich source, but ammonia in comets and icy bodies could undercut the need to go there.
- **Which ores need which history.** The link between water, heat, tectonics and particular deposits has been researched: see [deposit-rules.md](../planning/notes/deposit-rules.md). What is left is tuning the odds, and the gaps listed at its end.
- **A magnetic field may not protect an atmosphere.** Mars losing its air because its field died is the familiar story, but [measured escape rates](https://www.aanda.org/articles/aa/abs/2018/06/aa32934-18/aa32934-18.html) for Venus, Earth and Mars are similar. Gravity may be the safer main factor in the rules.
- **Number of nearby systems.** A [2023 census](https://arxiv.org/abs/2302.02810v2) lists 336 systems within 10 parsecs. At the same density, 15 parsecs would hold about 1,100.
