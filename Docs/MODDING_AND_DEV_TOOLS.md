# Modding & Developer Workbench Guide

Stratawild includes a built-in **Developer Workbench** (`F2`) designed to let designers, engine developers, and future modders inspect, balance, edit, and validate game content directly against the live registries.

---

## 1. Opening & Using the Developer Workbench (`F2`)

Press **`F2`** during gameplay (or click the wrench button in the top-right HUD) to toggle the side drawer:

| Tab | Capabilities |
| --- | --- |
| **World Editor** | Paint terrain tiles, stamp objects/landmarks, erase entities, toggle brush radius, and undo strokes (`Ctrl+Z` / `Cmd+Z`). All edits persist in IndexedDB. |
| **Definitions** | Inspect and live-edit Tiles (including `TileBlendConfig`), Objects, Items, Recipes, and Creatures with instant validation and rollback on invalid references. |
| **Config** | Tune live `GameplayConfig` and `WorldGenConfig` parameters without modifying code. |
| **Region** | Inspect active region ID, deterministic seed, biome, depth layer, object/creature counts, and spawn coordinates. |
| **Debug** | Toggle 2D overlay grids, tile coordinates, sub-tile collision footprints, geological hardness heatmaps, and region bounds. |
| **Console** | Run developer commands (`help`, `tp`, `give`, `heal`, `time`, `spawn`, `save`, `validate`) and inspect live logs. |

---

## 2. Live Override Packs (Modding Foundation)

Changes made in the **Definitions** tab are tracked by `src/data/liveOverrides.ts` as a portable JSON **Override Pack**:

- **Atomic Validation**: Every edit runs through `validateRegistries()` before committing; broken item/tile/recipe IDs are automatically rejected and rolled back.
- **Persistence**: Active override packs auto-save to IndexedDB and hydrate automatically on next boot.
- **Import / Export**: Export your balanced rules as JSON to share with teammates or import custom balance packs without touching TypeScript files.

---

## 3. Adding New Content to the Core Registries

When extending Stratawild directly in code, follow this strict order:

```mermaid
flowchart LR
  A["1. Add Stable ID<br/>src/data/types.ts"] --> B["2. Register Blueprint<br/>src/data/definitions.ts"]
  B --> C["3. Document Visual Asset<br/>Docs/ASSET_GENERATION.md"]
  C --> D["4. Register Path (or fallback)<br/>src/data/assetManifest.ts"]
  D --> E["5. Validate & Test<br/>npm run check"]
```

1. **IDs (`src/data/types.ts`)**: Add the new stable union ID (e.g. `TileId`, `ObjectDefId`, `ItemId`, `CreatureDefId`).
2. **Definitions (`src/data/definitions.ts`)**: Define its immutable stats, drops, blend parameters, or AI policy.
3. **Visual Assets (`Docs/ASSET_GENERATION.md` & `src/data/assetManifest.ts`)**: Document new art prompts in the Asset Generation Guide before referencing image files. Keep ungenerated slots `undefined` so the fallback renderer remains crash-free.
4. **Verify (`npm run check`)**: Confirms TypeScript exhaustiveness, `validateRegistries()` integrity, and all unit tests pass.
