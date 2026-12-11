import { CREATURES, ITEMS, OBJECTS, TILES } from '../data/definitions';
import type {
  AppConfig,
  CreatureInstance,
  InventorySlot,
  PlacedObjectInstance,
  RegionRuntimeState,
} from '../data/types';
import {
  evaluateObjectHarvest,
  findObjectAtTile,
  getEquippedToolStats,
  getObjectWorldCollider,
} from './simulation';

/**
 * Unified, pure crosshair & aim target resolution.
 *
 * Ensures that what the player aims at with the mouse crosshair is 100% identical
 * to both the gameplay targeting reticle AND what gets struck, harvested, dug,
 * or built on click — accounting for tall non-tile HD sprite silhouettes, exact
 * physical colliders, reach limits, and camera/player movement deltas.
 */

export type CrosshairTargetKind =
  | 'creature'
  | 'object'
  | 'excavate_tile'
  | 'place_tile'
  | 'place_object'
  | 'empty';

export interface CrosshairTarget {
  kind: CrosshairTargetKind;
  /** Exact world coordinate of the mouse crosshair */
  aimX: number;
  aimY: number;
  /** World coordinate where the action/impact/reticle lands */
  hitX: number;
  hitY: number;
  /** Tile coordinate of the resolved target */
  tx: number;
  ty: number;
  /** Direction angle from player to resolved target */
  angle: number;
  /** True if the resolved target is within player reach */
  inReach: boolean;
  /** True if the action is valid/allowed (e.g. tool tier OK, tile buildable) */
  valid: boolean;
  /** True when the crosshair itself directly hovered the target (not a ray fallback) */
  directHover: boolean;
  creature?: CreatureInstance;
  object?: PlacedObjectInstance;
  label?: string;
  blockedReason?: string;
}

export interface VisualHitbox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  groundX: number;
  groundY: number;
  centerX: number;
  centerY: number;
}

/**
 * Computes the screen-aligned interactive hitbox of a non-tile HD world object,
 * matching the exact sprite anchor and proportions used by WebGL2WorldRenderer.
 */
export function getObjectVisualHitbox(obj: PlacedObjectInstance, tileSizePx: number): VisualHitbox {
  const def = OBJECTS[obj.defId];
  const wx = (obj.tx + 0.5) * tileSizePx;
  const groundY = (obj.ty + 0.76) * tileSizePx;
  const size = tileSizePx * def.scale;
  const anchorY = def.anchorY ?? 0.78;
  const isTree = obj.defId === 'pine_tree' || obj.defId === 'birch_tree';

  // Trees use a tighter horizontal trunk + lower-crown envelope so aiming beside a tree
  // doesn't steal clicks from an adjacent boulder or bush, while clicking the trunk or
  // main foliage reliably hits the tree.
  const halfW = isTree ? size * 0.25 : def.category === 'landmark' ? size * 0.34 : size * 0.36;
  const topRise = isTree ? size * anchorY * 0.84 : size * anchorY * 0.78;
  const bottomPad = tileSizePx * 0.14;

  const minX = wx - halfW;
  const maxX = wx + halfW;
  const minY = groundY - topRise;
  const maxY = groundY + bottomPad;

  return {
    minX,
    maxX,
    minY,
    maxY,
    groundX: wx,
    groundY,
    centerX: wx,
    centerY: (minY + maxY) * 0.5,
  };
}

/**
 * Computes the interactive visual hitbox circle of a creature, matching WebGL2WorldRenderer.
 */
export function getCreatureVisualHitbox(c: CreatureInstance): {
  cx: number;
  cy: number;
  radius: number;
} {
  const def = CREATURES[c.defId];
  const footY = c.y + 18;
  const centerY = footY - 0.4 * def.sizePx;
  return {
    cx: c.x,
    cy: centerY,
    radius: Math.max(26, def.sizePx * 0.36),
  };
}

function pointInsideObjectHitbox(
  obj: PlacedObjectInstance,
  wx: number,
  wy: number,
  tileSizePx: number
): boolean {
  const col = getObjectWorldCollider(obj, tileSizePx);
  if (col) {
    if (col.shape === 'circle') {
      const dx = wx - col.cx;
      const dy = wy - col.cy;
      const r = col.r + 8;
      if (dx * dx + dy * dy <= r * r) return true;
    } else if (
      wx >= col.minX - 6 &&
      wx <= col.maxX + 6 &&
      wy >= col.minY - 6 &&
      wy <= col.maxY + 6
    ) {
      return true;
    }
  }

  const box = getObjectVisualHitbox(obj, tileSizePx);
  return wx >= box.minX && wx <= box.maxX && wy >= box.minY && wy <= box.maxY;
}

function distanceFromPointToObject(
  obj: PlacedObjectInstance,
  px: number,
  py: number,
  tileSizePx: number
): number {
  const col = getObjectWorldCollider(obj, tileSizePx);
  if (col) {
    if (col.shape === 'circle') {
      return Math.max(0, Math.hypot(px - col.cx, py - col.cy) - col.r);
    }
    const cx = Math.max(col.minX, Math.min(px, col.maxX));
    const cy = Math.max(col.minY, Math.min(py, col.maxY));
    return Math.hypot(px - cx, py - cy);
  }
  const wx = (obj.tx + 0.5) * tileSizePx;
  const wy = (obj.ty + 0.5) * tileSizePx;
  return Math.hypot(px - wx, py - wy);
}

/**
 * Shortest distance from point (px, py) to segment (ax, ay)-(bx, by), plus parameter t in [0,1].
 */
function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { dist: number; t: number } {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) {
    return { dist: Math.hypot(px - ax, py - ay), t: 0 };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const projX = ax + vx * t;
  const projY = ay + vy * t;
  return { dist: Math.hypot(px - projX, py - projY), t };
}

export function resolveCrosshairTarget(
  region: RegionRuntimeState,
  playerX: number,
  playerY: number,
  aimWorldX: number,
  aimWorldY: number,
  activeSlot: InventorySlot | null,
  config: AppConfig
): CrosshairTarget {
  const ts = config.worldGen.tileSizePx;
  const dx = aimWorldX - playerX;
  const dy = aimWorldY - playerY;
  const aimDist = Math.hypot(dx, dy);
  const angle = aimDist > 4 ? Math.atan2(dy, dx) : 0;

  const aimTx = Math.floor(aimWorldX / ts);
  const aimTy = Math.floor(aimWorldY / ts);
  const inBounds = aimTx >= 0 && aimTy >= 0 && aimTx < region.width && aimTy < region.height;

  const activeItem = activeSlot ? ITEMS[activeSlot.itemId] : null;
  const reachPx = config.gameplay.interactReachTiles * ts;
  const buildReachPx = 3.6 * ts;

  // ---------------------------------------------------------------------------
  // MODE A: BUILDING / FLOOR PLACEMENT (100% locked to exact aimed tile)
  // ---------------------------------------------------------------------------
  if (activeItem && (activeItem.placesTileId || activeItem.placesObjectId)) {
    const tileCenterX = (aimTx + 0.5) * ts;
    const tileCenterY = (aimTy + 0.5) * ts;
    const distToTile = Math.hypot(tileCenterX - playerX, tileCenterY - playerY);
    const inReach = inBounds && distToTile <= buildReachPx;

    if (activeItem.placesTileId) {
      let valid = inReach;
      let blockedReason: string | undefined;
      if (!inBounds) {
        valid = false;
        blockedReason = 'Outside region bounds';
      } else if (!inReach) {
        valid = false;
        blockedReason = 'Move closer to build';
      } else {
        const curTile = region.tiles[aimTy * region.width + aimTx];
        if (!TILES[curTile].walkable) {
          valid = false;
          blockedReason = 'Cannot lay flooring on water';
        } else if (curTile === activeItem.placesTileId) {
          valid = false;
          blockedReason = 'Already laid here';
        }
      }
      return {
        kind: 'place_tile',
        aimX: aimWorldX,
        aimY: aimWorldY,
        hitX: tileCenterX,
        hitY: tileCenterY,
        tx: aimTx,
        ty: aimTy,
        angle,
        inReach,
        valid,
        directHover: true,
        label: activeItem.name,
        blockedReason,
      };
    }

    const objDef = OBJECTS[activeItem.placesObjectId!];
    const ptx = Math.floor(playerX / ts);
    const pty = Math.floor(playerY / ts);
    let valid = inReach;
    let blockedReason: string | undefined;
    if (!inBounds) {
      valid = false;
      blockedReason = 'Outside region bounds';
    } else if (!inReach) {
      valid = false;
      blockedReason = 'Move closer to build';
    } else if (aimTx === ptx && aimTy === pty && objDef.solid) {
      valid = false;
      blockedReason = 'Cannot build on yourself';
    } else if (!TILES[region.tiles[aimTy * region.width + aimTx]].walkable) {
      valid = false;
      blockedReason = 'Cannot build on water';
    } else if (findObjectAtTile(region, aimTx, aimTy)) {
      valid = false;
      blockedReason = 'Tile occupied';
    }
    return {
      kind: 'place_object',
      aimX: aimWorldX,
      aimY: aimWorldY,
      hitX: tileCenterX,
      hitY: tileCenterY,
      tx: aimTx,
      ty: aimTy,
      angle,
      inReach,
      valid,
      directHover: true,
      label: objDef.name,
      blockedReason,
    };
  }

  // ---------------------------------------------------------------------------
  // MODE B: COMBAT, HARVESTING & EXCAVATION
  // ---------------------------------------------------------------------------

  // 1. Direct crosshair hover over a living creature's visual body or foot circle
  let directCreature: CreatureInstance | null = null;
  let directCreatureScore = Infinity;
  for (const c of region.creatures) {
    if (c.aiState === 'dying') continue;
    const hb = getCreatureVisualHitbox(c);
    const distVisual = Math.hypot(aimWorldX - hb.cx, aimWorldY - hb.cy);
    const distFeet = Math.hypot(aimWorldX - c.x, aimWorldY - c.y);
    const hitDist = Math.min(distVisual, distFeet);
    if (hitDist <= hb.radius && hitDist < directCreatureScore) {
      directCreatureScore = hitDist;
      directCreature = c;
    }
  }
  if (directCreature) {
    const cDef = CREATURES[directCreature.defId];
    const hb = getCreatureVisualHitbox(directCreature);
    const distFromPlayer = Math.hypot(directCreature.x - playerX, directCreature.y - playerY);
    const inReach = distFromPlayer <= reachPx + Math.max(24, cDef.sizePx * 0.25);
    return {
      kind: 'creature',
      aimX: aimWorldX,
      aimY: aimWorldY,
      hitX: hb.cx,
      hitY: hb.cy,
      tx: Math.floor(directCreature.x / ts),
      ty: Math.floor(directCreature.y / ts),
      angle: Math.atan2(directCreature.y - playerY, directCreature.x - playerX),
      inReach,
      valid: inReach,
      directHover: true,
      creature: directCreature,
      label: cDef.name,
      blockedReason: inReach ? undefined : 'Out of reach',
    };
  }

  // 2. Direct crosshair hover over a world object (checks visual sprite trunk/body + physical collider + base tile)
  let directObj: PlacedObjectInstance | null = null;
  let directObjGroundY = -Infinity;
  let directObjDistToAim = Infinity;

  for (let i = 0; i < region.objects.length; i++) {
    const obj = region.objects[i];
    // Tall sprites can extend up to ~2.5 tiles above their base tile
    if (Math.abs(obj.tx - aimTx) > 2 || obj.ty < aimTy - 1 || obj.ty > aimTy + 3) continue;

    const exactTile = obj.tx === aimTx && obj.ty === aimTy;
    const visualHit = pointInsideObjectHitbox(obj, aimWorldX, aimWorldY, ts);
    if (!exactTile && !visualHit) continue;

    const box = getObjectVisualHitbox(obj, ts);
    const distToCenter = Math.hypot(aimWorldX - box.centerX, aimWorldY - box.centerY);

    // Prefer objects whose visual body was directly clicked over empty base-tile corners,
    // and break ties by front-most Y-sort order (matching what the player sees in front!)
    const isBetter =
      !directObj ||
      (visualHit && !pointInsideObjectHitbox(directObj, aimWorldX, aimWorldY, ts)) ||
      (box.groundY > directObjGroundY + 12) ||
      (Math.abs(box.groundY - directObjGroundY) <= 12 && distToCenter < directObjDistToAim);

    if (isBetter) {
      directObj = obj;
      directObjGroundY = box.groundY;
      directObjDistToAim = distToCenter;
    }
  }

  if (directObj) {
    const objDef = OBJECTS[directObj.defId];
    const box = getObjectVisualHitbox(directObj, ts);
    const distFromPlayer = distanceFromPointToObject(directObj, playerX, playerY, ts);
    const inReach = distFromPlayer <= reachPx + ts * 0.18;
    const harvest = evaluateObjectHarvest(directObj, activeSlot, config.gameplay.miningSpeedMultiplier);

    // If the hovered object is within reach, lock right onto it.
    // If out of reach, still check whether a creature/object sits directly along the aim ray in reach.
    if (inReach) {
      return {
        kind: 'object',
        aimX: aimWorldX,
        aimY: aimWorldY,
        hitX: box.groundX,
        hitY: box.groundY - ts * 0.26,
        tx: directObj.tx,
        ty: directObj.ty,
        angle: Math.atan2(box.groundY - playerY, box.groundX - playerX),
        inReach: true,
        valid: harvest.allowed,
        directHover: true,
        object: directObj,
        label: objDef.name,
        blockedReason: harvest.allowed
          ? undefined
          : harvest.requiredTierLabel === 'Indestructible Landmark'
            ? 'Indestructible'
            : `Needs ${harvest.requiredTierLabel}`,
      };
    }

    return {
      kind: 'object',
      aimX: aimWorldX,
      aimY: aimWorldY,
      hitX: box.groundX,
      hitY: box.groundY - ts * 0.26,
      tx: directObj.tx,
      ty: directObj.ty,
      angle: Math.atan2(box.groundY - playerY, box.groundX - playerX),
      inReach: false,
      valid: false,
      directHover: true,
      object: directObj,
      label: objDef.name,
      blockedReason: 'Out of reach',
    };
  }

  // 3. Exact aimed ground tile (when within reach)
  if (inBounds) {
    const tileCenterX = (aimTx + 0.5) * ts;
    const tileCenterY = (aimTy + 0.5) * ts;
    const tileDist = Math.hypot(tileCenterX - playerX, tileCenterY - playerY);
    if (tileDist <= reachPx + ts * 0.2) {
      const tileDef = TILES[region.tiles[aimTy * region.width + aimTx]];
      const toolStats = getEquippedToolStats(activeSlot);
      if (tileDef.excavatable && tileDef.excavatesInto) {
        const tierOk = toolStats.toolTier >= tileDef.requiredToolTier;
        return {
          kind: 'excavate_tile',
          aimX: aimWorldX,
          aimY: aimWorldY,
          hitX: tileCenterX,
          hitY: tileCenterY,
          tx: aimTx,
          ty: aimTy,
          angle,
          inReach: true,
          valid: tierOk,
          directHover: true,
          label: `Dig ${tileDef.name}`,
          blockedReason: tierOk ? undefined : `Needs Tier ${tileDef.requiredToolTier} Tool`,
        };
      }
      return {
        kind: 'empty',
        aimX: aimWorldX,
        aimY: aimWorldY,
        hitX: aimWorldX,
        hitY: aimWorldY,
        tx: aimTx,
        ty: aimTy,
        angle,
        inReach: true,
        valid: true,
        directHover: true,
      };
    }
  }

  // 4. Aim ray fallback ONLY when aiming past reach along a direction:
  //    if a creature or solid object sits directly on the line segment from player toward
  //    the crosshair within reach, select it so directional swinging feels responsive.
  if (aimDist > 8) {
    const rayLen = Math.min(aimDist, reachPx);
    const endX = playerX + Math.cos(angle) * rayLen;
    const endY = playerY + Math.sin(angle) * rayLen;

    let rayCreature: CreatureInstance | null = null;
    let rayCreatureT = Infinity;
    for (const c of region.creatures) {
      if (c.aiState === 'dying') continue;
      const cDef = CREATURES[c.defId];
      const seg = pointToSegmentDist(c.x, c.y, playerX, playerY, endX, endY);
      const radius = Math.max(24, cDef.sizePx * 0.3);
      if (seg.dist <= radius && seg.t < rayCreatureT) {
        rayCreatureT = seg.t;
        rayCreature = c;
      }
    }
    if (rayCreature) {
      const cDef = CREATURES[rayCreature.defId];
      const hb = getCreatureVisualHitbox(rayCreature);
      return {
        kind: 'creature',
        aimX: aimWorldX,
        aimY: aimWorldY,
        hitX: hb.cx,
        hitY: hb.cy,
        tx: Math.floor(rayCreature.x / ts),
        ty: Math.floor(rayCreature.y / ts),
        angle,
        inReach: true,
        valid: true,
        directHover: false,
        creature: rayCreature,
        label: cDef.name,
      };
    }

    let rayObj: PlacedObjectInstance | null = null;
    let rayObjT = Infinity;
    for (let i = 0; i < region.objects.length; i++) {
      const obj = region.objects[i];
      const wx = (obj.tx + 0.5) * ts;
      const wy = (obj.ty + 0.62) * ts;
      if (Math.hypot(wx - playerX, wy - playerY) > reachPx + ts * 0.35) continue;
      const seg = pointToSegmentDist(wx, wy, playerX, playerY, endX, endY);
      if (seg.dist <= ts * 0.42 && seg.t < rayObjT) {
        rayObjT = seg.t;
        rayObj = obj;
      }
    }
    if (rayObj) {
      const objDef = OBJECTS[rayObj.defId];
      const box = getObjectVisualHitbox(rayObj, ts);
      const harvest = evaluateObjectHarvest(rayObj, activeSlot, config.gameplay.miningSpeedMultiplier);
      return {
        kind: 'object',
        aimX: aimWorldX,
        aimY: aimWorldY,
        hitX: box.groundX,
        hitY: box.groundY - ts * 0.26,
        tx: rayObj.tx,
        ty: rayObj.ty,
        angle,
        inReach: true,
        valid: harvest.allowed,
        directHover: false,
        object: rayObj,
        label: objDef.name,
        blockedReason: harvest.allowed
          ? undefined
          : harvest.requiredTierLabel === 'Indestructible Landmark'
            ? 'Indestructible'
            : `Needs ${harvest.requiredTierLabel}`,
      };
    }
  }

  return {
    kind: 'empty',
    aimX: aimWorldX,
    aimY: aimWorldY,
    hitX: aimWorldX,
    hitY: aimWorldY,
    tx: aimTx,
    ty: aimTy,
    angle,
    inReach: false,
    valid: false,
    directHover: true,
    blockedReason: 'Out of reach',
  };
}
