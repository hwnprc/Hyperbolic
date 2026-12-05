# Hyperbolic · Rainy Christmas at NODE

**Track 2 · Audio-Visual Art**
· Three synchronized pre-rendered videos for NODE’s two circular LEDs and ceiling LED.

**Team Hyperbolic** · Rae Jin, Haewon Park

## Experience

Christmas in the Bay Area comes with raindrops. What could be more romantic? We’re bringing a rainy Christmas evening to NODE. From inside an empty glass house, visitors watch a carousel turn and pedestrians cross the wet boardwalk. A tall Christmas tree, warm storefronts, and long reflections draw on the holiday atmosphere of San Francisco’s Pier 39.

Use a freestanding, hotel-like guest room as the starting layout. The room, plaza, and cameras stay in place. Pedestrians bring motion and give the plaza a familiar sense of scale as the distant architecture grows unexpectedly large.

## One scene, three views

The two circular LEDs show identical playback of ten authored Christmas scenes. Each scene plays for three minutes, then both windows zoom and dissolve into the next scene together. The full sequence repeats every 30 minutes. The ceiling continues the existing view up through the gabled glass roof, framed by illuminated evergreen branches.

| NODE surface | Render size | Aspect | View | Test card |
| --- | --- | --- | --- | --- |
| Circular LED 1 | 1,920 × 1,904 px | ≈ 1:1 | Ten authored scenes in a three-minute rotation. | [Circular pixel map](https://nodefoundation.com/space/pixelmap/1920x1904) |
| Circular LED 2 | 1,920 × 1,904 px | ≈ 1:1 | Identical scene, animation, and transition to Circular LED 1. | [Circular pixel map](https://nodefoundation.com/space/pixelmap/1920x1904) |
| Ceiling LED | 3,840 × 1,560 px | 32:13 | Up through the roof. Leave an open field of rainy sky, with canopy, lights, or distant rooflines entering from the edges. | [Ceiling pixel map](https://nodefoundation.com/space/pixelmap/3840x1560) |

## Hyperbolic exterior

The intended screen effect is reverse perspective. Nearby architecture reads small, and comparable structures farther away read visibly larger. Stage the effect with repeated features such as matching columns or arches at distinct depths. Tune their scale in the rendered camera views, where ordinary perspective still reduces apparent size with distance.

Use the guesthouse as a shared origin for the depth effect so the plaza keeps its layout across the two windows. Keep building bases, pedestrian paths, and reflections aligned with the ground. Give pedestrians believable proportions and walking speed so their movement helps the viewer read the unusual scale.

## Glass geometry and shader handoff

- Build two vertical windowpanes and two roof panes that meet at the ridge of an A-shaped roof. Place each camera behind its corresponding pane, on the room side. Every ray through the visible glazed opening should cross that pane before reaching the exterior.
- Give each pane its own named mesh and material slot, with a clean 0–1 UV layout and a documented vertical direction or downslope for rain trails. Keep the panes in the room’s coordinate system and use frameless window views.
- Draw rain as a pane-local layer. Heartfelt’s pinned beads and moving drops bend the plaza lights with a slight RGB split. Three moving virtual emitters add amber, cyan, and rose glints. On the roof, runoff moves from the ridge toward the eave on each slope.

## Playback and acceptance

Deliver three separate videos at the native sizes above. Render from the same frame range and frame rate, with a shared first frame and matching loop duration. Keep important details inside the active circular image regions and check orientation, cropping, and edge treatment against the pixel maps. Confirm the venue’s codec, frame rate, color settings, and audio routing before final export. Use a single shared sound bed of rain touching glass with occasional soft sleigh bells. The browser camera board plays this mix once. Projector windows are silent.

The first review checks the room and plaza, rain on the glazing, and walking figures. It passes when:

- Both windows show the same scene and animation. They advance together every three minutes and return to the first scene after all ten.
- The roof view reads as looking up from the room and continues through each window transition.
- Rain stays on its pane while the scene moves. Roof drops roll downhill on both sides, and the dry glass stays clear.
- A synchronized test export opens at the three exact resolutions and loops without a visible reset across the surfaces.
