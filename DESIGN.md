# Design — Building My Digital World

## World
One continuous real-time 3D scene behind the page (Three.js r160, vendored). Scroll moves a single camera
through it; nothing restarts between chapters.

| Chapter | Page sections | What the world shows |
| --- | --- | --- |
| Start | Hero | A contained energy core ignites over a dark polished floor |
| About | About | The core rises; a faceted glass-and-steel lantern tower builds around it |
| Skills | Stack, AI, ERPNext, Factory floor | Six server racks (one per discipline) wired to the tower; a welding robot cell |
| Experience | Timeline, Why | Four buildings along a promenade, each more refined than the last |
| Projects | Work, Case studies, Articles | A night city; six landmark towers stand for the six projects |
| Contact | Contact | The camera leaves the city toward an illuminated horizon |

## Rendering
PBR materials with a custom studio environment (PMREM), one shadow-casting key light, planar blurred floor
reflections, GTAO, restrained bloom, ACES tone mapping, height fog that warms toward the horizon,
grain + vignette. Construction is shown as a rising section cut with a thin teal edge.
Quality tiers: high (desktop), low (phones / weak GPUs); frame time steps quality down at runtime.
Reduced motion: the world is shown finished and the camera cuts between chapter views.

## Palette
Charcoal `#0a0c0e` ground, ink `#e9edee`, muted `#97a3a8`, accent teal `#3fd4c6` (UI) and
`#7ff0e4` (emissive light). Light theme: overcast daylight grade of the same world.

## Type
Familjen Grotesk (display, 500, −0.02em) and Public Sans (text). Both OFL, self-hosted.

## Layout
Text sits in a left column over a soft scrim; the camera frames its subject in the right two thirds
(view offset). A narrow chapter spine on the left edge marks progress. Phones: subject centred behind,
text on solid-ish panels.
