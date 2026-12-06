# Hyperbolic · Rainy Christmas at NODE

[Live project brief](https://hyperbolic-node.pages.dev/) · [Camera wall](https://hyperbolic-node.pages.dev/?view=screens) · [Scene preview](https://hyperbolic-node.pages.dev/?view=preview) · [Installation PRD](PRD.md)

**Team Hyperbolic** · Rae Jin and Haewon Park  
Human in the Loop Hackathon @ NODE (Palo Alto) · Track 2: Audio-Visual Art

Christmas in the Bay Area comes with raindrops. We bring a rainy San Francisco Christmas night to NODE’s three architectural LED surfaces — two circular wall windows and one wide overhead glass ceiling — rendered live in the Poincaré disk and hyperbolic band models. Visitors scan a QR code on either circular window to wipe fog from the glass on their phone; wipe hard enough and the rain on that window turns to snow.

![Three-screen camera wall showing Window 1, Window 2, and the Glass roof](docs/camera-wall.png)

## Live exhibition surfaces

All exhibition feeds open framelessly in edge-to-edge kiosk mode (append `&controls` to show the header bar).

### NODE multi-surface launcher (`/live`)

Point the venue launcher to **`https://hyperbolic-node.pages.dev/live`**. When NODE appends `?surface=`, each display automatically routes to its dedicated synchronized track:

| NODE surface | `/live` URL | Direct URL | Resolution | Track & behavior |
| --- | --- | --- | --- | --- |
| Circular LED 1 | `/live?surface=node-circle-1` | `/?screen=plaza` | 1,920 × 1,904 | Window 1 · rotates scenes `10 → 1`, independent fog & wipe-to-snow |
| Circular LED 2 | `/live?surface=node-circle-2` | `/?screen=arcade` | 1,920 × 1,904 | Window 2 · rotates scenes `1 → 10`, independent fog & wipe-to-snow |
| Ceiling LED | `/live?surface=node-ceiling` | `/?screen=roof` | 3,840 × 1,560 | Glass roof · rotates `+4` offset, fog-free, rain + 7-carol soundtrack |

### Preview & operator tools

- **Camera wall (all 3 screens):** https://hyperbolic-node.pages.dev/?view=screens
- **Circle & Roof Scene Checker (all 10 scenes side-by-side):** https://hyperbolic-node.pages.dev/?view=preview

![Glass roof (Ceiling LED)](docs/glass-roof.png)

## Ten Bay Area scenes & non-colliding rotation

All three screens follow a synchronized UTC world clock (`Date.now()`) transitioning every **3 minutes** (`?every=<sec>` to override, `?scene=<id>` to pin) with a 2.6-second hyperbolic zoom crossfade. Because `arcade` walks `k`, `plaza` walks `9 - k`, and `roof` walks `(k + 4) % 10`, visitors always experience **three distinct San Francisco scenes simultaneously** with zero collisions:

1. **Golden Gate Bridge** (`11-golden-gate`) — street-level bridge & holiday market in the circle; dreamy straight-down bay & bridge panorama with water ripples on the roof.
2. **Dolores Park** (`12-dolores-park`, `12-dolores-park-roof`) — rolling slope with carolers & cocoa cart in the circle; wide southwest hill panorama with natural painted rain on the roof.
3. **Snowfall** (`03-snowfall`, `03-snowfall-roof`) — 3D conical spruce tree & umbrella crowd in the circle; upward worm’s-eye rooftop & 3D spruce view with puddle ripple rain on the roof.
4. **Puddle Mirror** (`04-puddle-mirror`) — hyperbolic street reflection in a rain puddle with concentric water ripples.
5. **Powell Street** (`05-powell-street`) — gouache steep SF hill with 3D cable car & clerestory roof; native `2.4:1` wide gentle dome projection on the roof.
6. **Embarcadero** (`06-embarcadero`) — layered paper-cut Ferry Building, lower waterfront palms, and slow-twinkling Bay Bridge lights in a gentle roof dome.
7. **Chinatown Lanterns** (`07-chinatown`) — Grant Avenue lanterns, Dragon Gate, and glowing Traditional Chinese calligraphy signs in a `2/3`-curved roof dome.
8. **Painted Ladies** (`08-painted-ladies`) — 6 colorful Steiner Street Victorians flanked by muted cool-gray neighbors under open starry twilight sky in a `2/3`-curved roof dome.
9. **Union Square Ice Rink** (`09-ice-rink`) — top-down skaters orbiting a central tree with falling-to-ground ripple rain on the roof.
10. **BART Station** (`10-train-window`) — rainy platform and passing train with top-down ripple rain on the roof.

*(Original study variants `01-warm.html` and `02-circle-limit.html` remain available under [`public/variants/`](public/variants/).)*

### Roof projections & rain modes

The ceiling renderer ([roof-band.js](src/roof-band.js)) matches each scene’s perspective:
- **Street scenes (`05`, `06`, `07`, `08`):** gentle hyperbolic dome curvature (`ROOF_BEND`) with vertical top-to-bottom hyperbolic-lens rain (Train-Window beads + glistening runner streaks).
- **Top-down scenes (`03`, `04`, `09`, `10`, `11`):** drops plunge straight toward the ground and splash into concentric water ripples (`groundDrops`).
- **Dolores Park (`12`):** renders its own 3-depth painted rain and ground splashes (`OWN_RAIN_ROOF_SCENES`).

## Interactive glass wiping & snow

Visitors clear condensation on either circular window from their phone over a Cloudflare Workers WebSocket relay ([relay/src/index.js](relay/src/index.js)):

| Surface | Phone QR URL | Printable poster |
| --- | --- | --- |
| Window 1 (`plaza`) | `https://hyperbolic-node.pages.dev/?wipe=plaza` | [docs/please-wipe-the-window.pdf](docs/please-wipe-the-window.pdf) (Page 1) |
| Window 2 (`arcade`) | `https://hyperbolic-node.pages.dev/?wipe=arcade` | [docs/please-wipe-the-window.pdf](docs/please-wipe-the-window.pdf) (Page 2) |
| Both windows | `https://hyperbolic-node.pages.dev/?wipe` | — |

- **Independent circle mist & snow:** Each circular window breathes fog smoothly on a continuous 95-second cosine wave (`MIN_FOG = 0.22` ↔ `0.86`) on its own unsynced phase, refogging gently after wiping (`DELAY = 2.6s`, `REFOG = 13s`). Heavy wiping triggers interactive snowflakes **only on the wiped circle** (the ceiling stays fog-free and snow-free).
- **Subtle local wipe audio:** Soft glass-wiping friction ([squeak.js](src/squeak.js)) plays **only on the active wiper’s phone** ([wipe-remote.js](src/wipe-remote.js)) — silent for passive viewers and silent on the exhibition screens.

## Ceiling soundscape

The ceiling screen ([audio.js](src/audio.js)) plays a looping Web Audio rain bed, distant foghorns, and **7 public-domain Christmas pieces** (*Silent Night*, *Dance of the Sugar Plum Fairy*, *Greensleeves*, *O Tannenbaum*, *Carol of the Bells*, *Jingle Bells*, *We Wish You a Merry Christmas*) synthesized with celesta, winter chime, plucked harp, warm Rhodes, and pizzicato/pad voices. A cross-tab Web Lock (`hyperbolic-audio-leader`), `songEndsAt` guard, and embedded iframe muting ([embed.js](public/variants/embed.js)) guarantee a single clean audio mix with zero overlap.

## Develop & deploy

Requires Node.js 22.12+ and a WebGL 2 browser.

```sh
npm ci
npm start        # local Vite dev server
npm run build    # production build to dist/
npm run deploy   # build & deploy to Cloudflare Pages (hyperbolic-node)
```

Deploy the WebSocket wipe relay Worker separately if needed:

```sh
npm run deploy:worker
```

Shader attribution: adapted droplet routines retain [Heartfelt’s CC BY-NC-SA 3.0 license](https://creativecommons.org/licenses/by-nc-sa/3.0/) ([public/heartfelt-notice.txt](public/heartfelt-notice.txt)).
