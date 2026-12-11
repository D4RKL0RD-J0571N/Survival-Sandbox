/**
 * Pure, renderer-independent movement, facing, and tile-collision math.
 * Used both by Phaser integration (velocity/facing/spawn checks) and by
 * deterministic unit tests without requiring a browser or canvas.
 */

import type { CardinalDirection } from '../core/eventBus';
import type { RegionState } from '../runtime/regionState';

export interface MovementInput {
  readonly up: boolean;
  readonly down: boolean;
  readonly left: boolean;
  readonly right: boolean;
}

export interface VelocityVector {
  readonly vx: number;
  readonly vy: number;
  readonly isMoving: boolean;
}

export interface AabbHitbox {
  readonly halfWidth: number;
  readonly halfHeight: number;
}

export interface SpawnValidationResult {
  readonly valid: boolean;
  readonly reason?: string;
}

/**
 * Computes normalized 4-directional (with diagonal normalization) velocity
 * from directional key intents and configurable move speed.
 */
export function computeMovementVelocity(
  input: MovementInput,
  speedPxPerSec: number,
): VelocityVector {
  const rawX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const rawY = (input.down ? 1 : 0) - (input.up ? 1 : 0);

  if (rawX === 0 && rawY === 0) {
    return { vx: 0, vy: 0, isMoving: false };
  }

  const length = Math.hypot(rawX, rawY);
  return {
    vx: (rawX / length) * speedPxPerSec,
    vy: (rawY / length) * speedPxPerSec,
    isMoving: true,
  };
}

/**
 * Resolves the cardinal facing direction from current movement vector,
 * preserving the previous facing direction when stationary.
 */
export function resolveFacingDirection(
  vx: number,
  vy: number,
  previousFacing: CardinalDirection,
): CardinalDirection {
  if (vx === 0 && vy === 0) {
    return previousFacing;
  }
  if (Math.abs(vx) >= Math.abs(vy)) {
    return vx > 0 ? 'right' : 'left';
  }
  return vy > 0 ? 'down' : 'up';
}

/**
 * Checks whether an AABB centered at (centerX, centerY) overlaps any solid tile
 * or out-of-bounds region perimeter.
 */
export function collidesWithSolidTerrain(
  region: RegionState,
  centerX: number,
  centerY: number,
  hitbox: AabbHitbox,
): boolean {
  const eps = 0.001;
  const minX = centerX - hitbox.halfWidth + eps;
  const maxX = centerX + hitbox.halfWidth - eps;
  const minY = centerY - hitbox.halfHeight + eps;
  const maxY = centerY + hitbox.halfHeight - eps;

  if (minX < 0 || minY < 0 || maxX >= region.worldWidthPx || maxY >= region.worldHeightPx) {
    return true;
  }

  const startTileX = Math.floor(minX / region.tileSize);
  const endTileX = Math.floor(maxX / region.tileSize);
  const startTileY = Math.floor(minY / region.tileSize);
  const endTileY = Math.floor(maxY / region.tileSize);

  for (let ty = startTileY; ty <= endTileY; ty++) {
    for (let tx = startTileX; tx <= endTileX; tx++) {
      if (region.isSolidAt(tx, ty)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Axis-separated AABB movement solver for pure headless simulation & testing.
 * Clamps dt <= 0.05s to prevent tunneling on frame hiccups and allows smooth wall sliding.
 */
export function resolveGridMovement(
  region: RegionState,
  startX: number,
  startY: number,
  vx: number,
  vy: number,
  rawDtSec: number,
  hitbox: AabbHitbox,
): { readonly x: number; readonly y: number; readonly blockedX: boolean; readonly blockedY: boolean } {
  const dt = Math.min(Math.max(rawDtSec, 0), 0.05);
  let x = startX;
  let y = startY;
  let blockedX = false;
  let blockedY = false;

  if (vx !== 0) {
    const candidateX = x + vx * dt;
    if (!collidesWithSolidTerrain(region, candidateX, y, hitbox)) {
      x = candidateX;
    } else {
      blockedX = true;
    }
  }

  if (vy !== 0) {
    const candidateY = y + vy * dt;
    if (!collidesWithSolidTerrain(region, x, candidateY, hitbox)) {
      y = candidateY;
    } else {
      blockedY = true;
    }
  }

  return { x, y, blockedX, blockedY };
}

/**
 * Ensures the spawn tile and its immediate 4 cardinal neighbors are walkable
 * so the player never spawns trapped or facing into a wall.
 */
export function validateSpawnPoint(
  region: RegionState,
  tileX: number,
  tileY: number,
): SpawnValidationResult {
  if (!region.isInBounds(tileX, tileY)) {
    return { valid: false, reason: `Spawn (${tileX}, ${tileY}) is out of bounds.` };
  }
  if (region.isSolidAt(tileX, tileY)) {
    return { valid: false, reason: `Spawn (${tileX}, ${tileY}) is on solid terrain.` };
  }
  const neighbors: ReadonlyArray<readonly [number, number]> = [
    [tileX, tileY - 1],
    [tileX, tileY + 1],
    [tileX - 1, tileY],
    [tileX + 1, tileY],
  ];
  for (const [nx, ny] of neighbors) {
    if (region.isSolidAt(nx, ny)) {
      return {
        valid: false,
        reason: `Spawn (${tileX}, ${tileY}) has blocked adjacent tile (${nx}, ${ny}).`,
      };
    }
  }
  return { valid: true };
}
