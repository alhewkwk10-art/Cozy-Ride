# 3D Building Assets

| File | Source model | License | Status |
|---|---|---|---|
| `modern_office_building.glb` | [Modern Office Building — Bl4ckGh0st](https://sketchfab.com/3d-models/modern-office-building-c6b0308c2ebb4842ae49aff70ce14ad0) | CC BY 4.0 | Loaded by the game for selected tall-building locations. |
| `ccity_building_set_1.glb` | [CCity Building Set 1 — Neberkenezer](https://sketchfab.com/3d-models/ccity-building-set-1-a2d5c7bfcc2148fb8994864c43dfcc97) | CC BY 4.0 | Archived reference asset; not loaded by the game because the full scene is too heavy and contains many unrelated urban props. |

## Attribution

- **Modern Office Building** by Bl4ckGh0st, licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
- **CCity Building Set 1** by Neberkenezer, licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).

Changes may be made to scale, placement, or optimization when integrating these models into Cozy Ride. Original model authors and source links are retained here.

## Performance note

The CCity model is a large scene (over 3,000 nodes and 1,300 meshes in its GLB scene graph). The game does not load this scene. Its size and mixed contents make direct mobile integration unsuitable. Extracting individual building assets into smaller optimized files should happen before any future use.
