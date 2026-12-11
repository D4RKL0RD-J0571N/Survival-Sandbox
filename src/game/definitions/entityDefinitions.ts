/**
 * Layer 1: Immutable Entity Definitions.
 */

export interface EntityDefinition {
  readonly id: string;
  readonly name: string;
  readonly category: 'player' | 'prop';
  readonly assetId: string;
}

export const ENTITY_IDS = {
  PLAYER: 'base:entity.player',
  CAMPFIRE: 'base:prop.campfire',
} as const;

export const BASE_ENTITY_DEFINITIONS: readonly EntityDefinition[] = [
  {
    id: ENTITY_IDS.PLAYER,
    name: 'Explorer',
    category: 'player',
    assetId: 'base:asset.player_explorer',
  },
  {
    id: ENTITY_IDS.CAMPFIRE,
    name: 'Stone Campfire',
    category: 'prop',
    assetId: 'base:asset.prop_campfire',
  },
] as const;
