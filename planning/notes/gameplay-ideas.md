# Space game: ideas and decisions

23 December 2026 · Adam

The next iteration turns the orbital sandbox into an exploration game. A worn-down generation ship arrives in a solar system. The player explores it, finds where resources are concentrated, and builds capability until the ship can leave or a colony can stand on its own.

This tracks the planning conversations of 23 December 2026. Milestone 1 and sprint 12 are done, so this is the starting point for milestone 2. The decisions below are logged in [decisions.md](../../docs/decisions.md) (581 to 597), and the design docs are updated to match; the ideas and open questions are kept only here. In each category:

- **Decisions** are what Adam proposed or agreed to.
- **Ideas** were raised but not confirmed.
- **Open questions** still need an answer.

## Principles across all categories

- **Let realistic physics and science set the trade-offs.** When a rule or a number is unclear, fall back on how the real system would behave.
- **Exploration, resources, ships and geology feed each other.** The geology that concentrates resources is the key link between them.

## 1. Overall shape and goals

**Decisions**

- The core loop is explore, reach and extract resources, build new capabilities, then explore further.
- One session takes place within one solar system.
- The mothership takes up a stable orbit and acts as the base. Moving it within the system is possible but expensive.
- There are two end goals:
  - **Launch:** gather bulk and rare resources, reset the ship's ecology to baseline, and leave for the next star.
  - **Settle:** establish a self-sustaining colony, with local production of high-tech parts as a key milestone.

**Ideas**

- Doing both, leaving a colony behind and launching the ship, is the hardest and best ending.
- Where the mothership parks is a strategic choice, because it decides which resources are cheap to reach.

**Open questions**

- How do the ways to lose a run fit together: ecology failure, loss of control, or one leading to the other? See category 9.
- Does the player choose the first parking orbit, and how much do they know by then?
- What does moving the mothership cost, and does it use the same propellant as other ships?
- How long should a run last in game years?

## 2. Resources, ecology and logistics

**Decisions: resources and production**

- Scarcity comes from access, not existence. The limits are delta-v, travel time, concentration and processing.
- Traces of most elements are found almost everywhere, but rich deposits are not. Geology concentrates them on particular planets and moons, which is the reason to travel widely.
- Advanced 3D printing turns elemental resources into technology, with production at different tech levels.
- Growth is limited by "vitamins": high-tech parts, such as chips and precision components, that can't be made on site at first. Bulk production can multiply quickly, but only as fast as vitamins are supplied.
- Extraction and processing have a natural rate. A slow fuel plant limits the size of ship it can usefully refuel.

**Decisions: ecology**

- The ship's ecology degrades through slow material loss during interstellar travel.
- It keeps degrading after arrival, which puts the player under time pressure.
- The player restores it by supplying raw materials, not by managing it in detail.

**Decisions: logistics**

- Travel time is a deliberate bottleneck: either transports fly out and back, or the mothership moves.
- Repeated supply routes between the mothership, depots and extraction sites are a main mechanic.
- Routes are easy to set up and scripted from the existing planning tools, with transfer windows and delta-v limits.
- A very simple text language comes first, with only `repeat` and `wait until`. See [Route script syntax draft](route-script-syntax.md).

**Ideas**

- Production has three tiers:

| Tier | What it does | Where it happens |
| --- | --- | --- |
| Bulk | Collects ice, rock and regolith | Almost anywhere |
| Processing | Splits water, smelts metal, refines chemicals | Plants that need real power |
| Fabrication | Makes chips, precision parts and other vitamins | Only on the mothership at first |

- Crew are a second, softer limit on growth: units run alone but break down and need people to fix them.
- Late-game abundance is acceptable as the reward for doing well.
- Deliveries arrive in bursts as windows open, which rewards stockpiles and halfway depots.
- A preview runs a route a few laps ahead before it goes live.

**Open questions**

- Which materials does the ecology need that aren't all available on one body?
- Should crew numbers firmly limit extraction, or only slow it?
- How many resources should the game track: individual elements, or a few groups?
- Which vitamins exist, and what does making each one locally require?

**Parked**

- Conditionals in route scripts, until a concrete use comes up.
- The block editor for route scripts, until the text language has settled.

## 3. Ship design and engineering

**Decisions**

- Real physics limits designs, rather than arbitrary caps. Every part adds mass, and mass costs delta-v. Power use creates heat, which needs radiators, which add more mass.
- A ship that does everything is possible, but large, slow and expensive.
- Building a ship costs resources.

**Topics to cover**

- Temperature near and far from the star
- Radiation and life support
- Propulsion and fuel
- Landing and atmospheric operation

**Ideas**

- Survey instruments need mass and power, so better science takes a bigger or more specialised ship.
- Different environments favour specialised designs over one general-purpose ship.

**Open questions**

- Is physics alone enough to stop one design being best at everything?
- Should a design's backbone still set a maximum mass and volume, as the existing docs say?
- How much engineering detail should the player see?

## 4. System generation

**Decisions**

- The goal is an interesting and varied system for play, not an accurate simulation. Physics gives a plausible shape, and dice rolls add surprises.
- Generation follows the system's history in order, using staged rules rather than a full physical simulation.
- Planets and moons form by recipes that depend on where they are. Each body then evolves on its own, stepped forward in time.
- The history determines where resources end up.
- Planet migration is a plausible event, not a gravitational simulation. For example, a giant can form near the ice line and move inward to become a hot Jupiter.
- Each system gets a difficulty rating, and players can set a minimum and maximum.
- Systems don't have to be winnable. Very difficult or unwinnable ones are allowed, as long as they are classified. This overrides the earlier rule that every run can be won.

### Stages

1. **Cloud collapse:** sets the star's mass, the mix of elements and the angular momentum.
2. **Disk:** sets its mass, lifetime, temperature and ice lines.
3. **Planet cores:** form by recipe for their part of the disk. A core that grows large before the gas runs out becomes a gas giant.
4. **Migration:** giants may move, scattering or removing smaller bodies.
5. **Bombardment:** impacts reshape bodies and deliver water.
6. **Individual evolution:** each body cools, and gains or loses water and air, up to the present.
7. **Rating:** the finished system is checked and given its difficulty.

### How moons form

| Origin | Where | Fingerprint |
| --- | --- | --- |
| Disk around the planet | Giant planets | Orderly orbits in one plane, icier further out |
| Capture | Anywhere | Tilted or backward orbits, asteroid-like make-up |
| Giant impact | Rare | Made largely of rocky outer-layer material |

### How a body evolves

- **Heat:** large bodies stay hot longer and small ones cool early. Tides can keep a moon warm.
- **Water:** heat and water together can form hydrothermal ores. Heat without water gives volcanism.
- **Atmosphere:** a running balance. Volcanoes and comets add gas; escape to space, chemical locking in rock, and freezing remove it.
- **Sunlight:** past a threshold, oceans boil away and a runaway greenhouse follows. Stars brighten with age, so this can happen late.

Examples to reproduce: Mercury cooled early, Mars lost most of its air, Venus had a runaway greenhouse, and Earth kept its oceans.

### How the rules are written

This is a proposal, not yet confirmed.

- Each body carries a small state: mass, heat, water, air, magnetic field and composition.
- Each rule has a condition, an effect and odds, and writes an entry in the body's history.
- Rules live in data files, so they can be tuned and extended without changing the engine.

```text
rule "hydrothermal ore"
  when   hot and has water
  odds   30% per step
  effect add ore deposit
  log    "Hot water concentrated metals in the crust"
```

**Ideas**

- **Never steer a system towards a target.** Generate many seeds, rate each one and keep those in range. This answers Adam's concern that adding comets to raise the water would feel forced.
- **Tell the story.** The history log could become a text or cinematic account of the system's evolution, unlocked piece by piece through survey and research. This is a side project.
- Unwinnable systems could be a hardcore mode.

**Open questions**

- What does the difficulty rating measure: delta-v to key resources, travel time, or how hidden they are?
- How long is each time step? The disk stage lasts only millions of years, while later evolution takes billions, so equal steps won't work.
- How detailed must the history be to give believable deposits?
- How does the real solar system option work, given that its bodies are fixed but its deposits still need a history?

## 5. Exploration, research and discovery

**Decisions**

- What can be known, and from where, follows real science.
- Basic facts about a planet shouldn't require orbiting or landing. Surface detail shouldn't be visible from one or two AU away.
- Much can only be learned by approaching and orbiting.

**Ideas**

- Knowledge comes in tiers:

| Vantage point | What it reveals |
| --- | --- |
| Mothership telescopes | Orbits, rough sizes, some masses, atmospheres, surface ice |
| Flyby | Close images, magnetic field, rough terrain |
| Orbit | Full maps, mineral surveys, gravity maps |
| Landing | Confirmed composition at one site |

- A body's history leaves clues, such as old river channels, an odd density or a magnetic field. Players bet on where deposits are, then find out by landing.
- Higher tech needs more specific elements, so it demands deeper exploration.
- Finding a rich deposit can allow local vitamin production and change the whole supply chain.
- Cheap, expendable probes do the scouting.

**Open questions**

- What are the rewards of research beyond finding resources?
- What does the player know on arrival?
- Is there research in the sense of unlocking technology? The existing docs rule out a tech tree.

## 6. Landing and surface operations

**Decisions**

- Landing on bodies with substantial gravity is part of the game, for exploration, extraction and possibly settlement.
- Landing is a planned maneuver, not a piloted descent. Its cost depends on gravity and atmosphere.
- The player lands at specific sites on a surface map.

**Ideas**

- Each site has its own geology and resources.
- Heat shields or parachutes matter where there is an atmosphere.
- Route scripts gain `land` and `launch` steps.

**Open questions**

- How does a landing site line up with the ship's orbit and the body's rotation?
- Are settlements on the surface, in orbit, or both? The existing docs keep them in orbit.
- How many sites does a body have, and are they fixed or found by survey?

## 7. Events and failures

Nothing is decided yet. These are the kinds of event to consider:

- Equipment failures
- Astrophysical events
- Ecological and environmental events
- Social and political events

**Open questions**

- How often should events happen, and can the player prevent or prepare for them?
- Which social and political events grow out of morale and cohesion (category 9), and which are random?
- How do events behave at high time warp?

## 8. Screens and interface

**Decisions**

- The existing orbital planning view stays as a main screen.
- A planet surface map and landing screen is added.
- A mothership screen is added.

**Ideas**

- Going from orbit to surface feels like zooming in, not switching apps.
- The mothership screen covers ecology, crew, fabrication and construction.
- Ship design and logistics flows may get their own screens.

**Open questions**

- Are ship design and logistics full screens, or tools opened from the others?

## 9. People, morale and politics

**Decisions**

- The population has its own social, political and psychological dynamics, which add a second time pressure beside the ecology.
- People may want a permanent planetary settlement. If the system makes that impossible, morale and cohesion suffer. If it is possible, they press for it to happen soon.
- The player can't wait in orbit for hundreds of years without progress.
- A breakdown of cohesion can lead to failure, through loss of control by the player or a collapse of the ecology.

**Ideas**

- Failure comes in stages, with warning: morale dips, factions form, then the player loses control of some of the crew's choices.
- A habitable planet nearby raises both hope and impatience.

**Open questions**

- What restores morale: progress, discoveries, settlement, or living conditions?
- How does pressure to settle interact with a player who wants to launch?
- How deep should the political model go: one cohesion score, or named factions?

## 10. Choosing the target system

This is a possible pregame step that Adam proposed and likes; it isn't a firm decision yet. The player studies nearby generated systems through telescopes and picks where to send the generation ship. The choice is a bet on incomplete data, and arrival reveals the rest.

**What can be seen from 10–15 parsecs**

| Likely visible | Hidden until arrival |
| --- | --- |
| Star type, age, metal content and flare activity | Moons |
| Large planets, with hot Jupiters the easiest | Small bodies |
| Atmospheres of some Earth-sized planets: water, oxygen, possible signs of life | Geology |
| Dust disks that hint at asteroid or comet belts | Ore deposits |

**Ideas**

- The seeds generated and rated in category 4 can supply the list of candidates.
- A hot Jupiter is a warning sign, since its migration may have cleared out rocky planets in the habitable zone.

**Open questions**

- Does the player see the difficulty rating, or only what telescopes would show?
- How many candidates should be offered? A few well-described ones may work better than a full catalogue.
- Can the player spend time or resources to observe a candidate more closely?
- If a system has signs of life, what does that mean for settling there?

## What this changed in the existing docs

Applied on 25 December 2026, except how the milestones share the core loop, which is open question 14 in [decisions.md](../../docs/decisions.md). "Existing docs" in the sections above means the docs before this.

| Topic | Before | New direction |
| --- | --- | --- |
| Winnable seeds | Every seed guarantees a reachable minimum of each resource | Overridden: hard or unwinnable systems allowed, with a rating. |
| Landing | An abstract action in later milestones | Same approach, but needed much earlier |
| Resources | Four raw categories | Elements, concentrated by geology |
| Milestones | Discovery in 2; mining and routes in 3 | The core loop needs a small piece of each |
| Mothership orbit | Around the sun | A chosen parking orbit, possibly around a planet or moon |
| Ecosystem | Model left open | Restored by supplying raw materials |

The existing ship design section already fits: modules on a backbone, with mass, power and heat limits and no hull classes.

The generation steps in `architecture.md` are still to be reordered, when the generator is planned. They place planets, moons and belts first and add composition near the end. The staged history starts with composition and carries it through.

## Science to check

- **Psyche may not be mostly metal.** It came up as a rich metal source, but a [2020 assessment](https://pmc.ncbi.nlm.nih.gov/articles/PMC7375145) estimates roughly 30–60% metal by volume, with the rest probably rock.
- **Nitrogen may not be scarce enough.** Titan is a rich source, but ammonia in comets and icy bodies could undercut the need to go there.
- **Which ores need which history.** The link between water, heat, tectonics and particular deposits needs proper research before the generator relies on it.
- **A magnetic field may not protect an atmosphere.** Mars losing its air because its field died is the familiar story, but [measured escape rates](https://www.aanda.org/articles/aa/abs/2018/06/aa32934-18/aa32934-18.html) for Venus, Earth and Mars are similar. Gravity may be the safer main factor in the rules.
- **Number of nearby systems.** A [2023 census](https://arxiv.org/abs/2302.02810v2) lists 336 systems within 10 parsecs. At the same density, 15 parsecs would hold about 1,100.
