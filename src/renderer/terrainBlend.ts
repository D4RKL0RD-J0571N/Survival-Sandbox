import { TILES } from '../data/definitions';
import type { TileId } from '../data/types';

/**
 * Pure data-driven helpers for GPU dual-grid organic terrain blending.
 *
 * Keeps LUT packing, zero-GC R8 tile-grid dirty tracking, and the C0-continuous
 * dual-grid corner weighting math decoupled from WebGL2 so it can be unit-tested
 * deterministically in Node.
 */

export const MAX_TILE_BLEND_LAYERS = 16;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Packs per-tile blend parameters from `TILES` into a flat Float32Array of
 * `MAX_TILE_BLEND_LAYERS * 4` floats (`vec4[16]` uniform upload):
 *   x = priority        (0..1)
 *   y = edgeNoise       (0..0.45)
 *   z = edgeSoftness    (0.02..0.45)
 *   w = cornerRoundness (0..1)
 */
export function buildTileBlendUniformArray(
  tileLayerOf: Record<TileId, number>,
  out: Float32Array = new Float32Array(MAX_TILE_BLEND_LAYERS * 4)
): Float32Array {
  // Sensible organic defaults for any unused layer slot
  for (let i = 0; i < MAX_TILE_BLEND_LAYERS; i++) {
    const o = i * 4;
    out[o + 0] = 0.5;
    out[o + 1] = 0.18;
    out[o + 2] = 0.11;
    out[o + 3] = 1.0;
  }

  for (const tileId of Object.keys(tileLayerOf) as TileId[]) {
    const layer = tileLayerOf[tileId];
    if (layer < 0 || layer >= MAX_TILE_BLEND_LAYERS) continue;
    const def = TILES[tileId];
    if (!def?.blend) continue;
    const o = layer * 4;
    out[o + 0] = clamp(def.blend.priority, 0, 1);
    out[o + 1] = clamp(def.blend.edgeNoise, 0, 0.45);
    out[o + 2] = clamp(def.blend.edgeSoftness, 0.02, 0.45);
    out[o + 3] = clamp(def.blend.cornerRoundness, 0, 1);
  }

  return out;
}

/**
 * Copies region tile layer indices into a pre-allocated `Uint8Array` backing
 * the WebGL2 `R8` lookup texture. Returns `true` only when at least one cell
 * changed, avoiding redundant `gl.texSubImage2D` uploads on steady frames.
 */
export function syncTileGridBytes(
  tiles: readonly TileId[],
  tileLayerOf: Record<TileId, number>,
  target: Uint8Array
): boolean {
  const len = Math.min(tiles.length, target.length);
  let dirty = false;
  for (let i = 0; i < len; i++) {
    const layerByte = tileLayerOf[tiles[i]] ?? 0;
    if (target[i] !== layerByte) {
      target[i] = layerByte;
      dirty = true;
    }
  }
  return dirty;
}

export interface DualGridWeightEntry {
  layer: number;
  weight: number;
}

/**
 * Pure TypeScript reference implementation of the fragment shader's dual-grid
 * C0-continuous spatial weight formula across a 2x2 neighborhood:
 *   c00 = (0,0), c10 = (1,0), c01 = (0,1), c11 = (1,1)
 *   fx, fy in [0, 1] are local coordinates inside the dual cell centered between
 *   those four tile centers.
 *
 * Properties proven by unit tests:
 *  - Exact C0 continuity across all dual-cell edges (fx=0/1, fy=0/1) and corners.
 *  - Exact 1.0 weight at every tile center (0,0), (1,0), (0,1), (1,1).
 *  - Smooth rounded organic contours when `cornerRoundness = 1.0`.
 *  - Tidy rectangular contours when `cornerRoundness` approaches `0.0` (decks/masonry).
 */
export function computeDualGridCornerWeights(
  fx: number,
  fy: number,
  t00: number,
  t10: number,
  t01: number,
  t11: number,
  roundnessOf: (layer: number) => number
): DualGridWeightEntry[] {
  const cellRoundness = Math.min(
    roundnessOf(t00),
    roundnessOf(t10),
    roundnessOf(t01),
    roundnessOf(t11)
  );

  const corners = [
    { layer: t00, bilin: (1 - fx) * (1 - fy), box: 1 - Math.max(fx, fy) },
    { layer: t10, bilin: fx * (1 - fy), box: 1 - Math.max(1 - fx, fy) },
    { layer: t01, bilin: (1 - fx) * fy, box: 1 - Math.max(fx, 1 - fy) },
    { layer: t11, bilin: fx * fy, box: 1 - Math.max(1 - fx, 1 - fy) },
  ];

  const unique: Array<{ layer: number; wBilin: number; wBox: number }> = [];
  for (const c of corners) {
    let found = false;
    for (const u of unique) {
      if (u.layer === c.layer) {
        u.wBilin += c.bilin;
        if (c.box > u.wBox) u.wBox = c.box;
        found = true;
        break;
      }
    }
    if (!found) {
      unique.push({ layer: c.layer, wBilin: c.bilin, wBox: c.box });
    }
  }

  return unique.map((u) => ({
    layer: u.layer,
    weight: u.wBox + (u.wBilin - u.wBox) * cellRoundness,
  }));
}
