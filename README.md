# Hyperbolic · Rainy Christmas at NODE

[Live project brief](https://hyperbolic-node.pages.dev/) · [Camera wall](https://hyperbolic-node.pages.dev/?view=screens) · [Installation PRD](PRD.md)

Team Hyperbolic · Rae Jin and Haewon Park

Christmas in the Bay Area comes with raindrops. What could be more romantic? We’re bringing a rainy Christmas evening to NODE. From inside an empty glass house, watch a carousel turn, people pass glowing storefronts, and fairy-lit coastal evergreen branches sway above a rain-streaked glass roof. The plaza takes its cues from the holiday boardwalk at San Francisco’s Pier 39.

![Three-screen camera wall showing the Plaza window, Arcade window, and Glass roof](docs/camera-wall.png)

## View the installation

The live site opens on the brief. Choose **Open camera screens** to start the three views and a shared soundscape of rain tapping the glass and soft sleigh bells. If you enter via the camera wall link, use **Enable sound**. Use **Open all three windows** to move the feeds to individual displays, then use each window’s fullscreen control. The individual feeds are silent so the room plays one audio mix.

| NODE surface | Live feed | Delivery size | View |
| --- | --- | --- | --- |
| Circular LED 1 | [Plaza window](https://hyperbolic-node.pages.dev/?screen=plaza) | 1,920 × 1,904 | Turning carousel, wreaths, and people crossing the wet boardwalk |
| Circular LED 2 | [Arcade window](https://hyperbolic-node.pages.dev/?screen=arcade) | 1,920 × 1,904 | Tall Christmas tree, gift boxes, and warm storefronts |
| Ceiling LED | [Glass roof](https://hyperbolic-node.pages.dev/?screen=roof) | 3,840 × 1,560 | Two slopes of the glass roof framed by fairy-lit evergreen boughs under a rainy blue-hour sky |

### Individual screen previews

| Plaza window (Circular LED 1) | Arcade window (Circular LED 2) |
| :---: | :---: |
| ![Plaza window](docs/plaza-window.png) | ![Arcade window](docs/arcade-window.png) |

![Glass roof (Ceiling LED)](docs/glass-roof.png)

The browser previews fit their viewports while preserving the target aspect ratios. The exhibition calls for three synchronized pre-rendered videos at the delivery sizes above. [NODE test cards](PRD.md#one-scene-three-views) · [Playback and export notes](PRD.md#playback-and-acceptance)

## Scene and camera code

- The plaza layout, pedestrian paths, outdoor rain, and drifting blue-hour cloud sky live in [plaza.js](src/plaza.js). The overhanging roof canopy, botanical evergreen trees, and garlands live in [foliage.js](src/foliage.js). The procedural carousel, storefronts, gifts, and wreaths live in [harbor.js](src/harbor.js).
- The fixed camera poses and depth-dependent projection live in [cameras.js](src/cameras.js). The projection enlarges distant geometry in the view while the nearby glass stays in place. The three feeds share a clock and scene. [Viewer render loop](src/viewer.js)
- The looping rain-on-glass mix and occasional synthesized sleigh-bell strikes live in [audio.js](src/audio.js).

## Glass and rain shaders

- Heartfelt’s original routines supply stationary beads, moving drops, and wakes in pane coordinates. [Droplet field](src/shaders/heartfelt-drops.glsl)
- The rain pass samples the rendered scene behind the glass. The finite-difference droplet normal controls the direction of refraction, and each color channel samples a slightly different offset. [Rain pass](src/glass-rain.js) · [Refraction shader](src/shaders/rain-refraction.glsl)
- Three moving virtual emitters add amber, cyan, and rose glints to the drops. Change their colors, motion, or intensity in [ornament-reflections.glsl](src/shaders/ornament-reflections.glsl).
- `windowRain` and `roofRain` set the pane-specific controls. `fieldUnit` controls the size and spacing of the drop pattern, `dropSize` sets the relative widths of moving drops and beads, and `runoff` sets flow speed. `bend`, `dispersion`, and `glint` adjust refraction strength, color separation, and reflected light. Each roof slope’s UVs run uphill so its drops roll from ridge to eave. [Pane profiles](src/architecture.js)

The adapted shader modules retain [Heartfelt’s CC BY-NC-SA 3.0 license](https://creativecommons.org/licenses/by-nc-sa/3.0/). [Author credit and changes](public/heartfelt-notice.txt)

## Develop and publish

Use Node.js 22.12 or later and a browser with WebGL 2. Start the local preview and open the URL printed by Vite.

```sh
npm ci
npm start
```

To test the production build locally, run `npm run build` followed by `npm run preview`.

Publish to the `hyperbolic-node` Cloudflare Pages project with Wrangler authentication for the project’s account.

```sh
npm run deploy
```
