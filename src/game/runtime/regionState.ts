/**
 * Layer 3: Runtime Region State & Deterministic Prototype Region Builder.
 * Completely independent of Phaser/rendering so terrain queries, collision checks,
 * and future persistence operate directly on pure world data.
 */

import type { WorldConfig } from '../config/gameConfig';
import type { ContentRegistry } from '../core/registry';
import { TERRAIN_IDS, type TerrainDefinition } from '../definitions/terrainDefinitions';
import { ENTITY_IDS } from '../definitions/entityDefinitions';

export interface RegionPropInstance {
  readonly instanceId: string;
  readonly definitionId: string;
  readonly tileX: number;
  readonly tileY: number;
  readonly solid: boolean;
}

export interface RegionLandmark {
  readonly id: string;
  readonly name: string;
  readonly tileX: number;
  readonly tileY: number;
  readonly radiusTiles: number;
}

export interface RegionMetadata {
  readonly id: string;
  readonly name: string;
  readonly biomeId: string;
  readonly depthBand: 'surface';
}

export class RegionState {
  readonly metadata: RegionMetadata;
  readonly width: number;
  readonly height: number;
  readonly tileSize: number;
  readonly spawnTile: { readonly x: number; readonly y: number };
  readonly props: readonly RegionPropInstance[];
  readonly landmarks: readonly RegionLandmark[];
  private readonly tiles: string[];
  private readonly terrainRegistry: ContentRegistry<TerrainDefinition>;

  constructor(params: {
    metadata: RegionMetadata;
    width: number;
    height: number;
    tileSize: number;
    spawnTile: { readonly x: number; readonly y: number };
    tiles: string[];
    props: readonly RegionPropInstance[];
    landmarks: readonly RegionLandmark[];
    terrainRegistry: ContentRegistry<TerrainDefinition>;
  }) {
    if (params.tiles.length !== params.width * params.height) {
      throw new Error(
        `Region "${params.metadata.id}" tile count (${params.tiles.length}) does not match ${params.width}x${params.height}.`,
      );
    }
    this.metadata = params.metadata;
    this.width = params.width;
    this.height = params.height;
    this.tileSize = params.tileSize;
    this.spawnTile = params.spawnTile;
    this.tiles = params.tiles;
    this.props = params.props;
    this.landmarks = params.landmarks;
    this.terrainRegistry = params.terrainRegistry;
  }

  get worldWidthPx(): number {
    return this.width * this.tileSize;
  }

  get worldHeightPx(): number {
    return this.height * this.tileSize;
  }

  isInBounds(tileX: number, tileY: number): boolean {
    return tileX >= 0 && tileY >= 0 && tileX < this.width && tileY < this.height;
  }

  getTerrainIdAt(tileX: number, tileY: number): string {
    if (!this.isInBounds(tileX, tileY)) {
      return TERRAIN_IDS.BEDROCK;
    }
    return this.tiles[tileY * this.width + tileX];
  }

  getTerrainAt(tileX: number, tileY: number): TerrainDefinition {
    return this.terrainRegistry.get(this.getTerrainIdAt(tileX, tileY));
  }

  isSolidAt(tileX: number, tileY: number): boolean {
    if (!this.isInBounds(tileX, tileY)) {
      return true;
    }
    if (this.getTerrainAt(tileX, tileY).solid) {
      return true;
    }
    return this.props.some((prop) => prop.solid && prop.tileX === tileX && prop.tileY === tileY);
  }

  getNearbyLandmark(tileX: number, tileY: number): RegionLandmark | null {
    let closest: RegionLandmark | null = null;
    let bestDistSq = Infinity;
    for (const landmark of this.landmarks) {
      const dx = tileX - landmark.tileX;
      const dy = tileY - landmark.tileY;
      const distSq = dx * dx + dy * dy;
      if (distSq <= landmark.radiusTiles * landmark.radiusTiles && distSq < bestDistSq) {
        bestDistSq = distSq;
        closest = landmark;
      }
    }
    return closest;
  }

  /**
   * Produces a 2D array of tileset indices for Phaser Tilemap ingestion.
   */
  toTileIndexMatrix(): number[][] {
    const matrix: number[][] = [];
    for (let y = 0; y < this.height; y++) {
      const row: number[] = [];
      for (let x = 0; x < this.width; x++) {
        row.push(this.getTerrainAt(x, y).tileIndex);
      }
      matrix.push(row);
    }
    return matrix;
  }

  getSolidTileIndices(): number[] {
    return this.terrainRegistry
      .getAll()
      .filter((def) => def.solid)
      .map((def) => def.tileIndex);
  }
}

/**
 * Deterministic spatial hash for organic natural scatter (wildflowers, tufts)
 * without requiring a full world-generation pipeline in Stage 1.
 */
function deterministicHash(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function buildPrototypeClearingRegion(
  worldConfig: WorldConfig,
  terrainRegistry: ContentRegistry<TerrainDefinition>,
): RegionState {
  const { widthInTiles: width, heightInTiles: height, tileSize, spawnTile } = worldConfig;
  const tiles = new Array<string>(width * height).fill(TERRAIN_IDS.GRASS);

  const setTile = (x: number, y: number, id: string): void => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    tiles[y * width + x] = id;
  };

  const fillRect = (x0: number, y0: number, x1: number, y1: number, id: string): void => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        setTile(x, y, id);
      }
    }
  };

  const fillEllipse = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    id: string,
  ): void => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1.0) {
          setTile(x, y, id);
        }
      }
    }
  };

  // 1. Subtle wildflower glade scatter across the meadow
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const h = deterministicHash(x, y);
      if (h > 0.84) {
        setTile(x, y, TERRAIN_IDS.GRASS_FLOWER);
      }
    }
  }

  // 2. Organic rimrock perimeter + rocky northern ridge
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        setTile(x, y, TERRAIN_IDS.BEDROCK);
      } else if (x === 1 || y === 1 || x === width - 2 || y === height - 2) {
        if (deterministicHash(x + 7, y + 13) > 0.35) {
          setTile(x, y, TERRAIN_IDS.ROCK_WALL);
        }
      }
    }
  }

  // 3. Northern granite ridge & Sealed Cavern Arch landmark
  fillRect(15, 1, 29, 3, TERRAIN_IDS.ROCK_WALL);
  fillRect(18, 4, 26, 4, TERRAIN_IDS.ROCK_WALL);
  setTile(21, 4, TERRAIN_IDS.SOIL);
  setTile(22, 4, TERRAIN_IDS.DIRT_PATH);
  setTile(23, 4, TERRAIN_IDS.SOIL);
  setTile(22, 3, TERRAIN_IDS.CAVE_MOUTH);
  // Soft loam deposit pockets around the ridge base
  fillEllipse(17, 6, 2.3, 1.5, TERRAIN_IDS.SOIL);
  fillEllipse(27, 6, 2.3, 1.5, TERRAIN_IDS.SOIL);

  // 4. Eastern Clear Basin Lake & rocky shoreline
  fillEllipse(34, 16, 4.8, 5.4, TERRAIN_IDS.WATER);
  fillEllipse(36, 12, 2.6, 2.5, TERRAIN_IDS.WATER);
  // Weathered flagstone overlook pier extending to the water's edge
  fillRect(28, 15, 30, 17, TERRAIN_IDS.STONE_FLOOR);
  // Shoreline boulders
  setTile(31, 10, TERRAIN_IDS.ROCK_WALL);
  setTile(32, 10, TERRAIN_IDS.ROCK_WALL);
  setTile(30, 21, TERRAIN_IDS.ROCK_WALL);
  setTile(31, 22, TERRAIN_IDS.ROCK_WALL);
  setTile(39, 18, TERRAIN_IDS.ROCK_WALL);

  // 5. Western Timberline Pine Grove (navigable woodland lanes + collision clusters)
  const treeClusters: ReadonlyArray<readonly [number, number]> = [
    [5, 6], [6, 6], [5, 7], [7, 8], [8, 7], [10, 6], [11, 6], [10, 7],
    [4, 11], [5, 11], [6, 12], [9, 11], [10, 12], [11, 11],
    [4, 16], [5, 17], [6, 16], [8, 19], [9, 19], [9, 20],
    [5, 22], [6, 22], [6, 23], [11, 23], [12, 22], [12, 24],
    [13, 10], [14, 10], [14, 19], [15, 20],
    // Eastern perimeter pines
    [33, 5], [34, 6], [36, 5], [38, 7], [39, 8],
    [34, 25], [35, 25], [37, 24], [38, 25], [39, 23],
  ];
  for (const [tx, ty] of treeClusters) {
    setTile(tx, ty, TERRAIN_IDS.TREE);
  }
  // Mossy boulders tucked inside the grove
  setTile(7, 14, TERRAIN_IDS.ROCK_WALL);
  setTile(8, 14, TERRAIN_IDS.ROCK_WALL);
  setTile(12, 16, TERRAIN_IDS.ROCK_WALL);

  // 6. Southern Ruined Watchwall (broken stone enclosure with doorways for collision testing)
  fillRect(17, 23, 27, 27, TERRAIN_IDS.STONE_FLOOR);
  // North ruin wall with central archway
  fillRect(17, 23, 20, 23, TERRAIN_IDS.ROCK_WALL);
  fillRect(24, 23, 27, 23, TERRAIN_IDS.ROCK_WALL);
  // West & East partial ruin walls with side gaps
  setTile(17, 24, TERRAIN_IDS.ROCK_WALL);
  setTile(17, 26, TERRAIN_IDS.ROCK_WALL);
  setTile(17, 27, TERRAIN_IDS.ROCK_WALL);
  setTile(27, 24, TERRAIN_IDS.ROCK_WALL);
  setTile(27, 26, TERRAIN_IDS.ROCK_WALL);
  setTile(27, 27, TERRAIN_IDS.ROCK_WALL);
  // South ruin wall with opening
  fillRect(18, 27, 20, 27, TERRAIN_IDS.ROCK_WALL);
  fillRect(24, 27, 26, 27, TERRAIN_IDS.ROCK_WALL);

  // 7. Central Camp Clearing & connecting packed earth trails
  fillEllipse(spawnTile.x, spawnTile.y - 1, 3.6, 3.0, TERRAIN_IDS.STONE_FLOOR);
  // North trail to Cavern Arch
  for (let y = 5; y <= spawnTile.y - 3; y++) {
    setTile(22, y, TERRAIN_IDS.DIRT_PATH);
    if (y >= 8 && y <= 11) {
      setTile(21, y, TERRAIN_IDS.DIRT_PATH);
    }
  }
  // East trail to Clear Basin Overlook
  for (let x = spawnTile.x + 3; x <= 27; x++) {
    setTile(x, 16, TERRAIN_IDS.DIRT_PATH);
  }
  // West trail into Timberline Grove
  for (let x = 9; x <= spawnTile.x - 3; x++) {
    setTile(x, 16, TERRAIN_IDS.DIRT_PATH);
    if (x <= 14) {
      setTile(x, 15, TERRAIN_IDS.DIRT_PATH);
    }
  }
  setTile(12, 16, TERRAIN_IDS.DIRT_PATH); // keep western trail unobstructed
  // South trail to Ruined Watchwall
  for (let y = spawnTile.y + 2; y <= 25; y++) {
    setTile(22, y, TERRAIN_IDS.DIRT_PATH);
  }

  // Guarantee a wide, completely open walkable clearing around the player spawn
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const sx = spawnTile.x + dx;
      const sy = spawnTile.y + dy;
      const current = terrainRegistry.get(tiles[sy * width + sx]);
      if (current.solid) {
        setTile(sx, sy, TERRAIN_IDS.STONE_FLOOR);
      }
    }
  }

  const props: RegionPropInstance[] = [
    {
      instanceId: 'prop_inst.camp_hearth',
      definitionId: ENTITY_IDS.CAMPFIRE,
      tileX: spawnTile.x,
      tileY: spawnTile.y - 2,
      solid: true,
    },
  ];

  const landmarks: RegionLandmark[] = [
    {
      id: 'landmark.camp_clearing',
      name: 'Camp Clearing',
      tileX: spawnTile.x,
      tileY: spawnTile.y - 1,
      radiusTiles: 5,
    },
    {
      id: 'landmark.cavern_arch',
      name: 'Northern Cavern Ridge',
      tileX: 22,
      tileY: 5,
      radiusTiles: 5,
    },
    {
      id: 'landmark.basin_overlook',
      name: 'Clear Basin Overlook',
      tileX: 30,
      tileY: 16,
      radiusTiles: 5,
    },
    {
      id: 'landmark.timberline_grove',
      name: 'Timberline Grove',
      tileX: 9,
      tileY: 15,
      radiusTiles: 6,
    },
    {
      id: 'landmark.ruined_watchwall',
      name: 'Ruined Watchwall',
      tileX: 22,
      tileY: 25,
      radiusTiles: 5,
    },
  ];

  return new RegionState({
    metadata: {
      id: 'base:region.surface_clearing',
      name: 'Timberline Clearing',
      biomeId: 'base:biome.timberline_clearing',
      depthBand: 'surface',
    },
    width,
    height,
    tileSize,
    spawnTile,
    tiles,
    props,
    landmarks,
    terrainRegistry,
  });
}
