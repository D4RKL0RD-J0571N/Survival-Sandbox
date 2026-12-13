import { createDefaultConfig, SAVE_SCHEMA_VERSION } from '../data/config';
import { BIOMES, CREATURES, DEPTH_LAYERS, ITEMS, OBJECTS, TILES } from '../data/definitions';
import type {
  AppConfig,
  AttributeId,
  CreatureDefId,
  DebugOverlayFlags,
  Direction,
  EditorBrushState,
  InventorySlot,
  ItemId,
  PerkId,
  PlacedObjectInstance,
  PlayerRpgState,
  ProjectileInstance,
  RegionRuntimeState,
  RegionTopologyNode,
  RunStats,
  SkillId,
  TileId,
  WorldSaveData,
} from '../data/types';
import { EventBus } from './eventBus';
import { createRng } from './prng';
import {
  allocateAttributePoint,
  applyOrRefreshStatus,
  calculateIncomingPlayerDamage,
  calculatePlayerAttackDamage,
  computeDerivedStats,
  type DerivedPlayerStats,
  equipGearFromInventory,
  grantActorXp,
  grantSkillXp,
  PERK_DEFS,
  removeStatusEffect,
  SKILL_DEFS,
  STATUS_DEFS,
  tickSurvivalAndStatuses,
  unequipGearToInventory,
  unlockPerk,
  xpRequiredForLevel,
} from './rpg';
import {
  addItemToInventory,
  consumeFromSlot,
  consumeItemAtSlot,
  craftRecipe,
  createEmptyContainer,
  createInitialPlayer,
  equipInventorySlot,
  evaluateObjectHarvest,
  findFirstConsumableSlot,
  findObjectAtTile,
  getEquippedToolStats,
  HOTBAR_SIZE,
  isProjectileBlockedByWorld,
  isValidItemId,
  isValidObjectId,
  isValidTileId,
  quickTransferSlot,
  resolveCircleWorldCollision,
  stepCreaturesAI,
  swapInventorySlots,
} from './simulation';
import { exportOverridePack } from '../data/liveOverrides';
import { soundEngine } from './sound';
import {
  loadRegionState,
  saveContentOverrides,
  saveRegionState,
  saveWorldMetadata,
} from './storage';
import { createWorldTopology, expandWorldTopology, generateRegion } from './worldGen';
import { resolveCrosshairTarget, type CrosshairTarget } from './targeting';

export interface ParticlePool {
  capacity: number;
  count: number;
  x: Float32Array;
  y: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  life: Float32Array;
  maxLife: Float32Array;
  size: Float32Array;
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
}

export interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface NearbyPrompt {
  label: string;
  actionType: 'interact_object' | 'travel_border';
  object?: PlacedObjectInstance;
  direction?: Direction;
  targetRegionId?: string;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  dayCount: number;
  timeOfDay: number;
  regionId: string;
  regionName: string;
  biomeName: string;
  depthName: string;
  depthIndex: number;
  playerTileX: number;
  playerTileY: number;
  activeHotbarIndex: number;
  inventory: WorldSaveData['player']['inventory'];
  nearbyPrompt: NearbyPrompt | null;
  nearWorkbench: boolean;
  stats: RunStats;
  worldSeed: string;
  regionSeed: number;
  creatureCount: number;
  rpg: PlayerRpgState;
  xpToNext: number;
  armor: number;
  critChance: number;
  meleeDamage: number;
  moveSpeedMultiplier: number;
  attackSpeedMultiplier: number;
}

const PARTICLE_POOL_CAPACITY = 512;

export class GameSession {
  readonly bus = new EventBus();
  world: WorldSaveData;
  activeRegion: RegionRuntimeState;
  readonly regionCache = new Map<string, RegionRuntimeState>();
  projectiles: ProjectileInstance[] = [];
  callouts: FloatingCallout[] = [];
  readonly particles: ParticlePool;

  debug: DebugOverlayFlags = {
    showGrid: false,
    showCollisions: false,
    showCoords: false,
    showHardness: false,
    showRegionBounds: false,
    simPaused: false,
    timeScale: 1.0,
  };

  editor: EditorBrushState = {
    enabled: false,
    mode: 'tile',
    brushSize: 1,
    selectedTileId: 'cobble_path',
    selectedObjectId: 'standing_torch',
    selectedCreatureId: 'cave_skitterer',
  };

  private editorUndoStack: Array<{
    regionId: string;
    tiles: TileId[];
    objects: PlacedObjectInstance[];
    creatureCount: number;
  }> = [];
  private activeStrokeRecorded = false;
  unsavedEditsCount = 0;

  // Camera & Juice State
  cameraX = 0;
  cameraY = 0;
  cameraZoom = 0.88;
  trauma = 0;
  hitstopTimer = 0;
  playerWalkDist = 0;
  playerSwingTimer = 0;
  playerSwingAngle = 0;
  playerSwingDist = 52;
  playerHurtFlash = 0;
  playerInvulnTimer = 0;
  swingCooldown = 0;
  timeSec = 0;
  hoverWorldX = 0;
  hoverWorldY = 0;
  pointerActive = false;

  // Input State (unified, cleared on focus loss)
  readonly keysHeld = new Set<string>();
  pointerDown = false;
  autosaveIntervalSec = 12;
  private attackBufferTimer = 0;
  private pendingSwingX = 0;
  private pendingSwingY = 0;
  private outOfReachToastCooldown = 0;
  private autosaveTimer = 0;
  private regionDirty = false;
  private isGameOver = false;

  constructor(world: WorldSaveData, startRegion: RegionRuntimeState) {
    this.world = world;
    this.activeRegion = startRegion;
    this.regionCache.set(startRegion.regionId, startRegion);

    this.particles = {
      capacity: PARTICLE_POOL_CAPACITY,
      count: 0,
      x: new Float32Array(PARTICLE_POOL_CAPACITY),
      y: new Float32Array(PARTICLE_POOL_CAPACITY),
      vx: new Float32Array(PARTICLE_POOL_CAPACITY),
      vy: new Float32Array(PARTICLE_POOL_CAPACITY),
      life: new Float32Array(PARTICLE_POOL_CAPACITY),
      maxLife: new Float32Array(PARTICLE_POOL_CAPACITY),
      size: new Float32Array(PARTICLE_POOL_CAPACITY),
      r: new Float32Array(PARTICLE_POOL_CAPACITY),
      g: new Float32Array(PARTICLE_POOL_CAPACITY),
      b: new Float32Array(PARTICLE_POOL_CAPACITY),
    };

    this.syncDerivedStats(false);
    this.cameraX = this.world.player.x;
    this.cameraY = this.world.player.y;
  }

  getDerivedStats(): DerivedPlayerStats {
    const player = this.world.player;
    const activeSlot = player.inventory[player.activeHotbarIndex] ?? null;
    return computeDerivedStats(player.rpg, activeSlot, this.world.configSnapshot);
  }

  private syncDerivedStats(grantCapacityIncrease = false): DerivedPlayerStats {
    const player = this.world.player;
    const prevMaxHp = player.maxHp;
    const prevMaxSta = player.maxStamina;
    const derived = this.getDerivedStats();
    player.maxHp = derived.maxHp;
    player.maxStamina = derived.maxStamina;
    if (grantCapacityIncrease) {
      if (derived.maxHp > prevMaxHp) {
        player.hp += derived.maxHp - prevMaxHp;
      }
      if (derived.maxStamina > prevMaxSta) {
        player.stamina += derived.maxStamina - prevMaxSta;
      }
    }
    player.hp = Math.max(0, Math.min(player.maxHp, player.hp));
    player.stamina = Math.max(0, Math.min(player.maxStamina, player.stamina));
    return derived;
  }

  private awardProgress(
    baseActorXp: number,
    skillId?: SkillId,
    baseSkillXp = 0,
    calloutX?: number,
    calloutY?: number,
    isCraft = false
  ): void {
    const player = this.world.player;
    const derived = this.getDerivedStats();
    const mult = derived.xpMultiplier * (isCraft ? derived.craftXpMultiplier : 1);

    let levelsGained = 0;
    if (skillId && baseSkillXp > 0) {
      const skRes = grantSkillXp(player.rpg, skillId, Math.max(1, Math.round(baseSkillXp * mult)));
      levelsGained += skRes.actorLevelResult.levelsGained;
      if (skRes.levelsGained > 0) {
        const skName = SKILL_DEFS[skillId].name;
        this.bus.emit('skillLevelUp', { skillId, level: skRes.newSkillLevel });
        this.bus.emit('toast', {
          message: `${skName} Skill reached Rank ${skRes.newSkillLevel}!`,
          tone: 'success',
        });
      }
    }

    if (baseActorXp > 0) {
      const actRes = grantActorXp(player.rpg, Math.max(1, Math.round(baseActorXp * mult)));
      levelsGained += actRes.levelsGained;
    }

    if (levelsGained > 0) {
      this.syncDerivedStats(true);
      player.hp = player.maxHp;
      player.stamina = player.maxStamina;
      soundEngine.playCraft();
      const cx = calloutX ?? player.x;
      const cy = calloutY ?? player.y;
      this.spawnBurst(player.x, player.y, 24, 0.98, 0.84, 0.32);
      this.addCallout(cx, cy - 46, `LEVEL ${player.rpg.level}!`, '#fde047');
      this.bus.emit('levelUp', {
        level: player.rpg.level,
        attrPoints: player.rpg.attributePoints,
        perkPoints: player.rpg.perkPoints,
      });
      this.bus.emit('toast', {
        message: `Level ${player.rpg.level}! +${levelsGained * 2} Attribute & +${levelsGained} Perk pt — press [K]`,
        tone: 'success',
      });
    } else {
      this.syncDerivedStats(false);
    }

    this.bus.emit('rpgChanged', { reason: 'progress' });
  }

  static createNew(seedText: string, worldName = 'Frontier Expedition', customConfig?: AppConfig): GameSession {
    const config = customConfig ?? createDefaultConfig();
    const cleanSeed = seedText.trim() || `STRATA-${Math.floor(1000 + Math.random() * 9000)}`;
    const { numericSeed, startRegionId, topology } = createWorldTopology(cleanSeed, config);
    const startNode = topology[startRegionId];
    const startRegion = generateRegion(startNode, config);
    startNode.generated = true;
    startNode.discovered = true;

    const player = createInitialPlayer(startRegionId, startRegion.spawnPoint, config);
    const now = Date.now();
    const world: WorldSaveData = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      worldId: `world_${numericSeed}_${now}`,
      worldName,
      worldSeed: cleanSeed,
      numericSeed,
      createdAt: now,
      updatedAt: now,
      dayCount: 1,
      timeOfDay: 0.36, // bright warm morning light!
      topology,
      player,
      stats: {
        daysSurvived: 1,
        regionsDiscovered: 1,
        maxDepthReached: 0,
        resourcesGathered: 0,
        structuresBuilt: 0,
        creaturesDefeated: 0,
      },
      configSnapshot: config,
    };

    const session = new GameSession(world, startRegion);
    void session.saveNow(true);
    return session;
  }

  static async loadSaved(world: WorldSaveData): Promise<GameSession> {
    const activeId = world.player.activeRegionId;
    const node = world.topology[activeId] ?? Object.values(world.topology)[0];
    let region = await loadRegionState(world.worldId, node.id);
    if (!region) {
      region = generateRegion(node, world.configSnapshot);
      node.generated = true;
    }
    return new GameSession(world, region);
  }

  clearInputs(): void {
    this.keysHeld.clear();
    this.pointerDown = false;
    this.attackBufferTimer = 0;
  }

  getActiveNode(): RegionTopologyNode {
    return this.world.topology[this.activeRegion.regionId];
  }

  setHotbarIndex(index: number): void {
    const clamped = Math.max(0, Math.min(HOTBAR_SIZE - 1, index));
    this.world.player.activeHotbarIndex = clamped;
    this.syncDerivedStats(false);
    this.bus.emit('inventoryChanged', { reason: 'hotbar_select' });
  }

  swapSlots(fromIndex: number, toIndex: number): boolean {
    const res = swapInventorySlots(this.world.player.inventory, fromIndex, toIndex);
    if (!res.changed) return false;
    this.syncDerivedStats(false);
    soundEngine.playPlace();
    this.bus.emit('inventoryChanged', { reason: res.action });
    return true;
  }

  equipSlot(slotIndex: number): number {
    const player = this.world.player;
    const itemBefore = player.inventory[slotIndex];
    const res = equipInventorySlot(player.inventory, slotIndex, player.activeHotbarIndex);
    player.activeHotbarIndex = res.activeHotbarIndex;
    this.syncDerivedStats(false);
    if (res.moved && itemBefore) {
      const def = ITEMS[itemBefore.itemId];
      soundEngine.playPlace();
      this.bus.emit('toast', {
        message: `Equipped ${def.name} in Slot ${res.activeHotbarIndex + 1}`,
        tone: 'info',
      });
    }
    this.bus.emit('inventoryChanged', { reason: 'equip' });
    return res.activeHotbarIndex;
  }

  spendAttributePoint(attrId: AttributeId): boolean {
    const res = allocateAttributePoint(this.world.player.rpg, attrId);
    if (!res.ok) {
      if (res.reason) this.bus.emit('toast', { message: res.reason, tone: 'warn' });
      return false;
    }
    this.syncDerivedStats(true);
    soundEngine.playCraft();
    this.bus.emit('rpgChanged', { reason: 'attribute' });
    this.regionDirty = true;
    return true;
  }

  spendPerkPoint(perkId: PerkId): boolean {
    const res = unlockPerk(this.world.player.rpg, perkId);
    if (!res.ok) {
      if (res.reason) this.bus.emit('toast', { message: res.reason, tone: 'warn' });
      return false;
    }
    this.syncDerivedStats(true);
    soundEngine.playCraft();
    this.bus.emit('toast', {
      message: `Unlocked Perk: ${PERK_DEFS[perkId].name}`,
      tone: 'success',
    });
    this.bus.emit('rpgChanged', { reason: 'perk' });
    this.regionDirty = true;
    return true;
  }

  equipArmorOrCharm(slotIndex: number): boolean {
    const player = this.world.player;
    const res = equipGearFromInventory(player.inventory, player.rpg, slotIndex);
    if (!res.ok || !res.equippedItemId) {
      if (res.reason) this.bus.emit('toast', { message: res.reason, tone: 'warn' });
      return false;
    }
    this.syncDerivedStats(false);
    soundEngine.playPlace();
    this.bus.emit('toast', {
      message: `Equipped ${ITEMS[res.equippedItemId].name} (${res.slotType === 'armor' ? 'Armor' : 'Charm'})`,
      tone: 'info',
    });
    this.bus.emit('inventoryChanged', { reason: 'equip_gear' });
    this.bus.emit('rpgChanged', { reason: 'equip_gear' });
    this.regionDirty = true;
    return true;
  }

  unequipArmorOrCharm(slotType: 'armor' | 'charm'): boolean {
    const player = this.world.player;
    const res = unequipGearToInventory(player.inventory, player.rpg, slotType);
    if (!res.ok || !res.unequippedItemId) {
      if (res.reason) this.bus.emit('toast', { message: res.reason, tone: 'warn' });
      return false;
    }
    this.syncDerivedStats(false);
    soundEngine.playPlace();
    this.bus.emit('toast', {
      message: `Unequipped ${ITEMS[res.unequippedItemId].name}`,
      tone: 'info',
    });
    this.bus.emit('inventoryChanged', { reason: 'unequip_gear' });
    this.bus.emit('rpgChanged', { reason: 'unequip_gear' });
    this.regionDirty = true;
    return true;
  }

  getContainerSlots(containerId: string): Array<InventorySlot | null> {
    if (!this.activeRegion.containers[containerId]) {
      this.activeRegion.containers[containerId] = createEmptyContainer();
    }
    return this.activeRegion.containers[containerId];
  }

  transferContainerSlot(containerId: string, source: 'player' | 'chest', slotIdx: number): boolean {
    const chest = this.getContainerSlots(containerId);
    const playerInv = this.world.player.inventory;
    const res =
      source === 'player'
        ? quickTransferSlot(playerInv, slotIdx, chest)
        : quickTransferSlot(chest, slotIdx, playerInv);
    if (res.moved <= 0) {
      if (res.itemId) {
        this.bus.emit('toast', {
          message: source === 'player' ? 'Supply Trunk is full.' : 'Explorer Satchel is full.',
          tone: 'warn',
        });
      }
      return false;
    }
    this.activeRegion.modifiedByPlayer = true;
    this.regionDirty = true;
    soundEngine.playPlace();
    this.syncDerivedStats(false);
    this.bus.emit('inventoryChanged', { reason: 'container_transfer' });
    return true;
  }

  swapContainerSlot(containerId: string, fromIdx: number, toIdx: number): boolean {
    const chest = this.getContainerSlots(containerId);
    const res = swapInventorySlots(chest, fromIdx, toIdx);
    if (!res.changed) return false;
    this.activeRegion.modifiedByPlayer = true;
    this.regionDirty = true;
    soundEngine.playPlace();
    this.bus.emit('inventoryChanged', { reason: 'container_swap' });
    return true;
  }

  consumeSlot(slotIndex: number): boolean {
    if (this.isGameOver) return false;
    const player = this.world.player;
    const derived = this.getDerivedStats();
    const res = consumeItemAtSlot(player, slotIndex, derived.healingEffectiveness);
    if (!res.consumed) {
      if (res.reason === 'full') {
        this.bus.emit('toast', {
          message: 'Vitality, Stamina & Hunger are already full.',
          tone: 'info',
        });
      }
      return false;
    }

    const def = res.itemId ? ITEMS[res.itemId] : null;
    const parts: string[] = [];
    if (res.hpRestored > 0) parts.push(`+${res.hpRestored} HP`);
    if (res.staminaRestored > 0) parts.push(`+${res.staminaRestored} STA`);
    if (res.hungerRestored > 0) parts.push(`+${res.hungerRestored} Hunger`);
    if (res.curedStatuses.length > 0) {
      parts.push(
        ...res.curedStatuses.map((id) => `Cured ${STATUS_DEFS[id]?.name ?? id}`)
      );
    }
    const summary = parts.length > 0 ? parts.join(' · ') : 'Nourished';

    soundEngine.playCraft();
    this.spawnBurst(player.x, player.y, 12, 0.42, 0.92, 0.54);
    this.addCallout(player.x, player.y - 36, summary, '#86efac');
    this.bus.emit('toast', {
      message: `${def ? def.name : 'Consumable'} · ${summary}`,
      tone: 'success',
    });
    this.awardProgress(5, 'survival', 6, player.x, player.y - 16);
    this.bus.emit('inventoryChanged', { reason: 'consume' });
    return true;
  }

  quickConsume(): boolean {
    if (this.isGameOver) return false;
    const player = this.world.player;
    const activeSlot = player.inventory[player.activeHotbarIndex];
    if (activeSlot && ITEMS[activeSlot.itemId]?.category === 'consumable') {
      return this.consumeSlot(player.activeHotbarIndex);
    }
    const firstIdx = findFirstConsumableSlot(player.inventory);
    if (firstIdx < 0) {
      this.bus.emit('toast', { message: 'No consumables in satchel.', tone: 'warn' });
      return false;
    }
    return this.consumeSlot(firstIdx);
  }

  /**
   * Single source of truth for what the player's crosshair is currently aiming at.
   * Shared by both the 2D gameplay reticle and primary-action execution.
   */
  getCrosshairTarget(worldX = this.hoverWorldX, worldY = this.hoverWorldY): CrosshairTarget {
    const player = this.world.player;
    const activeSlot = player.inventory[player.activeHotbarIndex] ?? null;
    return resolveCrosshairTarget(
      this.activeRegion,
      player.x,
      player.y,
      worldX,
      worldY,
      activeSlot,
      this.world.configSnapshot
    );
  }

  triggerPrimaryAction(worldX: number, worldY: number): void {
    if (this.isGameOver) return;
    if (this.editor.enabled) {
      this.applyEditorBrushAt(worldX, worldY);
      return;
    }

    const player = this.world.player;
    const activeSlot = player.inventory[player.activeHotbarIndex];

    // Consumable eat on click (never fall through to swinging bare hands)
    if (activeSlot && ITEMS[activeSlot.itemId].category === 'consumable') {
      this.consumeSlot(player.activeHotbarIndex);
      return;
    }

    // Placeable structure or floor
    if (activeSlot && ITEMS[activeSlot.itemId].category === 'placeable') {
      const placed = this.tryPlaceFromSlot(activeSlot.itemId, worldX, worldY);
      if (placed) return;
    }

    // Buffer a tool swing / combat strike locked to the exact click coordinate
    this.hoverWorldX = worldX;
    this.hoverWorldY = worldY;
    this.pendingSwingX = worldX;
    this.pendingSwingY = worldY;
    this.attackBufferTimer = 0.14;
  }

  private tryPlaceFromSlot(itemId: ItemId, worldX: number, worldY: number): boolean {
    const def = ITEMS[itemId];
    const ts = this.world.configSnapshot.worldGen.tileSizePx;
    const player = this.world.player;
    const target = this.getCrosshairTarget(worldX, worldY);
    const tx = target.tx;
    const ty = target.ty;

    if (!target.inReach) {
      this.bus.emit('toast', { message: 'Move closer to build on that tile.', tone: 'warn' });
      return true;
    }
    if (tx < 0 || ty < 0 || tx >= this.activeRegion.width || ty >= this.activeRegion.height) {
      return false;
    }

    if (def.placesTileId) {
      const idx = ty * this.activeRegion.width + tx;
      const currentTile = this.activeRegion.tiles[idx];
      if (!TILES[currentTile].walkable || currentTile === def.placesTileId) return false;
      this.activeRegion.tiles[idx] = def.placesTileId;
      this.activeRegion.modifiedByPlayer = true;
      this.regionDirty = true;
      consumeFromSlot(player.inventory, player.activeHotbarIndex, 1);
      this.world.stats.structuresBuilt++;
      soundEngine.playPlace();
      this.spawnBurst((tx + 0.5) * ts, (ty + 0.5) * ts, 10, 0.82, 0.62, 0.36);
      this.bus.emit('inventoryChanged', { reason: 'build_tile' });
      return true;
    }

    if (def.placesObjectId) {
      const ptx = Math.floor(player.x / ts);
      const pty = Math.floor(player.y / ts);
      if (tx === ptx && ty === pty && OBJECTS[def.placesObjectId].solid) {
        this.bus.emit('toast', { message: 'Cannot build a solid wall on your own tile.', tone: 'warn' });
        return true;
      }
      if (!TILES[this.activeRegion.tiles[ty * this.activeRegion.width + tx]].walkable) {
        this.bus.emit('toast', { message: 'Cannot place structures on water.', tone: 'warn' });
        return true;
      }
      if (findObjectAtTile(this.activeRegion, tx, ty)) {
        this.bus.emit('toast', { message: 'That tile is already occupied.', tone: 'warn' });
        return true;
      }
      const objDef = OBJECTS[def.placesObjectId];
      this.activeRegion.objects.push({
        uid: `built_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
        defId: def.placesObjectId,
        tx,
        ty,
        hp: objDef.maxHp,
        maxHp: objDef.maxHp,
        playerPlaced: true,
        variant: (tx + ty) & 3,
      });
      this.activeRegion.modifiedByPlayer = true;
      this.regionDirty = true;
      consumeFromSlot(player.inventory, player.activeHotbarIndex, 1);
      this.world.stats.structuresBuilt++;
      soundEngine.playPlace();
      this.spawnBurst((tx + 0.5) * ts, (ty + 0.5) * ts, 12, 0.95, 0.78, 0.42);
      this.addCallout((tx + 0.5) * ts, ty * ts, `Built ${objDef.name}`, '#fde68a');
      this.bus.emit('inventoryChanged', { reason: 'build_object' });
      return true;
    }

    return false;
  }

  private performSwing(targetWorldX: number, targetWorldY: number): void {
    const player = this.world.player;
    const cfg = this.world.configSnapshot;
    const ts = cfg.worldGen.tileSizePx;
    const derived = this.getDerivedStats();

    if (player.stamina < derived.swingStaminaCost * 0.5) return;

    const activeSlot = player.inventory[player.activeHotbarIndex] ?? null;
    const target = resolveCrosshairTarget(
      this.activeRegion,
      player.x,
      player.y,
      targetWorldX,
      targetWorldY,
      activeSlot,
      cfg
    );

    const dx = targetWorldX - player.x;
    const dy = targetWorldY - player.y;
    const aimDist = Math.hypot(dx, dy);
    const angle =
      aimDist > 6 ? Math.atan2(dy, dx) : Math.atan2(player.facingY, player.facingX);
    player.facingX = Math.cos(angle);
    player.facingY = Math.sin(angle);

    const reachPx = cfg.gameplay.interactReachTiles * ts;
    this.playerSwingAngle = angle;
    this.playerSwingDist = Math.max(
      36,
      Math.min(
        reachPx * 0.62,
        Math.hypot(target.hitX - player.x, target.hitY - player.y) * 0.65 || 52
      )
    );
    this.playerSwingTimer = 0.24 / Math.min(1.5, derived.attackSpeedMultiplier);
    this.swingCooldown = cfg.gameplay.swingCooldownSec / derived.attackSpeedMultiplier;
    player.stamina = Math.max(0, player.stamina - derived.swingStaminaCost);
    soundEngine.playSwing();

    const toolStats = getEquippedToolStats(activeSlot);
    const atkRng = createRng(
      Math.floor(this.timeSec * 10000) ^ this.activeRegion.regionSeed ^ Math.floor(targetWorldX)
    );

    // 1. Creature combat strike: always hit the exact aimed creature first, plus tight melee cleave
    const struckCreatures = new Set<string>();
    const strikeCreature = (c: RegionRuntimeState['creatures'][number]) => {
      if (struckCreatures.has(c.uid) || c.aiState === 'dying') return;
      struckCreatures.add(c.uid);
      const cdx = c.x - player.x;
      const cdy = c.y - player.y;
      const dist = Math.hypot(cdx, cdy);
      const cDef = CREATURES[c.defId];
      const atk = calculatePlayerAttackDamage(
        toolStats.combatDamage,
        derived,
        cDef.defense ?? 0,
        atkRng.next()
      );
      c.hp -= atk.damage;
      c.hitFlashTimer = 0.09;
      const nx = cdx / (dist || 1);
      const ny = cdy / (dist || 1);
      c.vx = nx * 240;
      c.vy = ny * 240;
      this.hitstopTimer = atk.isCrit ? 0.065 : 0.045;
      this.trauma = Math.min(1, this.trauma + (atk.isCrit ? 0.42 : 0.28));
      this.spawnBurst(c.x, c.y, atk.isCrit ? 22 : 16, 0.96, atk.isCrit ? 0.78 : 0.58, 0.32);
      this.addCallout(
        c.x,
        c.y - 34,
        `-${atk.damage}${atk.isCrit ? ' CRIT!' : ''}`,
        atk.isCrit ? '#fde047' : '#fca5a5'
      );
      soundEngine.playHitStone(true);
      this.awardProgress(0, 'combat', 5, c.x, c.y);

      if (c.hp <= 0) {
        c.aiState = 'dying';
        c.deathTimer = 0.36;
        c.hasAttackToken = false;
        this.world.stats.creaturesDefeated++;
        this.hitstopTimer = 0.065;
        this.trauma = Math.min(1, this.trauma + 0.42);
        soundEngine.playBreak();
        this.grantLoot(cDef.drops, c.x, c.y);
        if (player.rpg.unlockedPerks.includes('second_wind')) {
          player.hp = Math.min(player.maxHp, player.hp + 12);
          player.stamina = Math.min(player.maxStamina, player.stamina + 18);
          this.addCallout(player.x, player.y - 42, '+12 HP · Second Wind', '#86efac');
        }
        this.awardProgress(cDef.xpReward ?? 20, 'combat', 18, c.x, c.y);
      }
    };

    if (target.kind === 'creature' && target.inReach && target.creature) {
      strikeCreature(target.creature);
    }

    // Tight forward melee arc check for creatures right along the swing angle
    for (const c of this.activeRegion.creatures) {
      if (c.aiState === 'dying' || struckCreatures.has(c.uid)) continue;
      const cdx = c.x - player.x;
      const cdy = c.y - player.y;
      const dist = Math.hypot(cdx, cdy);
      if (dist > reachPx + 20) continue;
      const cAngle = Math.atan2(cdy, cdx);
      const deltaAngle = Math.abs(Math.atan2(Math.sin(cAngle - angle), Math.cos(cAngle - angle)));
      if (deltaAngle < 0.72 || dist < ts * 0.65) {
        strikeCreature(c);
      }
    }
    if (struckCreatures.size > 0) return;

    // 2. Exact aimed world object (supports tall trees, boulders, ore veins, walls, shrubs)
    if (target.kind === 'object' && target.object) {
      if (!target.inReach) {
        if (this.outOfReachToastCooldown <= 0) {
          this.outOfReachToastCooldown = 0.9;
          this.addCallout(target.hitX, target.hitY - 18, 'Out of reach', '#cbd5e1');
        }
        return;
      }

      const targetObj = target.object;
      const objDef = OBJECTS[targetObj.defId];
      const skillMult =
        cfg.gameplay.miningSpeedMultiplier *
        (objDef.preferredTool === 'pickaxe'
          ? derived.miningSkillMultiplier
          : objDef.category === 'flora' || objDef.preferredTool === 'axe'
            ? derived.forestrySkillMultiplier
            : 1);
      const check = evaluateObjectHarvest(
        targetObj,
        activeSlot,
        skillMult,
        derived.harvestPowerBonus
      );
      const ox = target.hitX;
      const oy = target.hitY;

      if (!check.allowed) {
        soundEngine.playTierBlocked();
        this.trauma = Math.min(1, this.trauma + 0.14);
        this.spawnBurst(ox, oy, 8, 0.85, 0.88, 0.95);
        const msg =
          check.requiredTierLabel === 'Indestructible Landmark'
            ? `${objDef.name} cannot be broken.`
            : `Requires ${check.requiredTierLabel}!`;
        this.addCallout(ox, oy - 36, msg, '#fbbf24');
        this.bus.emit('toast', { message: `${objDef.name}: ${msg}`, tone: 'warn' });
        return;
      }

      if (targetObj.defId === 'storage_chest') {
        const stored = this.activeRegion.containers[targetObj.uid];
        if (stored && stored.some((s) => s !== null)) {
          this.bus.emit('toast', {
            message: 'Empty Supply Trunk before dismantling it.',
            tone: 'warn',
          });
          return;
        }
      }

      targetObj.hp -= check.damage;
      this.activeRegion.modifiedByPlayer = true;
      this.regionDirty = true;
      this.trauma = Math.min(1, this.trauma + 0.16);
      this.hitstopTimer = 0.03;

      if (objDef.category === 'flora') {
        soundEngine.playHitWood();
        this.spawnBurst(ox, oy, 10, 0.55, 0.78, 0.36);
      } else {
        soundEngine.playHitStone(objDef.requiredToolTier >= 2);
        this.spawnBurst(ox, oy, 12, 0.72, 0.76, 0.82);
      }

      if (targetObj.hp <= 0) {
        const removeIdx = this.activeRegion.objects.indexOf(targetObj);
        if (removeIdx >= 0) this.activeRegion.objects.splice(removeIdx, 1);
        if (targetObj.defId === 'storage_chest') {
          delete this.activeRegion.containers[targetObj.uid];
        }
        this.hitstopTimer = 0.05;
        this.trauma = Math.min(1, this.trauma + 0.32);
        soundEngine.playBreak();
        this.spawnBurst(ox, oy, 22, 0.92, 0.82, 0.52);
        this.grantLoot(objDef.drops, ox, oy);

        // Bonus yield proc from Craftsmanship + Mining / Forestry mastery
        if (objDef.drops.length > 0) {
          const bonusChance =
            objDef.category === 'geology'
              ? derived.oreBonusChance
              : objDef.category === 'flora'
                ? derived.woodBonusChance
                : 0;
          if (bonusChance > 0 && atkRng.next() < bonusChance) {
            const primaryDrop = objDef.drops[0].itemId;
            const bonusAdded = addItemToInventory(player.inventory, primaryDrop, 1);
            if (bonusAdded > 0) {
              this.world.stats.resourcesGathered += bonusAdded;
              this.addCallout(ox, oy - 54, `+1 Bonus ${ITEMS[primaryDrop].name}!`, '#fde68a');
              this.bus.emit('inventoryChanged', { reason: 'bonus_loot' });
            }
          }
        }

        if (objDef.category === 'geology') {
          const baseXp = objDef.requiredToolTier >= 3 ? 22 : objDef.requiredToolTier >= 2 ? 15 : 10;
          this.awardProgress(baseXp, 'mining', baseXp + 2, ox, oy);
        } else if (objDef.category === 'flora') {
          this.awardProgress(10, 'forestry', 11, ox, oy);
        }
      }
      return;
    }

    // 3. Exact aimed ground excavation (digs the EXACT tile under the crosshair when in reach)
    if (target.kind === 'excavate_tile' && target.inReach) {
      const idx = target.ty * this.activeRegion.width + target.tx;
      const tileDef = TILES[this.activeRegion.tiles[idx]];
      if (tileDef.excavatable && tileDef.excavatesInto) {
        if (toolStats.toolTier < tileDef.requiredToolTier) {
          soundEngine.playTierBlocked();
          this.addCallout(
            target.hitX,
            target.hitY - 22,
            `Requires Tier ${tileDef.requiredToolTier} Tool`,
            '#fbbf24'
          );
          return;
        }
        this.activeRegion.tiles[idx] = tileDef.excavatesInto;
        this.activeRegion.modifiedByPlayer = true;
        this.regionDirty = true;
        soundEngine.playHitWood();
        this.spawnBurst(target.hitX, target.hitY, 8, 0.58, 0.44, 0.32);
        if (tileDef.excavateDrop) {
          this.grantLoot([tileDef.excavateDrop], target.hitX, target.hitY);
        }
        this.awardProgress(6, 'mining', 6, target.hitX, target.hitY);
      }
    }
  }

  private grantLoot(
    drops: Array<{ itemId: ItemId; min: number; max: number; chance?: number }>,
    x: number,
    y: number
  ): void {
    let offset = 0;
    for (const drop of drops) {
      if (drop.chance !== undefined && Math.random() > drop.chance) continue;
      const count = drop.min + Math.floor(Math.random() * (drop.max - drop.min + 1));
      if (count <= 0) continue;
      const added = addItemToInventory(this.world.player.inventory, drop.itemId, count);
      if (added > 0) {
        this.world.stats.resourcesGathered += added;
        this.addCallout(x, y - 28 - offset * 24, `+${added} ${ITEMS[drop.itemId].name}`, '#d9f99d');
        offset++;
      }
    }
    if (offset > 0) {
      this.bus.emit('inventoryChanged', { reason: 'loot' });
    }
  }

  getNearbyPrompt(): NearbyPrompt | null {
    const player = this.world.player;
    const ts = this.world.configSnapshot.worldGen.tileSizePx;
    const ptx = player.x / ts;
    const pty = player.y / ts;

    // 1. Check nearby interactable landmarks / stations
    let closestObj: PlacedObjectInstance | null = null;
    let closestDist = 2.1;
    for (const o of this.activeRegion.objects) {
      const def = OBJECTS[o.defId];
      if (!def.interactAction) continue;
      const d = Math.hypot(o.tx + 0.5 - ptx, o.ty + 0.5 - pty);
      if (d < closestDist) {
        closestDist = d;
        closestObj = o;
      }
    }

    if (closestObj) {
      const def = OBJECTS[closestObj.defId];
      const node = this.getActiveNode();
      if (def.interactAction === 'descend_cavern' && node.verticalDownRegionId) {
        const target = this.world.topology[node.verticalDownRegionId];
        return {
          label: `[E] Descend into ${target?.name ?? 'Upper Caverns'}`,
          actionType: 'interact_object',
          object: closestObj,
        };
      }
      if (def.interactAction === 'ascend_surface' && node.verticalUpRegionId) {
        const target = this.world.topology[node.verticalUpRegionId];
        return {
          label: `[E] Ascend to ${target?.name ?? 'Surface'}`,
          actionType: 'interact_object',
          object: closestObj,
        };
      }
      if (def.interactAction === 'enter_vault' && node.verticalDownRegionId) {
        const target = this.world.topology[node.verticalDownRegionId];
        return {
          label: `[E] Enter Dungeon: ${target?.name ?? 'Basalt Vault'}`,
          actionType: 'interact_object',
          object: closestObj,
        };
      }
      if (def.interactAction === 'exit_vault' && node.verticalUpRegionId) {
        const target = this.world.topology[node.verticalUpRegionId];
        return {
          label: `[E] Return to ${target?.name ?? 'Upper Caverns'}`,
          actionType: 'interact_object',
          object: closestObj,
        };
      }
      if (def.interactAction === 'waystone') {
        return {
          label: '[E] Attune Waystone & World Map',
          actionType: 'interact_object',
          object: closestObj,
        };
      }
      if (def.interactAction === 'workbench') {
        return {
          label: '[E] Open Workbench Crafting',
          actionType: 'interact_object',
          object: closestObj,
        };
      }
      if (def.interactAction === 'campfire') {
        return {
          label: '[E] Rest by Campfire (+HP · Warmth)',
          actionType: 'interact_object',
          object: closestObj,
        };
      }
      if (def.interactAction === 'storage') {
        return {
          label: '[E] Open Supply Trunk',
          actionType: 'interact_object',
          object: closestObj,
        };
      }
    }

    // 2. Check linked region borders
    const node = this.getActiveNode();
    for (const link of node.links) {
      const target = this.world.topology[link.targetRegionId];
      if (!target) continue;
      if (link.direction === 'north' && pty < 1.8) {
        return {
          label: `[E] Travel North -> ${target.name}`,
          actionType: 'travel_border',
          direction: 'north',
          targetRegionId: target.id,
        };
      }
      if (link.direction === 'south' && pty > this.activeRegion.height - 1.8) {
        return {
          label: `[E] Travel South -> ${target.name}`,
          actionType: 'travel_border',
          direction: 'south',
          targetRegionId: target.id,
        };
      }
      if (link.direction === 'west' && ptx < 1.8) {
        return {
          label: `[E] Travel West -> ${target.name}`,
          actionType: 'travel_border',
          direction: 'west',
          targetRegionId: target.id,
        };
      }
      if (link.direction === 'east' && ptx > this.activeRegion.width - 1.8) {
        return {
          label: `[E] Travel East -> ${target.name}`,
          actionType: 'travel_border',
          direction: 'east',
          targetRegionId: target.id,
        };
      }
    }

    return null;
  }

  isNearWorkbench(): boolean {
    const ts = this.world.configSnapshot.worldGen.tileSizePx;
    const ptx = this.world.player.x / ts;
    const pty = this.world.player.y / ts;
    return this.activeRegion.objects.some(
      (o) => o.defId === 'workbench' && Math.hypot(o.tx + 0.5 - ptx, o.ty + 0.5 - pty) < 3.0
    );
  }

  async interact(): Promise<void> {
    const prompt = this.getNearbyPrompt();
    if (!prompt) return;

    if (prompt.actionType === 'travel_border' && prompt.targetRegionId && prompt.direction) {
      await this.transitionToRegion(prompt.targetRegionId, prompt.direction);
      return;
    }

    if (prompt.actionType === 'interact_object' && prompt.object) {
      const def = OBJECTS[prompt.object.defId];
      const node = this.getActiveNode();

      if (def.interactAction === 'descend_cavern' && node.verticalDownRegionId) {
        await this.transitionToRegion(node.verticalDownRegionId, 'vertical');
      } else if (def.interactAction === 'ascend_surface' && node.verticalUpRegionId) {
        await this.transitionToRegion(node.verticalUpRegionId, 'vertical');
      } else if (def.interactAction === 'enter_vault' && node.verticalDownRegionId) {
        await this.transitionToRegion(node.verticalDownRegionId, 'vertical');
      } else if (def.interactAction === 'exit_vault' && node.verticalUpRegionId) {
        await this.transitionToRegion(node.verticalUpRegionId, 'vertical');
      } else if (def.interactAction === 'waystone') {
        const player = this.world.player;
        player.hp = player.maxHp;
        player.stamina = player.maxStamina;
        removeStatusEffect(player.rpg, 'spore_poison');
        removeStatusEffect(player.rpg, 'cavern_chill');
        player.respawnRegionId = this.activeRegion.regionId;
        player.respawnTile = { tx: prompt.object.tx, ty: prompt.object.ty + 2 };
        soundEngine.playCraft();
        this.spawnBurst(player.x, player.y, 18, 0.98, 0.85, 0.45);
        this.bus.emit('toast', {
          message: `Attuned to ${node.name} Waystone. Vitals & statuses restored.`,
          tone: 'success',
        });
        this.bus.emit('rpgChanged', { reason: 'waystone_rest' });
        this.bus.emit('openWorldMap', {});
        void this.saveNow(true);
      } else if (def.interactAction === 'workbench') {
        this.bus.emit('openCrafting', { nearWorkbench: true });
      } else if (def.interactAction === 'storage') {
        const cid = prompt.object.uid;
        if (!this.activeRegion.containers[cid]) {
          this.activeRegion.containers[cid] = createEmptyContainer();
        }
        this.bus.emit('openStorage', { containerId: cid, title: def.name });
      } else if (def.interactAction === 'campfire') {
        const player = this.world.player;
        const derived = this.getDerivedStats();
        const healAmt = Math.round(30 * derived.healingEffectiveness);
        player.hp = Math.min(player.maxHp, player.hp + healAmt);
        player.stamina = player.maxStamina;
        const cured = removeStatusEffect(player.rpg, 'spore_poison');
        applyOrRefreshStatus(player.rpg, 'hearth_warmth', 12, 'Campfire');
        soundEngine.playCraft();
        this.spawnBurst(player.x, player.y, 14, 1.0, 0.7, 0.3);
        this.addCallout(player.x, player.y - 36, `+${healAmt} HP`, '#fde68a');
        this.bus.emit('toast', {
          message: `Warmed by the campfire (+${healAmt} HP${cured ? ' · Toxin Cleansed' : ''}).`,
          tone: 'success',
        });
        this.awardProgress(4, 'survival', 5, player.x, player.y);
      }
    }
  }

  async transitionToRegion(
    targetRegionId: string,
    entryFrom: Direction | 'vertical' | 'waystone'
  ): Promise<void> {
    const targetNode = this.world.topology[targetRegionId];
    if (!targetNode) return;

    // Persist current region first
    await saveRegionState(this.world.worldId, this.activeRegion);
    this.regionCache.set(this.activeRegion.regionId, this.activeRegion);

    // Load or deterministically generate target region on demand
    let nextRegion = this.regionCache.get(targetRegionId);
    if (!nextRegion) {
      nextRegion = (await loadRegionState(this.world.worldId, targetRegionId)) ?? undefined;
    }
    if (!nextRegion) {
      nextRegion = generateRegion(targetNode, this.world.configSnapshot);
      targetNode.generated = true;
      await saveRegionState(this.world.worldId, nextRegion);
    }

    let newlyDiscovered = false;
    if (!targetNode.discovered) {
      targetNode.discovered = true;
      newlyDiscovered = true;
      this.world.stats.regionsDiscovered = Object.values(this.world.topology).filter(
        (n) => n.discovered
      ).length;
    }
    const depthDef = DEPTH_LAYERS[targetNode.depthLayerId];
    this.world.stats.maxDepthReached = Math.max(
      this.world.stats.maxDepthReached,
      depthDef.depthIndex
    );

    this.activeRegion = nextRegion;
    this.regionCache.set(targetRegionId, nextRegion);
    this.projectiles = [];
    this.world.player.activeRegionId = targetRegionId;

    // Position player cleanly at entrance gate or landmark clearing
    const ts = this.world.configSnapshot.worldGen.tileSizePx;
    let spawnTx = nextRegion.spawnPoint.tx;
    let spawnTy = nextRegion.spawnPoint.ty;

    if (entryFrom === 'east') {
      spawnTx = 2;
      spawnTy = Math.floor(nextRegion.height / 2);
    } else if (entryFrom === 'west') {
      spawnTx = nextRegion.width - 3;
      spawnTy = Math.floor(nextRegion.height / 2);
    } else if (entryFrom === 'north') {
      spawnTx = Math.floor(nextRegion.width / 2);
      spawnTy = nextRegion.height - 3;
    } else if (entryFrom === 'south') {
      spawnTx = Math.floor(nextRegion.width / 2);
      spawnTy = 2;
    }

    this.world.player.x = (spawnTx + 0.5) * ts;
    this.world.player.y = (spawnTy + 0.5) * ts;
    this.cameraX = this.world.player.x;
    this.cameraY = this.world.player.y;

    soundEngine.playCraft();
    if (newlyDiscovered) {
      this.awardProgress(25, 'survival', 20, this.world.player.x, this.world.player.y);
    }
    this.bus.emit('regionEntered', {
      regionId: targetNode.id,
      regionName: targetNode.name,
      depthName: depthDef.name,
    });
    this.bus.emit('toast', {
      message: newlyDiscovered
        ? `Discovered ${targetNode.name} · ${depthDef.name} (+25 XP)`
        : `Entered ${targetNode.name} · ${depthDef.name}`,
      tone: newlyDiscovered ? 'success' : 'info',
    });
    await saveWorldMetadata(this.world);
  }

  expandFrontierFromCurrent(direction: Direction): boolean {
    const res = expandWorldTopology(
      this.world.topology,
      this.world.numericSeed,
      this.activeRegion.regionId,
      direction
    );
    if (!res) return false;
    this.world.topology = res.updatedTopology;

    // Open a clean 4-tile gate in the current region's border wall toward the newly expanded region!
    const w = this.activeRegion.width;
    const h = this.activeRegion.height;
    const cx = Math.floor(w / 2);
    const cy = Math.floor(h / 2);
    const isInGate = (tx: number, ty: number) => {
      if (direction === 'north') return ty === 0 && Math.abs(tx - cx) <= 2;
      if (direction === 'south') return ty === h - 1 && Math.abs(tx - cx) <= 2;
      if (direction === 'west') return tx === 0 && Math.abs(ty - cy) <= 2;
      return tx === w - 1 && Math.abs(ty - cy) <= 2;
    };
    this.activeRegion.objects = this.activeRegion.objects.filter((o) => !isInGate(o.tx, o.ty));
    this.activeRegion.modifiedByPlayer = true;
    this.regionDirty = true;

    this.bus.emit('toast', {
      message: `Frontier expanded ${direction}: ${res.newRegion.name} charted!`,
      tone: 'success',
    });
    this.bus.emit('worldChanged', { reason: 'expand_topology' });
    void this.saveNow(true);
    return true;
  }

  craft(recipeId: string): { ok: boolean; reason?: string } {
    const nearWb = this.isNearWorkbench();
    const res = craftRecipe(this.world.player.inventory, recipeId, nearWb);
    if (res.ok && res.recipe) {
      soundEngine.playCraft();
      const outName = ITEMS[res.recipe.outputItemId].name;
      this.bus.emit('toast', {
        message: `Crafted ${res.recipe.outputCount}× ${outName}`,
        tone: 'success',
      });
      const baseXp = res.recipe.requiresWorkbench ? 24 : 12;
      this.awardProgress(
        baseXp,
        'crafting',
        baseXp,
        this.world.player.x,
        this.world.player.y - 24,
        true
      );
      this.bus.emit('inventoryChanged', { reason: 'craft' });
      void this.saveNow(true);
    } else if (res.reason) {
      this.bus.emit('toast', { message: res.reason, tone: 'warn' });
    }
    return res;
  }

  beginEditorStroke(): void {
    this.activeStrokeRecorded = false;
  }

  private pushUndoSnapshotIfNeeded(): void {
    if (this.activeStrokeRecorded) return;
    this.activeStrokeRecorded = true;
    this.editorUndoStack.push({
      regionId: this.activeRegion.regionId,
      tiles: [...this.activeRegion.tiles],
      objects: this.activeRegion.objects.map((o) => ({ ...o })),
      creatureCount: this.activeRegion.creatures.length,
    });
    if (this.editorUndoStack.length > 25) {
      this.editorUndoStack.shift();
    }
  }

  canUndoEditor(): boolean {
    const top = this.editorUndoStack[this.editorUndoStack.length - 1];
    return Boolean(top && top.regionId === this.activeRegion.regionId);
  }

  undoEditorStroke(): boolean {
    const top = this.editorUndoStack.pop();
    if (!top || top.regionId !== this.activeRegion.regionId) return false;
    this.activeRegion.tiles = top.tiles;
    this.activeRegion.objects = top.objects;
    if (this.activeRegion.creatures.length > top.creatureCount) {
      this.activeRegion.creatures.length = top.creatureCount;
    }
    this.regionDirty = true;
    this.unsavedEditsCount++;
    soundEngine.playHitWood();
    this.bus.emit('toast', { message: 'Undid last world edit stroke.', tone: 'info' });
    this.bus.emit('worldChanged', { reason: 'editor_undo' });
    return true;
  }

  markConfigOrDefEdited(): void {
    this.unsavedEditsCount++;
    this.regionDirty = true;
    // Sync any updated ObjectDef maxHp or CreatureDef maxHp gracefully to existing instances
    for (const obj of this.activeRegion.objects) {
      const def = OBJECTS[obj.defId];
      if (obj.maxHp !== def.maxHp) {
        const ratio = obj.hp / Math.max(1, obj.maxHp);
        obj.maxHp = def.maxHp;
        obj.hp = Math.max(1, Math.round(def.maxHp * ratio));
      }
    }
    for (const c of this.activeRegion.creatures) {
      const def = CREATURES[c.defId];
      if (c.maxHp !== def.maxHp) {
        const ratio = c.hp / Math.max(1, c.maxHp);
        c.maxHp = def.maxHp;
        c.hp = Math.max(1, Math.round(def.maxHp * ratio));
      }
    }
    this.bus.emit('worldChanged', { reason: 'live_edit' });
  }

  applyEditorBrushAt(worldX: number, worldY: number): void {
    const ts = this.world.configSnapshot.worldGen.tileSizePx;
    const centerTx = Math.floor(worldX / ts);
    const centerTy = Math.floor(worldY / ts);
    if (
      centerTx < 0 ||
      centerTy < 0 ||
      centerTx >= this.activeRegion.width ||
      centerTy >= this.activeRegion.height
    ) {
      return;
    }

    this.pushUndoSnapshotIfNeeded();

    const size = this.editor.mode === 'creature' ? 1 : this.editor.brushSize;
    const half = Math.floor(size / 2);
    const startOffset = size === 2 ? 0 : -half;
    const endOffset = size === 2 ? 1 : half;

    let changed = false;
    for (let dy = startOffset; dy <= endOffset; dy++) {
      for (let dx = startOffset; dx <= endOffset; dx++) {
        const tx = centerTx + dx;
        const ty = centerTy + dy;
        if (tx < 0 || ty < 0 || tx >= this.activeRegion.width || ty >= this.activeRegion.height) {
          continue;
        }

        if (this.editor.mode === 'tile') {
          const idx = ty * this.activeRegion.width + tx;
          if (this.activeRegion.tiles[idx] !== this.editor.selectedTileId) {
            this.activeRegion.tiles[idx] = this.editor.selectedTileId;
            changed = true;
          }
        } else if (this.editor.mode === 'object') {
          const existingIdx = this.activeRegion.objects.findIndex((o) => o.tx === tx && o.ty === ty);
          if (
            existingIdx >= 0 &&
            this.activeRegion.objects[existingIdx].defId === this.editor.selectedObjectId
          ) {
            continue;
          }
          if (existingIdx >= 0) this.activeRegion.objects.splice(existingIdx, 1);
          const def = OBJECTS[this.editor.selectedObjectId];
          this.activeRegion.objects.push({
            uid: `ed_${Date.now()}_${tx}_${ty}_${Math.floor(Math.random() * 9999)}`,
            defId: this.editor.selectedObjectId,
            tx,
            ty,
            hp: def.maxHp,
            maxHp: def.maxHp,
            playerPlaced: true,
            variant: (tx + ty) & 3,
          });
          changed = true;
        } else if (this.editor.mode === 'erase') {
          const existingIdx = this.activeRegion.objects.findIndex((o) => o.tx === tx && o.ty === ty);
          if (existingIdx >= 0) {
            this.activeRegion.objects.splice(existingIdx, 1);
            changed = true;
          }
        } else if (this.editor.mode === 'creature') {
          this.spawnCreatureAt(this.editor.selectedCreatureId, (tx + 0.5) * ts, (ty + 0.5) * ts);
          changed = true;
        }
      }
    }

    if (changed) {
      this.activeRegion.modifiedByPlayer = true;
      this.regionDirty = true;
      this.unsavedEditsCount++;
      if (this.editor.mode === 'erase') soundEngine.playHitWood();
      else soundEngine.playPlace();
    }
  }

  spawnCreatureAt(defId: CreatureDefId, x: number, y: number): void {
    const cDef = CREATURES[defId];
    this.activeRegion.creatures.push({
      uid: `sp_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      defId,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: cDef.maxHp,
      maxHp: cDef.maxHp,
      facingAngle: 0,
      aiState: 'idle',
      stateTimer: 0.6,
      cooldownTimer: 0.4,
      targetX: x,
      targetY: y,
      hitFlashTimer: 0,
      deathTimer: 0,
      patrolOriginX: x,
      patrolOriginY: y,
      hasAttackToken: false,
    });
  }

  respawnPlayer(): void {
    const p = this.world.player;
    this.syncDerivedStats(false);
    p.hp = p.maxHp;
    p.stamina = p.maxStamina;
    p.rpg.hunger = Math.max(65, p.rpg.hunger);
    removeStatusEffect(p.rpg, 'spore_poison');
    removeStatusEffect(p.rpg, 'hungry');
    removeStatusEffect(p.rpg, 'cavern_chill');
    this.isGameOver = false;
    this.playerInvulnTimer = 2.0;
    const ts = this.world.configSnapshot.worldGen.tileSizePx;
    if (p.respawnRegionId !== this.activeRegion.regionId && this.world.topology[p.respawnRegionId]) {
      void this.transitionToRegion(p.respawnRegionId, 'waystone');
    } else {
      p.x = (p.respawnTile.tx + 0.5) * ts;
      p.y = (p.respawnTile.ty + 0.5) * ts;
      this.cameraX = p.x;
      this.cameraY = p.y;
    }
    this.bus.emit('rpgChanged', { reason: 'respawn' });
  }

  regenerateActiveRegion(): void {
    const node = this.getActiveNode();
    const fresh = generateRegion(node, this.world.configSnapshot);
    this.activeRegion = fresh;
    this.regionCache.set(node.id, fresh);
    this.projectiles = [];
    const ts = this.world.configSnapshot.worldGen.tileSizePx;
    this.world.player.x = (fresh.spawnPoint.tx + 0.5) * ts;
    this.world.player.y = (fresh.spawnPoint.ty + 0.5) * ts;
    this.cameraX = this.world.player.x;
    this.cameraY = this.world.player.y;
    void this.saveNow(true);
    this.bus.emit('toast', { message: `Regenerated ${node.name} from seed ${node.regionSeed}.`, tone: 'info' });
  }

  async saveNow(silent = false): Promise<void> {
    await saveRegionState(this.world.worldId, this.activeRegion);
    await saveWorldMetadata(this.world);
    await saveContentOverrides(exportOverridePack());
    this.regionDirty = false;
    this.unsavedEditsCount = 0;
    this.autosaveTimer = 0;
    this.bus.emit('saveCompleted', { worldId: this.world.worldId, timestamp: Date.now() });
    if (!silent) {
      this.bus.emit('toast', {
        message: 'Saved world, region, config & definition edits to IndexedDB.',
        tone: 'success',
      });
    }
  }

  /**
   * Executes Developer Console commands cleanly against the live session.
   */
  executeConsoleCommand(rawLine: string): { text: string; level: 'info' | 'ok' | 'err' } {
    const parts = rawLine.trim().split(/\s+/);
    const cmd = (parts[0] ?? '').toLowerCase();
    if (!cmd) return { text: '', level: 'info' };

    if (cmd === 'help') {
      return {
        text: 'Commands: help | give <itemId> [count] | xp <amount> | heal | time <0..1> | tp <tx> <ty> | region <regionId> | spawn <creatureId> | tile <tileId> | obj <objectId> | seed | save',
        level: 'info',
      };
    }

    if (cmd === 'seed') {
      const node = this.getActiveNode();
      return {
        text: `WorldSeed="${this.world.worldSeed}" (#${this.world.numericSeed}) | ActiveRegion="${node.id}" (RegionSeed=${node.regionSeed})`,
        level: 'ok',
      };
    }

    if (cmd === 'xp') {
      const amount = Math.max(1, Math.min(50000, Number(parts[1] ?? 100) || 100));
      this.awardProgress(amount, undefined, 0);
      return {
        text: `Granted ${amount} Character XP (Level ${this.world.player.rpg.level}).`,
        level: 'ok',
      };
    }

    if (cmd === 'heal') {
      const p = this.world.player;
      p.hp = p.maxHp;
      p.stamina = p.maxStamina;
      p.rpg.hunger = p.rpg.maxHunger;
      removeStatusEffect(p.rpg, 'spore_poison');
      removeStatusEffect(p.rpg, 'hungry');
      this.bus.emit('rpgChanged', { reason: 'console_heal' });
      return { text: 'Restored player HP, stamina, hunger & statuses to 100%.', level: 'ok' };
    }

    if (cmd === 'give') {
      const itemId = parts[1];
      const count = Math.max(1, Math.min(99, Number(parts[2] ?? 1) || 1));
      if (!itemId || !isValidItemId(itemId)) {
        return {
          text: `Unknown item '${itemId}'. Valid: ${Object.keys(ITEMS).join(', ')}`,
          level: 'err',
        };
      }
      const added = addItemToInventory(this.world.player.inventory, itemId, count);
      this.bus.emit('inventoryChanged', { reason: 'console_give' });
      return { text: `Granted ${added}× ${ITEMS[itemId].name}.`, level: 'ok' };
    }

    if (cmd === 'time') {
      const val = Number(parts[1]);
      if (Number.isNaN(val) || val < 0 || val > 1) {
        return { text: 'Usage: time <0.0 .. 1.0> (0.25=dawn, 0.5=noon, 0.8=dusk)', level: 'err' };
      }
      this.world.timeOfDay = val;
      return { text: `Set time of day to ${val.toFixed(2)}.`, level: 'ok' };
    }

    if (cmd === 'tp') {
      const tx = Number(parts[1]);
      const ty = Number(parts[2]);
      if (
        Number.isNaN(tx) ||
        Number.isNaN(ty) ||
        tx < 0 ||
        ty < 0 ||
        tx >= this.activeRegion.width ||
        ty >= this.activeRegion.height
      ) {
        return {
          text: `Coordinates out of range (0..${this.activeRegion.width - 1}, 0..${this.activeRegion.height - 1})`,
          level: 'err',
        };
      }
      const ts = this.world.configSnapshot.worldGen.tileSizePx;
      this.world.player.x = (tx + 0.5) * ts;
      this.world.player.y = (ty + 0.5) * ts;
      this.cameraX = this.world.player.x;
      this.cameraY = this.world.player.y;
      return { text: `Teleported to tile (${tx}, ${ty}).`, level: 'ok' };
    }

    if (cmd === 'region') {
      const targetId = parts[1];
      if (!targetId || !this.world.topology[targetId]) {
        return {
          text: `Unknown region '${targetId}'. Available: ${Object.keys(this.world.topology).join(', ')}`,
          level: 'err',
        };
      }
      void this.transitionToRegion(targetId, 'waystone');
      return { text: `Transitioning to region '${targetId}'...`, level: 'ok' };
    }

    if (cmd === 'spawn') {
      const cId = parts[1] as CreatureDefId;
      if (!cId || !CREATURES[cId]) {
        return {
          text: `Unknown creature '${cId}'. Available: ${Object.keys(CREATURES).join(', ')}`,
          level: 'err',
        };
      }
      const ts = this.world.configSnapshot.worldGen.tileSizePx;
      this.spawnCreatureAt(cId, this.world.player.x + ts * 2.5, this.world.player.y);
      return { text: `Spawned ${CREATURES[cId].name} nearby.`, level: 'ok' };
    }

    if (cmd === 'tile') {
      const tileId = parts[1];
      if (!tileId || !isValidTileId(tileId)) {
        return { text: `Unknown tile '${tileId}'.`, level: 'err' };
      }
      const ts = this.world.configSnapshot.worldGen.tileSizePx;
      const tx = Math.floor(this.world.player.x / ts);
      const ty = Math.floor(this.world.player.y / ts);
      this.activeRegion.tiles[ty * this.activeRegion.width + tx] = tileId;
      this.regionDirty = true;
      return { text: `Painted tile (${tx}, ${ty}) -> ${tileId}.`, level: 'ok' };
    }

    if (cmd === 'obj') {
      const objId = parts[1];
      if (!objId || !isValidObjectId(objId)) {
        return { text: `Unknown object '${objId}'.`, level: 'err' };
      }
      const ts = this.world.configSnapshot.worldGen.tileSizePx;
      const tx = Math.floor(this.world.player.x / ts) + 1;
      const ty = Math.floor(this.world.player.y / ts);
      const def = OBJECTS[objId];
      this.activeRegion.objects.push({
        uid: `cmd_${Date.now()}`,
        defId: objId,
        tx,
        ty,
        hp: def.maxHp,
        maxHp: def.maxHp,
        playerPlaced: true,
        variant: 0,
      });
      this.regionDirty = true;
      return { text: `Placed ${def.name} at (${tx}, ${ty}).`, level: 'ok' };
    }

    if (cmd === 'save') {
      void this.saveNow(false);
      return { text: 'Triggered immediate IndexedDB world & region save.', level: 'ok' };
    }

    return { text: `Unknown command '${cmd}'. Type 'help' for available commands.`, level: 'err' };
  }

  spawnBurst(x: number, y: number, count: number, r: number, g: number, b: number): void {
    const pool = this.particles;
    for (let i = 0; i < count; i++) {
      let slot = pool.count;
      if (slot >= pool.capacity) {
        slot = Math.floor(Math.random() * pool.capacity);
      } else {
        pool.count++;
      }
      const angle = Math.random() * Math.PI * 2;
      const speed = 55 + Math.random() * 190;
      pool.x[slot] = x + (Math.random() - 0.5) * 18;
      pool.y[slot] = y + (Math.random() - 0.5) * 18;
      pool.vx[slot] = Math.cos(angle) * speed;
      pool.vy[slot] = Math.sin(angle) * speed - 35;
      const maxLife = 0.28 + Math.random() * 0.34;
      pool.life[slot] = maxLife;
      pool.maxLife[slot] = maxLife;
      pool.size[slot] = 5 + Math.random() * 7;
      pool.r[slot] = r;
      pool.g[slot] = g;
      pool.b[slot] = b;
    }
  }

  addCallout(x: number, y: number, text: string, color: string): void {
    this.callouts.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
    if (this.callouts.length > 24) this.callouts.shift();
  }

  private regrowDailyWildFlora(): void {
    const reg = this.activeRegion;
    const node = this.getActiveNode();
    const depthIndex = DEPTH_LAYERS[node.depthLayerId].depthIndex;
    const floraTypes: Array<'berry_bush' | 'fiber_reeds' | 'glow_mushroom'> =
      depthIndex === 0 ? ['berry_bush', 'fiber_reeds'] : ['glow_mushroom'];
    const rng = createRng(reg.regionSeed ^ (this.world.dayCount * 7919));
    let spawned = 0;

    for (let attempt = 0; attempt < 24 && spawned < 2; attempt++) {
      const tx = 4 + Math.floor(rng.next() * Math.max(1, reg.width - 8));
      const ty = 4 + Math.floor(rng.next() * Math.max(1, reg.height - 8));
      const tile = reg.tiles[ty * reg.width + tx];
      if (!TILES[tile]?.walkable) continue;
      if (findObjectAtTile(reg, tx, ty)) continue;
      const defId = floraTypes[Math.floor(rng.next() * floraTypes.length)];
      const def = OBJECTS[defId];
      reg.objects.push({
        uid: `regrow_${this.world.dayCount}_${tx}_${ty}`,
        defId,
        tx,
        ty,
        hp: def.maxHp,
        maxHp: def.maxHp,
        playerPlaced: false,
        variant: (tx + ty) & 3,
      });
      spawned++;
    }
    if (spawned > 0) {
      this.regionDirty = true;
    }
  }

  /**
   * Main Simulation Step (clamped dt <= 0.05s, sim-level hitstop, zero-GC particle update)
   */
  step(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);
    this.timeSec += dt;

    // Visual-only timers always tick smoothly even during hitstop
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 1.9);
    if (this.playerHurtFlash > 0) this.playerHurtFlash = Math.max(0, this.playerHurtFlash - dt);
    if (this.playerSwingTimer > 0) this.playerSwingTimer = Math.max(0, this.playerSwingTimer - dt);

    // Update particles in-place (zero allocation)
    const pool = this.particles;
    let i = 0;
    while (i < pool.count) {
      pool.life[i] -= dt;
      if (pool.life[i] <= 0) {
        const last = pool.count - 1;
        pool.x[i] = pool.x[last];
        pool.y[i] = pool.y[last];
        pool.vx[i] = pool.vx[last];
        pool.vy[i] = pool.vy[last];
        pool.life[i] = pool.life[last];
        pool.maxLife[i] = pool.maxLife[last];
        pool.size[i] = pool.size[last];
        pool.r[i] = pool.r[last];
        pool.g[i] = pool.g[last];
        pool.b[i] = pool.b[last];
        pool.count--;
      } else {
        pool.x[i] += pool.vx[i] * dt;
        pool.y[i] += pool.vy[i] * dt;
        pool.vx[i] *= Math.pow(0.08, dt);
        pool.vy[i] *= Math.pow(0.08, dt);
        i++;
      }
    }

    // Update floating callouts
    for (let k = this.callouts.length - 1; k >= 0; k--) {
      this.callouts[k].life -= dt;
      this.callouts[k].y -= 28 * dt;
      if (this.callouts[k].life <= 0) this.callouts.splice(k, 1);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.debug.simPaused || this.isGameOver) return;

    const simDt = dt * this.debug.timeScale;
    const cfg = this.world.configSnapshot;
    const ts = cfg.worldGen.tileSizePx;
    const player = this.world.player;
    const derived = this.syncDerivedStats(false);

    if (this.swingCooldown > 0) this.swingCooldown = Math.max(0, this.swingCooldown - simDt);
    if (this.playerInvulnTimer > 0) this.playerInvulnTimer = Math.max(0, this.playerInvulnTimer - simDt);
    if (this.outOfReachToastCooldown > 0) {
      this.outOfReachToastCooldown = Math.max(0, this.outOfReachToastCooldown - dt);
    }

    // Day/Night clock advance + daily survival milestone & natural flora regrowth
    this.world.timeOfDay += simDt / cfg.gameplay.dayLengthSeconds;
    if (this.world.timeOfDay >= 1.0) {
      this.world.timeOfDay -= 1.0;
      this.world.dayCount++;
      this.world.stats.daysSurvived = this.world.dayCount;
      this.regrowDailyWildFlora();
      this.awardProgress(20, 'survival', 20, player.x, player.y);
      this.bus.emit('toast', {
        message: `Day ${this.world.dayCount} dawns · +20 Survival XP`,
        tone: 'info',
      });
    }

    // Input buffering for attacks/swings (fires at exact buffered click coordinates)
    if (this.attackBufferTimer > 0) {
      this.attackBufferTimer = Math.max(0, this.attackBufferTimer - simDt);
      if (this.swingCooldown <= 0) {
        this.attackBufferTimer = 0;
        this.performSwing(this.pendingSwingX, this.pendingSwingY);
      }
    } else if (this.pointerDown && !this.editor.enabled && this.swingCooldown <= 0) {
      const activeSlot = player.inventory[player.activeHotbarIndex];
      const cat = activeSlot ? ITEMS[activeSlot.itemId].category : 'hand';
      if (cat === 'hand' || cat === 'pickaxe' || cat === 'axe' || cat === 'weapon' || cat === 'material') {
        this.performSwing(this.hoverWorldX, this.hoverWorldY);
      }
    }

    // Player movement with collision slide
    let mx = 0;
    let my = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) my -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) my += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) mx -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) mx += 1;

    const moving = mx !== 0 || my !== 0;
    const sprinting =
      moving && (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight')) && player.stamina > 8;

    if (moving) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
      player.facingX = mx;
      player.facingY = my;

      const curTx = Math.max(0, Math.min(this.activeRegion.width - 1, Math.floor(player.x / ts)));
      const curTy = Math.max(0, Math.min(this.activeRegion.height - 1, Math.floor(player.y / ts)));
      const tileSpeed = TILES[this.activeRegion.tiles[curTy * this.activeRegion.width + curTx]].speedMultiplier;

      let speed = cfg.gameplay.playerMoveSpeed * tileSpeed * derived.moveSpeedMultiplier;
      if (sprinting) {
        speed *= cfg.gameplay.playerSprintMultiplier;
        player.stamina = Math.max(
          0,
          player.stamina - 16 * derived.sprintDrainMultiplier * simDt
        );
      }

      const radius = 15;
      const footOffsetY = 16;
      const tryX = player.x + mx * speed * simDt;
      const tryY = player.y + my * speed * simDt;

      const oldX = player.x;
      const oldY = player.y;
      const resolved = resolveCircleWorldCollision(
        this.activeRegion,
        tryX,
        tryY,
        radius,
        ts,
        footOffsetY
      );
      player.x = resolved.x;
      player.y = resolved.y;
      this.playerWalkDist += Math.hypot(player.x - oldX, player.y - oldY);
    }

    // Stamina regen (attribute + status aware)
    if (!sprinting && this.swingCooldown <= 0.1) {
      player.stamina = Math.min(
        player.maxStamina,
        player.stamina + derived.staminaRegenPerSec * simDt
      );
    }

    // Proximity to campfires / waystones / lights & Survival / Status ticks
    const ptx = player.x / ts;
    const pty = player.y / ts;
    let nearHearth = false;
    let nearLightOrWarmth = false;
    for (const o of this.activeRegion.objects) {
      const def = OBJECTS[o.defId];
      const dist = Math.hypot(o.tx + 0.5 - ptx, o.ty + 0.5 - pty);
      if (def.healAura && dist < 3.4) {
        nearHearth = true;
        nearLightOrWarmth = true;
        break;
      }
      if ((def.lightRadius ?? 0) > 0 && dist < 4.4) {
        nearLightOrWarmth = true;
      }
    }
    const activeNode = this.getActiveNode();
    const isUnderground = DEPTH_LAYERS[activeNode.depthLayerId].depthIndex > 0;
    const survRes = tickSurvivalAndStatuses(player, derived, {
      sprinting,
      nearHearth,
      nearLightOrWarmth,
      isUnderground,
      hasChillImmunity: player.rpg.unlockedPerks.includes('deep_delver'),
      dt: simDt,
    });
    if (survRes.diedFromStatus && !this.isGameOver) {
      this.isGameOver = true;
      this.clearInputs();
      this.bus.emit('playerDefeated', {});
      return;
    }

    // Step Creatures AI (3 distinct policies + attack token pool)
    const rng = createRng(Math.floor(this.timeSec * 1000) ^ this.activeRegion.regionSeed);
    const aiEvents = stepCreaturesAI(
      this.activeRegion,
      player.x,
      player.y,
      simDt,
      cfg,
      rng.next
    );

    for (const tel of aiEvents.telegraphStarted) {
      soundEngine.playTelegraph(tel.kind);
    }
    if (aiEvents.spawnedProjectiles.length > 0) {
      this.projectiles.push(...aiEvents.spawnedProjectiles);
    }
    if (aiEvents.playerHitDamage > 0) {
      this.applyDamageToPlayer(aiEvents.playerHitDamage, aiEvents.playerHitSource ?? 'Cavern Fauna');
    }

    // Step Projectiles
    for (let pIdx = this.projectiles.length - 1; pIdx >= 0; pIdx--) {
      const pr = this.projectiles[pIdx];
      pr.ttl -= simDt;
      pr.x += pr.vx * simDt;
      pr.y += pr.vy * simDt;

      if (pr.ttl <= 0 || isProjectileBlockedByWorld(this.activeRegion, pr.x, pr.y, ts, 6)) {
        this.spawnBurst(pr.x, pr.y, 7, 0.34, 0.92, 0.78);
        this.projectiles.splice(pIdx, 1);
        continue;
      }
      if (!pr.fromPlayer && Math.hypot(pr.x - player.x, pr.y - player.y) < 30) {
        const applied = this.applyDamageToPlayer(pr.damage, 'Spore Spitter');
        if (applied && pr.appliesStatus) {
          applyOrRefreshStatus(player.rpg, pr.appliesStatus, 6.5, 'Spore Spitter');
          this.addCallout(player.x, player.y - 54, 'Poisoned!', '#c084fc');
          this.bus.emit('rpgChanged', { reason: 'status_applied' });
        }
        this.spawnBurst(pr.x, pr.y, 12, 0.34, 0.96, 0.82);
        this.projectiles.splice(pIdx, 1);
      }
    }

    // Smooth camera damp follow
    const camAlpha = 1 - Math.exp(-8.5 * dt);
    this.cameraX += (player.x - this.cameraX) * camAlpha;
    this.cameraY += (player.y - this.cameraY) * camAlpha;

    // Periodic autosave when region has player edits
    this.autosaveTimer += dt;
    if (this.autosaveTimer > this.autosaveIntervalSec && this.regionDirty) {
      void this.saveNow(true);
    }
  }

  private applyDamageToPlayer(rawAmount: number, source: string): boolean {
    if (this.playerInvulnTimer > 0 || this.isGameOver) return false;
    const player = this.world.player;
    const derived = this.getDerivedStats();
    const { damage, absorbed } = calculateIncomingPlayerDamage(rawAmount, derived);
    player.hp = Math.max(0, player.hp - damage);
    this.playerInvulnTimer = 0.65;
    this.playerHurtFlash = 0.28;
    this.trauma = Math.min(1, this.trauma + 0.48);
    this.hitstopTimer = 0.05;
    soundEngine.playHurt();
    this.spawnBurst(player.x, player.y, 16, 0.92, 0.28, 0.28);
    this.addCallout(
      player.x,
      player.y - 38,
      absorbed > 0 ? `-${damage} (${absorbed} blkd)` : `-${damage}`,
      '#f87171'
    );
    this.bus.emit('playerDamaged', { amount: damage, source });

    if (player.hp <= 0) {
      this.isGameOver = true;
      this.clearInputs();
      this.bus.emit('playerDefeated', {});
    }
    return true;
  }

  getHudSnapshot(): HudSnapshot {
    const node = this.getActiveNode();
    const biome = BIOMES[node.biomeId];
    const depth = DEPTH_LAYERS[node.depthLayerId];
    const ts = this.world.configSnapshot.worldGen.tileSizePx;
    const player = this.world.player;
    const activeSlot = player.inventory[player.activeHotbarIndex] ?? null;
    const derived = computeDerivedStats(player.rpg, activeSlot, this.world.configSnapshot);
    const tool = getEquippedToolStats(activeSlot);
    const meleeDamage = Math.max(
      1,
      Math.round((tool.combatDamage + derived.meleeDamageBonus) * derived.combatDamageMultiplier)
    );

    return {
      hp: Math.round(player.hp),
      maxHp: Math.round(derived.maxHp),
      stamina: Math.round(player.stamina),
      maxStamina: Math.round(derived.maxStamina),
      dayCount: this.world.dayCount,
      timeOfDay: this.world.timeOfDay,
      regionId: node.id,
      regionName: node.name,
      biomeName: biome.name,
      depthName: depth.name,
      depthIndex: depth.depthIndex,
      playerTileX: Math.floor(player.x / ts),
      playerTileY: Math.floor(player.y / ts),
      activeHotbarIndex: player.activeHotbarIndex,
      inventory: player.inventory.map((s) => (s ? { ...s } : null)),
      nearbyPrompt: this.getNearbyPrompt(),
      nearWorkbench: this.isNearWorkbench(),
      stats: { ...this.world.stats },
      worldSeed: this.world.worldSeed,
      regionSeed: node.regionSeed,
      creatureCount: this.activeRegion.creatures.length,
      rpg: {
        ...player.rpg,
        attributes: { ...player.rpg.attributes },
        skills: {
          mining: { ...player.rpg.skills.mining },
          forestry: { ...player.rpg.skills.forestry },
          combat: { ...player.rpg.skills.combat },
          crafting: { ...player.rpg.skills.crafting },
          survival: { ...player.rpg.skills.survival },
        },
        unlockedPerks: [...player.rpg.unlockedPerks],
        statusEffects: player.rpg.statusEffects.map((s) => ({ ...s })),
        equipment: {
          armor: player.rpg.equipment.armor ? { ...player.rpg.equipment.armor } : null,
          charm: player.rpg.equipment.charm ? { ...player.rpg.equipment.charm } : null,
        },
      },
      xpToNext: xpRequiredForLevel(player.rpg.level),
      armor: derived.armor,
      critChance: derived.critChance,
      meleeDamage,
      moveSpeedMultiplier: derived.moveSpeedMultiplier,
      attackSpeedMultiplier: derived.attackSpeedMultiplier,
    };
  }
}
