import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultConfig } from '../data/config';
import type { RegionRuntimeState, TileId } from '../data/types';
import { getObjectVisualHitbox, resolveCrosshairTarget } from './targeting';

const TEST_CONFIG = createDefaultConfig();

function makeTestRegion(): RegionRuntimeState {
  const width = 16;
  const height = 16;
  const tiles: TileId[] = new Array(width * height).fill('meadow_grass');
  tiles[8 * width + 11] = 'river_water';
  return {
    regionId: 'test_region',
    regionSeed: 1234,
    width,
    height,
    tiles,
    containers: {},
    objects: [
      {
        uid: 'pine_1',
        defId: 'pine_tree',
        tx: 9,
        ty: 8,
        hp: 45,
        maxHp: 45,
        variant: 0,
      },
      {
        uid: 'rock_far',
        defId: 'limestone_boulder',
        tx: 14,
        ty: 8,
        hp: 60,
        maxHp: 60,
        variant: 0,
      },
    ],
    creatures: [
      {
        uid: 'skit_1',
        defId: 'cave_skitterer',
        x: 7.5 * 96,
        y: 6.8 * 96,
        vx: 0,
        vy: 0,
        hp: 30,
        maxHp: 30,
        facingAngle: 0,
        aiState: 'idle',
        stateTimer: 0,
        cooldownTimer: 0,
        hitFlashTimer: 0,
        deathTimer: 0,
        targetX: 0,
        targetY: 0,
        hasAttackToken: false,
        patrolOriginX: 7.5 * 96,
        patrolOriginY: 6.8 * 96,
      },
    ],
    spawnPoint: { tx: 7, ty: 8 },
    landmarksPlaced: [],
    modifiedByPlayer: false,
    lastVisitedAt: 0,
  };
}

test('crosshair directly over a tall pine tree trunk/body (in tile above base) hits that exact pine tree', () => {
  const region = makeTestRegion();
  const ts = TEST_CONFIG.worldGen.tileSizePx;
  const playerX = 7.5 * ts;
  const playerY = 8.5 * ts;
  const pine = region.objects[0];
  const hb = getObjectVisualHitbox(pine, ts);

  // Aim at the pine trunk visually located inside tile (9, 7) — one full tile above base (9, 8)!
  const aimX = hb.groundX;
  const aimY = 7.35 * ts;
  const target = resolveCrosshairTarget(
    region,
    playerX,
    playerY,
    aimX,
    aimY,
    { itemId: 'timber_axe', count: 1 },
    TEST_CONFIG
  );

  assert.equal(target.kind, 'object');
  assert.equal(target.object?.uid, 'pine_1');
  assert.equal(target.inReach, true);
  assert.equal(target.valid, true);
  assert.equal(target.directHover, true);
});

test('crosshair over an open grass tile within reach targets that EXACT tile for excavation (not a fixed offset)', () => {
  const region = makeTestRegion();
  const ts = TEST_CONFIG.worldGen.tileSizePx;
  const playerX = 6.5 * ts;
  const playerY = 8.5 * ts;

  // Aim at tile (5, 9) ~1.4 tiles diagonally southwest
  const target = resolveCrosshairTarget(
    region,
    playerX,
    playerY,
    5.4 * ts,
    9.6 * ts,
    { itemId: 'stone_pickaxe', count: 1 },
    TEST_CONFIG
  );

  assert.equal(target.kind, 'excavate_tile');
  assert.equal(target.tx, 5);
  assert.equal(target.ty, 9);
  assert.equal(target.inReach, true);
  assert.equal(target.valid, true);
});

test('crosshair over a creature visual torso targets that exact creature', () => {
  const region = makeTestRegion();
  const ts = TEST_CONFIG.worldGen.tileSizePx;
  const playerX = 7.5 * ts;
  const playerY = 8.2 * ts;

  // Aim slightly above creature y (at its rendered upper torso)
  const target = resolveCrosshairTarget(
    region,
    playerX,
    playerY,
    7.5 * ts,
    6.6 * ts,
    { itemId: 'timber_axe', count: 1 },
    TEST_CONFIG
  );

  assert.equal(target.kind, 'creature');
  assert.equal(target.creature?.uid, 'skit_1');
  assert.equal(target.inReach, true);
});

test('crosshair over a distant out-of-reach boulder reports inReach=false instead of hitting a wrong nearby tile', () => {
  const region = makeTestRegion();
  const ts = TEST_CONFIG.worldGen.tileSizePx;
  const playerX = 4.5 * ts;
  const playerY = 8.5 * ts;

  // Aim directly at far rock at (14, 8)
  const target = resolveCrosshairTarget(
    region,
    playerX,
    playerY,
    14.5 * ts,
    8.4 * ts,
    { itemId: 'stone_pickaxe', count: 1 },
    TEST_CONFIG
  );

  assert.equal(target.kind, 'object');
  assert.equal(target.object?.uid, 'rock_far');
  assert.equal(target.inReach, false);
  assert.equal(target.valid, false);
});

test('building mode locks strictly to aimed tile and blocks water or out-of-reach tiles', () => {
  const region = makeTestRegion();
  const ts = TEST_CONFIG.worldGen.tileSizePx;
  const playerX = 9.5 * ts;
  const playerY = 8.5 * ts;

  // Water tile at (11, 8) must be invalid
  const onWater = resolveCrosshairTarget(
    region,
    playerX,
    playerY,
    11.5 * ts,
    8.5 * ts,
    { itemId: 'timber_floor_kit', count: 5 },
    TEST_CONFIG
  );
  assert.equal(onWater.kind, 'place_tile');
  assert.equal(onWater.tx, 11);
  assert.equal(onWater.ty, 8);
  assert.equal(onWater.valid, false);

  // Open meadow tile at (10, 8) must be valid
  const onGrass = resolveCrosshairTarget(
    region,
    playerX,
    playerY,
    10.5 * ts,
    8.5 * ts,
    { itemId: 'timber_floor_kit', count: 5 },
    TEST_CONFIG
  );
  assert.equal(onGrass.kind, 'place_tile');
  assert.equal(onGrass.tx, 10);
  assert.equal(onGrass.ty, 8);
  assert.equal(onGrass.valid, true);
});
