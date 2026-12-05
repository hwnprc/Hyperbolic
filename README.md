# Hyperbolic · Rainy Christmas at NODE

[Live project brief and camera screens](https://hyperbolic-node.pages.dev/) · [Installation PRD](PRD.md)

Team Hyperbolic · Rae Jin and Haewon Park

A rainy Bay Area Christmas seen from an empty glass house. Two fixed cameras look out at a shared plaza and a third looks up through a gabled glass roof.

## View the installation

On the live page, choose **Open camera screens** to load all three views together. The camera wall plays a shared mix of rain tapping the glass and a faint jingle. Use **Open all three windows** to put the feeds on individual displays, then use each window’s fullscreen control.

| Output | Route | Target dimensions |
| --- | --- | --- |
| Plaza window | `?screen=plaza` | 1920 × 1904 |
| Arcade window | `?screen=arcade` | 1920 × 1904 |
| Glass roof | `?screen=roof` | 3840 × 1560 |

The feeds share a clock and a fixed reverse-perspective lens. Each glass pane uses two shader modules.

- [Heartfelt droplet field](src/shaders/heartfelt-drops.glsl) supplies stationary beads, moving drops, and wakes in pane UV coordinates.
- [Rain refraction](src/shaders/rain-refraction.glsl) keeps Heartfelt’s finite-difference normal and samples the scene behind the glass at the base level. Tune `bend` in the window and roof profiles in [architecture.js](src/architecture.js) to control refraction strength.
- The roof profile uses a denser field, millimeter-scale beads, and gentler runoff. Each roof slope’s positive UV direction points toward the ridge, so drops flow toward its eave.

The adapted shader modules retain [Heartfelt’s CC BY-NC-SA 3.0 license](https://creativecommons.org/licenses/by-nc-sa/3.0/). [Author credit and changes](public/heartfelt-notice.txt)

## Develop and publish

Use Node.js 22.12 or later.

```sh
npm ci
npm start
```

```sh
npm run deploy
```

The deploy command builds the static site and publishes it to the `hyperbolic-node` Cloudflare Pages project.
