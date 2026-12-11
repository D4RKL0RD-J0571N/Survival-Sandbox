import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameSession } from '../runtime/gameSession';
import {
  computeMovementVelocity,
  resolveFacingDirection,
  resolveGridMovement,
  validateSpawnPoint,
} from './movement';
import { TERRAIN_IDS } from '../definitions/terrainDefinitions';

test('computeMovementVelocity normalizes diagonal movement to exact configured speed', () => {
  const speed = 100;
  const cardinal = computeMovementVelocity(
    { up: false, down: false, left: false, right: true },
    speed,
  );
  assert.equal(cardinal.vx, 100);
  assert.equal(cardinal.vy, 0);
  assert.equal(cardinal.isMoving, true);

  const diagonal = computeMovementVelocity(
    { up: true, down: false, left: false, right: true },
    speed,
  );
  const mag = Math.hypot(diagonal.vx, diagonal.vy);
  assert.ok(Math.abs(mag - speed) < 1e-6, `Expected diagonal magnitude ${speed}, got ${mag}`);
  assert.ok(diagonal.vx > 0 && diagonal.vy < 0);

  const opposite = computeMovementVelocity(
    { up: true, down: true, left: true, right: true },
    speed,
  );
  assert.equal(opposite.isMoving, false);
  assert.equal(opposite.vx, 0);
  assert.equal(opposite.vy, 0);
});

test('resolveFacingDirection updates facing on movement and preserves previous when idle', () => {
  assert.equal(resolveFacingDirection(0, 0, 'left'), 'left');
  assert.equal(resolveFacingDirection(80, 0, 'down'), 'right');
  assert.equal(resolveFacingDirection(-80, 0, 'down'), 'left');
  assert.equal(resolveFacingDirection(0, -80, 'down'), 'up');
  assert.equal(resolveFacingDirection(0, 80, 'up'), 'down');
});

test('prototype clearing spawn point is open on all four adjacent tiles', () => {
  const session = createGameSession();
  const check = validateSpawnPoint(
    session.region,
    session.region.spawnTile.x,
    session.region.spawnTile.y,
  );
  assert.equal(check.valid, true, check.reason);
  session.dispose();
});

test('resolveGridMovement blocks solid terrain and allows axis sliding along walls', () => {
  const session = createGameSession();
  const { region, config } = session;
  const tileSize = region.tileSize;
  const hitbox = {
    halfWidth: config.player.hitboxWidth / 2,
    halfHeight: config.player.hitboxHeight / 2,
  };

  // Verify world perimeter is solid bedrock
  assert.equal(region.getTerrainIdAt(0, 0), TERRAIN_IDS.BEDROCK);
  assert.equal(region.isSolidAt(0, 0), true);

  // Place test actor just south of the northern solid granite wall at (20, 4) -> walkable (20, 5)
  assert.equal(region.isSolidAt(20, 4), true);
  assert.equal(region.isSolidAt(20, 5), false);
  assert.equal(region.isSolidAt(21, 5), false);

  const startX = (20 + 0.5) * tileSize;
  const startY = 5 * tileSize + hitbox.halfHeight + 0.5;

  // Move diagonally up-right against the solid northern wall: Y should be blocked, X should slide right
  const result = resolveGridMovement(region, startX, startY, 100, -100, 0.05, hitbox);
  assert.equal(result.blockedY, true);
  assert.equal(result.blockedX, false);
  assert.ok(result.x > startX, 'Player should slide smoothly along the unobstructed X axis');
  assert.equal(result.y, startY);

  session.dispose();
});
