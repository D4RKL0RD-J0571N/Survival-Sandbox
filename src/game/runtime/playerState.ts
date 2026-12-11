/**
 * Layer 3: Mutable Player Runtime Instance.
 * Stores live coordinates, facing, and tile tracking separate from EntityDefinition.
 */

import type { CardinalDirection } from '../core/eventBus';
import { ENTITY_IDS } from '../definitions/entityDefinitions';

export interface PlayerRuntimeState {
  readonly instanceId: string;
  readonly definitionId: string;
  x: number;
  y: number;
  tileX: number;
  tileY: number;
  facing: CardinalDirection;
  isMoving: boolean;
  stepAccumulatorPx: number;
}

export function createPlayerRuntimeState(
  spawnTile: { readonly x: number; readonly y: number },
  tileSize: number,
): PlayerRuntimeState {
  const x = (spawnTile.x + 0.5) * tileSize;
  const y = (spawnTile.y + 0.5) * tileSize;
  return {
    instanceId: 'entity_inst.player_1',
    definitionId: ENTITY_IDS.PLAYER,
    x,
    y,
    tileX: spawnTile.x,
    tileY: spawnTile.y,
    facing: 'down',
    isMoving: false,
    stepAccumulatorPx: 0,
  };
}
