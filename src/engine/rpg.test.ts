import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultConfig, SAVE_SCHEMA_VERSION } from '../data/config';
import {
  allocateAttributePoint,
  applyOrRefreshStatus,
  calculateIncomingPlayerDamage,
  calculatePlayerAttackDamage,
  canUnlockPerk,
  computeDerivedStats,
  createInitialRpgState,
  equipGearFromInventory,
  grantActorXp,
  grantSkillXp,
  MAX_CHARACTER_LEVEL,
  tickSurvivalAndStatuses,
  unequipGearToInventory,
  unlockPerk,
  xpRequiredForLevel,
} from './rpg';
import { migrateRegionState, migrateWorldSaveData } from './migration';
import {
  addItemToInventory,
  consumeItemAtSlot,
  countItemInInventory,
  craftRecipe,
  createEmptyContainer,
  createInitialInventory,
  createInitialPlayer,
  quickTransferSlot,
} from './simulation';

test('grantActorXp loops across multi-level thresholds and caps cleanly at MAX_CHARACTER_LEVEL', () => {
  const rpg = createInitialRpgState();
  const lvl1Threshold = xpRequiredForLevel(1);
  const lvl2Threshold = xpRequiredForLevel(2);

  const res = grantActorXp(rpg, lvl1Threshold + lvl2Threshold + 10);
  assert.equal(res.levelsGained, 2);
  assert.equal(rpg.level, 3);
  assert.equal(rpg.xp, 10);
  assert.equal(rpg.attributePoints, 4);
  assert.equal(rpg.perkPoints, 2);

  const maxRes = grantActorXp(rpg, 9_999_999);
  assert.equal(rpg.level, MAX_CHARACTER_LEVEL);
  assert.equal(rpg.xp, 0);
  assert.ok(maxRes.levelsGained > 0);

  const overMax = grantActorXp(rpg, 500);
  assert.equal(overMax.levelsGained, 0);
  assert.equal(overMax.xpAdded, 0);
});

test('use-based skills rank up independently, award bonus actor XP, and gate perks', () => {
  const rpg = createInitialRpgState();
  // Prospector's Eye requires Mining Rank 2 + 1 perk point
  assert.equal(canUnlockPerk(rpg, 'prospector_eye').allowed, false);

  grantActorXp(rpg, xpRequiredForLevel(1)); // Level 2, 1 perk point, Mining still Rank 1
  const blocked = unlockPerk(rpg, 'prospector_eye');
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason ?? '', /Mining Rank 2/);

  const skRes = grantSkillXp(rpg, 'mining', 60);
  assert.ok(skRes.newSkillLevel >= 2);
  assert.ok(skRes.actorLevelResult.xpAdded >= 25);

  const unlocked = unlockPerk(rpg, 'prospector_eye');
  assert.equal(unlocked.ok, true);
  assert.ok(rpg.unlockedPerks.includes('prospector_eye'));
  assert.equal(rpg.perkPoints, 0);
});

test('attribute allocation and equipment swaps recompute derived combat and survival stats', () => {
  const cfg = createDefaultConfig();
  const inv = createInitialInventory();
  const rpg = createInitialRpgState();

  inv[9] = { itemId: 'copper_cuirass', count: 1 };
  inv[10] = { itemId: 'lumen_charm', count: 1 };
  inv[11] = { itemId: 'iron_mail', count: 1 };

  grantActorXp(rpg, xpRequiredForLevel(1)); // +2 attr pts, +1 perk pt (Lv 2)
  assert.equal(allocateAttributePoint(rpg, 'might').ok, true);
  assert.equal(allocateAttributePoint(rpg, 'endurance').ok, true);
  assert.equal(allocateAttributePoint(rpg, 'agility').ok, false); // out of points
  assert.equal(unlockPerk(rpg, 'iron_skin').ok, true);

  assert.equal(equipGearFromInventory(inv, rpg, 9).ok, true);
  assert.equal(inv[9], null);
  assert.equal(rpg.equipment.armor?.itemId, 'copper_cuirass');

  assert.equal(equipGearFromInventory(inv, rpg, 10).ok, true);
  assert.equal(rpg.equipment.charm?.itemId, 'lumen_charm');

  // Swap copper_cuirass with iron_mail atomically
  const swapRes = equipGearFromInventory(inv, rpg, 11);
  assert.equal(swapRes.ok, true);
  assert.equal(swapRes.swappedOutItemId, 'copper_cuirass');
  assert.equal(rpg.equipment.armor?.itemId, 'iron_mail');
  assert.equal(inv[11]?.itemId, 'copper_cuirass');

  const derived = computeDerivedStats(rpg, { itemId: 'copper_blade', count: 1 }, cfg);
  // Base 100 + 12 (END) + 15 (Iron Hide) + 25 (Iron Mail) + 10 (Lumen Charm) = 162 Max HP
  assert.equal(derived.maxHp, 162);
  // Armor: 8 (Iron Mail) + 2 (Lumen Charm) + 4 (Iron Hide) = 14
  assert.equal(derived.armor, 14);
  assert.ok(derived.critChance > 0.14);

  const atkCrit = calculatePlayerAttackDamage(22, derived, 4, 0.01);
  assert.equal(atkCrit.isCrit, true);
  assert.ok(atkCrit.damage > 25);

  const incoming = calculateIncomingPlayerDamage(18, derived);
  assert.equal(incoming.damage, 4);
  assert.equal(incoming.absorbed, 14);

  // Unequip fails safely when satchel is full
  for (let i = 0; i < inv.length; i++) {
    if (!inv[i]) inv[i] = { itemId: 'stone_chunk', count: 1 };
  }
  const fullUnequip = unequipGearToInventory(inv, rpg, 'armor');
  assert.equal(fullUnequip.ok, false);
  assert.equal(rpg.equipment.armor?.itemId, 'iron_mail');
});

test('survival loop ticks hunger, environmental chill, hearth warmth, poison DoT, and food cures', () => {
  const cfg = createDefaultConfig();
  const player = createInitialPlayer('surf_0_0', { tx: 10, ty: 10 }, cfg);
  const derived = computeDerivedStats(player.rpg, null, cfg);

  // Underground in the dark triggers Cavern Chill
  tickSurvivalAndStatuses(player, derived, {
    sprinting: true,
    nearHearth: false,
    nearLightOrWarmth: false,
    isUnderground: true,
    hasChillImmunity: false,
    dt: 1.0,
  });
  assert.ok(player.rpg.hunger < 100);
  assert.ok(player.rpg.statusEffects.some((s) => s.id === 'cavern_chill'));

  // Low hunger applies Hungry debuff
  player.rpg.hunger = 15;
  applyOrRefreshStatus(player.rpg, 'spore_poison', 5.0, 'Spore Spitter');
  const hpBefore = player.hp;
  const res = tickSurvivalAndStatuses(player, derived, {
    sprinting: false,
    nearHearth: false,
    nearLightOrWarmth: true,
    isUnderground: false,
    hasChillImmunity: false,
    dt: 1.0,
  });
  assert.ok(res.poisonDamageApplied > 2.0);
  assert.ok(player.hp < hpBefore);
  assert.ok(player.rpg.statusEffects.some((s) => s.id === 'hungry'));
  assert.equal(
    player.rpg.statusEffects.some((s) => s.id === 'cavern_chill'),
    false
  );

  // Eating a Field Ration restores 48 hunger, clears Hungry & cures Spore Toxin
  player.inventory[8] = { itemId: 'field_ration', count: 1 };
  const eat = consumeItemAtSlot(player, 8, derived.healingEffectiveness);
  assert.equal(eat.consumed, true);
  assert.equal(eat.hungerRestored, 48);
  assert.ok(eat.curedStatuses.includes('spore_poison'));
  assert.equal(
    player.rpg.statusEffects.some((s) => s.id === 'spore_poison'),
    false
  );
  assert.equal(
    player.rpg.statusEffects.some((s) => s.id === 'hungry'),
    false
  );

  // Eating a berry raises hunger above 75 and triggers Well Fed
  player.rpg.hunger = 70;
  player.inventory[9] = { itemId: 'wild_berry', count: 1 };
  const eatBerry = consumeItemAtSlot(player, 9, derived.healingEffectiveness);
  assert.equal(eatBerry.consumed, true);
  assert.ok(player.rpg.hunger >= 75);
  assert.ok(player.rpg.statusEffects.some((s) => s.id === 'well_fed'));
});

test('crafting enforces requiresWorkbench for Tier 2/3 RPG gear and quickTransferSlot moves items between chests', () => {
  const inv = createInitialInventory();
  addItemToInventory(inv, 'copper_ore', 8);
  addItemToInventory(inv, 'stone_chunk', 4);

  const blocked = craftRecipe(inv, 'craft_copper_blade', false);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason ?? '', /Workbench/i);

  const crafted = craftRecipe(inv, 'craft_copper_blade', true);
  assert.equal(crafted.ok, true);
  assert.equal(countItemInInventory(inv, 'copper_blade'), 1);

  const chest = createEmptyContainer();
  const bladeIdx = inv.findIndex((s) => s?.itemId === 'copper_blade');
  assert.ok(bladeIdx >= 0);

  const storeRes = quickTransferSlot(inv, bladeIdx, chest);
  assert.equal(storeRes.moved, 1);
  assert.equal(inv[bladeIdx], null);
  assert.equal(chest[0]?.itemId, 'copper_blade');

  const takeRes = quickTransferSlot(chest, 0, inv);
  assert.equal(takeRes.moved, 1);
  assert.equal(chest[0], null);
  assert.equal(countItemInInventory(inv, 'copper_blade'), 1);
});

test('v1 IndexedDB world and region saves migrate cleanly to v2 without losing player state', () => {
  const cfg = createDefaultConfig();
  const legacyWorld = {
    schemaVersion: 1,
    worldId: 'world_legacy_1',
    worldName: 'Old Frontier',
    worldSeed: 'LEGACY-1',
    numericSeed: 12345,
    createdAt: 1000,
    updatedAt: 2000,
    dayCount: 4,
    timeOfDay: 0.5,
    topology: {},
    player: {
      x: 500,
      y: 600,
      facingX: 0,
      facingY: 1,
      hp: 84,
      maxHp: 100,
      stamina: 90,
      maxStamina: 100,
      activeHotbarIndex: 2,
      inventory: createInitialInventory(),
      activeRegionId: 'surf_0_0',
      respawnRegionId: 'surf_0_0',
      respawnTile: { tx: 16, ty: 16 },
    },
    stats: {
      daysSurvived: 4,
      regionsDiscovered: 2,
      maxDepthReached: 1,
      resourcesGathered: 42,
      structuresBuilt: 5,
      creaturesDefeated: 3,
    },
    configSnapshot: cfg,
  };

  const migratedWorld = migrateWorldSaveData(legacyWorld)!;
  assert.equal(migratedWorld.schemaVersion, SAVE_SCHEMA_VERSION);
  assert.equal(migratedWorld.player.hp, 84);
  assert.equal(migratedWorld.player.activeHotbarIndex, 2);
  assert.equal(migratedWorld.player.rpg.level, 1);
  assert.equal(migratedWorld.player.rpg.hunger, 100);
  assert.equal(migratedWorld.player.rpg.equipment.armor, null);

  const legacyRegion = {
    worldId: 'world_legacy_1',
    regionId: 'surf_0_0',
    regionSeed: 999,
    width: 32,
    height: 32,
    tiles: ['meadow_grass'],
    objects: [],
    creatures: [],
    spawnPoint: { tx: 16, ty: 16 },
    landmarksPlaced: ['waystone_shrine'],
    modifiedByPlayer: true,
    savedAt: 2000,
  };

  const migratedRegion = migrateRegionState(legacyRegion)!;
  assert.deepEqual(migratedRegion.containers, {});
  assert.equal(migratedRegion.regionId, 'surf_0_0');
});
