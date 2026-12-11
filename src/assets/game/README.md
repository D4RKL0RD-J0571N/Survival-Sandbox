# Game Visual Assets

This directory holds visual assets referenced by `src/game/assets/assetManifest.ts`.

## Directory Conventions

- `tiles/` — Tile sheets and seamless terrain tiles (24×24 px base tile grid)
- `sprites/` — Character and creature sprite sheets (24×24 px per frame)
- `props/` — Environmental landmarks, rocks, trees, and structures
- `ui/` — Custom HUD icons or overlays when image assets are required

## Integrating Generated Assets

1. Generate assets using the project's Google Flow (Nano Banana 3) workflow and document batch prompts in `Docs/ASSET_GENERATION.md` once concrete art requirements emerge.
2. Place cleaned, consistently sized files in the matching subfolder above using predictable snake_case filenames (e.g. `tiles/surface_tileset_24px.png`).
3. Update the corresponding entry in `src/game/assets/assetManifest.ts` from `source: 'procedural'` to `source: 'image'` with its `path`. Gameplay definitions reference only stable asset IDs (e.g. `base:asset.tileset_surface`), so no gameplay logic or region definitions need to change.
