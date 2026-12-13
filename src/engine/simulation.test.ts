import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultConfig, validateRegistries } from '../data/config';
import { CREATURES, OBJECTS } from '../data/definitions';
import type { CreatureInstance, PlacedObjectInstance } from '../data/types';
import {
  addItemToInventory,
  canCraftRecipe,
  consumeItemAtSlot,
  countItemInInventory,
  craftRecipe,
  createInitialInventory,
  createInitialPlayer,
  equipInventorySlot,
  evaluateObjectHarvest,
  findFirstConsumableSlot,
  getObjectWorldCollider,
  isProjectileBlockedByWorld,
  resolveCircleWorldCollision,
  stepCreaturesAI,
  swapInventorySlots,
} from './simulation';
import { createWorldTopology, expandWorldTopology, generateRegion } from './worldGen';

test('all content registries pass cross-reference validation with zero errors', () => {
  const issues = validateRegistries();
  const errors = issues.filter((i) => i.severity === 'error');
  assert.equal(errors.length, 0, `Registry validation errors: ${JSON.stringify(errors)}`);
});

test('world topology and region generation are 100% deterministic for the same seed', () => {
  const cfg = createDefaultConfig();
  const topoA = createWorldTopology('VALLEY-42', cfg);
  const topoB = createWorldTopology('VALLEY-42', cfg);

  assert.equal(topoA.numericSeed, topoB.numericSeed);
  assert.deepEqual(Object.keys(topoA.topology), Object.keys(topoB.topology));

  const regA = generateRegion(topoA.topology[topoA.startRegionId], cfg);
  const regB = generateRegion(topoB.topology[topoB.startRegionId], cfg);
  assert.deepEqual(regA.tiles, regB.tiles);
  assert.equal(regA.objects.length, regB.objects.length);
  assert.deepEqual(regA.landmarksPlaced, regB.landmarksPlaced);

  // Different seed produces distinct derived region seed
  const topoC = createWorldTopology('DIFFERENT-99', cfg);
  assert.notEqual(topoA.topology.surf_0_0.regionSeed, topoC.topology.surf_0_0.regionSeed);
});

test('finite world topology expands deterministically without breaking existing links', () => {
  const cfg = createDefaultConfig();
  const { numericSeed, topology } = createWorldTopology('EXPAND-101', cfg);
  const expanded = expandWorldTopology(topology, numericSeed, 'surf_0_0', 'south');
  assert.ok(expanded, 'Expected south expansion from surf_0_0 to succeed');
  assert.equal(expanded.newRegion.id, 'surf_0_1');
  assert.ok(
    expanded.updatedTopology.surf_0_0.links.some((l) => l.direction === 'south' && l.targetRegionId === 'surf_0_1')
  );
  assert.ok(
    expanded.updatedTopology.surf_0_1.links.some((l) => l.direction === 'north' && l.targetRegionId === 'surf_0_0')
  );
});

test('hybrid mining enforces tool tier requirements across geological strata', () => {
  const makeObj = (defId: PlacedObjectInstance['defId']): PlacedObjectInstance => ({
    uid: 'test',
    defId,
    tx: 1,
    ty: 1,
    hp: OBJECTS[defId].maxHp,
    maxHp: OBJECTS[defId].maxHp,
    variant: 0,
  });

  const limestone = makeObj('limestone_boulder');
  const ironVein = makeObj('iron_vein');
  const crystal = makeObj('crystal_cluster');

  // Bare hand (tier 0) cannot break limestone (tier 1)
  assert.equal(evaluateObjectHarvest(limestone, null).allowed, false);
  // Wood pickaxe (tier 1) breaks limestone, blocked on iron vein (tier 2)
  assert.equal(evaluateObjectHarvest(limestone, { itemId: 'wood_pickaxe', count: 1 }).allowed, true);
  assert.equal(evaluateObjectHarvest(ironVein, { itemId: 'wood_pickaxe', count: 1 }).allowed, false);
  // Stone pickaxe (tier 2) breaks iron vein, blocked on crystal (tier 3)
  assert.equal(evaluateObjectHarvest(ironVein, { itemId: 'stone_pickaxe', count: 1 }).allowed, true);
  assert.equal(evaluateObjectHarvest(crystal, { itemId: 'stone_pickaxe', count: 1 }).allowed, false);
  // Iron pickaxe (tier 3) breaks crystal cluster
  assert.equal(evaluateObjectHarvest(crystal, { itemId: 'iron_pickaxe', count: 1 }).allowed, true);
});

test('crafting consumes ingredients and outputs stacked or tool items accurately', () => {
  const inv = createInitialInventory();
  // Starter inventory has 6 wood_log, 4 stone_chunk, 4 plant_fiber
  addItemToInventory(inv, 'stone_chunk', 4); // now 8 stone
  const stoneBefore = countItemInInventory(inv, 'stone_chunk');
  assert.equal(stoneBefore, 8);

  const res = craftRecipe(inv, 'craft_stone_pickaxe');
  assert.equal(res.ok, true);
  assert.equal(countItemInInventory(inv, 'stone_pickaxe'), 1);
  assert.equal(countItemInInventory(inv, 'stone_chunk'), 2);
});

test('three distinct enemy archetypes execute distinct AI policies and respect attack token pool', () => {
  const cfg = createDefaultConfig();
  cfg.gameplay.maxConcurrentEnemyAttackers = 2;
  const { topology } = createWorldTopology('AI-TEST', cfg);
  const region = generateRegion(topology.cav_0_0, cfg);
  region.creatures = [];

  const ts = cfg.worldGen.tileSizePx;
  const px = (region.spawnPoint.tx + 0.5) * ts;
  const py = (region.spawnPoint.ty + 0.5) * ts;

  const mkCreature = (uid: string, defId: CreatureInstance['defId'], dxTiles: number): CreatureInstance => ({
    uid,
    defId,
    x: px + dxTiles * ts,
    y: py,
    vx: 0,
    vy: 0,
    hp: CREATURES[defId].maxHp,
    maxHp: CREATURES[defId].maxHp,
    facingAngle: Math.PI,
    aiState: 'pursue',
    stateTimer: 0,
    cooldownTimer: 0,
    targetX: px,
    targetY: py,
    hitFlashTimer: 0,
    deathTimer: 0,
    patrolOriginX: px + dxTiles * ts,
    patrolOriginY: py,
    hasAttackToken: false,
  });

  // Put 3 creatures in attack range with token cap = 2
  region.creatures.push(
    mkCreature('c1', 'cave_skitterer', 1.0),
    mkCreature('c2', 'spore_spitter', 3.5),
    mkCreature('c3', 'stone_charger', 3.0)
  );

  const ev = stepCreaturesAI(region, px, py, 0.05, cfg, () => 0.5);
  const tokenHolders = region.creatures.filter((c) => c.hasAttackToken).length;
  assert.equal(tokenHolders, 2, 'Attack token pool must cap simultaneous windups to 2');
  assert.equal(ev.telegraphStarted.length, 2);

  // Advance spore spitter through its windup to verify ranged projectile spawn
  const spitter = region.creatures.find((c) => c.defId === 'spore_spitter')!;
  spitter.aiState = 'windup';
  spitter.stateTimer = 0.01;
  const ev2 = stepCreaturesAI(region, px, py, 0.05, cfg, () => 0.5);
  assert.ok(ev2.spawnedProjectiles.length >= 1, 'Spore Spitter must fire a ranged projectile after windup');
});

test('sub-tile footprint collisions allow walking through tree canopy air while blocking physical trunks', () => {
  const cfg = createDefaultConfig();
  const ts = cfg.worldGen.tileSizePx; // 96
  const { topology } = createWorldTopology('COLLIDE-TEST', cfg);
  const region = generateRegion(topology.surf_0_0, cfg);
  region.tiles.fill('meadow_grass');
  region.objects = [
    {
      uid: 'pine_1',
      defId: 'pine_tree',
      tx: 10,
      ty: 10,
      hp: OBJECTS.pine_tree.maxHp,
      maxHp: OBJECTS.pine_tree.maxHp,
      variant: 0,
    },
    {
      uid: 'boulder_1',
      defId: 'limestone_boulder',
      tx: 14,
      ty: 10,
      hp: OBJECTS.limestone_boulder.maxHp,
      maxHp: OBJECTS.limestone_boulder.maxHp,
      variant: 0,
    },
  ];

  const pineCol = getObjectWorldCollider(region.objects[0], ts)!;
  assert.equal(pineCol.shape, 'circle');
  if (pineCol.shape !== 'circle') throw new Error('Expected circle collider on pine_tree');
  assert.ok(pineCol.r < ts * 0.25, 'Pine trunk collider must be much narrower than a full tile');

  // Standing in the upper half of the pine tile (behind trunk, in canopy air) must NOT be pushed away
  const canopyAirX = (10 + 0.5) * ts;
  const canopyAirY = (10 + 0.15) * ts;
  const freePos = resolveCircleWorldCollision(region, canopyAirX, canopyAirY, 15, ts, 16);
  assert.equal(freePos.x, canopyAirX);
  assert.equal(freePos.y, canopyAirY);

  // Walking directly into the physical trunk center MUST push the foot circle outside the trunk radius
  const pushed = resolveCircleWorldCollision(region, pineCol.cx + 4, pineCol.cy - 16, 15, ts, 16);
  const footDist = Math.hypot(pushed.x - pineCol.cx, pushed.y + 16 - pineCol.cy);
  assert.ok(footDist >= pineCol.r + 15 - 0.5, 'Foot circle must be resolved cleanly outside pine trunk');

  // Projectile flies cleanly through canopy air above the trunk, but hits the solid boulder core
  assert.equal(isProjectileBlockedByWorld(region, canopyAirX, canopyAirY, ts), false);
  const boulderCol = getObjectWorldCollider(region.objects[1], ts)!;
  assert.equal(boulderCol.shape, 'circle');
  if (boulderCol.shape !== 'circle') throw new Error('Expected circle collider on limestone_boulder');
  assert.equal(isProjectileBlockedByWorld(region, boulderCol.cx, boulderCol.cy, ts), true);
});

test('swapInventorySlots swaps distinct items, moves into empty slots, and merges partial stacks', () => {
  const inv = createInitialInventory();
  const res1 = swapInventorySlots(inv, 0, 1);
  assert.equal(res1.changed, true);
  assert.equal(res1.action, 'swap');
  assert.equal(inv[0]?.itemId, 'timber_axe');
  assert.equal(inv[1]?.itemId, 'wood_pickaxe');

  const res2 = swapInventorySlots(inv, 1, 10);
  assert.equal(res2.changed, true);
  assert.equal(inv[1], null);
  assert.equal(inv[10]?.itemId, 'wood_pickaxe');

  inv[11] = { itemId: 'wild_berry', count: 35 };
  inv[12] = { itemId: 'wild_berry', count: 10 };
  const res3 = swapInventorySlots(inv, 12, 11);
  assert.equal(res3.changed, true);
  assert.equal(res3.action, 'merge');
  assert.equal(inv[11]?.count, 40);
  assert.equal(inv[12]?.count, 5);

  inv[13] = { itemId: 'wild_berry', count: 3 };
  const res4 = swapInventorySlots(inv, 13, 12);
  assert.equal(res4.action, 'merge');
  assert.equal(inv[12]?.count, 8);
  assert.equal(inv[13], null);
});

test('equipInventorySlot selects hotbar slots directly and promotes reserve satchel items onto hotbar', () => {
  const inv = createInitialInventory();
  inv[9] = { itemId: 'stone_spear', count: 1 };

  const eqEmpty = equipInventorySlot(inv, 9, 0);
  assert.equal(eqEmpty.moved, true);
  assert.equal(eqEmpty.activeHotbarIndex, 7);
  assert.equal(inv[7]?.itemId, 'stone_spear');
  assert.equal(inv[9], null);

  inv[12] = { itemId: 'iron_pickaxe', count: 1 };
  const eqFull = equipInventorySlot(inv, 12, 0);
  assert.equal(eqFull.moved, true);
  assert.equal(eqFull.activeHotbarIndex, 0);
  assert.equal(inv[0]?.itemId, 'iron_pickaxe');
  assert.equal(inv[12]?.itemId, 'wood_pickaxe');

  const eqDirect = equipInventorySlot(inv, 1, 0);
  assert.equal(eqDirect.moved, false);
  assert.equal(eqDirect.activeHotbarIndex, 1);
});

test('consumeItemAtSlot restores HP and Stamina from exact slot and refuses waste when full', () => {
  const cfg = createDefaultConfig();
  const player = createInitialPlayer('surf_0_0', { tx: 10, ty: 10 }, cfg);
  player.inventory[10] = { itemId: 'wild_berry', count: 2 };
  assert.equal(findFirstConsumableSlot(player.inventory), 3);

  const fullRes = consumeItemAtSlot(player, 3);
  assert.equal(fullRes.consumed, false);
  assert.equal(fullRes.reason, 'full');
  assert.equal(player.inventory[3]?.count, 4);
  assert.equal(player.inventory[10]?.count, 2);

  const toolRes = consumeItemAtSlot(player, 0);
  assert.equal(toolRes.consumed, false);
  assert.equal(toolRes.reason, 'not_consumable');

  player.hp = 70;
  player.stamina = 60;
  const eatRes = consumeItemAtSlot(player, 10);
  assert.equal(eatRes.consumed, true);
  assert.equal(eatRes.hpRestored, 18);
  assert.equal(eatRes.staminaRestored, 25);
  assert.equal(player.hp, 88);
  assert.equal(player.stamina, 85);
  assert.equal(player.inventory[10]?.count, 1);
  assert.equal(player.inventory[3]?.count, 4);

  const eatLast = consumeItemAtSlot(player, 10);
  assert.equal(eatLast.consumed, true);
  assert.equal(player.inventory[10], null);
  assert.equal(player.hp, 100);
  assert.equal(player.stamina, 100);
});

