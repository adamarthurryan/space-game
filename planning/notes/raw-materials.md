# Raw materials and processing: draft

**Status:** a draft to react to. Nothing here is decided. It follows decision 603: about 10 to 15 raw materials, with several paths to some of them.

A **raw material** is what a deposit holds and a rig digs up. A **refined material** is what plants make from it, and what ships and the ecology use. The generator places only raw materials.

## The 14 raw materials

| Raw material | Where geology puts it | Main use |
| --- | --- | --- |
| **Ices and gases** | | |
| Water ice | Beyond the ice line; cold polar craters; under the soil of cold planets | Propellant, life support, shielding |
| Carbon dioxide | Atmospheres of rocky planets; ice in cold places | Carbon, oxygen, methane |
| Methane | Cold outer moons and dwarf planets | Propellant, carbon, hydrogen |
| Ammonia | Icy bodies far out, mixed with water ice | Nitrogen, hydrogen, coolant |
| Nitrogen | Thick atmospheres; ice on very cold bodies | Air, ecology |
| **Rock and metal** | | |
| Carbonaceous rock | Outer-belt asteroids, captured moons | A little of everything volatile, close in |
| Silicate rock | Almost everywhere | Oxygen, silicon, bulk shielding |
| Iron-nickel | Broken cores of melted asteroids | Structures |
| Light-metal ore | Old crusts of bodies that once had a magma ocean | Aluminium and titanium for light structures |
| **Concentrated by a body's history** | | |
| Sulfide ore | Volcanic and hydrothermal regions | Copper for wiring, motors and radiators |
| Rare-earth ore | The last melt to freeze on a body that cooled slowly | Magnets, electronics |
| Uranium ore | With rare earths; richer where water moved through the crust | Reactors, nuclear engines |
| Platinum-group ore | Sulfide-rich layers in large old magma bodies | Catalysts, electronics |
| Phosphate | With rare earths; dried-up lakes and seas | Ecology |

## The 12 refined materials

Hydrogen, oxygen, nitrogen, carbon, silicon, iron, light metals, copper, rare earths, uranium, platinum group, phosphorus.

Water, methane and ammonia are used as they are too, and can also be made.

## Processing paths

Amounts are per tonne of the main input. Those marked = follow from the chemistry. Those marked ~ are placeholders for balancing.

| Process | In | Out |
| --- | --- | --- |
| Electrolysis | Water | = 0.11 t hydrogen, 0.89 t oxygen |
| Ammonia cracking | Ammonia | = 0.82 t nitrogen, 0.18 t hydrogen |
| Ammonia synthesis | Nitrogen + 0.22 t hydrogen | = 1.22 t ammonia |
| Methane cracking | Methane | = 0.75 t carbon, 0.25 t hydrogen |
| Methane synthesis | Carbon dioxide + 0.18 t hydrogen | = 0.36 t methane, 0.82 t water |
| Carbon extraction | Carbon dioxide + 0.09 t hydrogen | = 0.27 t carbon, 0.82 t water |
| Baking | Carbonaceous rock | ~ 0.10 t water, 0.03 t carbon, the rest silicate rock |
| Molten electrolysis | Silicate rock | ~ 0.3 t oxygen, 0.2 t silicon, 0.1 t iron, 0.05 t light metals |
| Metal refining | Iron-nickel | ~ 0.95 t iron, a trace of platinum group |
| Light-metal smelting | Light-metal ore | ~ 0.2 t light metals, 0.3 t oxygen |
| Sulfide smelting | Sulfide ore | ~ 0.05 t copper, 0.2 t iron, a trace of platinum group |
| Rare-earth separation | Rare-earth ore | ~ 0.03 t rare earths, a trace of uranium |
| Uranium milling | Uranium ore | ~ 0.002 t uranium |
| Platinum separation | Platinum-group ore | ~ 5 g platinum group, 0.005 t copper |
| Phosphate processing | Phosphate | ~ 0.15 t phosphorus, a trace of rare earths and uranium |

Metal refining and the electrolysis steps need little but power. The separation steps would need a higher production level.

## More than one way to get it

| Refined material | Best source | Fallbacks, and their price |
| --- | --- | --- |
| Hydrogen | Water ice | Methane, ammonia; carbonaceous rock (slow, heavy) |
| Oxygen | Water ice | Silicate rock, nearly anywhere (much more power) |
| Nitrogen | A nitrogen atmosphere | Ammonia, from further out |
| Carbon | Carbon dioxide | Methane; carbonaceous rock |
| Iron | Iron-nickel | Silicate rock (much more power) |
| Light metals | Light-metal ore | Silicate rock (poor yield) |
| Copper | Sulfide ore | Platinum-group ore (tiny) |
| Platinum group | Its own ore | By-product of a very large iron-nickel or sulfide operation |
| Rare earths | Their own ore | By-product of phosphate |
| Uranium | Its own ore | By-product of rare earths or phosphate |
| Phosphorus | Phosphate | **None** |
| Silicon | Silicate rock | None needed |

## What this does for play

- **Bulk needs are flexible, high-tech needs are not.** A ship can find propellant and iron in many places. Copper, rare earths, uranium and the platinum group each send the player looking for a body with a particular past.
- **The ecology can't be fed from one place.** It needs water, carbon, nitrogen and phosphorus. The first three are icy or in atmospheres; phosphorus comes from rocky bodies with a long geological history.
- **By-products reward scale.** A large iron or phosphate operation slowly yields what a player couldn't find directly.
- **Clues point at deposits.** Signs of old volcanism suggest sulfides, dried lake beds suggest phosphate, a slowly cooled crust suggests rare earths and uranium.

## Questions to react to

1. **Phosphate:** keep it as the one material with no fallback, which makes it the ecology's bottleneck? Or drop it for simplicity?
2. **Are 14 raw and 12 refined too many** to track? The easiest cuts are methane (merge into carbon dioxide as "carbon ices") and platinum-group ore (by-product only).
3. **Light metals** merges aluminium, magnesium and titanium, and **iron** includes nickel. Is that the right level of detail?
4. **Uranium** stands for all fissile fuel, thorium included. Is turning it into reactor fuel a processing step, or a vitamin?
5. **Left out:** lithium, sulfur, salts, and helium-3 or deuterium for fusion. Should any come back?

## To check before the generator relies on it

The geology here is from general knowledge, not from sources looked up for this draft. The weakest points:

- how likely rich sulfide, rare-earth and uranium deposits are on a body without Earth's plate tectonics, oceans or oxygen-rich water;
- how much ammonia icy bodies hold, which decides whether nitrogen is ever scarce in the outer system;
- the ~ yields, which depend on ore grades the game will set anyway.
