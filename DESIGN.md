# Design — Ayush Kumar Digital Odyssey (Sakura & Glass)

## World
One continuous sunlit real-time 3D scene behind the page (Three.js r160, vendored in `vendor/`), located in `js/odyssey/` (`engine.js`, `chapters.js`, `textures.js`). Scroll moves a single camera along a Catmull-Rom corridor framed so every chapter's 3D subject stays clear in the open right viewport.

| Chapter | Section ID | What the world shows |
| --- | --- | --- |
| 01 · The Beginning | `#top` | Glass atrium, sakura corridor & floating mirror cubes |
| About | `#about` | Sakura terrace & rotating prism with code screen |
| 02 · My Journey | `#journey` | Four stepped glass stage pavilions synced to timeline hover/click |
| 03 · Technical Universe | `#skills` | Five interconnected orbiting technology clusters |
| 04 · What I've Built | `#projects` | Swapping 3D showcase pavilion (ERPNext HQ, MCP twin towers, WeldDB KUKA cell, RAG mirror cube) |
| 05 · Achievements | `#achievements` | Eight proportional monoliths mapped 1-to-1 to headline metrics |
| 06 · The AI Evolution | `#ai` | Five-layer interactive AI geosphere & pulsing synapse nodes |
| 07 · The Next Chapter | `#contact` | Elevated pull-back overlooking the glass-and-sakura corridor |

## Rendering
- Physically based materials with a procedural equirectangular PMREM reflection map (`makeAtriumEnvTexture`), high-daylight sky dome with solar haze (no midday moon), anisotropic filtering (up to 8x on desktop), and procedural bump + roughness maps on the stone plaza runway.
- Soft `PCFSoftShadowMap` (`2048×2048`) tracking the active chapter focus on non-lite devices.
- WebGL2 multisampled `HalfFloatType` `EffectComposer` (up to 4× MSAA) with subtle `UnrealBloomPass` + `OutputPass`.
- HiDPI (`2×`) smoked dark-glass procedural code screens and floating technology badges matching the UI chrome.
- Automatic runtime quality step-down (disables bloom → shadows → lowers DPR if average frame time stays above 30ms).
- Reduced motion cuts damping/rotations and disables pulsing indicators.

## Palette
- Daylight sky: cerulean `#146ca6` → `#63bee3` → `#dcf4fc`, glass mullions `#0b1f33`.
- On-scene typography: crisp white `#ffffff`, ice `#eef7ff`, sky accent `#82daf7`, sakura `#ffc0d6` over a smooth left-to-right directional veil (`.veil`).
- Persistent UI chrome (nav, HUD, modals, command palette, ERP AI demo): smoked dark glass `rgba(8, 28, 48, 0.64–0.88)` with subtle `rgba(255, 255, 255, 0.18)` hairline borders.

## Typography
Familjen Grotesk (display, 500–600, tight negative tracking) and Public Sans (body), self-hosted under SIL OFL in `assets/fonts/`.

## Layout
Frameless left-aligned editorial rail (`margin-left: var(--pad)`) with zero text background boxes; clean hairline dividers separate interactive rows. Narrow right-edge chapter spine and bottom-right live 3D callout HUD appear on wide viewports (`> 1120px`). Mobile stacks vertically over a stronger vertical scrim.
