# Cozy Ride

A browser-based 3D cycling game built with Three.js, focused on relaxed rides through Indonesian routes.

## Current published game
The existing playable version remains in `index.html` on `main`.

## World rebuild
The isolated `world-rebuild` branch contains the new modular environment prototype:
- `rebuild-preview.html` — route preview entry point.
- `src/core/` — renderer and world lifecycle.
- `src/world/` — road, BSD City and mountain environments.
- `REBUILD_PLAN.md` — migration plan and gameplay preservation rules.

The current bike, rider animation, steering and physics are intentionally kept untouched in the published version. The new environment will be integrated only after mobile testing.
