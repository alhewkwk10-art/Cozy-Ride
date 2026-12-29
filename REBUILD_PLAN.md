# Cozy Ride — World Rebuild

This work is isolated on the `world-rebuild` branch. The published `main` game remains unchanged.

## Locked gameplay
- Preserve the current gravel bicycle, rider pedalling animation, steering, controls, and physics.
- Keep maximum speed at 50 km/h.
- Do not replace the current published game until the new world passes browser and mobile checks.

## First milestone
- Modular Three.js world foundation.
- Route selector for BSD City and mountain environment.
- New road geometry, procedural city facades, instanced roadside trees, mountain terrain, and third-person preview camera.

## Next milestones
1. Validate both environments on mobile Chromium and inspect screenshots.
2. Port the existing bicycle/rider and exact movement/animation code without modifying it.
3. Add route-specific traffic, roadside details, lighting and quality scaling.
4. Profile on Android; tune chunk loading, draw calls, textures and geometry.
5. Merge into `main) only after acceptance and regression tests.

## Preview
Open `rebuild-preview.html` through a static web server at the branch root.
