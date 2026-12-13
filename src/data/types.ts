/**
 * Core Data-Driven Types for Stratawild
 * Strictly separates:
 *   1. Definitions (immutable content blueprints keyed by stable IDs)
 *   2. Configuration (tunable generation, gameplay, and rendering parameters)
 *   3. Runtime Instances (mutable world, region, entity, and save state)
 */

// ============================================================================
// 1. DEFINITIONS (Immutable Blueprints)
// ============================================================================

export type DepthLayerId = 'depth_0_surface' | 'depth_1_caverns' | 'depth_2_vault';

export type BiomeId =
  | 'meadow_valley'
  | 'pine_timberland'
  | 'highland_ridge'
  | 'limestone_karst'
  | 'fungal_grotto'
  | 'basalt_vault';

export type TileId =
  | 'meadow_grass'
  | 'timberland_moss'
  | 'highland_slate'
  | 'soft_dirt'
  | 'sandy_bank'
  | 'river_water'
  | 'cobble_path'
  | 'limestone_floor'
  | 'fungal_floor'
  | 'basalt_floor'
  | 'ruin_masonry'
  | 'timber_floor';

export type ObjectDefId =
  | 'pine_tree'
  | 'birch_tree'
  | 'berry_bush'
  | 'fiber_reeds'
  | 'glow_mushroom'
  | 'limestone_boulder'
  | 'hardstone_wall'
  | 'copper_vein'
  | 'iron_vein'
  | 'coal_seam'
  | 'basalt_monolith'
  | 'crystal_cluster'
  | 'ruin_wall'
  | 'timber_wall'
  | 'stone_wall'
  | 'campfire'
  | 'standing_torch'
  | 'workbench'
  | 'storage_chest'
  | 'waystone_shrine'
  | 'cavern_entrance'
  | 'cavern_exit_stairs'
  | 'vault_portal'
  | 'vault_exit_portal';

export type ItemId =
  | 'wood_log'
  | 'stone_chunk'
  | 'plant_fiber'
  | 'wild_berry'
  | 'coal_ore'
  | 'copper_ore'
  | 'iron_ore'
  | 'lumen_crystal'
  | 'glow_cap'
  | 'wood_pickaxe'
  | 'stone_pickaxe'
  | 'iron_pickaxe'
  | 'timber_axe'
  | 'stone_spear'
  | 'copper_blade'
  | 'iron_spear'
  | 'fiber_tunic'
  | 'copper_cuirass'
  | 'iron_mail'
  | 'lumen_charm'
  | 'torch_item'
  | 'campfire_kit'
  | 'timber_wall_kit'
  | 'stone_wall_kit'
  | 'timber_floor_kit'
  | 'workbench_kit'
  | 'storage_chest_kit'
  | 'field_ration';

export type ToolCategory =
  | 'hand'
  | 'pickaxe'
  | 'axe'
  | 'weapon'
  | 'armor'
  | 'charm'
  | 'placeable'
  | 'consumable'
  | 'material';

export type CreatureDefId = 'cave_skitterer' | 'spore_spitter' | 'stone_charger';

export type CreatureBehaviorPolicy = 'chaser' | 'ranged_kiter' | 'los_charger';

export type Direction = 'north' | 'south' | 'east' | 'west';

export type AttributeId = 'might' | 'agility' | 'endurance' | 'craftsmanship';

export type SkillId = 'mining' | 'forestry' | 'combat' | 'crafting' | 'survival';

export type PerkId =
  | 'prospector_eye'
  | 'lumberjack_cadence'
  | 'iron_skin'
  | 'keen_edge'
  | 'fleet_footed'
  | 'master_smith'
  | 'deep_delver'
  | 'second_wind';

export type StatusEffectId =
  | 'well_fed'
  | 'hearth_warmth'
  | 'hungry'
  | 'spore_poison'
  | 'cavern_chill';

export interface LootDrop {
  itemId: ItemId;
  min: number;
  max: number;
  chance?: number; // 0..1, defaults to 1
}

export interface TileBlendConfig {
  /** Overlap priority (0..1): higher surfaces organically tuck over lower ones at seams */
  priority: number;
  /** Organic contour noise amplitude in tile units (0.04 crafted planks .. 0.24 lush organic flora) */
  edgeNoise: number;
  /** Height-splat feather width (0.045 crisp wood/stone .. 0.15 soft moss/sand) */
  edgeSoftness: number;
  /** Corner rounding factor (0.0 crisp rectangle .. 1.0 fully rounded organic contour) */
  cornerRoundness: number;
}

export interface TileDef {
  id: TileId;
  name: string;
  walkable: boolean;
  speedMultiplier: number;
  excavatable: boolean;
  requiredToolTier: number;
  excavatesInto?: TileId;
  excavateDrop?: LootDrop;
  assetId: string;
  baseColor: string;
  accentColor: string;
  mapColor: string;
  blend: TileBlendConfig;
}

export interface ObjectColliderDef {
  shape: 'circle' | 'aabb';
  offsetX?: number; // tile-space offset from tile center (tx + 0.5)
  offsetY?: number; // tile-space offset from tile center (ty + 0.5)
  radius?: number; // tile-space radius when shape === 'circle'
  halfW?: number; // tile-space half-width when shape === 'aabb'
  halfH?: number; // tile-space half-height when shape === 'aabb'
}

export interface ObjectDef {
  id: ObjectDefId;
  name: string;
  category: 'flora' | 'geology' | 'structure' | 'landmark' | 'station';
  solid: boolean;
  collider?: ObjectColliderDef;
  destructible: boolean;
  maxHp: number;
  requiredToolTier: number;
  preferredTool?: 'pickaxe' | 'axe' | 'hand';
  drops: LootDrop[];
  lightRadius?: number; // in tiles
  lightColor?: string;
  healAura?: boolean;
  interactAction?:
    | 'descend_cavern'
    | 'ascend_surface'
    | 'enter_vault'
    | 'exit_vault'
    | 'waystone'
    | 'workbench'
    | 'campfire'
    | 'storage';
  assetId: string;
  scale: number;
  anchorY?: number; // 0..1 vertical base contact anchor (default 0.78; tall trees/landmarks ~0.90)
  mapColor: string;
  description: string;
}

export interface ItemDef {
  id: ItemId;
  name: string;
  category: ToolCategory;
  roleClue: string;
  maxStack: number;
  toolTier?: number; // 1=Wood, 2=Stone, 3=Iron
  harvestPower?: number;
  combatDamage?: number;
  equipSlot?: 'armor' | 'charm';
  armorBonus?: number;
  maxHpBonus?: number;
  maxStaminaBonus?: number;
  moveSpeedBonus?: number;
  attackSpeedBonus?: number;
  critChanceBonus?: number;
  placesObjectId?: ObjectDefId;
  placesTileId?: TileId;
  healHp?: number;
  healStamina?: number;
  hungerRestore?: number;
  cureStatuses?: StatusEffectId[];
  iconColor: string;
  accentColor: string;
}

export interface RecipeIngredient {
  itemId: ItemId;
  count: number;
}

export interface RecipeDef {
  id: string;
  outputItemId: ItemId;
  outputCount: number;
  ingredients: RecipeIngredient[];
  requiresWorkbench?: boolean;
  category: 'tools' | 'gear' | 'structures' | 'survival';
  description: string;
}

export interface DepthLayerDef {
  id: DepthLayerId;
  depthIndex: number;
  name: string;
  hasDayNightCycle: boolean;
  baseAmbientDarkness: number; // 0 = bright day, 0.72 = deep dark cavern
  ambientTint: string;
  defaultMusicMood: string;
  description: string;
}

export interface BiomeDef {
  id: BiomeId;
  name: string;
  depthLayerId: DepthLayerId;
  primaryTile: TileId;
  secondaryTile: TileId;
  waterTile?: TileId;
  wallObject: ObjectDefId;
  floraWeights: Array<{ objectId: ObjectDefId; weight: number }>;
  mineralWeights: Array<{ objectId: ObjectDefId; weight: number }>;
  creatureWeights: Array<{ creatureId: CreatureDefId; weight: number }>;
  foliageDensity: number;
  mineralDensity: number;
  wallDensity: number;
  mapTint: string;
  description: string;
}

export interface LandmarkDef {
  id: string;
  name: string;
  footprintWidth: number;
  footprintHeight: number;
  floorTile: TileId;
  centerObjectId: ObjectDefId;
  ringObjects?: Array<{ dx: number; dy: number; objectId: ObjectDefId }>;
  description: string;
}

export interface CreatureDef {
  id: CreatureDefId;
  name: string;
  behavior: CreatureBehaviorPolicy;
  maxHp: number;
  speed: number;
  contactDamage: number;
  defense: number;
  xpReward: number;
  aggroRadiusTiles: number;
  preferredRangeTiles: number;
  windupSeconds: number;
  attackCooldownSeconds: number;
  drops: LootDrop[];
  bodyColor: string;
  accentColor: string;
  sizePx: number;
  description: string;
}

export interface AssetDef {
  id: string;
  label: string;
  kind: 'image_tile' | 'image_art' | 'procedural_hires';
  path?: string;
  resolutionPx: number;
  artStyle: 'high_res_painterly';
}

// ============================================================================
// 2. CONFIGURATION (Tunable System Parameters)
// ============================================================================

export interface WorldGenConfig {
  regionWidth: number;
  regionHeight: number;
  tileSizePx: number;
  textureResolutionPx: number;
  surfaceRegionCount: number;
  cavernRegionCount: number;
  ruinClusterChance: number;
  mineralRichnessMultiplier: number;
  floraDensityMultiplier: number;
}

export interface GameplayConfig {
  playerMoveSpeed: number;
  playerSprintMultiplier: number;
  playerMaxHp: number;
  playerMaxStamina: number;
  staminaRegenPerSec: number;
  swingStaminaCost: number;
  swingCooldownSec: number;
  dayLengthSeconds: number;
  interactReachTiles: number;
  miningSpeedMultiplier: number;
  maxConcurrentEnemyAttackers: number;
  difficultyScale: number;
}

export interface AppConfig {
  worldGen: WorldGenConfig;
  gameplay: GameplayConfig;
}

// ============================================================================
// 3. RUNTIME INSTANCES & VERSIONED PERSISTENCE
// ============================================================================

export interface RegionLink {
  direction: Direction;
  targetRegionId: string;
}

export interface RegionTopologyNode {
  id: string;
  name: string;
  depthLayerId: DepthLayerId;
  biomeId: BiomeId;
  gridX: number;
  gridY: number;
  regionSeed: number;
  links: RegionLink[];
  verticalDownRegionId?: string;
  verticalUpRegionId?: string;
  isDungeonInstance?: boolean;
  discovered: boolean;
  generated: boolean;
}

export interface PlacedObjectInstance {
  uid: string;
  defId: ObjectDefId;
  tx: number;
  ty: number;
  hp: number;
  maxHp: number;
  playerPlaced?: boolean;
  variant: number; // deterministic 0..3 visual variation
}

export type CreatureAIState = 'idle' | 'patrol' | 'pursue' | 'windup' | 'attack' | 'recover' | 'dying';

export interface CreatureInstance {
  uid: string;
  defId: CreatureDefId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  facingAngle: number;
  aiState: CreatureAIState;
  stateTimer: number;
  cooldownTimer: number;
  targetX: number;
  targetY: number;
  hitFlashTimer: number;
  deathTimer: number;
  patrolOriginX: number;
  patrolOriginY: number;
  hasAttackToken: boolean;
}

export interface ProjectileInstance {
  uid: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: string;
  ttl: number;
  fromPlayer: boolean;
  appliesStatus?: StatusEffectId;
}

export interface RegionRuntimeState {
  regionId: string;
  regionSeed: number;
  width: number;
  height: number;
  tiles: TileId[]; // length = width * height
  objects: PlacedObjectInstance[];
  creatures: CreatureInstance[];
  containers: Record<string, Array<InventorySlot | null>>;
  spawnPoint: { tx: number; ty: number };
  landmarksPlaced: Array<{ landmarkId: string; tx: number; ty: number }>;
  modifiedByPlayer: boolean;
  lastVisitedAt: number;
}

export interface InventorySlot {
  itemId: ItemId;
  count: number;
}

export interface SkillProgress {
  level: number;
  xp: number;
}

export interface StatusEffectInstance {
  id: StatusEffectId;
  remainingSec: number; // -1 for aura/passive environmental statuses
  source?: string;
}

export interface PlayerEquipmentState {
  armor: InventorySlot | null;
  charm: InventorySlot | null;
}

export interface PlayerRpgState {
  level: number;
  xp: number;
  attributePoints: number;
  perkPoints: number;
  attributes: Record<AttributeId, number>;
  skills: Record<SkillId, SkillProgress>;
  unlockedPerks: PerkId[];
  hunger: number;
  maxHunger: number;
  statusEffects: StatusEffectInstance[];
  equipment: PlayerEquipmentState;
}

export interface PlayerRuntimeState {
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  activeHotbarIndex: number;
  inventory: Array<InventorySlot | null>; // 16 slots, first 8 are hotbar
  activeRegionId: string;
  respawnRegionId: string;
  respawnTile: { tx: number; ty: number };
  rpg: PlayerRpgState;
}

export interface RunStats {
  daysSurvived: number;
  regionsDiscovered: number;
  maxDepthReached: number;
  resourcesGathered: number;
  structuresBuilt: number;
  creaturesDefeated: number;
}

export interface WorldSaveData {
  schemaVersion: number;
  worldId: string;
  worldName: string;
  worldSeed: string;
  numericSeed: number;
  createdAt: number;
  updatedAt: number;
  dayCount: number;
  timeOfDay: number; // 0..1 (0.25 = dawn, 0.5 = noon, 0.78 = dusk, 0.0 = midnight)
  topology: Record<string, RegionTopologyNode>;
  player: PlayerRuntimeState;
  stats: RunStats;
  configSnapshot: AppConfig;
}

export interface DebugOverlayFlags {
  showGrid: boolean;
  showCollisions: boolean;
  showCoords: boolean;
  showHardness: boolean;
  showRegionBounds: boolean;
  simPaused: boolean;
  timeScale: number;
}

export interface EditorBrushState {
  enabled: boolean;
  mode: 'tile' | 'object' | 'erase' | 'creature';
  brushSize: 1 | 2 | 3;
  selectedTileId: TileId;
  selectedObjectId: ObjectDefId;
  selectedCreatureId: CreatureDefId;
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  registry: string;
  id: string;
  message: string;
}
