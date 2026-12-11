# Contributing to Stratawild

Thank you for contributing to **Stratawild**! This project is designed to stay modular, data-driven, and easy to iterate on for both engine contributors and future mod authors.

## Core Architectural Rules

1. **Preserve the 4-layer separation**:
   - **Definitions** (`src/data/definitions.ts`): Immutable blueprints with stable string IDs (never display names or array indices).
   - **Configuration** (`src/data/config.ts`, `src/data/userOptions.ts`): Tunable simulation, generation, and graphics parameters.
   - **Runtime** (`src/engine/`): Mutable world state, deterministic PRNG, targeting, simulation, and versioned IndexedDB saves.
   - **Presentation** (`src/renderer/`, `src/shaders/`, `src/components/`): Custom WebGL2 renderer and React UI primitives.
2. **Keep gameplay logic independent of rendering**: Put pure math, targeting, blending math, and simulation rules into testable TypeScript modules with companion `*.test.ts` unit tests (`node:test`).
3. **Validate content registries**: Any new tile, object, item, recipe, creature, or biome must pass `validateRegistries()` with zero broken references.
4. **Never break saved worlds silently**: Maintain save schema versioning in `src/engine/storage.ts` and preserve deterministic region seeds.
5. **Follow the Asset Pipeline**: Document new visual asset batches in `Docs/ASSET_GENERATION.md` before referencing new files in `src/data/assetManifest.ts`.

## Local Development Workflow

```bash
# Install dependencies
npm install

# Run development server (http://localhost:3000)
npm run dev

# Run full pre-PR verification (TypeScript + unit tests + production build)
npm run check

# Verify production bundle contents & PWA manifest
npm run release:verify
```

## Pull Request Checklist

- [ ] `npm run check` passes cleanly (0 TypeScript errors, all unit tests green, clean Vite build).
- [ ] `npm run release:verify` passes with no raw upload bloat in `dist/`.
- [ ] New pure engine or renderer math includes deterministic unit tests (`*.test.ts`).
- [ ] UI changes use shared primitives in `src/components/ui/GamePrimitives.tsx` and maintain keyboard/screen-reader accessibility.
- [ ] Any new visual assets are documented in `Docs/ASSET_GENERATION.md` and stored under `src/assets/images/`.
- [ ] Architecture or user-facing documentation in `Docs/` is updated when systems change.
