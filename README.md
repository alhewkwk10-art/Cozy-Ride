# Cozy Ride

A browser-based 3D cycling game built with Three.js, focused on relaxed rides through BSD City and other Indonesian routes.

## Run locally
Open `index.html` through a local static web server. The game loads Three.js and GLTFLoader from jsDelivr and serves model assets from `assets/models/`.

## Repository layout
- `index.html` — game entry point and current gameplay implementation.
- `assets/models/` — GLB environment models used by the game or kept ready for staged integration.
- `.github/workflows/` — automated browser smoke tests.

## Environment asset notes
See [assets/models/README.md](assets/models/README.md) for model sources, licenses, and integration status.

## Controls and gameplay
The existing cycling animation, steering, and mobile controls are intentionally preserved while the environment is developed.
