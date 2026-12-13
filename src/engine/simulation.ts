import { CREATURES, ITEMS, OBJECTS, RECIPES, TILES } from '../data/definitions';
import type {
  AppConfig,
  CreatureInstance,
  InventorySlot,
  ItemId,
  ObjectDefId,
  PlacedObjectInstance,
  PlayerRuntimeState,
  ProjectileInstance,
  RecipeDef,
  RegionRuntimeState,
  StatusEffectId,
  TileId,
} from '../data/types';
import { applyOrRefreshStatus, createInitialRpgState, removeStatusEffect } from './rpg';

export const INVENTORY_SIZE = 16;
export const HOTBAR_SIZE = 8;
export const CONTAINER_SIZE = 16;

export function createEmptyContainer(): Array<InventorySlot | null> {
  return new Array(CONTAINER_SIZE).fill(null);
}

export function createInitialInventory(): Array<InventorySlot | null> {
  const slots: Array<InventorySlot | null> = new Array(INVENTORY_SIZE).fill(null);
  slots[0] = { itemId: 'wood_pickaxe', count: 1 };
  slots[1] = { itemId: 'timber_axe', count: 1 };
  slots[2] = { itemId: 'torch_item', count: 6 };
  slots[3] = { itemId: 'wild_berry', count: 4 };
  slots[4] = { itemId: 'wood_log', count: 6 };
  slots[5] = { itemId: 'stone_chunk', count: 4 };
  slots[6] = { itemId: 'plant_fiber', count: 4 };
  return slots;
}

export function createInitialPlayer(
  startRegionId: string,
  spawnTile: { tx: number; ty: number },
  config: AppConfig
): PlayerRuntimeState {
  const ts = config.worldGen.tileSizePx;
  return {
    x: (spawnTile.tx + 0.5) * ts,
    y: (spawnTile.ty + 0.5) * ts,
    facingX: 0,
    facingY: 1,
    hp: config.gameplay.playerMaxHp,
    maxHp: config.gameplay.playerMaxHp,
    stamina: config.gameplay.playerMaxStamina,
    maxStamina: config.gameplay.playerMaxStamina,
    activeHotbarIndex: 0,
    inventory: createInitialInventory(),
    activeRegionId: startRegionId,
    respawnRegionId: startRegionId,
    respawnTile: { ...spawnTile },
    rpg: createInitialRpgState(),
  };
}

export function countItemInInventory(
  inventory: ReadonlyArray<InventorySlot | null>,
  itemId: ItemId
): number {
  let total = 0;
  for (const slot of inventory) {
    if (slot && slot.itemId === itemId) total += slot.count;
  }
  return total;
}

export function addItemToInventory(
  inventory: Array<InventorySlot | null>,
  itemId: ItemId,
  amount: number
): number {
  if (amount <= 0) return 0;
  const def = ITEMS[itemId];
  let remaining = amount;

  // Stack onto existing slots first
  for (let i = 0; i < inventory.length && remaining > 0; i++) {
    const slot = inventory[i];
    if (slot && slot.itemId === itemId && slot.count < def.maxStack) {
      const add = Math.min(remaining, def.maxStack - slot.count);
      slot.count += add;
      remaining -= add;
    }
  }

  // Fill empty slots
  for (let i = 0; i < inventory.length && remaining > 0; i++) {
    if (!inventory[i]) {
      const add = Math.min(remaining, def.maxStack);
      inventory[i] = { itemId, count: add };
      remaining -= add;
    }
  }

  return amount - remaining;
}

export function consumeItemFromInventory(
  inventory: Array<InventorySlot | null>,
  itemId: ItemId,
  amount: number
): boolean {
  if (countItemInInventory(inventory, itemId) < amount) return false;
  let remaining = amount;
  for (let i = inventory.length - 1; i >= 0 && remaining > 0; i--) {
    const slot = inventory[i];
    if (!slot || slot.itemId !== itemId) continue;
    const take = Math.min(remaining, slot.count);
    slot.count -= take;
    remaining -= take;
    if (slot.count <= 0) {
      inventory[i] = null;
    }
  }
  return true;
}

export function consumeFromSlot(
  inventory: Array<InventorySlot | null>,
  slotIndex: number,
  amount = 1
): boolean {
  if (amount <= 0 || slotIndex < 0 || slotIndex >= inventory.length) return false;
  const slot = inventory[slotIndex];
  if (!slot || slot.count < amount) return false;
  slot.count -= amount;
  if (slot.count <= 0) {
    inventory[slotIndex] = null;
  }
  return true;
}

export interface SwapSlotsResult {
  changed: boolean;
  action: 'noop' | 'swap' | 'merge';
}

/**
 * Swaps two inventory slots, or merges stacks when both slots contain the same
 * stackable item and the destination slot has spare capacity.
 */
export function swapInventorySlots(
  inventory: Array<InventorySlot | null>,
  fromIndex: number,
  toIndex: number
): SwapSlotsResult {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= inventory.length ||
    toIndex >= inventory.length
  ) {
    return { changed: false, action: 'noop' };
  }
  const src = inventory[fromIndex];
  const dst = inventory[toIndex];
  if (!src && !dst) {
    return { changed: false, action: 'noop' };
  }
  if (src && dst && src.itemId === dst.itemId) {
    const maxStack = ITEMS[dst.itemId].maxStack;
    if (dst.count < maxStack) {
      const moved = Math.min(src.count, maxStack - dst.count);
      dst.count += moved;
      src.count -= moved;
      if (src.count <= 0) {
        inventory[fromIndex] = null;
      }
      return { changed: true, action: 'merge' };
    }
  }
  inventory[fromIndex] = dst;
  inventory[toIndex] = src;
  return { changed: true, action: 'swap' };
}

export interface EquipSlotResult {
  activeHotbarIndex: number;
  moved: boolean;
  targetIndex: number;
}

/**
 * Equips any inventory slot (0..15):
 * - Hotbar slots (0..7) simply become the active hand slot.
 * - Reserve satchel slots (8..15) move into the first empty hotbar slot, or swap
 *   with the currently active hotbar slot when all 8 hotbar slots are full.
 */
export function equipInventorySlot(
  inventory: Array<InventorySlot | null>,
  slotIndex: number,
  currentHotbarIndex: number
): EquipSlotResult {
  const safeCurrent = Math.max(0, Math.min(HOTBAR_SIZE - 1, currentHotbarIndex));
  if (slotIndex < 0 || slotIndex >= inventory.length) {
    return { activeHotbarIndex: safeCurrent, moved: false, targetIndex: safeCurrent };
  }
  if (slotIndex < HOTBAR_SIZE) {
    return { activeHotbarIndex: slotIndex, moved: false, targetIndex: slotIndex };
  }
  if (!inventory[slotIndex]) {
    return { activeHotbarIndex: safeCurrent, moved: false, targetIndex: safeCurrent };
  }

  let targetIndex = -1;
  for (let i = 0; i < HOTBAR_SIZE; i++) {
    if (!inventory[i]) {
      targetIndex = i;
      break;
    }
  }
  if (targetIndex < 0) {
    targetIndex = safeCurrent;
  }

  swapInventorySlots(inventory, slotIndex, targetIndex);
  return { activeHotbarIndex: targetIndex, moved: true, targetIndex };
}

export function findFirstConsumableSlot(
  inventory: ReadonlyArray<InventorySlot | null>
): number {
  for (let i = 0; i < inventory.length; i++) {
    const slot = inventory[i];
    if (slot && ITEMS[slot.itemId]?.category === 'consumable') {
      return i;
    }
  }
  return -1;
}

export interface ConsumeSlotResult {
  consumed: boolean;
  reason?: 'empty' | 'not_consumable' | 'full';
  itemId?: ItemId;
  hpRestored: number;
  staminaRestored: number;
  hungerRestored: number;
  curedStatuses: StatusEffectId[];
}

/**
 * Consumes 1 unit from a specific inventory slot, restoring Vitality, Stamina,
 * Hunger, and curing any listed status effects. Refuses cleanly with reason='full'
 * when all relevant meters are full and no curable status effect is active.
 */
export function consumeItemAtSlot(
  player: Pick<PlayerRuntimeState, 'hp' | 'maxHp' | 'stamina' | 'maxStamina' | 'inventory'> & {
    rpg?: PlayerRuntimeState['rpg'];
  },
  slotIndex: number,
  healingMultiplier = 1.0
): ConsumeSlotResult {
  if (slotIndex < 0 || slotIndex >= player.inventory.length) {
    return {
      consumed: false,
      reason: 'empty',
      hpRestored: 0,
      staminaRestored: 0,
      hungerRestored: 0,
      curedStatuses: [],
    };
  }
  const slot = player.inventory[slotIndex];
  if (!slot) {
    return {
      consumed: false,
      reason: 'empty',
      hpRestored: 0,
      staminaRestored: 0,
      hungerRestored: 0,
      curedStatuses: [],
    };
  }
  const def = ITEMS[slot.itemId];
  if (!def || def.category !== 'consumable') {
    return {
      consumed: false,
      reason: 'not_consumable',
      itemId: slot.itemId,
      hpRestored: 0,
      staminaRestored: 0,
      hungerRestored: 0,
      curedStatuses: [],
    };
  }

  const hpGap = Math.max(0, player.maxHp - player.hp);
  const staGap = Math.max(0, player.maxStamina - player.stamina);
  const hungerGap = player.rpg
    ? Math.max(0, player.rpg.maxHunger - player.rpg.hunger)
    : 0;
  const curableMatches =
    player.rpg && def.cureStatuses
      ? def.cureStatuses.filter((stId) =>
          player.rpg!.statusEffects.some((active) => active.id === stId)
        )
      : [];

  if (
    hpGap <= 0 &&
    staGap <= 0 &&
    (hungerGap <= 0 || !(def.hungerRestore && def.hungerRestore > 0)) &&
    curableMatches.length === 0
  ) {
    return {
      consumed: false,
      reason: 'full',
      itemId: slot.itemId,
      hpRestored: 0,
      staminaRestored: 0,
      hungerRestored: 0,
      curedStatuses: [],
    };
  }

  const rawHeal = Math.round((def.healHp ?? 0) * healingMultiplier);
  const hpRestored = Math.round(Math.min(hpGap, rawHeal));
  const staminaRestored = Math.round(Math.min(staGap, def.healStamina ?? 0));
  const hungerRestored = player.rpg
    ? Math.round(Math.min(hungerGap, def.hungerRestore ?? 0))
    : 0;

  player.hp = Math.min(player.maxHp, player.hp + rawHeal);
  player.stamina = Math.min(player.maxStamina, player.stamina + (def.healStamina ?? 0));

  const curedStatuses: StatusEffectId[] = [];
  if (player.rpg) {
    if (def.hungerRestore && def.hungerRestore > 0) {
      player.rpg.hunger = Math.min(
        player.rpg.maxHunger,
        player.rpg.hunger + def.hungerRestore
      );
      if (player.rpg.hunger >= 25) {
        removeStatusEffect(player.rpg, 'hungry');
      }
      if (player.rpg.hunger >= 75) {
        applyOrRefreshStatus(
          player.rpg,
          'well_fed',
          def.id === 'field_ration' ? 45 : 22,
          def.name
        );
      }
    }
    for (const stId of curableMatches) {
      if (removeStatusEffect(player.rpg, stId)) {
        curedStatuses.push(stId);
      }
    }
  }

  consumeFromSlot(player.inventory, slotIndex, 1);

  return {
    consumed: true,
    itemId: slot.itemId,
    hpRestored,
    staminaRestored,
    hungerRestored,
    curedStatuses,
  };
}

/**
 * Transfers all or part of a slot from `sourceInv[sourceIdx]` into `destInv`
 * (stacking onto compatible stacks first, then empty slots).
 */
export function quickTransferSlot(
  sourceInv: Array<InventorySlot | null>,
  sourceIdx: number,
  destInv: Array<InventorySlot | null>
): { moved: number; itemId?: ItemId } {
  if (sourceIdx < 0 || sourceIdx >= sourceInv.length) return { moved: 0 };
  const slot = sourceInv[sourceIdx];
  if (!slot || slot.count <= 0) return { moved: 0 };
  const added = addItemToInventory(destInv, slot.itemId, slot.count);
  if (added <= 0) return { moved: 0, itemId: slot.itemId };
  const itemId = slot.itemId;
  slot.count -= added;
  if (slot.count <= 0) {
    sourceInv[sourceIdx] = null;
  }
  return { moved: added, itemId };
}

export function canCraftRecipe(
  inventory: ReadonlyArray<InventorySlot | null>,
  recipe: RecipeDef,
  nearWorkbench = true
): boolean {
  if (recipe.requiresWorkbench && !nearWorkbench) return false;
  return recipe.ingredients.every(
    (ing) => countItemInInventory(inventory, ing.itemId) >= ing.count
  );
}

export function craftRecipe(
  inventory: Array<InventorySlot | null>,
  recipeId: string,
  nearWorkbench = false
): { ok: boolean; recipe?: RecipeDef; reason?: string } {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, reason: 'Unknown recipe' };
  if (recipe.requiresWorkbench && !nearWorkbench) {
    return { ok: false, reason: 'Requires an Artisan Workbench nearby' };
  }
  if (!canCraftRecipe(inventory, recipe, nearWorkbench)) {
    return { ok: false, reason: 'Missing required materials' };
  }
  // Check capacity before consuming
  const hasEmpty = inventory.some((s) => s === null);
  const outputDef = ITEMS[recipe.outputItemId];
  const canStack = inventory.some(
    (s) => s && s.itemId === recipe.outputItemId && s.count + recipe.outputCount <= outputDef.maxStack
  );
  if (!hasEmpty && !canStack) {
    return { ok: false, reason: 'Inventory is full' };
  }

  for (const ing of recipe.ingredients) {
    consumeItemFromInventory(inventory, ing.itemId, ing.count);
  }
  addItemToInventory(inventory, recipe.outputItemId, recipe.outputCount);
  return { ok: true, recipe };
}

export function getEquippedToolStats(slot: InventorySlot | null): {
  toolTier: number;
  toolCategory: 'hand' | 'pickaxe' | 'axe' | 'weapon';
  harvestPower: number;
  combatDamage: number;
} {
  if (!slot) {
    return { toolTier: 0, toolCategory: 'hand', harvestPower: 12, combatDamage: 9 };
  }
  const def = ITEMS[slot.itemId];
  const cat =
    def.category === 'pickaxe' || def.category === 'axe' || def.category === 'weapon'
      ? def.category
      : 'hand';
  return {
    toolTier: def.toolTier ?? 0,
    toolCategory: cat,
    harvestPower: def.harvestPower ?? 12,
    combatDamage: def.combatDamage ?? 10,
  };
}

export const TIER_LABEL: Record<number, string> = {
  0: 'Hands',
  1: 'Wooden Pickaxe (Tier 1)',
  2: 'Stone Pickaxe (Tier 2)',
  3: 'Iron Pickaxe (Tier 3)',
};

export interface HarvestCheckResult {
  allowed: boolean;
  damage: number;
  requiredTierLabel?: string;
}

/**
 * Pure Hybrid Mining Evaluation:
 * Ordinary terrain/flora can be harvested freely, while denser geological formations
 * require specialized tool tiers (Tier 1 Limestone, Tier 2 Hardstone/Iron, Tier 3 Basalt/Crystal).
 */
export function evaluateObjectHarvest(
  obj: PlacedObjectInstance,
  equippedSlot: InventorySlot | null,
  miningSpeedMultiplier = 1.0,
  extraHarvestPower = 0
): HarvestCheckResult {
  const def = OBJECTS[obj.defId];
  if (!def.destructible) {
    return { allowed: false, damage: 0, requiredTierLabel: 'Indestructible Landmark' };
  }
  const tool = getEquippedToolStats(equippedSlot);
  if (tool.toolTier < def.requiredToolTier) {
    return {
      allowed: false,
      damage: 0,
      requiredTierLabel: TIER_LABEL[def.requiredToolTier] ?? `Tier ${def.requiredToolTier} Tool`,
    };
  }
  // Tool affinity bonus
  let multiplier = miningSpeedMultiplier;
  if (def.preferredTool && tool.toolCategory === def.preferredTool) {
    multiplier *= 1.45;
  } else if (def.preferredTool === 'pickaxe' && tool.toolCategory !== 'pickaxe') {
    multiplier *= 0.65;
  }
  const damage = Math.max(4, Math.round((tool.harvestPower + extraHarvestPower) * multiplier));
  return { allowed: true, damage };
}

export type WorldColliderShape =
  | { shape: 'circle'; cx: number; cy: number; r: number }
  | { shape: 'aabb'; minX: number; maxX: number; minY: number; maxY: number };

/**
 * Resolves a placed object's tight physical ground-contact footprint in world pixels.
 * Keeps tall canopies and rounded rock corners freely navigable instead of blocking full 96px tiles.
 */
export function getObjectWorldCollider(
  obj: PlacedObjectInstance,
  tileSizePx: number
): WorldColliderShape | null {
  const def = OBJECTS[obj.defId];
  if (!def || !def.solid) return null;
  const col = def.collider;
  const cx = (obj.tx + 0.5 + (col?.offsetX ?? 0)) * tileSizePx;
  const cy = (obj.ty + 0.5 + (col?.offsetY ?? 0.12)) * tileSizePx;

  if (col?.shape === 'aabb') {
    const hw = (col.halfW ?? 0.44) * tileSizePx;
    const hh = (col.halfH ?? 0.30) * tileSizePx;
    return { shape: 'aabb', minX: cx - hw, maxX: cx + hw, minY: cy - hh, maxY: cy + hh };
  }
  const r = (col?.radius ?? 0.34) * tileSizePx;
  return { shape: 'circle', cx, cy, r };
}

function pushCircleOutOfAabb(
  x: number,
  y: number,
  radius: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number
): { x: number; y: number; collided: boolean } {
  const closestX = Math.max(minX, Math.min(x, maxX));
  const closestY = Math.max(minY, Math.min(y, maxY));
  const dx = x - closestX;
  const dy = y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) {
    return { x, y, collided: false };
  }

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return { x: x + (dx / dist) * push, y: y + (dy / dist) * push, collided: true };
  }

  // Circle center is inside AABB: push out along minimum penetration axis
  const leftPen = Math.abs(x - minX);
  const rightPen = Math.abs(maxX - x);
  const topPen = Math.abs(y - minY);
  const bottomPen = Math.abs(maxY - y);
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
  if (minPen === leftPen) return { x: minX - radius, y, collided: true };
  if (minPen === rightPen) return { x: maxX + radius, y, collided: true };
  if (minPen === topPen) return { x, y: minY - radius, collided: true };
  return { x, y: maxY + radius, collided: true };
}

function pushCircleOutOfCircle(
  x: number,
  y: number,
  radius: number,
  cx: number,
  cy: number,
  cr: number
): { x: number; y: number; collided: boolean } {
  const dx = x - cx;
  const dy = y - cy;
  const minDist = radius + cr;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist) {
    return { x, y, collided: false };
  }
  const dist = Math.sqrt(distSq);
  if (dist < 1e-5) {
    return { x: cx, y: cy + minDist, collided: true };
  }
  const push = minDist - dist;
  return { x: x + (dx / dist) * push, y: y + (dy / dist) * push, collided: true };
}

/**
 * Resolves smooth circle-vs-world sliding collision against region bounds,
 * non-walkable tiles (water), and tight sub-tile object footprints.
 */
export function resolveCircleWorldCollision(
  region: RegionRuntimeState,
  targetX: number,
  targetY: number,
  radiusPx: number,
  tileSizePx: number,
  footOffsetY = 0
): { x: number; y: number; collided: boolean } {
  let fx = targetX;
  let fy = targetY + footOffsetY;
  let collided = false;

  const worldMaxX = region.width * tileSizePx - radiusPx;
  const worldMaxY = region.height * tileSizePx - radiusPx;

  for (let pass = 0; pass < 2; pass++) {
    // 1. Clamp inside region bounds
    if (fx < radiusPx) {
      fx = radiusPx;
      collided = true;
    } else if (fx > worldMaxX) {
      fx = worldMaxX;
      collided = true;
    }
    if (fy < radiusPx) {
      fy = radiusPx;
      collided = true;
    } else if (fy > worldMaxY) {
      fy = worldMaxY;
      collided = true;
    }

    // 2. Non-walkable tiles (e.g. river_water) using exact tile AABB
    const minTx = Math.max(0, Math.floor((fx - radiusPx) / tileSizePx));
    const maxTx = Math.min(region.width - 1, Math.floor((fx + radiusPx) / tileSizePx));
    const minTy = Math.max(0, Math.floor((fy - radiusPx) / tileSizePx));
    const maxTy = Math.min(region.height - 1, Math.floor((fy + radiusPx) / tileSizePx));

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const tileId = region.tiles[ty * region.width + tx];
        if (TILES[tileId].walkable) continue;
        const res = pushCircleOutOfAabb(
          fx,
          fy,
          radiusPx,
          tx * tileSizePx,
          (tx + 1) * tileSizePx,
          ty * tileSizePx,
          (ty + 1) * tileSizePx
        );
        if (res.collided) {
          fx = res.x;
          fy = res.y;
          collided = true;
        }
      }
    }

    // 3. Solid objects within a tight 1-tile neighborhood using exact physical footprints
    const centerTx = Math.floor(fx / tileSizePx);
    const centerTy = Math.floor(fy / tileSizePx);
    for (let i = 0; i < region.objects.length; i++) {
      const obj = region.objects[i];
      if (Math.abs(obj.tx - centerTx) > 1 || Math.abs(obj.ty - centerTy) > 1) continue;
      const shape = getObjectWorldCollider(obj, tileSizePx);
      if (!shape) continue;

      const res =
        shape.shape === 'circle'
          ? pushCircleOutOfCircle(fx, fy, radiusPx, shape.cx, shape.cy, shape.r)
          : pushCircleOutOfAabb(fx, fy, radiusPx, shape.minX, shape.maxX, shape.minY, shape.maxY);

      if (res.collided) {
        fx = res.x;
        fy = res.y;
        collided = true;
      }
    }
  }

  return { x: fx, y: fy - footOffsetY, collided };
}

/**
 * Checks whether a small point/projectile intersects a solid footprint or region boundary.
 * Lets projectiles fly over water and through empty canopy air while impacting trunks & walls.
 */
export function isProjectileBlockedByWorld(
  region: RegionRuntimeState,
  wx: number,
  wy: number,
  tileSizePx: number,
  radiusPx = 6
): boolean {
  if (wx < 0 || wy < 0 || wx >= region.width * tileSizePx || wy >= region.height * tileSizePx) {
    return true;
  }
  const centerTx = Math.floor(wx / tileSizePx);
  const centerTy = Math.floor(wy / tileSizePx);
  for (let i = 0; i < region.objects.length; i++) {
    const obj = region.objects[i];
    if (Math.abs(obj.tx - centerTx) > 1 || Math.abs(obj.ty - centerTy) > 1) continue;
    const shape = getObjectWorldCollider(obj, tileSizePx);
    if (!shape) continue;
    if (shape.shape === 'circle') {
      const dx = wx - shape.cx;
      const dy = wy - shape.cy;
      const r = shape.r + radiusPx;
      if (dx * dx + dy * dy < r * r) return true;
    } else {
      const cx = Math.max(shape.minX, Math.min(wx, shape.maxX));
      const cy = Math.max(shape.minY, Math.min(wy, shape.maxY));
      const dx = wx - cx;
      const dy = wy - cy;
      if (dx * dx + dy * dy < radiusPx * radiusPx) return true;
    }
  }
  return false;
}

export function isTileSolid(
  region: RegionRuntimeState,
  tx: number,
  ty: number
): boolean {
  if (tx < 0 || ty < 0 || tx >= region.width || ty >= region.height) return true;
  const tileId = region.tiles[ty * region.width + tx];
  if (!TILES[tileId].walkable) return true;
  for (let i = 0; i < region.objects.length; i++) {
    const o = region.objects[i];
    if (o.tx === tx && o.ty === ty && OBJECTS[o.defId].solid) {
      return true;
    }
  }
  return false;
}

export function findObjectAtTile(
  region: RegionRuntimeState,
  tx: number,
  ty: number
): PlacedObjectInstance | null {
  for (let i = 0; i < region.objects.length; i++) {
    const o = region.objects[i];
    if (o.tx === tx && o.ty === ty) return o;
  }
  return null;
}

export interface CreatureStepEvents {
  playerHitDamage: number;
  playerHitSource?: string;
  telegraphStarted: Array<{ x: number; y: number; kind: 'lunge' | 'spore' | 'charge' }>;
  spawnedProjectiles: ProjectileInstance[];
  diedCreatures: CreatureInstance[];
}

/**
 * Pure Enemy AI Stepper supporting 3 distinct movement & combat policies:
 *   1. chaser (Cave Skitterer): Flanking pursuit + short coiled lunge windup
 *   2. ranged_kiter (Spore Spitter): Maintains mid-range standoff + glowing spore telegraph -> projectile
 *   3. los_charger (Stone Charger): Aligns & locks a directional charge lane telegraph -> high-speed rush -> recovery stun
 * Enforces an attack token pool so large crowds remain readable and fair.
 */
export function stepCreaturesAI(
  region: RegionRuntimeState,
  playerX: number,
  playerY: number,
  dt: number,
  config: AppConfig,
  rngNext: () => number
): CreatureStepEvents {
  const tileSize = config.worldGen.tileSizePx;
  const events: CreatureStepEvents = {
    playerHitDamage: 0,
    telegraphStarted: [],
    spawnedProjectiles: [],
    diedCreatures: [],
  };

  let activeTokens = 0;
  for (const c of region.creatures) {
    if (c.hasAttackToken && c.aiState !== 'dying') activeTokens++;
  }

  for (let i = region.creatures.length - 1; i >= 0; i--) {
    const c = region.creatures[i];
    const def = CREATURES[c.defId];

    if (c.hitFlashTimer > 0) c.hitFlashTimer = Math.max(0, c.hitFlashTimer - dt);
    if (c.cooldownTimer > 0) c.cooldownTimer = Math.max(0, c.cooldownTimer - dt);

    if (c.aiState === 'dying') {
      c.hasAttackToken = false;
      c.deathTimer -= dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= Math.pow(0.08, dt);
      c.vy *= Math.pow(0.08, dt);
      if (c.deathTimer <= 0) {
        events.diedCreatures.push(c);
        region.creatures.splice(i, 1);
      }
      continue;
    }

    const dx = playerX - c.x;
    const dy = playerY - c.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    const distTiles = dist / tileSize;
    const aggroPx = def.aggroRadiusTiles * tileSize;
    const prefPx = def.preferredRangeTiles * tileSize;
    const diffScale = config.gameplay.difficultyScale;

    if (c.aiState === 'idle' || c.aiState === 'patrol') {
      if (c.hasAttackToken) {
        c.hasAttackToken = false;
        activeTokens = Math.max(0, activeTokens - 1);
      }
      if (dist < aggroPx) {
        c.aiState = 'pursue';
        c.stateTimer = 0;
      } else {
        c.stateTimer -= dt;
        if (c.aiState === 'idle' && c.stateTimer <= 0) {
          c.aiState = 'patrol';
          const angle = rngNext() * Math.PI * 2;
          const r = tileSize * (1.2 + rngNext() * 2.0);
          c.targetX = c.patrolOriginX + Math.cos(angle) * r;
          c.targetY = c.patrolOriginY + Math.sin(angle) * r;
          c.stateTimer = 2.0 + rngNext() * 1.5;
        } else if (c.aiState === 'patrol') {
          const pdx = c.targetX - c.x;
          const pdy = c.targetY - c.y;
          const pdist = Math.hypot(pdx, pdy);
          if (pdist < 14 || c.stateTimer <= 0) {
            c.aiState = 'idle';
            c.vx = 0;
            c.vy = 0;
            c.stateTimer = 1.1 + rngNext() * 1.6;
          } else {
            c.facingAngle = Math.atan2(pdy, pdx);
            c.vx = (pdx / pdist) * def.speed * 0.45;
            c.vy = (pdy / pdist) * def.speed * 0.45;
          }
        }
      }
    } else if (c.aiState === 'pursue') {
      if (dist > aggroPx * 1.45) {
        c.aiState = 'idle';
        c.vx = 0;
        c.vy = 0;
        c.stateTimer = 1.0;
        if (c.hasAttackToken) {
          c.hasAttackToken = false;
          activeTokens = Math.max(0, activeTokens - 1);
        }
        continue;
      }

      c.facingAngle = Math.atan2(dy, dx);
      const canClaimToken =
        c.hasAttackToken || activeTokens < config.gameplay.maxConcurrentEnemyAttackers;

      if (def.behavior === 'chaser') {
        // Flanks slightly while closing in, then winds up a lunge
        const flank = Math.sin(c.x * 0.02 + c.y * 0.02) * 0.35;
        const moveAngle = c.facingAngle + flank;
        c.vx = Math.cos(moveAngle) * def.speed * diffScale;
        c.vy = Math.sin(moveAngle) * def.speed * diffScale;

        if (distTiles <= def.preferredRangeTiles * 1.35 && c.cooldownTimer <= 0 && canClaimToken) {
          if (!c.hasAttackToken) {
            c.hasAttackToken = true;
            activeTokens++;
          }
          c.aiState = 'windup';
          c.stateTimer = def.windupSeconds;
          c.targetX = playerX;
          c.targetY = playerY;
          c.vx = 0;
          c.vy = 0;
          events.telegraphStarted.push({ x: c.x, y: c.y, kind: 'lunge' });
        }
      } else if (def.behavior === 'ranged_kiter') {
        // Keeps optimal standoff band: backs away if too close, strafes at ideal range
        if (dist < prefPx * 0.72) {
          c.vx = -(dx / dist) * def.speed * 0.9;
          c.vy = -(dy / dist) * def.speed * 0.9;
        } else if (dist > prefPx * 1.15) {
          c.vx = (dx / dist) * def.speed * 0.9;
          c.vy = (dy / dist) * def.speed * 0.9;
        } else {
          // Strafe orbit
          c.vx = (-dy / dist) * def.speed * 0.55;
          c.vy = (dx / dist) * def.speed * 0.55;
        }

        if (distTiles <= def.preferredRangeTiles * 1.3 && c.cooldownTimer <= 0 && canClaimToken) {
          if (!c.hasAttackToken) {
            c.hasAttackToken = true;
            activeTokens++;
          }
          c.aiState = 'windup';
          c.stateTimer = def.windupSeconds;
          c.targetX = playerX;
          c.targetY = playerY;
          c.vx = 0;
          c.vy = 0;
          events.telegraphStarted.push({ x: c.x, y: c.y, kind: 'spore' });
        }
      } else if (def.behavior === 'los_charger') {
        // Heavy deliberate approach, then locks a clear charge vector telegraph
        c.vx = (dx / dist) * def.speed * 0.85 * diffScale;
        c.vy = (dy / dist) * def.speed * 0.85 * diffScale;

        if (distTiles <= def.preferredRangeTiles && c.cooldownTimer <= 0 && canClaimToken) {
          if (!c.hasAttackToken) {
            c.hasAttackToken = true;
            activeTokens++;
          }
          c.aiState = 'windup';
          c.stateTimer = def.windupSeconds;
          c.targetX = playerX;
          c.targetY = playerY;
          c.vx = 0;
          c.vy = 0;
          events.telegraphStarted.push({ x: c.x, y: c.y, kind: 'charge' });
        }
      }
    } else if (c.aiState === 'windup') {
      c.vx = 0;
      c.vy = 0;
      c.stateTimer -= dt;
      if (def.behavior !== 'los_charger') {
        c.facingAngle = Math.atan2(playerY - c.y, playerX - c.x);
        c.targetX = playerX;
        c.targetY = playerY;
      }
      if (c.stateTimer <= 0) {
        c.aiState = 'attack';
        const adx = c.targetX - c.x;
        const ady = c.targetY - c.y;
        const adist = Math.hypot(adx, ady) || 1;
        c.facingAngle = Math.atan2(ady, adx);

        if (def.behavior === 'chaser') {
          c.vx = (adx / adist) * def.speed * 2.35;
          c.vy = (ady / adist) * def.speed * 2.35;
          c.stateTimer = 0.24;
        } else if (def.behavior === 'ranged_kiter') {
          const speed = 340 * diffScale;
          events.spawnedProjectiles.push({
            uid: `proj_${c.uid}_${Math.round(c.x)}_${Math.round(c.y)}_${Math.floor(rngNext() * 9999)}`,
            x: c.x,
            y: c.y,
            vx: (adx / adist) * speed,
            vy: (ady / adist) * speed,
            damage: Math.round(def.contactDamage * diffScale),
            color: def.accentColor,
            ttl: 2.2,
            fromPlayer: false,
            appliesStatus: 'spore_poison',
          });
          c.stateTimer = 0.12;
        } else if (def.behavior === 'los_charger') {
          c.vx = (adx / adist) * def.speed * 4.1 * diffScale;
          c.vy = (ady / adist) * def.speed * 4.1 * diffScale;
          c.stateTimer = 0.55;
        }
      }
    } else if (c.aiState === 'attack') {
      c.stateTimer -= dt;
      const hitRadius = def.sizePx * 0.45 + 24;
      if (def.behavior !== 'ranged_kiter' && dist < hitRadius) {
        events.playerHitDamage = Math.max(
          events.playerHitDamage,
          Math.round(def.contactDamage * diffScale)
        );
        events.playerHitSource = def.name;
        c.aiState = 'recover';
        c.stateTimer = 0.7;
        c.cooldownTimer = def.attackCooldownSeconds;
        c.vx *= -0.2;
        c.vy *= -0.2;
      } else if (c.stateTimer <= 0) {
        c.aiState = 'recover';
        c.stateTimer = def.behavior === 'los_charger' ? 0.95 : 0.45;
        c.cooldownTimer = def.attackCooldownSeconds;
        c.vx *= 0.2;
        c.vy *= 0.2;
      }
    } else if (c.aiState === 'recover') {
      c.vx *= Math.pow(0.05, dt);
      c.vy *= Math.pow(0.05, dt);
      c.stateTimer -= dt;
      if (c.stateTimer <= 0) {
        if (c.hasAttackToken) {
          c.hasAttackToken = false;
          activeTokens = Math.max(0, activeTokens - 1);
        }
        c.aiState = 'pursue';
      }
    }

    // Apply movement with tight sub-tile footprint circle sliding
    if (Math.abs(c.vx) > 0.5 || Math.abs(c.vy) > 0.5) {
      const nextX = c.x + c.vx * dt;
      const nextY = c.y + c.vy * dt;
      const creatureRadius = Math.max(14, Math.min(26, def.sizePx * 0.19));
      const resolved = resolveCircleWorldCollision(region, nextX, nextY, creatureRadius, tileSize, 10);
      c.x = resolved.x;
      c.y = resolved.y;

      if (resolved.collided && c.aiState === 'attack' && def.behavior === 'los_charger') {
        c.aiState = 'recover';
        c.stateTimer = 1.1;
        c.cooldownTimer = def.attackCooldownSeconds;
        c.vx = 0;
        c.vy = 0;
      }
    }
  }

  return events;
}

export function isValidTileId(id: string): id is TileId {
  return Object.prototype.hasOwnProperty.call(TILES, id);
}

export function isValidItemId(id: string): id is ItemId {
  return Object.prototype.hasOwnProperty.call(ITEMS, id);
}

export function isValidObjectId(id: string): id is ObjectDefId {
  return Object.prototype.hasOwnProperty.call(OBJECTS, id);
}
