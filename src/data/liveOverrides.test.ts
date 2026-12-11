import test from 'node:test';
import assert from 'node:assert/strict';
import { CREATURES, ITEMS, OBJECTS } from './definitions';
import {
  applyDefinitionEdit,
  countActiveOverrides,
  exportOverridePack,
  importOverridePack,
  isDefinitionOverridden,
  resetAllDefinitionOverrides,
  revertDefinitionEdit,
} from './liveOverrides';

test('live definition edits apply immediately, track dirty state, and revert cleanly', () => {
  resetAllDefinitionOverrides();
  const origPower = ITEMS.wood_pickaxe.harvestPower;
  const origTier = ITEMS.wood_pickaxe.toolTier;

  const res = applyDefinitionEdit('items', 'wood_pickaxe', {
    ...ITEMS.wood_pickaxe,
    harvestPower: 64,
    toolTier: 3,
  });

  assert.equal(res.ok, true);
  assert.equal(ITEMS.wood_pickaxe.harvestPower, 64);
  assert.equal(ITEMS.wood_pickaxe.toolTier, 3);
  assert.equal(isDefinitionOverridden('items', 'wood_pickaxe'), true);
  assert.equal(countActiveOverrides(), 1);

  revertDefinitionEdit('items', 'wood_pickaxe');
  assert.equal(ITEMS.wood_pickaxe.harvestPower, origPower);
  assert.equal(ITEMS.wood_pickaxe.toolTier, origTier);
  assert.equal(isDefinitionOverridden('items', 'wood_pickaxe'), false);
  assert.equal(countActiveOverrides(), 0);
});

test('invalid reference edits are atomically rejected and rolled back', () => {
  resetAllDefinitionOverrides();
  const origName = OBJECTS.pine_tree.name;

  const badRes = applyDefinitionEdit('objects', 'pine_tree', {
    ...OBJECTS.pine_tree,
    name: 'Broken Pine',
    drops: [{ itemId: 'nonexistent_item_id', min: 1, max: 2 }],
  });

  assert.equal(badRes.ok, false);
  assert.equal(OBJECTS.pine_tree.name, origName);
  assert.equal(countActiveOverrides(), 0);
});

test('override pack export and import round-trips mid-run edits accurately', () => {
  resetAllDefinitionOverrides();
  applyDefinitionEdit('creatures', 'cave_skitterer', {
    ...CREATURES.cave_skitterer,
    speed: 245,
    maxHp: 80,
  });

  const pack = exportOverridePack();
  resetAllDefinitionOverrides();
  assert.equal(CREATURES.cave_skitterer.maxHp, 48);

  const imported = importOverridePack(pack);
  assert.equal(imported.ok, true);
  assert.equal(CREATURES.cave_skitterer.speed, 245);
  assert.equal(CREATURES.cave_skitterer.maxHp, 80);

  resetAllDefinitionOverrides();
});
