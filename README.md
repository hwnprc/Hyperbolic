# Hyperbolic · Rainy Christmas at NODE

[Live project brief](https://hyperbolic-node.pages.dev/) · [Camera wall](https://hyperbolic-node.pages.dev/?view=screens) · [Installation PRD](PRD.md)

Team Hyperbolic · Rae Jin and Haewon Park

Christmas in the Bay Area comes with raindrops. What could be more romantic? We’re bringing a rainy Christmas evening to NODE. From inside an empty glass house, watch a carousel turn, people pass glowing storefronts, and fairy-lit coastal evergreen branches sway above a rain-streaked glass roof. The plaza takes its cues from the holiday boardwalk at San Francisco’s Pier 39.

![Three-screen camera wall showing Window 1, Window 2, and the flat Street window](docs/camera-wall.png)

## View the installation

The live site opens on the brief. Choose **Open camera screens** to start the three views and a shared soundscape of rain tapping the glass and soft sleigh bells. If you enter via the camera wall link, use **Enable sound**. Use **Open all three windows** to move the feeds to individual displays, then use each window’s fullscreen control (or add `&kiosk` for a frameless edge-to-edge feed). The individual feeds are silent so the room plays one audio mix.

| NODE surface | Live feed | Delivery size | View |
| --- | --- | --- | --- |
| Circular LED 1 | [Window 1](https://hyperbolic-node.pages.dev/?screen=plaza&kiosk) | 1,920 × 1,904 | Ten interactive scenes in synchronized zoom rotation |
| Circular LED 2 | [Window 2](https://hyperbolic-node.pages.dev/?screen=arcade&kiosk) | 1,920 × 1,904 | Identical synchronized playback of Window 1 |
| Ceiling LED | [Glass roof](https://hyperbolic-node.pages.dev/?screen=roof&kiosk) | 3,840 × 1,560 | The circles' live scene continued overhead in the band model of the same hyperbolic plane (`?roof=3d` for the 3D street window) |

![Street window (Ceiling LED)](docs/glass-roof.png)

### Window rotation

Both circular windows cycle through Warm, Circle Limit Rain, Snowfall, Puddle Mirror, Powell Street, Embarcadero, Chinatown Lanterns, Painted Ladies, Ice Rink, and Train Window. Each fresh page load or refresh picks a random starting scene and transitions to the next scene every three minutes with a smooth 2.6-second zoom crossfade (reduced-motion uses a gentle dissolve). On one browser, a single renderer shares the completed frame—including fog wipes, writing traces, frost, and morphing snowflakes—with both windows and the camera wall.

Edit the sequence and timing in [window-sequence.js](src/window-sequence.js). The authored scenes are in [public/variants](public/variants/), and [embed.js](public/variants/embed.js) lets the installation drive their animation. The existing 3D roof renders continuously alongside the circular sequence.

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

## Wipe the glass (visitor interaction)

The glass house fogs over, and visitors clear it with their phones. Scanning a QR code opens the remote page, which shows a small fogged pane for one of the three windows. Rubbing it wipes the same spot on the big screen: drops and condensation are pushed aside, leaving a thin ridge of water, and the scene behind turns sharp. After about two seconds the patch starts to fog over again, so the view only stays open while someone keeps wiping. Each wipe also brings a soft sleigh bell into the shared sound mix.

| Page | URL |
| --- | --- |
| Visitor remote (QR code target, printable card: [docs/wipe-qr.png](docs/wipe-qr.png)) | `https://hyperbolic-node.pages.dev/?wipe` (mirrors the live circular window via the shared Worker relay) |
| Fogged screen feed | `https://hyperbolic-node.pages.dev/?screen=plaza&kiosk` (likewise `arcade`, `roof`) |
| Camera wall | `https://hyperbolic-node.pages.dev/?view=screens` |

- `fog` sets how thick the condensation is (0–1). Without it the glass stays dry and clear, exactly as in the acceptance renders. Wiping still clears drops either way.
- Tabs in the same browser reach each other directly, so you can test with a remote in one tab and a feed in another. Phones reach the screens through the relay in [`relay/`](relay/), a small Cloudflare Worker with one Durable Object per room. Strokes are sent as normalized points (0–1), so the remote never needs to know a screen's resolution.
- **One-command option:** `npm run deploy:worker` ships the site and the relay together as a single Worker ([wrangler.worker.jsonc](wrangler.worker.jsonc)). Pages then reach the relay at their own `/ws`, with nothing to configure. The site moves to `https://hyperbolic-node.<account>.workers.dev`, so point the QR code there. `npm run preview:worker` runs the same setup locally.
- **Keeping Pages:** `npm run deploy` is unchanged. Deploy the relay separately with `npx wrangler deploy --config relay/wrangler.jsonc`, then build with `VITE_WIPE_RELAY=wss://<relay-host>/ws?room=node` or add `&relay=` with that URL, URL-encoded, to every page.
- Live interaction needs the feeds to run in a browser at the venue. If NODE plays only the pre-rendered videos, the remote still works as each visitor's own window.

### Ten circle variants

[`public/variants/`](public/variants/) holds ten alternative scenes for the round LEDs (served at `/variants/`). Each fogs over and listens to the same wipe remote: open one with `?screen=plaza` to stand in for Circular LED 1, or `?screen=arcade` for Circular LED 2. Matching ceiling previews ([`ceiling.html`](public/variants/ceiling.html), [`ceiling-warm.html`](public/variants/ceiling-warm.html)) and a whole-room preview ([`room.html`](public/variants/room.html)) share the same snow meter through the relay: when the room has wiped enough, the drops stop, turn into big snowflakes for about 15 seconds, and thaw back to rain. Live: `https://hyperbolic-node.pages.dev/variants/`

Code: [wipe.js](src/wipe.js) (masks, refog timing, transport) · [wipe-remote.js](src/wipe-remote.js) (phone page) · [rain-refraction.glsl](src/shaders/rain-refraction.glsl) (fog and wipe) · [relay](relay/src/index.js)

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
