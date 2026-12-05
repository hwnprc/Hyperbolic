# Hyperbolic

A rainy Christmas plaza seen from an empty glass house. The browser preview shows three fixed installation cameras looking through two windows and the roof. [Installation PRD](PRD.md)

## Run the preview

Use Node.js 22.12 or later.

```sh
npm ci
npm start
```

Drag the plaza view to orbit the house. Use **Open camera screens** to see all three views together. Each view has its own URL and fullscreen control for placing it on a separate display.

| Output | Route | Target dimensions |
| --- | --- | --- |
| Plaza window | `?screen=plaza` | 1920 × 1904 |
| Arcade window | `?screen=arcade` | 1920 × 1904 |
| Glass roof | `?screen=roof` | 3840 × 1560 |

The live view fits the browser window at each screen's target aspect ratio. The output cameras share the scene clock and apply a depth-dependent projection to the exterior. `src/architecture.js` provides the separately named `glass_window_plaza`, `glass_window_arcade`, and `glass_roof` meshes with their own material slots and UVs.

## Publish

```sh
npm run deploy
```

The deploy command builds the static site and publishes it to the `hyperbolic-node` Cloudflare Pages project. [Open the live preview](https://hyperbolic-node.pages.dev/)
