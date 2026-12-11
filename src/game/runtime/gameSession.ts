/**
 * Explicit Initialization & Session Container.
 * Follows the blueprint startup lifecycle:
 *  1. Load configuration
 *  2. Load & validate content registries and asset references
 *  3. Construct initial runtime region and player state
 *  4. Expose typed EventBus and controlled mode transitions
 */

import { BASE_ASSET_MANIFEST, type AssetDescriptor } from '../assets/assetManifest';
import { DEFAULT_GAME_CONFIG, type GameConfig } from '../config/gameConfig';
import {
  EventBus,
  type GameMode,
  type PlayerHudSnapshot,
} from '../core/eventBus';
import { ContentRegistry } from '../core/registry';
import {
  BASE_ENTITY_DEFINITIONS,
  type EntityDefinition,
} from '../definitions/entityDefinitions';
import {
  BASE_TERRAIN_DEFINITIONS,
  type TerrainDefinition,
} from '../definitions/terrainDefinitions';
import { createPlayerRuntimeState, type PlayerRuntimeState } from './playerState';
import { buildPrototypeClearingRegion, type RegionState } from './regionState';
import { validateSpawnPoint } from '../simulation/movement';

export interface GameSession {
  readonly config: GameConfig;
  readonly assets: ContentRegistry<AssetDescriptor>;
  readonly terrains: ContentRegistry<TerrainDefinition>;
  readonly entities: ContentRegistry<EntityDefinition>;
  readonly events: EventBus;
  readonly region: RegionState;
  readonly player: PlayerRuntimeState;
  getMode(): GameMode;
  setMode(nextMode: GameMode): void;
  getMuted(): boolean;
  setMuted(muted: boolean): void;
  getHudSnapshot(): PlayerHudSnapshot;
  syncPlayerPosition(x: number, y: number, isMoving: boolean): boolean;
  requestResetPlayer(): void;
  dispose(): void;
}

export function validateContentReferences(
  assets: ContentRegistry<AssetDescriptor>,
  terrains: ContentRegistry<TerrainDefinition>,
  entities: ContentRegistry<EntityDefinition>,
): void {
  const seenTileIndices = new Set<number>();
  for (const terrain of terrains.getAll()) {
    if (!assets.has(terrain.assetId)) {
      throw new Error(
        `Terrain "${terrain.id}" references missing asset "${terrain.assetId}".`,
      );
    }
    if (seenTileIndices.has(terrain.tileIndex)) {
      throw new Error(
        `Terrain "${terrain.id}" duplicates tileIndex ${terrain.tileIndex}.`,
      );
    }
    seenTileIndices.add(terrain.tileIndex);
  }

  for (const entity of entities.getAll()) {
    if (!assets.has(entity.assetId)) {
      throw new Error(
        `Entity "${entity.id}" references missing asset "${entity.assetId}".`,
      );
    }
  }
}

export function createGameSession(
  config: GameConfig = DEFAULT_GAME_CONFIG,
  initialMode: GameMode = 'title',
): GameSession {
  const assets = new ContentRegistry('Assets', BASE_ASSET_MANIFEST);
  const terrains = new ContentRegistry('Terrains', BASE_TERRAIN_DEFINITIONS);
  const entities = new ContentRegistry('Entities', BASE_ENTITY_DEFINITIONS);

  validateContentReferences(assets, terrains, entities);

  const region = buildPrototypeClearingRegion(config.world, terrains);
  const spawnCheck = validateSpawnPoint(region, region.spawnTile.x, region.spawnTile.y);
  if (!spawnCheck.valid) {
    throw new Error(`Invalid spawn point: ${spawnCheck.reason}`);
  }

  const player = createPlayerRuntimeState(region.spawnTile, region.tileSize);
  const events = new EventBus();
  let mode: GameMode = initialMode;
  let muted = false;

  const buildHudSnapshot = (): PlayerHudSnapshot => {
    const terrain = region.getTerrainAt(player.tileX, player.tileY);
    const landmark = region.getNearbyLandmark(player.tileX, player.tileY);
    return {
      tileX: player.tileX,
      tileY: player.tileY,
      facing: player.facing,
      terrainId: terrain.id,
      terrainName: terrain.name,
      regionId: region.metadata.id,
      regionName: region.metadata.name,
      landmarkHint: landmark ? landmark.name : null,
    };
  };

  return {
    config,
    assets,
    terrains,
    entities,
    events,
    region,
    player,
    getMode: () => mode,
    setMode: (nextMode: GameMode) => {
      if (mode === nextMode) return;
      mode = nextMode;
      events.emit('mode:changed', { mode });
    },
    getMuted: () => muted,
    setMuted: (nextMuted: boolean) => {
      if (muted === nextMuted) return;
      muted = nextMuted;
      events.emit('audio:muteChanged', { muted });
    },
    getHudSnapshot: buildHudSnapshot,
    syncPlayerPosition: (x: number, y: number, isMoving: boolean) => {
      player.x = x;
      player.y = y;
      player.isMoving = isMoving;

      const nextTileX = Math.max(
        0,
        Math.min(region.width - 1, Math.floor(x / region.tileSize)),
      );
      const nextTileY = Math.max(
        0,
        Math.min(region.height - 1, Math.floor(y / region.tileSize)),
      );

      if (nextTileX !== player.tileX || nextTileY !== player.tileY) {
        player.tileX = nextTileX;
        player.tileY = nextTileY;
        events.emit('player:snapshot', buildHudSnapshot());
        return true;
      }
      return false;
    },
    requestResetPlayer: () => {
      const resetX = (region.spawnTile.x + 0.5) * region.tileSize;
      const resetY = (region.spawnTile.y + 0.5) * region.tileSize;
      player.x = resetX;
      player.y = resetY;
      player.tileX = region.spawnTile.x;
      player.tileY = region.spawnTile.y;
      player.facing = 'down';
      player.isMoving = false;
      player.stepAccumulatorPx = 0;
      events.emit('player:resetRequested', undefined);
      events.emit('player:snapshot', buildHudSnapshot());
    },
    dispose: () => {
      events.clear();
    },
  };
}
