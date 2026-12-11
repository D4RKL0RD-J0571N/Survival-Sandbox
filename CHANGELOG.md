# Changelog

All notable changes to **Stratawild** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] — 2026-12-10

### Added
- **Custom 4-Pass WebGL2 World Renderer (`src/renderer/webgl2WorldRenderer.ts`)**:
  - Dual-grid organic ground terrain blending (`src/shaders/tileShader.ts`) with data-driven `TileBlendConfig` priority, multi-scale edge distortion, wet shorelines, and crisp crafted timber decks.
  - Real-time 2D directional sun shadows (`src/shaders/shadowShader.ts`) projecting animated sprite silhouettes synced to the surface day/night cycle and vegetation wind sway.
  - Y-sorted instanced painterly sprites with GPU wind sway and automatic canopy fade behind trees.
  - Offscreen scene FBO, quarter-resolution separable Gaussian bloom, and Narkowicz ACES filmic post-processing composite (`src/shaders/postProcessShader.ts`).
- **Unified Crosshair Targeting & Sub-Tile Collision (`src/engine/targeting.ts`)**:
  - Pixel-exact screen-to-world projection synced per animation frame during camera movement and zoom.
  - Visual hitbox resolution for tall sprites, physical colliders, creature torsos, aimed tile excavation, and build placement validation with a live world-space reticle.
- **Deterministic Expandable Sandbox World (`src/engine/worldGen.ts`, `src/engine/simulation.ts`)**:
  - Seeded macro topology graph with independently derived region seeds, on-demand generation, surface biomes, multi-depth underground caverns, and separate dungeon vault instances.
  - Hybrid mining across geological hardness tiers, crafting stations, enemy AI behaviors with attack-token coordination, and versioned IndexedDB persistence (`src/engine/storage.ts`).
- **Hand-Painted Dark Fantasy UI Foundation (`src/components/ui/GamePrimitives.tsx`)**:
  - 9-slice weathered brass & slate panels, buttons, progress bars, custom checkboxes/sliders, and 50 integrated UI art assets with graceful fallbacks.
  - Live Display & Graphics toggles in Options (`Organic Terrain Blending`, `2D Directional Sun Shadows`, `Post-Processing & Bloom`, wind sway, canopy fade, ambient lighting).
- **Integrated Developer Workbench (`F2`)**:
  - World terrain/object brush editor with undo, live definition/config inspectors, JSON override pack import/export, region topology inspector, debug overlays, and developer console.
- **Multi-Platform Release Packaging & CI/CD**:
  - Installable Web PWA (Workbox offline caching, manifest, maskable Android & iOS icons, in-app install button, offline indicator).
  - Desktop Electron shell & `electron-builder.yml` (Windows NSIS/Portable, macOS DMG, Linux AppImage/deb).
  - Android Capacitor configuration (`capacitor.config.ts`) for APK and Play Store AAB builds.
  - GitHub Actions CI & tag-triggered multi-platform release workflows plus full architecture documentation with Mermaid diagrams.
