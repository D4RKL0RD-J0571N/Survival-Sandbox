/**
 * Layer 1: Immutable Terrain Definitions.
 * Blueprints describe terrain properties without storing mutable world state.
 */

export type FootstepSurface = 'soft' | 'earth' | 'stone' | 'none';

export interface TerrainDefinition {
  readonly id: string;
  readonly name: string;
  readonly tileIndex: number;
  readonly solid: boolean;
  readonly assetId: string;
  readonly footstepSurface: FootstepSurface;
}

export const TERRAIN_IDS = {
  GRASS: 'base:terrain.grass',
  GRASS_FLOWER: 'base:terrain.grass_flower',
  DIRT_PATH: 'base:terrain.dirt_path',
  SOIL: 'base:terrain.soil',
  STONE_FLOOR: 'base:terrain.stone_floor',
  WATER: 'base:terrain.water',
  ROCK_WALL: 'base:terrain.rock_wall',
  TREE: 'base:terrain.tree',
  BEDROCK: 'base:terrain.bedrock',
  CAVE_MOUTH: 'base:terrain.cave_mouth',
} as const;

export const BASE_TERRAIN_DEFINITIONS: readonly TerrainDefinition[] = [
  {
    id: TERRAIN_IDS.GRASS,
    name: 'Lush Meadow',
    tileIndex: 0,
    solid: false,
    assetId: 'base:asset.tileset_surface',
    footstepSurface: 'soft',
  },
  {
    id: TERRAIN_IDS.GRASS_FLOWER,
    name: 'Wildflower Glade',
    tileIndex: 1,
    solid: false,
    assetId: 'base:asset.tileset_surface',
    footstepSurface: 'soft',
  },
  {
    id: TERRAIN_IDS.DIRT_PATH,
    name: 'Packed Earth Trail',
    tileIndex: 2,
    solid: false,
    assetId: 'base:asset.tileset_surface',
    footstepSurface: 'earth',
  },
  {
    id: TERRAIN_IDS.SOIL,
    name: 'Loose Loam',
    tileIndex: 3,
    solid: false,
    assetId: 'base:asset.tileset_surface',
    footstepSurface: 'earth',
  },
  {
    id: TERRAIN_IDS.STONE_FLOOR,
    name: 'Weathered Flagstone',
    tileIndex: 4,
    solid: false,
    assetId: 'base:asset.tileset_surface',
    footstepSurface: 'stone',
  },
  {
    id: TERRAIN_IDS.WATER,
    name: 'Clear Basin Water',
    tileIndex: 5,
    solid: true,
    assetId: 'base:asset.tileset_surface',
    footstepSurface: 'none',
  },
  {
    id: TERRAIN_IDS.ROCK_WALL,
    name: 'Granite Outcrop',
    tileIndex: 6,
    solid: true,
    assetId: 'base:asset.tileset_surface',
    footstepSurface: 'none',
  },
  {
    id: TERRAIN_IDS.TREE,
    name: 'Timberline Pine',
    tileIndex: 7,
    solid: true,
    assetId: 'base:asset.tileset_surface',
    footstepSurface: 'none',
  },
  {
    id: TERRAIN_IDS.BEDROCK,
    name: 'Rimrock Boundary',
    tileIndex: 8,
    solid: true,
    assetId: 'base:asset.tileset_surface',
    footstepSurface: 'none',
  },
  {
    id: TERRAIN_IDS.CAVE_MOUTH,
    name: 'Sealed Cavern Arch',
    tileIndex: 9,
    solid: true,
    assetId: 'base:asset.tileset_surface',
    footstepSurface: 'none',
  },
] as const;
