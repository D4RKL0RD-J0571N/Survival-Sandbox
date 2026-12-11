/**
 * Stable asset manifest separating content definitions from concrete file paths
 * or procedural texture generators. Definitions reference only stable asset IDs.
 */

export type AssetCategory = 'tileset' | 'spritesheet' | 'texture';

export interface ProceduralAssetDescriptor {
  readonly id: string;
  readonly category: AssetCategory;
  readonly source: 'procedural';
  readonly textureKey: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly description: string;
}

export interface ImageAssetDescriptor {
  readonly id: string;
  readonly category: AssetCategory;
  readonly source: 'image';
  readonly textureKey: string;
  readonly path: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly description: string;
}

export type AssetDescriptor = ProceduralAssetDescriptor | ImageAssetDescriptor;

export const BASE_ASSET_MANIFEST: readonly AssetDescriptor[] = [
  {
    id: 'base:asset.tileset_surface',
    category: 'tileset',
    source: 'procedural',
    textureKey: 'tileset_surface',
    frameWidth: 24,
    frameHeight: 24,
    description: '24x24 top-down surface terrain tileset (meadow, trail, loam, flagstone, water, granite, trees, rimrock, cavern arch).',
  },
  {
    id: 'base:asset.player_explorer',
    category: 'spritesheet',
    source: 'procedural',
    textureKey: 'player_explorer',
    frameWidth: 24,
    frameHeight: 24,
    description: '24x24 4-directional top-down explorer sprite sheet (3 frames per direction: idle, step-left, step-right).',
  },
  {
    id: 'base:asset.prop_campfire',
    category: 'spritesheet',
    source: 'procedural',
    textureKey: 'prop_campfire',
    frameWidth: 24,
    frameHeight: 24,
    description: '24x24 animated stone-ring campfire landmark (3 flame frames).',
  },
] as const;
