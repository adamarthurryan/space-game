This file is for notes about future features or todo items that have not been incorporated into the project plan. 

For human use only.

###  npc ships

 - ships can be flagged internally as non-controllable - ie. these are NPC ships
 - do something with npc ships?

### scenarios and world events

 - come up with some overarching game scenarios 
 - possible missions to be completed within scenarios
 - possible world events
 - other random mechanisms like solar storms, module malfunctions, etc. 

### timeline
 
 - other ship controls timestamped / exist in timeline? eg. dock is an action that can happen during rendevous?


### rendevous and docking

 - docking and rendevous with minor bodies should only require body radius as proximity

### expanded planner ui?

### ship/body view

 - replacement for map that shows a close up view of the ship or body
 - ship model generated how? structural backbone has model? what about ships with hull vs ships with no hull?

### ship designer view

 - another map replacement
 - allows editing ship design or controlling/configuring active ship
 - how does this work with stacks? maybe the ship designer and ship control are different views
 - ship configuration includes engine selection, etc. 
 - ship configuration also includes docked stack




## sprint 12

### right sidebar ui overhaul

 - accordion panels: active ship, selected object, node editor, planner
 - accordion panels are sticky to the top and bottom - ie. if a panel is closed its title and expand glyph are always visible: if the title would out of view in the right side bar, it instead sticks to the top or bottom
 
 

### minor bugs

 - if relative radial velocity is low, currently the relative speed display toggles back and forth between "closing" and "separating"  - preliminary bug fix committed - please review

 - clicking the active ship label at the top of the map screen should select that ship

 - when warping a label appears to the left of the timeline and causes it to resize and flicker. This label should be either below the timeline or omitted

### timeline and preview

 - review preview ui, small tweaks: click to exit preview, linear/log timeline bar toggle

### visual bugs

 - the dashed line in orbits sometimes flickers and strobes as time advances 

 - the burn segment in a trajectory looks bad at wider zoom levels - it looks like a big squiggle on the trajectory line


## done / to check

  - a single color for all player-controlled ships (and their trajectories), a different color for non-controllable ships - alternately a per-fleet colour
 - a single color for all planets, and another color or moons
 - right click anywhere on the timeline to get a pulldown menu to warp to that time
 - the arrow keys should rotate the map except when a text input box is focused 

### sprint 10
 - don't pause on warp to, drop back to 1x warp
 - remove in-game pause functionality. 1x warp takes the place of the pause state and dropping warp takes the place of pausing. A true pause of the game shows a full-screen overlay and blocks any ui actions
 - reorganization of right sidebar with accordion-collapsing sub panels (inspector, node planner, ship controls, orbital info, etc.)
