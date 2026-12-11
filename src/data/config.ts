import { ASSET_MANIFEST } from './assetManifest';
import { BIOMES, CREATURES, DEPTH_LAYERS, ITEMS, LANDMARKS, OBJECTS, RECIPES, TILES } from './definitions';
import type { AppConfig, ValidationIssue } from './types';

export const SAVE_SCHEMA_VERSION = 1;

export function createDefaultConfig(): AppConfig {
  return {
    worldGen: {
      regionWidth: 36,
      regionHeight: 28,
      tileSizePx: 96,
      textureResolutionPx: 256,
      surfaceRegionCount: 4,
      cavernRegionCount: 2,
      ruinClusterChance: 0.68,
      mineralRichnessMultiplier: 1.0,
      floraDensityMultiplier: 1.0,
    },
    gameplay: {
      playerMoveSpeed: 295,
      playerSprintMultiplier: 1.32,
      playerMaxHp: 100,
      playerMaxStamina: 100,
      staminaRegenPerSec: 22,
      swingStaminaCost: 11,
      swingCooldownSec: 0.34,
      dayLengthSeconds: 240,
      interactReachTiles: 2.25,
      miningSpeedMultiplier: 1.0,
      maxConcurrentEnemyAttackers: 3,
      difficultyScale: 1.0,
    },
  };
}

/**
 * Pure registry cross-reference validator.
 * Ensures all definitions use valid stable IDs across Tiles, Objects, Items,
 * Recipes, Biomes, Depth Layers, Landmarks, Creatures, and Asset Manifest.
 */
export function validateRegistries(): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  for (const tile of Object.values(TILES)) {
    if (!ASSET_MANIFEST[tile.assetId]) {
      issues.push({
        severity: 'warning',
        registry: 'TILES',
        id: tile.id,
        message: `Asset ID '${tile.assetId}' missing from ASSET_MANIFEST`,
      });
    }
    if (tile.excavatesInto && !TILES[tile.excavatesInto]) {
      issues.push({
        severity: 'error',
        registry: 'TILES',
        id: tile.id,
        message: `excavatesInto '${tile.excavatesInto}' does not exist in TILES`,
      });
    }
    if (tile.excavateDrop && !ITEMS[tile.excavateDrop.itemId]) {
      issues.push({
        severity: 'error',
        registry: 'TILES',
        id: tile.id,
        message: `excavateDrop item '${tile.excavateDrop.itemId}' does not exist in ITEMS`,
      });
    }
    if (
      !tile.blend ||
      tile.blend.priority < 0 ||
      tile.blend.priority > 1 ||
      tile.blend.edgeNoise < 0 ||
      tile.blend.edgeNoise > 0.5 ||
      tile.blend.edgeSoftness <= 0 ||
      tile.blend.edgeSoftness > 0.5 ||
      tile.blend.cornerRoundness < 0 ||
      tile.blend.cornerRoundness > 1
    ) {
      issues.push({
        severity: 'warning',
        registry: 'TILES',
        id: tile.id,
        message: `Tile blend parameters out of expected range`,
      });
    }
  }

  for (const obj of Object.values(OBJECTS)) {
    for (const drop of obj.drops) {
      if (!ITEMS[drop.itemId]) {
        issues.push({
          severity: 'error',
          registry: 'OBJECTS',
          id: obj.id,
          message: `Drop item '${drop.itemId}' does not exist in ITEMS`,
        });
      }
      if (drop.min > drop.max || drop.min < 0) {
        issues.push({
          severity: 'error',
          registry: 'OBJECTS',
          id: obj.id,
          message: `Invalid drop range ${drop.min}..${drop.max} for '${drop.itemId}'`,
        });
      }
    }
  }

  for (const item of Object.values(ITEMS)) {
    if (item.placesObjectId && !OBJECTS[item.placesObjectId]) {
      issues.push({
        severity: 'error',
        registry: 'ITEMS',
        id: item.id,
        message: `placesObjectId '${item.placesObjectId}' does not exist in OBJECTS`,
      });
    }
    if (item.placesTileId && !TILES[item.placesTileId]) {
      issues.push({
        severity: 'error',
        registry: 'ITEMS',
        id: item.id,
        message: `placesTileId '${item.placesTileId}' does not exist in TILES`,
      });
    }
  }

  for (const recipe of RECIPES) {
    if (!ITEMS[recipe.outputItemId]) {
      issues.push({
        severity: 'error',
        registry: 'RECIPES',
        id: recipe.id,
        message: `Output item '${recipe.outputItemId}' does not exist in ITEMS`,
      });
    }
    for (const ing of recipe.ingredients) {
      if (!ITEMS[ing.itemId]) {
        issues.push({
          severity: 'error',
          registry: 'RECIPES',
          id: recipe.id,
          message: `Ingredient '${ing.itemId}' does not exist in ITEMS`,
        });
      }
    }
  }

  for (const biome of Object.values(BIOMES)) {
    if (!DEPTH_LAYERS[biome.depthLayerId]) {
      issues.push({
        severity: 'error',
        registry: 'BIOMES',
        id: biome.id,
        message: `depthLayerId '${biome.depthLayerId}' missing from DEPTH_LAYERS`,
      });
    }
    if (!TILES[biome.primaryTile] || !TILES[biome.secondaryTile]) {
      issues.push({
        severity: 'error',
        registry: 'BIOMES',
        id: biome.id,
        message: `Invalid ground tile reference in biome '${biome.id}'`,
      });
    }
    for (const fw of biome.floraWeights) {
      if (!OBJECTS[fw.objectId]) {
        issues.push({
          severity: 'error',
          registry: 'BIOMES',
          id: biome.id,
          message: `Invalid flora object '${fw.objectId}'`,
        });
      }
    }
    for (const mw of biome.mineralWeights) {
      if (!OBJECTS[mw.objectId]) {
        issues.push({
          severity: 'error',
          registry: 'BIOMES',
          id: biome.id,
          message: `Invalid mineral object '${mw.objectId}'`,
        });
      }
    }
    for (const cw of biome.creatureWeights) {
      if (!CREATURES[cw.creatureId]) {
        issues.push({
          severity: 'error',
          registry: 'BIOMES',
          id: biome.id,
          message: `Invalid creature '${cw.creatureId}'`,
        });
      }
    }
  }

  for (const lm of Object.values(LANDMARKS)) {
    if (!TILES[lm.floorTile]) {
      issues.push({
        severity: 'error',
        registry: 'LANDMARKS',
        id: lm.id,
        message: `floorTile '${lm.floorTile}' missing from TILES`,
      });
    }
    if (!OBJECTS[lm.centerObjectId]) {
      issues.push({
        severity: 'error',
        registry: 'LANDMARKS',
        id: lm.id,
        message: `centerObjectId '${lm.centerObjectId}' missing from OBJECTS`,
      });
    }
    for (const ro of lm.ringObjects ?? []) {
      if (!OBJECTS[ro.objectId]) {
        issues.push({
          severity: 'error',
          registry: 'LANDMARKS',
          id: lm.id,
          message: `ringObject '${ro.objectId}' missing from OBJECTS`,
        });
      }
    }
  }

  for (const creature of Object.values(CREATURES)) {
    for (const drop of creature.drops) {
      if (!ITEMS[drop.itemId]) {
        issues.push({
          severity: 'error',
          registry: 'CREATURES',
          id: creature.id,
          message: `Creature drop '${drop.itemId}' missing from ITEMS`,
        });
      }
    }
  }

  return issues;
}
