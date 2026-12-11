import { useMemo } from 'react';
import {
  BIOMES,
  CREATURES,
  DEPTH_LAYERS,
  ITEMS,
  LANDMARKS,
  OBJECTS,
  RECIPES,
  TILES,
} from '../data/definitions';
import type {
  BiomeId,
  CreatureDefId,
  DepthLayerId,
  ItemId,
  ObjectDefId,
  TileId,
} from '../data/types';
import { ITEM_IMAGE_PATHS } from '../data/assetManifest';
import {
  getCreaturePreviewUrl,
  getObjectPreviewUrl,
  getTilePreviewUrl,
} from '../renderer/hiresAtlasBuilder';
import { ItemIcon } from './ItemIcon';

export type AssetIconKind =
  | 'item'
  | 'tile'
  | 'object'
  | 'creature'
  | 'recipe'
  | 'biome'
  | 'depth'
  | 'landmark';

interface AssetIconProps {
  kind: AssetIconKind;
  id: string;
  className?: string;
}

const DEPTH_SAMPLE_TILE: Record<DepthLayerId, TileId> = {
  depth_0_surface: 'meadow_grass',
  depth_1_caverns: 'limestone_floor',
  depth_2_vault: 'basalt_floor',
};

/**
 * Single source of truth for game asset icons across BOTH Gameplay UI (Hotbar,
 * Crafting, Satchel, World Map) and Debug/Studio UI (World Editor, Defs Inspector,
 * Region Inspector). Uses the exact same high-res WebGL2 tile/sprite painters so
 * blocks, tiles, flora, structures, and creatures match in-world visuals 1:1.
 */
export function AssetIcon({ kind, id, className = 'w-7 h-7' }: AssetIconProps) {
  const resolved = useMemo(() => {
    if (kind === 'tile') {
      const def = TILES[id as TileId];
      if (!def) return null;
      return {
        mode: 'tile' as const,
        src: getTilePreviewUrl(def.id),
        fallbackColor: def.mapColor,
        label: def.name,
      };
    }

    if (kind === 'object') {
      const def = OBJECTS[id as ObjectDefId];
      if (!def) return null;
      return {
        mode: 'sprite' as const,
        src: getObjectPreviewUrl(def.id),
        fallbackColor: def.mapColor,
        label: def.name,
      };
    }

    if (kind === 'creature') {
      const def = CREATURES[id as CreatureDefId];
      if (!def) return null;
      return {
        mode: 'sprite' as const,
        src: getCreaturePreviewUrl(def.id),
        fallbackColor: def.bodyColor,
        label: def.name,
      };
    }

    if (kind === 'item') {
      const def = ITEMS[id as ItemId];
      if (!def) return null;
      // Placeable blocks, walls, workstations, torches, and floors display their exact in-world artwork!
      if (def.placesObjectId && OBJECTS[def.placesObjectId]) {
        return {
          mode: 'sprite' as const,
          src: getObjectPreviewUrl(def.placesObjectId),
          fallbackColor: def.iconColor,
          label: def.name,
        };
      }
      if (def.placesTileId && TILES[def.placesTileId]) {
        return {
          mode: 'tile' as const,
          src: getTilePreviewUrl(def.placesTileId),
          fallbackColor: def.iconColor,
          label: def.name,
        };
      }
      const itemArt = ITEM_IMAGE_PATHS[def.id];
      if (itemArt) {
        return {
          mode: 'sprite' as const,
          src: itemArt,
          fallbackColor: def.iconColor,
          label: def.name,
        };
      }
      return {
        mode: 'itemSvg' as const,
        itemId: def.id,
        label: def.name,
      };
    }

    if (kind === 'recipe') {
      const recipe = RECIPES.find((r) => r.id === id);
      if (!recipe) return null;
      const out = ITEMS[recipe.outputItemId];
      if (!out) return null;
      if (out.placesObjectId && OBJECTS[out.placesObjectId]) {
        return {
          mode: 'sprite' as const,
          src: getObjectPreviewUrl(out.placesObjectId),
          fallbackColor: out.iconColor,
          label: out.name,
        };
      }
      if (out.placesTileId && TILES[out.placesTileId]) {
        return {
          mode: 'tile' as const,
          src: getTilePreviewUrl(out.placesTileId),
          fallbackColor: out.iconColor,
          label: out.name,
        };
      }
      const itemArt = ITEM_IMAGE_PATHS[out.id];
      if (itemArt) {
        return {
          mode: 'sprite' as const,
          src: itemArt,
          fallbackColor: out.iconColor,
          label: out.name,
        };
      }
      return {
        mode: 'itemSvg' as const,
        itemId: out.id,
        label: out.name,
      };
    }

    if (kind === 'biome') {
      const biome = BIOMES[id as BiomeId];
      if (!biome) return null;
      return {
        mode: 'tile' as const,
        src: getTilePreviewUrl(biome.primaryTile),
        fallbackColor: TILES[biome.primaryTile]?.mapColor ?? '#4a6b3d',
        label: biome.name,
      };
    }

    if (kind === 'depth') {
      const depth = DEPTH_LAYERS[id as DepthLayerId];
      if (!depth) return null;
      const tileId = DEPTH_SAMPLE_TILE[depth.id] ?? 'limestone_floor';
      return {
        mode: 'tile' as const,
        src: getTilePreviewUrl(tileId),
        fallbackColor: depth.ambientTint,
        label: depth.name,
      };
    }

    if (kind === 'landmark') {
      const lm = LANDMARKS[id];
      if (!lm) return null;
      if (lm.centerObjectId && OBJECTS[lm.centerObjectId]) {
        return {
          mode: 'sprite' as const,
          src: getObjectPreviewUrl(lm.centerObjectId),
          fallbackColor: OBJECTS[lm.centerObjectId].mapColor,
          label: lm.name,
        };
      }
      return {
        mode: 'tile' as const,
        src: getTilePreviewUrl(lm.floorTile),
        fallbackColor: TILES[lm.floorTile]?.mapColor ?? '#7e7d75',
        label: lm.name,
      };
    }

    return null;
  }, [kind, id]);

  if (!resolved) {
    return (
      <span
        className={`inline-block rounded-sm bg-[#27312c] border border-[#c9b78f]/25 shrink-0 ${className}`}
        aria-hidden="true"
      />
    );
  }

  if (resolved.mode === 'itemSvg') {
    return <ItemIcon itemId={resolved.itemId} className={`${className} shrink-0`} />;
  }

  if (!resolved.src) {
    return (
      <span
        className={`inline-block rounded-sm border border-black/40 shrink-0 ${className}`}
        style={{ backgroundColor: resolved.fallbackColor }}
        aria-hidden="true"
      />
    );
  }

  if (resolved.mode === 'tile') {
    return (
      <img
        src={resolved.src}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        draggable={false}
        className={`${className} rounded-[3px] object-cover border border-black/45 shadow-inner shrink-0 select-none`}
      />
    );
  }

  return (
    <img
      src={resolved.src}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      draggable={false}
      className={`${className} object-contain shrink-0 select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]`}
    />
  );
}
