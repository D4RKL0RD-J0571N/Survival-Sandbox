# Stratawild

![Stratawild Key Art](public/og-preview.jpg)

**Stratawild** is a top-down 2D survival sandbox built with **TypeScript, React 19, Vite, Tailwind CSS v4, a custom 4-pass WebGL2 world renderer, and IndexedDB persistence**. Chart deterministically generated surface regions and underground caverns, harvest tiered geological strata with hybrid mining tools, build camps that persist across expeditions, and inspect or edit the live world with the built-in Developer Workbench (`F2`).

[![License: MIT](https://img.shields.io/badge/License-MIT-c89b4b.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6.svg)](tsconfig.json)
[![WebGL2](https://img.shields.io/badge/Renderer-Custom%20WebGL2-2f6f52.svg)](Docs/ARCHITECTURE.md)
[![Platforms](https://img.shields.io/badge/Platforms-Web%20PWA%20%7C%20Desktop%20%7C%20Android-4c5c56.svg)](Docs/RELEASE_GUIDE.md)

---

## Key Features

- **Custom 4-Pass WebGL2 Renderer**:
  - **Organic Dual-Grid Terrain Blending**: Data-driven `TileBlendConfig` priority, 3-scale organic noise distortion, wet shorelines, and crisp crafted timber decks with continuous `textureGrad` sampling.
  - **2D Directional Sun Shadows**: Live silhouette shadows projected along the surface sun arc and synced with GPU vegetation wind sway.
  - **Y-Sorted Painterly Sprites & Canopy Fade**: Instanced high-resolution sprites with automatic foliage fade when walking behind tall trees.
  - **Filmic Post-Processing & Bloom**: Offscreen scene FBO, quarter-resolution separable Gaussian bloom around campfires/torches/crystals, and Narkowicz ACES tone mapping.
- **Pixel-Exact Crosshair Targeting & Sub-Tile Collisions**: Unified targeting resolver matching visual tall-sprite hitboxes, creature torsos, aimed ground excavation, and build placement previews synced every animation frame.
- **Deterministic Expandable World**: Seed-derived macro topology (`WorldSeed → RegionSeed`), on-demand region generation, separate Depth & Biome dimensions, underground caverns + dungeon vaults, and versioned IndexedDB saves.
- **Hybrid Mining, Crafting & Combat**: Tool-tier geological hardness rules, crafting stations, multi-archetype enemy AI with attack-token coordination, and responsive audio feedback.
- **Weathered Brass & Slate UI Foundation**: Hand-painted 9-slice frames, panels, buttons, progress bars, live Display & Graphics toggles, and graceful asset fallbacks.
- **Integrated Developer Workbench (`F2`)**: Terrain/object brush editor with undo, live definition/config editors, JSON override pack export/import, region inspector, debug overlays, and console.
- **Multi-Platform Ready**: Installable offline-capable **Web PWA**, **Desktop** (Windows, macOS, Linux via Electron), and **Android** (APK / Play Store AAB via Capacitor).

---

## System Architecture Overview

```mermaid
flowchart LR
  subgraph Data["1 & 2. Definitions & Config (Immutable + Tunable)"]
    Defs["definitions.ts<br/>Tiles, Objects, Items,<br/>Recipes, Creatures, Biomes"]
    Cfg["config.ts & userOptions.ts<br/>WorldGen, Gameplay,<br/>Graphics Toggles"]
    Manifest["assetManifest.ts<br/>World & UI Asset IDs"]
  end

  subgraph Engine["3. Runtime Engine (Render-Independent)"]
    Session["GameSession<br/>State, Input, Loop"]
    WorldGen["worldGen.ts & prng.ts<br/>Deterministic Seeds"]
    Targeting["targeting.ts<br/>Crosshair & Hitboxes"]
    Sim["simulation.ts<br/>Physics, Mining, AI"]
    Storage["storage.ts<br/>IndexedDB Saves"]
    Bus["eventBus.ts<br/>Typed Events"]
  end

  subgraph Presentation["4. Presentation (WebGL2 + React)"]
    GL["webgl2WorldRenderer.ts<br/>4-Pass WebGL2 + 2D Reticle"]
    HUD["React Shell & Modals<br/>HUD, Crafting, Map, Options"]
    Dev["DevWorkbench (F2)<br/>Editor, Overrides, Console"]
  end

  Defs --> Engine
  Cfg --> Engine
  Manifest --> Presentation
  WorldGen --> Session
  Targeting --> Session
  Sim --> Session
  Session <--> Storage
  Session --> Bus
  Bus --> HUD
  Session --> GL
  Dev <--> Session
```

Read the full engineering breakdown and detailed pipeline diagrams in **[Docs/ARCHITECTURE.md](Docs/ARCHITECTURE.md)**.

---

## Quick Start

### Prerequisites

- **Node.js 20+** (Node 22 LTS recommended)
- **npm 10+**

### Local Development

```bash
# Install dependencies
npm install

# Launch local dev server on http://localhost:3000
npm run dev

# Run full verification gate (TypeScript lint + 25 unit tests + production build)
npm run check

# Verify production bundle & PWA manifest integrity
npm run release:verify
```

---

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / Arrow Keys | Move Explorer (`Shift` to sprint) |
| `Mouse Aim` + `Left Click` | Mine, chop, attack, excavate, or place at exact crosshair target |
| `Mouse Wheel` | Zoom camera |
| `1` – `8` | Select hotbar slot |
| `E` | Interact (Waystone, Crafting Workbench, Chest, Cavern Entrance, Forage) |
| `C` / `Tab` | Open Crafting & Inventory |
| `M` | Open Connected World Map & Frontier Expansion |
| `V` | Toggle Audio Mute |
| `F2` | Toggle Developer Workbench & World Editor |
| `Ctrl+Z` / `Cmd+Z` | Undo World Editor stroke |
| `Esc` / `P` | Pause Menu / Close active modal |
| `F11` *(Desktop)* | Toggle Fullscreen |

---

## Multi-Platform Releases

| Target | Toolchain | Build Command | Output |
| --- | --- | --- | --- |
| **Web & PWA** | Vite + `vite-plugin-pwa` | `npm run build:web && npm run release:verify` | `dist/` (offline-capable PWA) |
| **Desktop** | Electron + `electron-builder` | `npm run desktop:build` | `release/desktop/` (`.exe`, `.dmg`, `.AppImage`, `.deb`) |
| **Android** | Capacitor + Gradle | `npm run android:sync` | `android/app/build/outputs/` (`.apk`, `.aab`) |

Pushing a semantic version tag (e.g., `git tag v0.1.0 && git push origin v0.1.0`) triggers **[.github/workflows/release.yml](.github/workflows/release.yml)** to build and attach Web, Windows, macOS, Linux, and Android artifacts to a GitHub Release automatically.

See **[Docs/RELEASE_GUIDE.md](Docs/RELEASE_GUIDE.md)** for full signing, store, and deployment instructions.

---

## Documentation Index

| Document | Description |
| --- | --- |
| **[Docs/ARCHITECTURE.md](Docs/ARCHITECTURE.md)** | 4-layer architecture, 4-pass WebGL2 render pipeline, crosshair targeting flow, and UI system diagrams. |
| **[Docs/WORLD_GENERATION.md](Docs/WORLD_GENERATION.md)** | Deterministic PRNG hierarchy, region topology graph, depth/biome separation, hybrid mining, and persistence. |
| **[Docs/RELEASE_GUIDE.md](Docs/RELEASE_GUIDE.md)** | End-to-end release playbook for GitHub, Web PWA, Desktop (Win/Mac/Linux), and Android (APK/AAB). |
| **[Docs/MODDING_AND_DEV_TOOLS.md](Docs/MODDING_AND_DEV_TOOLS.md)** | Developer Workbench (`F2`), live override packs, registry validation, and extending game content. |
| **[Docs/ASSET_GENERATION.md](Docs/ASSET_GENERATION.md)** | Ready-to-paste Google Flow visual asset batches, style guide, and manifest integration rules. |
| **[CONTRIBUTING.md](CONTRIBUTING.md)** | Contribution standards, architectural guardrails, and PR verification checklist. |
| **[CHANGELOG.md](CHANGELOG.md)** | Version history and release milestones. |

---

## Repository Layout

```text
stratawild/
├── .github/                  # CI & multi-platform Release workflows, Issue/PR templates
├── Docs/                     # Architecture, World Gen, Release, Modding, and Asset briefs
├── electron/                 # Desktop Electron host (main.cjs + preload.cjs)
├── public/                   # PWA icons (192/512/maskable/iOS), favicon, OG preview card
├── scripts/                  # Release verification scripts (verify-release.mjs)
├── src/
│   ├── assets/images/        # Optimized painterly tiles, props, geology, actors & UI PNGs
│   ├── components/           # React UI screens, HUD, modals, DevWorkbench & GamePrimitives
│   ├── data/                 # Immutable definitions, config, user options & live overrides
│   ├── engine/               # GameSession, deterministic worldGen, targeting, sim & IndexedDB
│   ├── hooks/                # PWA install prompt & connectivity hooks
│   ├── renderer/             # 4-pass WebGL2 renderer, atlas builder, terrain blend LUT & preloader
│   └── shaders/              # GLSL ES 3.00 shaders (terrain, shadows, sprites, FX, bloom/ACES)
├── capacitor.config.ts       # Android Capacitor wrapper config
├── electron-builder.yml      # Desktop packaging config (Win/Mac/Linux)
├── vite.config.ts            # Vite + Tailwind v4 + VitePWA build configuration
└── package.json              # Unified scripts for dev, check, test, web, desktop & android
```

---

## License

Released under the **[MIT License](LICENSE)**.
