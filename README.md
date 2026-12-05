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

The feeds use a shared clock, a fixed reverse-perspective lens, and one rain layer per glass pane. `src/glass-rain.js` draws stationary beads and moving drops in pane coordinates, then samples the plaza inside those droplets. The two roof meshes orient their UVs uphill so runoff rolls toward both eaves.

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
