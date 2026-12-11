# Stratawild Architecture Guide

This document describes Stratawild's runtime architecture, data boundaries, 4-pass WebGL2 rendering pipeline, unified crosshair targeting, and React UI foundation.

> **Architectural Note:** `phaser` remains listed in `package.json` from early prototyping, but the active runtime uses a **custom instanced WebGL2 world renderer** (`src/renderer/webgl2WorldRenderer.ts`) paired with a lightweight 2D overlay canvas and a **React 19** application shell.

---

## 1. Four-Layer Data-Driven Separation

Stratawild separates immutable blueprints, tunable configuration, mutable runtime state, and presentation so gameplay systems remain testable in Node.js without a DOM or GPU context.

```mermaid
flowchart TB
  subgraph L1["Layer 1: Definitions (src/data/definitions.ts, assetManifest.ts)"]
    D1["TILES (with TileBlendConfig)"]
    D2["OBJECTS (footprint, visual scale, hardness, light)"]
    D3["ITEMS & RECIPES"]
    D4["CREATURES, BIOMES & DEPTH_LAYERS"]
  end

  subgraph L2["Layer 2: Configuration (src/data/config.ts, userOptions.ts, liveOverrides.ts)"]
    C1["WorldGenConfig & GameplayConfig"]
    C2["UserOptions (Graphics, Audio, Controls)"]
    C3["Live Definition Overrides & JSON Packs"]
  end

  subgraph L3["Layer 3: Runtime Instances (src/engine/*)"]
    R1["WorldSaveData & RegionRuntimeState"]
    R2["GameSession (loop, input, actions, undo)"]
    R3["Simulation (physics, mining, combat, AI)"]
    R4["Targeting (visual hitboxes, aim ray, reticle)"]
    R5["IndexedDB Storage (versioned snapshots)"]
  end

  subgraph L4["Layer 4: Presentation (src/renderer/*, src/shaders/*, src/components/*)"]
    P1["WebGL2WorldRenderer (4 GPU passes)"]
    P2["2D Overlay Canvas (reticle + debug overlays)"]
    P3["React UI Primitives, HUD, Modals & Workbench"]
  end

  L1 --> L2
  L2 --> L3
  L1 --> L3
  L3 --> L4
  L1 --> L4
  L2 --> L4
```

### Key Design Rules

- **Stable String IDs**: Every tile (`meadow_grass`), object (`pine_tree`), item (`stone_pickaxe`), biome (`verdant_meadow`), and UI asset (`ui_panel_modal_9slice`) is referenced by a stable string ID, never by display name or array index.
- **Registry Cross-Validation**: `validateRegistries()` (`src/data/config.ts`) checks every cross-reference (drops, crafting ingredients, biome tile/object pools, blend config ranges) and runs in automated unit tests (`npm test`).
- **EventBus Decoupling**: `src/engine/eventBus.ts` publishes typed domain events (`toast`, `inventoryChanged`, `regionEntered`, `worldChanged`, `openCrafting`, `openWorldMap`, `playerDefeated`) so React never polls at 60 Hz inside `requestAnimationFrame`.

---

## 2. Custom 4-Pass WebGL2 Render Pipeline

`src/renderer/webgl2WorldRenderer.ts` renders the entire visible world using **GLSL ES 3.00** shaders and `TEXTURE_2D_ARRAY` atlases built by `src/renderer/hiresAtlasBuilder.ts`.

```mermaid
flowchart LR
  Input["Active Region + Camera + TimeOfDay + UserOptions"]

  subgraph SceneFBO["Offscreen Scene FBO (when Post-Processing enabled)"]
    P1["Pass 1: Dual-Grid Organic Terrain<br/>tileShader.ts<br/>R8 tile grid + textureGrad +<br/>3-scale fbm edge warp + wet shores"]
    P2A["Pass 2A: 2D Directional Sun Shadows<br/>shadowShader.ts<br/>Instanced alpha silhouettes skewed<br/>by sun arc + synced wind sway"]
    P2B["Pass 2B: Y-Sorted Painterly Sprites<br/>spriteShader.ts<br/>Objects, creatures, explorer,<br/>GPU wind sway & canopy fade"]
    P3["Pass 3: Additive FX & Lights<br/>fxShader.ts<br/>Campfires, torches, swing arcs,<br/>telegraphs & pooled particles"]
    P1 --> P2A --> P2B --> P3
  end

  subgraph Post["Pass 4: Post-Processing (postProcessShader.ts)"]
    B1["4A. Bright-Pass Extract<br/>Quarter-Res FBO A<br/>Threshold: 0.85 surface / 0.68 cavern"]
    B2["4B. Horizontal 9-Tap Gaussian Blur<br/>Quarter-Res FBO B"]
    B3["4C. Vertical 9-Tap Gaussian Blur<br/>Quarter-Res FBO A"]
    Comp["4D. Filmic Composite to Screen<br/>Narkowicz ACES tone mapping +<br/>day/night grade + vignette + low-HP pulse"]
    B1 --> B2 --> B3 --> Comp
  end

  Overlay["2D Overlay Canvas<br/>Precision Crosshair Reticle<br/>+ Debug Grid / Colliders / Hardness"]

  Input --> P1
  P3 --> B1
  P3 -.->|"Scene Color"| Comp
  Comp --> Overlay
```

### Terrain Blending Math (`src/renderer/terrainBlend.ts` & `src/shaders/tileShader.ts`)

- The active region's tile IDs are packed into a compact `R8` GPU texture (`uTileGrid`, `NEAREST` filtering) via zero-GC dirty-diffing (`syncTileGridBytes`).
- Each tile definition carries a `TileBlendConfig` (`priority`, `edgeNoise`, `edgeSoftness`, `cornerRoundness`) packed into a `vec4[16]` uniform LUT (`buildTileBlendUniformArray`).
- Pixels inside uniform 2×2 dual-grid cells take a **1-sample fast path** with zero blending overhead.
- Transition cells compute C0-continuous bilinear weights distorted by 3-scale organic noise (`fbm2`) so natural grass, dirt, sand, and cobblestone curve organically, while crafted materials (`timber_floor`, `ruin_masonry`) stay crisp with a grounded rim shadow.
- Continuous world-space derivatives (`dFdx`/`dFdy` with `textureGrad`) eliminate mipmap seam artifacts along tile edges.

---

## 3. Unified Crosshair Targeting & Delta Sync

To guarantee that mining, chopping, combat, excavation, and building always affect the exact point under the player's crosshair—even while moving (`WASD`) or zooming—targeting runs through a single pure resolver (`src/engine/targeting.ts`) shared by gameplay actions and the visual reticle.

```mermaid
sequenceDiagram
  participant User as Pointer / Keyboard
  participant Canvas as GameCanvas (rAF)
  participant GL as WebGL2WorldRenderer
  participant Session as GameSession
  participant Target as targeting.ts

  User->>Canvas: pointermove / wheel / pointerdown
  Canvas->>Canvas: Store lastPointerClientX/Y
  loop Every Animation Frame
    Canvas->>Session: step(dt) (updates player & camera lerp)
    Canvas->>GL: render(session, overlayCtx)
    GL-->>GL: Cache exact camX, camY, worldW, worldH
    Canvas->>GL: screenToWorld(lastPointerClientX, lastPointerClientY)
    GL-->>Session: Update hoverWorldX, hoverWorldY (zero camera-lag delta)
    GL->>Target: resolveCrosshairTarget(session)
    Target-->>GL: Reticle target (creature / object / tile / build / out-of-reach)
  end
  User->>Session: Click (buffered exact click world X/Y)
  Session->>Target: resolveCrosshairTarget(exact click X/Y)
  Target-->>Session: Execute exact hit, excavation, or placement
```

### Target Resolution Priority (`resolveCrosshairTarget`)

1. **Build Mode (Placeable slot equipped)**: Locks strictly to the aimed grid tile and validates walkability, emptiness, non-water rules, and reach.
2. **Direct Creature Hitbox**: Tests the crosshair against living creature visual torsos (`getCreatureVisualHitbox`) within reach.
3. **Direct Object Visual / Physical Hitbox**: Tests tall sprites (such as pine/birch trunks & canopies via `getObjectVisualHitbox`) and solid sub-tile colliders directly beneath the cursor.
4. **Tight Aim-Ray Fallback**: Catches near-edge swings along the short player-to-cursor vector when no direct hitbox was hit.
5. **Exact Ground Tile Excavation**: Targets the exact `(tx, ty)` tile under the crosshair for soil/floor excavation instead of a fixed directional offset.

---

## 4. React UI & Asset Preloading Foundation

- **Shared Primitives (`src/components/ui/GamePrimitives.tsx`)**: `Panel`, `PanelHeader`, `ActionButton`, `ConfirmModal`, `SegmentedTabs`, `MeterBar`, `MinimapFrame`, `UiIcon`, `UiEmblem`, `UiDivider`, `CheckboxControl`, `RadioGroup`, `DropdownSelect`, and `SliderControl` wrap all screens in a unified weathered slate & aged brass visual theme.
- **Asset Manifest & Preloader (`src/data/assetManifest.ts`, `src/renderer/assetPreloader.ts`)**: All world textures and 50 integrated UI 9-slice/icon PNGs are declared in one manifest and decoded off-main-thread on boot, with clean CSS/SVG fallbacks if an optional asset slot is still pending.
- **Live User Options (`src/data/userOptions.ts`)**: Resolution scale, `terrainBlending`, `directionalShadows`, `postProcessing`, `vegetationWind`, `canopyFade`, `ambientLighting`, audio volumes, and camera zoom persist automatically in `localStorage` and apply immediately without restarting the world.
