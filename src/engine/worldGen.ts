import { BIOMES, CREATURES, LANDMARKS, OBJECTS, TILES } from '../data/definitions';
import type {
  AppConfig,
  BiomeId,
  CreatureInstance,
  Direction,
  LandmarkDef,
  ObjectDefId,
  PlacedObjectInstance,
  RegionRuntimeState,
  RegionTopologyNode,
  TileId,
} from '../data/types';
import { createRng, deriveRegionSeed, fbm2D, hashSeed } from './prng';

const OPPOSITE_DIR: Record<Direction, Direction> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

const DIR_DELTA: Record<Direction, { dx: number; dy: number }> = {
  north: { dx: 0, dy: -1 },
  south: { dx: 0, dy: 1 },
  east: { dx: 1, dy: 0 },
  west: { dx: -1, dy: 0 },
};

const SURFACE_NAMES = [
  'Suncrest Glade',
  'Oakhaven Crossing',
  'Briarwood Basin',
  'Cinderpine Reach',
  'Slatewind Terrace',
  'Amberbrook Hollow',
  'Mossvale Frontier',
  'Ironcrest Spur',
];

const CAVERN_NAMES = [
  'Echoing Karst',
  'Whispering Seams',
  'Lumen Grotto',
  'Deepstone Drift',
  'Sunken Gallery',
];

/**
 * Creates the initial finite, expandable connected macro-topology from a world seed.
 * Surface regions (Depth 0) link horizontally; Depth 1 Caverns physically link
 * vertically beneath cavern entrances AND horizontally underground; Depth 2 Basalt Vault
 * acts as a separate dungeon instance linked through a Vault Portal.
 */
export function createWorldTopology(
  worldSeed: string,
  _config: AppConfig
): { numericSeed: number; startRegionId: string; topology: Record<string, RegionTopologyNode> } {
  const numericSeed = hashSeed(worldSeed);
  const rng = createRng(numericSeed);

  const topology: Record<string, RegionTopologyNode> = {};

  const addNode = (node: Omit<RegionTopologyNode, 'regionSeed'>) => {
    topology[node.id] = {
      ...node,
      regionSeed: deriveRegionSeed(numericSeed, node.id),
    };
  };

  // Surface 4 connected frontier regions (expandable on demand!)
  addNode({
    id: 'surf_0_0',
    name: 'Suncrest Glade',
    depthLayerId: 'depth_0_surface',
    biomeId: 'meadow_valley',
    gridX: 0,
    gridY: 0,
    links: [
      { direction: 'east', targetRegionId: 'surf_1_0' },
      { direction: 'north', targetRegionId: 'surf_0_-1' },
      { direction: 'west', targetRegionId: 'surf_-1_0' },
    ],
    verticalDownRegionId: 'cav_0_0',
    discovered: true,
    generated: false,
  });

  addNode({
    id: 'surf_1_0',
    name: rng.pick(['Cinderpine Reach', 'Briarwood Basin']),
    depthLayerId: 'depth_0_surface',
    biomeId: 'pine_timberland',
    gridX: 1,
    gridY: 0,
    links: [{ direction: 'west', targetRegionId: 'surf_0_0' }],
    verticalDownRegionId: 'cav_1_0',
    discovered: false,
    generated: false,
  });

  addNode({
    id: 'surf_0_-1',
    name: rng.pick(['Slatewind Terrace', 'Ironcrest Spur']),
    depthLayerId: 'depth_0_surface',
    biomeId: 'highland_ridge',
    gridX: 0,
    gridY: -1,
    links: [{ direction: 'south', targetRegionId: 'surf_0_0' }],
    discovered: false,
    generated: false,
  });

  addNode({
    id: 'surf_-1_0',
    name: rng.pick(['Amberbrook Hollow', 'Mossvale Frontier']),
    depthLayerId: 'depth_0_surface',
    biomeId: 'pine_timberland',
    gridX: -1,
    gridY: 0,
    links: [{ direction: 'east', targetRegionId: 'surf_0_0' }],
    discovered: false,
    generated: false,
  });

  // Physically connected Depth 1 Upper Caverns
  addNode({
    id: 'cav_0_0',
    name: 'Echoing Karst',
    depthLayerId: 'depth_1_caverns',
    biomeId: 'limestone_karst',
    gridX: 0,
    gridY: 0,
    links: [{ direction: 'east', targetRegionId: 'cav_1_0' }],
    verticalUpRegionId: 'surf_0_0',
    discovered: false,
    generated: false,
  });

  addNode({
    id: 'cav_1_0',
    name: 'Lumen Grotto',
    depthLayerId: 'depth_1_caverns',
    biomeId: 'fungal_grotto',
    gridX: 1,
    gridY: 0,
    links: [{ direction: 'west', targetRegionId: 'cav_0_0' }],
    verticalUpRegionId: 'surf_1_0',
    verticalDownRegionId: 'vault_alpha',
    discovered: false,
    generated: false,
  });

  // Separate Depth 2 Dungeon Instance (Basalt Vault)
  addNode({
    id: 'vault_alpha',
    name: 'Obsidian Basalt Vault',
    depthLayerId: 'depth_2_vault',
    biomeId: 'basalt_vault',
    gridX: 1,
    gridY: 0,
    links: [],
    verticalUpRegionId: 'cav_1_0',
    isDungeonInstance: true,
    discovered: false,
    generated: false,
  });

  return {
    numericSeed,
    startRegionId: 'surf_0_0',
    topology,
  };
}

/**
 * Expands the finite world deterministically by adding a new connected region
 * adjacent to an existing region in the requested cardinal direction.
 */
export function expandWorldTopology(
  topology: Record<string, RegionTopologyNode>,
  numericSeed: number,
  fromRegionId: string,
  direction: Direction
): { newRegion: RegionTopologyNode; updatedTopology: Record<string, RegionTopologyNode> } | null {
  const source = topology[fromRegionId];
  if (!source || source.isDungeonInstance) return null;
  if (source.links.some((l) => l.direction === direction)) return null;

  const delta = DIR_DELTA[direction];
  const nx = source.gridX + delta.dx;
  const ny = source.gridY + delta.dy;
  const prefix = source.depthLayerId === 'depth_0_surface' ? 'surf' : 'cav';
  const newId = `${prefix}_${nx}_${ny}`;

  const updated: Record<string, RegionTopologyNode> = { ...topology };

  // If a node already exists at those grid coords on the same depth, link to it instead of duplicating
  if (updated[newId]) {
    const existing = updated[newId];
    updated[fromRegionId] = {
      ...source,
      links: [...source.links, { direction, targetRegionId: newId }],
    };
    updated[newId] = {
      ...existing,
      links: existing.links.some((l) => l.direction === OPPOSITE_DIR[direction])
        ? existing.links
        : [...existing.links, { direction: OPPOSITE_DIR[direction], targetRegionId: fromRegionId }],
    };
    return { newRegion: updated[newId], updatedTopology: updated };
  }

  const regionSeed = deriveRegionSeed(numericSeed, newId);
  const rng = createRng(regionSeed);

  const biomePool: BiomeId[] =
    source.depthLayerId === 'depth_0_surface'
      ? ['meadow_valley', 'pine_timberland', 'highland_ridge']
      : ['limestone_karst', 'fungal_grotto'];
  const namePool = source.depthLayerId === 'depth_0_surface' ? SURFACE_NAMES : CAVERN_NAMES;

  const newRegion: RegionTopologyNode = {
    id: newId,
    name: `${rng.pick(namePool)} (${nx},${ny})`,
    depthLayerId: source.depthLayerId,
    biomeId: rng.pick(biomePool),
    gridX: nx,
    gridY: ny,
    regionSeed,
    links: [{ direction: OPPOSITE_DIR[direction], targetRegionId: fromRegionId }],
    discovered: false,
    generated: false,
  };

  updated[fromRegionId] = {
    ...source,
    links: [...source.links, { direction, targetRegionId: newId }],
  };
  updated[newId] = newRegion;

  return { newRegion, updatedTopology: updated };
}

/**
 * Generates an individual region deterministically from its derived regionSeed.
 * Combines:
 *  - Multi-octave noise terrain + rivers (surface) or cavern chambers (underground)
 *  - Guaranteed clear walkways connecting region exits & spawn
 *  - Handcrafted landmarks (Waystone Shrine, Starter Camp, Cavern Shaft, Vault Gate)
 *  - Procedural modular ruin walls & mineral pockets
 *  - Distinct creature spawns appropriate to biome & depth
 */
export function generateRegion(
  node: RegionTopologyNode,
  config: AppConfig
): RegionRuntimeState {
  const width = config.worldGen.regionWidth;
  const height = config.worldGen.regionHeight;
  const tileSize = config.worldGen.tileSizePx;
  const biome = BIOMES[node.biomeId];
  const rng = createRng(node.regionSeed);

  const tiles: TileId[] = new Array(width * height).fill(biome.primaryTile);
  const objects: PlacedObjectInstance[] = [];
  const occupied = new Set<string>();
  const reservedClear = new Set<string>();
  const landmarksPlaced: Array<{ landmarkId: string; tx: number; ty: number }> = [];

  const idx = (tx: number, ty: number) => ty * width + tx;
  const key = (tx: number, ty: number) => `${tx},${ty}`;
  const inBounds = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < width && ty < height;

  let uidCounter = 1;
  const placeObj = (defId: ObjectDefId, tx: number, ty: number, force = false): boolean => {
    if (!inBounds(tx, ty)) return false;
    const k = key(tx, ty);
    if (!force && (occupied.has(k) || reservedClear.has(k))) return false;
    const tileDef = TILES[tiles[idx(tx, ty)]];
    if (!force && !tileDef.walkable) return false;
    if (force && occupied.has(k)) {
      const existingIdx = objects.findIndex((o) => o.tx === tx && o.ty === ty);
      if (existingIdx >= 0) objects.splice(existingIdx, 1);
    }
    const def = OBJECTS[defId];
    objects.push({
      uid: `${node.id}_obj_${uidCounter++}`,
      defId,
      tx,
      ty,
      hp: def.maxHp,
      maxHp: def.maxHp,
      variant: rng.int(0, 3),
    });
    occupied.add(k);
    return true;
  };

  const reserveRect = (cx: number, cy: number, rx: number, ry: number) => {
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        if (inBounds(cx + dx, cy + dy)) {
          reservedClear.add(key(cx + dx, cy + dy));
        }
      }
    }
  };

  const paintPath = (x0: number, y0: number, x1: number, y1: number, pathTile: TileId, halfWidth = 1) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = Math.round(x0 + (x1 - x0) * t);
      const cy = Math.round(y0 + (y1 - y0) * t);
      for (let dy = -halfWidth; dy <= halfWidth; dy++) {
        for (let dx = -halfWidth; dx <= halfWidth; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (inBounds(tx, ty)) {
            if (Math.abs(dx) + Math.abs(dy) <= halfWidth + 1) {
              tiles[idx(tx, ty)] = pathTile;
              reservedClear.add(key(tx, ty));
            }
          }
        }
      }
    }
  };

  // 1. Base noise terrain pass
  const isUnderground = node.depthLayerId !== 'depth_0_surface';
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const n = fbm2D(tx * 0.14, ty * 0.14, node.regionSeed, 3);
      const moisture = fbm2D(tx * 0.11 + 40, ty * 0.11 - 25, node.regionSeed + 313, 3);

      if (!isUnderground && biome.waterTile && moisture > 0.72) {
        tiles[idx(tx, ty)] = biome.waterTile;
      } else if (!isUnderground && biome.waterTile && moisture > 0.66) {
        tiles[idx(tx, ty)] = 'sandy_bank';
      } else if (n > 0.58) {
        tiles[idx(tx, ty)] = biome.secondaryTile;
      } else {
        tiles[idx(tx, ty)] = biome.primaryTile;
      }
    }
  }

  // 2. Center clearing & Spawn Point (always >= 4 tiles wide open area!)
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);
  const spawnPoint = { tx: cx, ty: cy + 2 };

  // Clear center plaza & paths to every region exit link
  reserveRect(cx, cy, 4, 4);
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (inBounds(cx + dx, cy + dy)) {
        tiles[idx(cx + dx, cy + dy)] = biome.primaryTile;
      }
    }
  }

  const roadTile: TileId = isUnderground ? 'ruin_masonry' : 'cobble_path';
  for (const link of node.links) {
    if (link.direction === 'north') paintPath(cx, cy, cx, 0, roadTile, 0);
    if (link.direction === 'south') paintPath(cx, cy, cx, height - 1, roadTile, 0);
    if (link.direction === 'west') paintPath(cx, cy, 0, cy, roadTile, 0);
    if (link.direction === 'east') paintPath(cx, cy, width - 1, cy, roadTile, 0);
  }

  // 3. Handcrafted Landmark Placement Helper (organic rounded stone plaza footprint)
  const stampLandmark = (landmark: LandmarkDef, lx: number, ly: number) => {
    const rx = Math.floor(landmark.footprintWidth / 2);
    const ry = Math.floor(landmark.footprintHeight / 2);
    reserveRect(lx, ly, rx + 1, ry + 1);
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        // Trim outer corners for a natural handcrafted stone circle rather than a harsh rectangle
        if (Math.abs(dx) === rx && Math.abs(dy) === ry && rx >= 2 && ry >= 2) continue;
        if (inBounds(lx + dx, ly + dy)) {
          tiles[idx(lx + dx, ly + dy)] = landmark.floorTile;
        }
      }
    }
    placeObj(landmark.centerObjectId, lx, ly, true);
    for (const ro of landmark.ringObjects ?? []) {
      placeObj(ro.objectId, lx + ro.dx, ly + ro.dy, true);
    }
    landmarksPlaced.push({ landmarkId: landmark.id, tx: lx, ty: ly });
  };

  // Place primary landmarks based on region role & vertical connectivity
  if (node.depthLayerId === 'depth_0_surface') {
    // Ancient Waystone Shrine at center
    stampLandmark(LANDMARKS.ancient_waystone_plaza, cx, cy - 1);

    // Starter camp in the starting region so player immediately sees workbench + campfire
    if (node.id === 'surf_0_0') {
      const campX = cx - 6;
      const campY = cy + 2;
      stampLandmark(LANDMARKS.abandoned_miners_camp, campX, campY);
      paintPath(cx, cy + 1, campX, campY, 'cobble_path', 0);
    }

    // Cavern Descent Shaft if region connects down to Depth 1
    if (node.verticalDownRegionId) {
      const shaftX = cx + 8;
      const shaftY = cy - 4;
      stampLandmark(LANDMARKS.cavern_descent_outpost, shaftX, shaftY);
      paintPath(cx, cy, shaftX, shaftY, 'cobble_path', 0);
    }
  } else if (node.depthLayerId === 'depth_1_caverns') {
    if (node.verticalUpRegionId) {
      stampLandmark(LANDMARKS.cavern_ascent_landing, cx, cy - 1);
    }
    if (node.verticalDownRegionId) {
      const vaultX = cx + 8;
      const vaultY = cy + 4;
      stampLandmark(LANDMARKS.deep_vault_sanctum, vaultX, vaultY);
      paintPath(cx, cy, vaultX, vaultY, 'ruin_masonry', 1);
    }
  } else if (node.depthLayerId === 'depth_2_vault') {
    stampLandmark(LANDMARKS.vault_entry_chamber, cx, cy - 1);
    // Guarantee rich crystal & basalt vault wings
    const leftWingX = cx - 9;
    const rightWingX = cx + 9;
    paintPath(cx, cy, leftWingX, cy, 'basalt_floor', 2);
    paintPath(cx, cy, rightWingX, cy, 'basalt_floor', 2);
    placeObj('crystal_cluster', leftWingX, cy - 2, true);
    placeObj('crystal_cluster', leftWingX, cy + 2, true);
    placeObj('crystal_cluster', rightWingX, cy - 2, true);
    placeObj('crystal_cluster', rightWingX, cy + 2, true);
  }

  // 4. Perimeter Framing Walls (with generous 4-tile openings on linked region borders!)
  const linkedDirs = new Set(node.links.map((l) => l.direction));
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const isNorth = ty === 0;
      const isSouth = ty === height - 1;
      const isWest = tx === 0;
      const isEast = tx === width - 1;
      if (!isNorth && !isSouth && !isWest && !isEast) continue;

      const inHorizontalGate = Math.abs(tx - cx) <= 2;
      const inVerticalGate = Math.abs(ty - cy) <= 2;
      if (isNorth && linkedDirs.has('north') && inHorizontalGate) continue;
      if (isSouth && linkedDirs.has('south') && inHorizontalGate) continue;
      if (isWest && linkedDirs.has('west') && inVerticalGate) continue;
      if (isEast && linkedDirs.has('east') && inVerticalGate) continue;

      const borderObj: ObjectDefId = isUnderground
        ? biome.wallObject
        : rng.chance(0.55)
          ? 'pine_tree'
          : 'hardstone_wall';
      placeObj(borderObj, tx, ty, false);
    }
  }

  // 5. Procedural Modular Ruin Cluster
  if (rng.chance(config.worldGen.ruinClusterChance)) {
    const rx = rng.int(5, width - 8);
    const ry = rng.int(5, height - 8);
    const rw = rng.int(4, 6);
    const rh = rng.int(4, 5);
    let canStampRuin = true;
    for (let y = ry; y <= ry + rh; y++) {
      for (let x = rx; x <= rx + rw; x++) {
        if (reservedClear.has(key(x, y)) || !TILES[tiles[idx(x, y)]].walkable) {
          canStampRuin = false;
        }
      }
    }
    if (canStampRuin) {
      for (let y = ry; y <= ry + rh; y++) {
        for (let x = rx; x <= rx + rw; x++) {
          tiles[idx(x, y)] = 'ruin_masonry';
          const isEdge = x === rx || x === rx + rw || y === ry || y === ry + rh;
          if (isEdge && rng.chance(0.65) && !(x === rx + Math.floor(rw / 2))) {
            placeObj('ruin_wall', x, y, false);
          }
        }
      }
      placeObj('standing_torch', rx + Math.floor(rw / 2), ry + Math.floor(rh / 2), false);
    }
  }

  // 6. Underground Cavern Wall Ridges + Biome Flora & Mineral Deposits
  const floraWeighted = biome.floraWeights.map((f) => ({ item: f.objectId, weight: f.weight }));
  const mineralWeighted = biome.mineralWeights.map((m) => ({ item: m.objectId, weight: m.weight }));

  for (let ty = 1; ty < height - 1; ty++) {
    for (let tx = 1; tx < width - 1; tx++) {
      if (occupied.has(key(tx, ty)) || reservedClear.has(key(tx, ty))) continue;
      if (!TILES[tiles[idx(tx, ty)]].walkable) continue;

      const ridgeNoise = fbm2D(tx * 0.22 + 17, ty * 0.22 + 53, node.regionSeed + 901, 2);
      if (isUnderground && ridgeNoise > 0.72 - biome.wallDensity * 0.5) {
        placeObj(biome.wallObject, tx, ty, false);
        continue;
      }

      const roll = rng.next();
      const mineralThreshold = biome.mineralDensity * config.worldGen.mineralRichnessMultiplier;
      const floraThreshold = mineralThreshold + biome.foliageDensity * config.worldGen.floraDensityMultiplier;

      if (roll < mineralThreshold && mineralWeighted.length > 0) {
        placeObj(rng.weightedPick(mineralWeighted), tx, ty, false);
      } else if (roll < floraThreshold && floraWeighted.length > 0) {
        placeObj(rng.weightedPick(floraWeighted), tx, ty, false);
      }
    }
  }

  // Guarantee accessible starter resources near the spawn clearing in surf_0_0
  if (node.id === 'surf_0_0') {
    placeObj('berry_bush', cx - 3, cy + 4, false);
    placeObj('fiber_reeds', cx + 3, cy + 4, false);
    placeObj('birch_tree', cx + 4, cy + 3, false);
    placeObj('limestone_boulder', cx + 5, cy + 1, false);
    placeObj('coal_seam', cx + 6, cy + 2, false);
    placeObj('copper_vein', cx - 5, cy - 4, false);
  }

  // 7. Spawn Biome Creatures safely away from player spawn (>= 7 tiles away so opening seconds are safe!)
  const creatures: CreatureInstance[] = [];
  const creatureWeighted = biome.creatureWeights.map((c) => ({ item: c.creatureId, weight: c.weight }));
  const targetCreatures =
    node.id === 'surf_0_0'
      ? 2
      : node.depthLayerId === 'depth_0_surface'
        ? 4
        : node.depthLayerId === 'depth_1_caverns'
          ? 6
          : 7;

  let attempts = 0;
  let creatureUid = 1;
  while (creatures.length < targetCreatures && attempts < 140 && creatureWeighted.length > 0) {
    attempts++;
    const tx = rng.int(3, width - 4);
    const ty = rng.int(3, height - 4);
    const distFromSpawn = Math.hypot(tx - spawnPoint.tx, ty - spawnPoint.ty);
    if (distFromSpawn < 8.5) continue;
    if (occupied.has(key(tx, ty))) continue;
    if (!TILES[tiles[idx(tx, ty)]].walkable) continue;

    const cDefId = rng.weightedPick(creatureWeighted);
    const cDef = CREATURES[cDefId];
    const wx = (tx + 0.5) * tileSize;
    const wy = (ty + 0.5) * tileSize;

    creatures.push({
      uid: `${node.id}_cr_${creatureUid++}`,
      defId: cDefId,
      x: wx,
      y: wy,
      vx: 0,
      vy: 0,
      hp: cDef.maxHp,
      maxHp: cDef.maxHp,
      facingAngle: rng.range(0, Math.PI * 2),
      aiState: 'idle',
      stateTimer: rng.range(0.8, 2.2),
      cooldownTimer: 0,
      targetX: wx,
      targetY: wy,
      hitFlashTimer: 0,
      deathTimer: 0,
      patrolOriginX: wx,
      patrolOriginY: wy,
      hasAttackToken: false,
    });
  }

  // Ensure exact spawn tile is guaranteed walkable & clear
  const spawnKey = key(spawnPoint.tx, spawnPoint.ty);
  tiles[idx(spawnPoint.tx, spawnPoint.ty)] = biome.primaryTile;
  const blockingSpawn = objects.findIndex((o) => o.tx === spawnPoint.tx && o.ty === spawnPoint.ty);
  if (blockingSpawn >= 0) {
    objects.splice(blockingSpawn, 1);
    occupied.delete(spawnKey);
  }

  // Initialize container inventories (stock starter camp Supply Trunk in surf_0_0)
  const containers: RegionRuntimeState['containers'] = {};
  if (node.id === 'surf_0_0') {
    const starterChest = objects.find((o) => o.defId === 'storage_chest');
    if (starterChest) {
      const chestSlots: RegionRuntimeState['containers'][string] = new Array(16).fill(null);
      chestSlots[0] = { itemId: 'field_ration', count: 2 };
      chestSlots[1] = { itemId: 'torch_item', count: 4 };
      chestSlots[2] = { itemId: 'plant_fiber', count: 4 };
      containers[starterChest.uid] = chestSlots;
    }
  }

  return {
    regionId: node.id,
    regionSeed: node.regionSeed,
    width,
    height,
    tiles,
    objects,
    creatures,
    containers,
    spawnPoint,
    landmarksPlaced,
    modifiedByPlayer: false,
    lastVisitedAt: Date.now(),
  };
}
