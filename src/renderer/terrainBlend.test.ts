import assert from 'node:assert/strict';
import test from 'node:test';
import { TILE_ID_LIST, TILES } from '../data/definitions';
import type { TileId } from '../data/types';
import { TILE_FS } from '../shaders/tileShader';
import {
  buildTileBlendUniformArray,
  computeDualGridCornerWeights,
  MAX_TILE_BLEND_LAYERS,
  syncTileGridBytes,
} from './terrainBlend';

function makeTileLayerMap(): Record<TileId, number> {
  const map = {} as Record<TileId, number>;
  TILE_ID_LIST.forEach((id, idx) => {
    map[id] = idx;
  });
  return map;
}

test('buildTileBlendUniformArray packs all 12 tiles with valid ranges and material hierarchy', () => {
  const layerOf = makeTileLayerMap();
  const lut = buildTileBlendUniformArray(layerOf);
  assert.equal(lut.length, MAX_TILE_BLEND_LAYERS * 4);

  for (const id of TILE_ID_LIST) {
    const o = layerOf[id] * 4;
    const def = TILES[id].blend;
    assert.ok(Math.abs(lut[o + 0] - def.priority) < 1e-6);
    assert.ok(Math.abs(lut[o + 1] - def.edgeNoise) < 1e-6);
    assert.ok(Math.abs(lut[o + 2] - def.edgeSoftness) < 1e-6);
    assert.ok(Math.abs(lut[o + 3] - def.cornerRoundness) < 1e-6);
  }

  // Water sits lowest, meadow grass tucks over soft dirt, timber floor stays crispest
  assert.ok(TILES.river_water.blend.priority < TILES.sandy_bank.blend.priority);
  assert.ok(TILES.soft_dirt.blend.priority < TILES.meadow_grass.blend.priority);
  assert.ok(TILES.timber_floor.blend.cornerRoundness < 0.3);
  assert.equal(TILES.meadow_grass.blend.cornerRoundness, 1.0);
});

test('syncTileGridBytes detects initial fill, skips steady frames, and flags single-tile edits', () => {
  const layerOf = makeTileLayerMap();
  const tiles: TileId[] = ['meadow_grass', 'meadow_grass', 'soft_dirt', 'river_water'];
  const buf = new Uint8Array(4);
  buf.fill(255);

  // First sync populates bytes and returns dirty = true
  assert.equal(syncTileGridBytes(tiles, layerOf, buf), true);
  assert.equal(buf[0], layerOf.meadow_grass);
  assert.equal(buf[2], layerOf.soft_dirt);
  assert.equal(buf[3], layerOf.river_water);

  // Second sync with unchanged region returns dirty = false
  assert.equal(syncTileGridBytes(tiles, layerOf, buf), false);

  // Mutating one tile (e.g. digging grass into dirt) flags dirty = true
  tiles[1] = 'soft_dirt';
  assert.equal(syncTileGridBytes(tiles, layerOf, buf), true);
  assert.equal(buf[1], layerOf.soft_dirt);
  assert.equal(syncTileGridBytes(tiles, layerOf, buf), false);
});

test('dual-grid weights are exact 1.0 at tile centers and C0-continuous across dual-cell edges', () => {
  const roundness = (layer: number) => (layer === 11 ? 0.18 : 1.0);

  // Tile centers (fx, fy in {0, 1}) must yield 1.0 for the matching corner and 0 for others
  const atOrigin = computeDualGridCornerWeights(0, 0, 1, 2, 3, 4, roundness);
  assert.equal(atOrigin.find((e) => e.layer === 1)?.weight, 1);
  assert.equal(atOrigin.find((e) => e.layer === 2)?.weight, 0);

  // C0 continuity across the shared edge between left cell [A, B / C, D] at fx=1
  // and right cell [B, E / D, F] at fx=0 for both organic (1.0) and mixed-deck (0.18) neighborhoods
  const sampleYs = [0, 0.15, 0.5, 0.78, 1];
  for (const fy of sampleYs) {
    // Organic neighborhood
    const leftOrg = computeDualGridCornerWeights(1, fy, 0, 1, 2, 3, roundness);
    const rightOrg = computeDualGridCornerWeights(0, fy, 1, 4, 3, 5, roundness);
    for (const sharedLayer of [1, 3]) {
      const wl = leftOrg.find((e) => e.layer === sharedLayer)?.weight ?? 0;
      const wr = rightOrg.find((e) => e.layer === sharedLayer)?.weight ?? 0;
      assert.ok(Math.abs(wl - wr) < 1e-9, `Organic seam mismatch at fy=${fy}: ${wl} vs ${wr}`);
    }

    // Architectural deck border (layer 11 on the shared edge)
    const leftDeck = computeDualGridCornerWeights(1, fy, 0, 11, 2, 3, roundness);
    const rightDeck = computeDualGridCornerWeights(0, fy, 11, 4, 3, 5, roundness);
    for (const sharedLayer of [11, 3]) {
      const wl = leftDeck.find((e) => e.layer === sharedLayer)?.weight ?? 0;
      const wr = rightDeck.find((e) => e.layer === sharedLayer)?.weight ?? 0;
      assert.ok(Math.abs(wl - wr) < 1e-9, `Deck seam mismatch at fy=${fy}: ${wl} vs ${wr}`);
    }
  }
});

test('organic tiles round outer corners while crafted timber decks stay crisp and rectangular', () => {
  const roundness = (layer: number) => (layer === 11 ? 0.18 : 1.0);

  // Single corner tile (0,0) surrounded by 3 background tiles (1,0), (0,1), (1,1).
  // Evaluate at the diagonal corner point (fx=0.45, fy=0.45):
  // - Pure box weight gives corner = 0.55 > background 0.45 (sharp square corner).
  // - Pure organic bilinear gives corner = 0.3025 < background 0.6975 (softly rounded corner!).
  const organic = computeDualGridCornerWeights(0.45, 0.45, 0, 3, 3, 3, roundness);
  const orgCorner = organic.find((e) => e.layer === 0)!.weight;
  const orgBg = organic.find((e) => e.layer === 3)!.weight;
  assert.ok(orgCorner < orgBg, `Expected organic corner to round inward: ${orgCorner} < ${orgBg}`);

  const deck = computeDualGridCornerWeights(0.45, 0.45, 11, 3, 3, 3, roundness);
  const deckCorner = deck.find((e) => e.layer === 11)!.weight;
  const deckBg = deck.find((e) => e.layer === 3)!.weight;
  assert.ok(deckCorner > deckBg, `Expected timber deck corner to stay crisp: ${deckCorner} > ${deckBg}`);
});

test('water fragment shader uses non-periodic fBM flow sampling without axis-aligned sin*cos dot grid', () => {
  assert.ok(TILE_FS.includes('sampleWaterLayer'), 'Expected dedicated sampleWaterLayer helper in TILE_FS');
  assert.ok(TILE_FS.includes('fbm2('), 'Expected continuous fBM warping for organic water motion');
  assert.equal(
    /sin\s*\([^)]*vWorldPos\.x[^)]*\)\s*\*\s*cos\s*\([^)]*vWorldPos\.y[^)]*\)/.test(TILE_FS),
    false,
    'Water shader must not use periodic sin(x)*cos(y) caustic dot grids'
  );
});

