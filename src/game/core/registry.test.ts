import test from 'node:test';
import assert from 'node:assert/strict';
import { ContentRegistry } from './registry';
import { BASE_ASSET_MANIFEST } from '../assets/assetManifest';
import { BASE_TERRAIN_DEFINITIONS, TERRAIN_IDS } from '../definitions/terrainDefinitions';
import { BASE_ENTITY_DEFINITIONS } from '../definitions/entityDefinitions';
import { createGameSession, validateContentReferences } from '../runtime/gameSession';

test('ContentRegistry resolves registered stable IDs and rejects duplicates', () => {
  const registry = new ContentRegistry('Test', [
    { id: 'base:item.a', label: 'A' },
    { id: 'base:item.b', label: 'B' },
  ]);

  assert.equal(registry.size, 2);
  assert.equal(registry.get('base:item.a').label, 'A');
  assert.throws(() => registry.register({ id: 'base:item.a', label: 'Dup' }), /Duplicate/);
  assert.throws(() => registry.get('base:item.missing'), /Unknown/);
});

test('validateContentReferences detects missing asset references', () => {
  const assets = new ContentRegistry('Assets', BASE_ASSET_MANIFEST);
  const badTerrains = new ContentRegistry('Terrains', [
    {
      id: 'base:terrain.broken',
      name: 'Broken',
      tileIndex: 0,
      solid: false,
      assetId: 'base:asset.does_not_exist',
      footstepSurface: 'soft' as const,
    },
  ]);
  const entities = new ContentRegistry('Entities', BASE_ENTITY_DEFINITIONS);

  assert.throws(
    () => validateContentReferences(assets, badTerrains, entities),
    /missing asset/,
  );
});

test('createGameSession initializes valid registries, terrain tileset indices, and spawn snapshot', () => {
  const session = createGameSession();
  assert.equal(session.terrains.size, BASE_TERRAIN_DEFINITIONS.length);
  assert.equal(session.region.isSolidAt(session.region.spawnTile.x, session.region.spawnTile.y), false);

  const snapshot = session.getHudSnapshot();
  assert.equal(snapshot.regionId, 'base:region.surface_clearing');
  assert.equal(snapshot.tileX, session.config.world.spawnTile.x);
  assert.equal(snapshot.tileY, session.config.world.spawnTile.y);
  assert.equal(snapshot.terrainId, TERRAIN_IDS.STONE_FLOOR);
  session.dispose();
});
