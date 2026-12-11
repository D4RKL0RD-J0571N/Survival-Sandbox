import { ACTOR_IMAGE_PATHS, OBJECT_IMAGE_PATHS, TILE_IMAGE_PATHS } from '../data/assetManifest';
import { OBJECT_ID_LIST, TILE_ID_LIST } from '../data/definitions';
import type { ObjectDefId, TileId } from '../data/types';
import { getCachedAssetSource, type DecodedAssetSource } from './assetPreloader';

/**
 * High-Resolution WebGL2 TEXTURE_2D_ARRAY Builder
 * Uploads pre-decoded Flow HD PNG ImageBitmaps directly into GPU texture slices
 * in a single batched pass (1 mipmap build per atlas, zero procedural-to-HD pop-in).
 * Procedural painters remain strictly for soft shadows and missing-asset resilience.
 */

export const ATLAS_RES = 256;
export const SPRITE_ATLAS_RES = 512;

export const EXTRA_SPRITE_KEYS = [
  'shadow_soft',
  'explorer_front',
  'explorer_back',
  'explorer_side',
  'creature_cave_skitterer_front',
  'creature_cave_skitterer_back',
  'creature_cave_skitterer_side',
  'creature_spore_spitter_front',
  'creature_spore_spitter_back',
  'creature_spore_spitter_side',
  'creature_stone_charger_front',
  'creature_stone_charger_back',
  'creature_stone_charger_side',
] as const;

export type ExtraSpriteKey = (typeof EXTRA_SPRITE_KEYS)[number];

export interface AtlasLookup {
  tileTexture: WebGLTexture;
  spriteTexture: WebGLTexture;
  tileLayerOf: Record<TileId, number>;
  spriteLayerOf: Record<ObjectDefId | ExtraSpriteKey, number>;
  waterLayerIndex: number;
  bakeDurationMs: number;
  hdSlicesUploaded: number;
  totalManifestSlices: number;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createOffscreen(size = ATLAS_RES): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable for GPU texture baking');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return [c, ctx];
}

// ============================================================================
// HIGH-RES PAINTERLY TILE PAINTERS (256x256)
// ============================================================================

function paintTile(ctx: CanvasRenderingContext2D, tileId: TileId): void {
  const S = ATLAS_RES;
  const rand = seededRand(tileId.length * 9173 + tileId.charCodeAt(0) * 131);

  const fillOrganicMottle = (base: string, tones: string[], strokes: number, radiusMax: number) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < strokes; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const r = 10 + rand() * radiusMax;
      ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
      ctx.globalAlpha = 0.14 + rand() * 0.18;
      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          if (x + ox + r < 0 || x + ox - r > S || y + oy + r < 0 || y + oy - r > S) continue;
          ctx.beginPath();
          ctx.ellipse(x + ox, y + oy, r, r * (0.55 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  };

  if (tileId === 'meadow_grass') {
    fillOrganicMottle('#486e36', ['#5b8642', '#3a592b', '#6d994d', '#54452e'], 120, 26);
    for (let i = 0; i < 160; i++) {
      const x = rand() * S;
      const y = rand() * S;
      ctx.strokeStyle = rand() > 0.4 ? '#74a34e' : '#324d24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (rand() - 0.5) * 10, y - 9, x + (rand() - 0.5) * 14, y - 15);
      ctx.stroke();
    }
  } else if (tileId === 'timberland_moss') {
    fillOrganicMottle('#314a2e', ['#3f5e38', '#253823', '#526b3f', '#4a3a27'], 130, 28);
    for (let i = 0; i < 130; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const a = rand() * Math.PI;
      ctx.strokeStyle = rand() > 0.35 ? '#695339' : '#537544';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11);
      ctx.stroke();
    }
  } else if (tileId === 'highland_slate') {
    fillOrganicMottle('#5a6265', ['#6f787b', '#444c4f', '#6b7556', '#7a7060'], 110, 30);
    ctx.strokeStyle = 'rgba(26,31,34,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const x = rand() * S;
      const y = rand() * S;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 25 + rand() * 35, y - 10 + rand() * 20);
      ctx.stroke();
    }
  } else if (tileId === 'soft_dirt') {
    fillOrganicMottle('#6b4f36', ['#7d5d40', '#543c27', '#8a6b4d', '#493524'], 140, 24);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(42,28,18,0.38)' : 'rgba(158,125,92,0.32)';
      ctx.beginPath();
      ctx.arc(rand() * S, rand() * S, 2 + rand() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tileId === 'sandy_bank') {
    fillOrganicMottle('#b89f6f', ['#ccb483', '#9e8558', '#d6c194', '#8f7b58'], 110, 26);
    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(110,95,74,0.4)' : 'rgba(232,216,181,0.45)';
      ctx.beginPath();
      ctx.ellipse(rand() * S, rand() * S, 3 + rand() * 4, 2 + rand() * 3, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tileId === 'river_water') {
    fillOrganicMottle('#225568', ['#2d6c82', '#1a4252', '#3a8096', '#286275'], 90, 40);
    ctx.strokeStyle = 'rgba(165, 224, 238, 0.28)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 24; i++) {
      const y = (i / 24) * S;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(S * 0.3, y - 9, S * 0.7, y + 9, S, y);
      ctx.stroke();
    }
  } else if (tileId === 'cobble_path') {
    fillOrganicMottle('#5e5a50', ['#4f4b42', '#6e6a5e'], 45, 30);
    const rows = 4;
    const cols = 4;
    const cw = S / cols;
    const ch = S / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ox = (r % 2) * (cw * 0.5);
        const x = (c * cw + ox) % S;
        const y = r * ch;
        const grad = ctx.createLinearGradient(x, y, x, y + ch);
        grad.addColorStop(0, '#9e9b8e');
        grad.addColorStop(1, '#757268');
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#3d3b34';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x + 4, y + 4, cw - 8, ch - 8, 12);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (tileId === 'limestone_floor') {
    fillOrganicMottle('#495258', ['#5a646b', '#3a4247', '#6a7275', '#5d5549'], 120, 32);
    ctx.strokeStyle = 'rgba(22,27,31,0.55)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 18; i++) {
      const x = rand() * S;
      const y = rand() * S;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 65, y + (rand() - 0.5) * 50);
      ctx.stroke();
    }
  } else if (tileId === 'fungal_floor') {
    fillOrganicMottle('#294145', ['#34575c', '#1e3236', '#3d7070'], 110, 30);
    ctx.strokeStyle = 'rgba(92, 232, 206, 0.32)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 28; i++) {
      const x = rand() * S;
      const y = rand() * S;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (rand() - 0.5) * 40, y + (rand() - 0.5) * 40, x + (rand() - 0.5) * 60, y + (rand() - 0.5) * 60);
      ctx.stroke();
    }
  } else if (tileId === 'basalt_floor') {
    fillOrganicMottle('#242830', ['#2f3540', '#1b1f26'], 50, 35);
    ctx.strokeStyle = '#14171d';
    ctx.lineWidth = 4;
    const rad = 42;
    for (let y = 0; y <= S + rad; y += rad * 1.5) {
      for (let x = 0; x <= S + rad; x += rad * 1.732) {
        const ox = Math.round(y / (rad * 1.5)) % 2 === 0 ? 0 : rad * 0.866;
        const cx = x + ox;
        ctx.fillStyle = rand() > 0.5 ? '#313744' : '#2a2f3a';
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k + Math.PI / 6;
          const px = cx + Math.cos(a) * (rad - 2);
          const py = y + Math.sin(a) * (rad - 2);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (tileId === 'ruin_masonry') {
    fillOrganicMottle('#5c594f', ['#706c60', '#48463e', '#516143'], 60, 28);
    ctx.strokeStyle = '#33312b';
    ctx.lineWidth = 3.5;
    const step = S / 2;
    for (let ry = 0; ry < 2; ry++) {
      for (let rx = 0; rx < 2; rx++) {
        ctx.fillStyle = (rx + ry) % 2 === 0 ? '#747064' : '#686459';
        ctx.fillRect(rx * step + 3, ry * step + 3, step - 6, step - 6);
        ctx.strokeRect(rx * step + 3, ry * step + 3, step - 6, step - 6);
        ctx.strokeStyle = 'rgba(218, 210, 186, 0.22)';
        ctx.strokeRect(rx * step + 14, ry * step + 14, step - 28, step - 28);
        ctx.strokeStyle = '#33312b';
      }
    }
  } else if (tileId === 'timber_floor') {
    const planks = 4;
    const ph = S / planks;
    for (let p = 0; p < planks; p++) {
      const grad = ctx.createLinearGradient(0, p * ph, 0, (p + 1) * ph);
      grad.addColorStop(0, p % 2 === 0 ? '#9c6b3f' : '#8f5f36');
      grad.addColorStop(1, p % 2 === 0 ? '#7c522e' : '#734a28');
      ctx.fillStyle = grad;
      ctx.fillRect(0, p * ph, S, ph);
      ctx.strokeStyle = '#3d2513';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, p * ph, S, ph);
      // Wood grain & nail heads
      ctx.strokeStyle = 'rgba(65, 38, 17, 0.28)';
      ctx.lineWidth = 1.6;
      for (let g = 0; g < 4; g++) {
        const gy = p * ph + 10 + g * 14;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(S * 0.35, gy - 4, S * 0.7, gy + 4, S, gy);
        ctx.stroke();
      }
      ctx.fillStyle = '#3b3733';
      ctx.beginPath();
      ctx.arc(16, p * ph + ph * 0.5, 4, 0, Math.PI * 2);
      ctx.arc(S - 16, p * ph + ph * 0.5, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ============================================================================
// HIGH-RES ILLUSTRATED SPRITE PAINTERS (256x256, NON-PIXEL-ART)
// ============================================================================

function drawFacetedRock(
  ctx: CanvasRenderingContext2D,
  palette: [string, string, string],
  oreColor?: string,
  oreAccent?: string,
  angular = false
): void {
  const cx = 128;
  const cy = 138;
  ctx.save();
  // Grounded contact shadow
  ctx.fillStyle = 'rgba(12, 16, 15, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, 204, 88, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main silhouette
  const pts = angular
    ? [
        [46, 175], [38, 108], [76, 56], [132, 42], [186, 62], [216, 114], [208, 178], [160, 206], [88, 204],
      ]
    : [
        [48, 172], [44, 118], [72, 72], [126, 58], [184, 76], [210, 124], [202, 176], [156, 202], [90, 200],
      ];

  const grad = ctx.createLinearGradient(60, 48, 185, 205);
  grad.addColorStop(0, palette[0]);
  grad.addColorStop(0.55, palette[1]);
  grad.addColorStop(1, palette[2]);
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#1c2023';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top beveled highlight plane
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(76, 74);
  ctx.lineTo(132, 56);
  ctx.lineTo(176, 82);
  ctx.lineTo(148, 124);
  ctx.lineTo(84, 116);
  ctx.closePath();
  ctx.fill();

  // Dark fracture lines
  ctx.strokeStyle = 'rgba(18,22,25,0.52)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(84, 116);
  ctx.lineTo(148, 124);
  ctx.lineTo(192, 152);
  ctx.moveTo(148, 124);
  ctx.lineTo(126, 188);
  ctx.stroke();

  // Mineral ore seams if applicable
  if (oreColor) {
    const spots = [
      [88, 102, 18], [154, 108, 20], [116, 154, 16], [166, 158, 14], [74, 152, 12],
    ];
    for (const [ox, oy, rad] of spots) {
      ctx.fillStyle = oreColor;
      ctx.strokeStyle = '#1b1f22';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ox - rad, oy);
      ctx.lineTo(ox - rad * 0.3, oy - rad * 0.85);
      ctx.lineTo(ox + rad * 0.9, oy - rad * 0.3);
      ctx.lineTo(ox + rad * 0.6, oy + rad * 0.75);
      ctx.lineTo(ox - rad * 0.5, oy + rad * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (oreAccent) {
        ctx.fillStyle = oreAccent;
        ctx.beginPath();
        ctx.arc(ox - rad * 0.15, oy - rad * 0.2, rad * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function paintSprite(ctx: CanvasRenderingContext2D, key: ObjectDefId | ExtraSpriteKey): void {
  ctx.clearRect(0, 0, ATLAS_RES, ATLAS_RES);

  if (key === 'shadow_soft') {
    const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 112);
    g.addColorStop(0, 'rgba(10, 14, 13, 0.52)');
    g.addColorStop(0.6, 'rgba(10, 14, 13, 0.24)');
    g.addColorStop(1, 'rgba(10, 14, 13, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(128, 128, 112, 72, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (key === 'pine_tree') {
    const rand = seededRand(4129);
    // Textured bark trunk
    const tg = ctx.createLinearGradient(108, 165, 148, 222);
    tg.addColorStop(0, '#6e492c');
    tg.addColorStop(1, '#3b2413');
    ctx.fillStyle = tg;
    ctx.strokeStyle = '#1d120a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(110, 162, 36, 58, 6);
    ctx.fill();
    ctx.stroke();

    // 4 layered painterly pine bough tiers with needle highlight dabs
    const tiers = [
      { y: 158, r: 96, c1: '#264a2a', c2: '#132617', hi: '#3a6b39' },
      { y: 124, r: 80, c1: '#2f5c31', c2: '#18331c', hi: '#4c8043' },
      { y: 92, r: 62, c1: '#3b6e38', c2: '#204022', hi: '#5f994d' },
      { y: 62, r: 42, c1: '#4f8742', c2: '#2c5429', hi: '#7db55b' },
    ];
    for (const t of tiers) {
      const grad = ctx.createRadialGradient(112, t.y - 16, 4, 128, t.y, t.r);
      grad.addColorStop(0, t.c1);
      grad.addColorStop(1, t.c2);
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#112113';
      ctx.lineWidth = 4;
      ctx.beginPath();
      const spikes = 14;
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i * Math.PI) / spikes;
        const rad = i % 2 === 0 ? t.r : t.r * 0.7;
        const px = 128 + Math.cos(a) * rad;
        const py = t.y + Math.sin(a) * rad * 0.74;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sunlit painterly needle brush dabs
      ctx.fillStyle = t.hi;
      ctx.globalAlpha = 0.55;
      for (let d = 0; d < 18; d++) {
        const a = rand() * Math.PI * 2;
        const rr = rand() * t.r * 0.68;
        ctx.beginPath();
        ctx.ellipse(
          122 + Math.cos(a) * rr,
          t.y - 6 + Math.sin(a) * rr * 0.6,
          8 + rand() * 8,
          4 + rand() * 4,
          a,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    return;
  }

  if (key === 'birch_tree') {
    const rand = seededRand(7721);
    // White speckled birch trunk
    const bg = ctx.createLinearGradient(112, 152, 144, 222);
    bg.addColorStop(0, '#ebe5d8');
    bg.addColorStop(1, '#ada596');
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#292621';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(112, 150, 32, 72, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3d3932';
    ctx.fillRect(116, 170, 15, 4);
    ctx.fillRect(126, 190, 13, 4);
    ctx.fillRect(118, 204, 11, 3);

    // Sunlit multi-lobe painterly leafy canopy
    const puffs = [
      [86, 124, 56, '#3e6929', '#254218'],
      [170, 126, 54, '#365e24', '#1f3815'],
      [128, 144, 60, '#3a6627', '#213d16'],
      [94, 86, 52, '#5a8e36', '#33591f'],
      [160, 88, 50, '#518231', '#2e521c'],
      [128, 70, 48, '#77ab42', '#477026'],
    ] as const;
    for (const [x, y, r, c1, c2] of puffs) {
      const grad = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 6, x, y, r);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#192b12';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Dappled golden-green leaf brush highlights
    for (let i = 0; i < 42; i++) {
      const a = rand() * Math.PI * 2;
      const rr = rand() * 72;
      ctx.fillStyle = rand() > 0.4 ? 'rgba(166, 212, 92, 0.5)' : 'rgba(54, 96, 36, 0.45)';
      ctx.beginPath();
      ctx.ellipse(124 + Math.cos(a) * rr, 102 + Math.sin(a) * rr * 0.72, 10, 6, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (key === 'berry_bush') {
    const lobes = [
      [94, 146, 46, '#2d572a'],
      [162, 146, 46, '#274d24'],
      [128, 118, 54, '#3d7034'],
      [128, 158, 48, '#35632e'],
    ] as const;
    for (const [x, y, r, col] of lobes) {
      ctx.fillStyle = col;
      ctx.strokeStyle = '#162b14';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const berries = [
      [98, 126], [116, 108], [148, 114], [164, 136], [134, 146], [108, 162], [150, 164],
    ];
    for (const [bx, by] of berries) {
      ctx.fillStyle = '#cc2e3d';
      ctx.strokeStyle = '#4a1017';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff8f99';
      ctx.beginPath();
      ctx.arc(bx - 3, by - 3, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (key === 'fiber_reeds') {
    const blades = [-46, -30, -14, 0, 16, 32, 46];
    for (const dx of blades) {
      ctx.strokeStyle = '#1e3015';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(128 + dx * 0.35, 206);
      ctx.quadraticCurveTo(128 + dx * 0.9, 135, 128 + dx * 1.45, 76 + Math.abs(dx) * 0.5);
      ctx.stroke();

      ctx.strokeStyle = dx % 28 === 0 ? '#9cc257' : '#6c943e';
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    return;
  }

  if (key === 'glow_mushroom') {
    // Stem
    ctx.fillStyle = '#b9d6cf';
    ctx.strokeStyle = '#1a3330';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(108, 132, 40, 74, 16);
    ctx.fill();
    ctx.stroke();
    // Glowing cap
    const grad = ctx.createRadialGradient(114, 96, 12, 128, 112, 82);
    grad.addColorStop(0, '#72fae0');
    grad.addColorStop(0.55, '#2b9c8d');
    grad.addColorStop(1, '#1d4f57');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(128, 114, 78, 52, 0, Math.PI, Math.PI * 2);
    ctx.quadraticCurveTo(206, 152, 128, 150);
    ctx.quadraticCurveTo(50, 152, 50, 114);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Luminous spots
    ctx.fillStyle = '#c2fff3';
    for (const [sx, sy, sr] of [[96, 98, 10], [134, 84, 13], [164, 104, 9]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (key === 'limestone_boulder') {
    drawFacetedRock(ctx, ['#b4b7b0', '#8d918c', '#636866']);
    return;
  }
  if (key === 'coal_seam') {
    drawFacetedRock(ctx, ['#80858a', '#5f646b', '#41464d'], '#1d2026', '#4a515e');
    return;
  }
  if (key === 'hardstone_wall') {
    drawFacetedRock(ctx, ['#73808c', '#515c66', '#333b42'], undefined, undefined, true);
    return;
  }
  if (key === 'copper_vein') {
    drawFacetedRock(ctx, ['#7d8387', '#5a6066', '#3c4247'], '#d1713b', '#67d1bc', true);
    return;
  }
  if (key === 'iron_vein') {
    drawFacetedRock(ctx, ['#6c747d', '#4b525c', '#30363e'], '#b0c0d1', '#eef6ff', true);
    return;
  }
  if (key === 'basalt_monolith') {
    drawFacetedRock(ctx, ['#474f5e', '#2c313b', '#181b21'], '#5d677a', '#9aa6bd', true);
    return;
  }
  if (key === 'crystal_cluster') {
    drawFacetedRock(ctx, ['#434957', '#2b303a', '#1b1e26'], undefined, undefined, true);
    const shards = [
      [128, 40, 152, 138, 104, 138, '#7af5ff'],
      [82, 74, 114, 156, 66, 152, '#40c8d9'],
      [176, 78, 194, 154, 146, 156, '#4fd6e8'],
      [128, 86, 144, 168, 112, 168, '#d9fdff'],
    ] as const;
    for (const [x1, y1, x2, y2, x3, y3, col] of shards) {
      ctx.fillStyle = col;
      ctx.strokeStyle = '#153a42';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    return;
  }

  if (key === 'ruin_wall' || key === 'stone_wall' || key === 'timber_wall') {
    const isWood = key === 'timber_wall';
    const isRuin = key === 'ruin_wall';
    ctx.strokeStyle = '#1d1b18';
    ctx.lineWidth = 6;
    if (isWood) {
      for (let i = 0; i < 4; i++) {
        const lx = 34 + i * 48;
        const g = ctx.createLinearGradient(lx, 54, lx + 44, 206);
        g.addColorStop(0, '#b37a47');
        g.addColorStop(1, '#6e4522');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(lx, 56, 44, 152, 14);
        ctx.fill();
        ctx.stroke();
      }
      // Crossbeam rope lashing
      ctx.fillStyle = '#c4a875';
      ctx.fillRect(30, 116, 196, 18);
      ctx.strokeRect(30, 116, 196, 18);
    } else {
      const g = ctx.createLinearGradient(32, 46, 224, 208);
      g.addColorStop(0, isRuin ? '#9c9684' : '#aeb5ba');
      g.addColorStop(1, isRuin ? '#5e5a4f' : '#697178');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(32, 50, 192, 158, 12);
      ctx.fill();
      ctx.stroke();
      // Dressed stone joints
      ctx.strokeStyle = 'rgba(26,28,30,0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(32, 102); ctx.lineTo(224, 102);
      ctx.moveTo(32, 156); ctx.lineTo(224, 156);
      ctx.moveTo(128, 50); ctx.lineTo(128, 102);
      ctx.moveTo(86, 102); ctx.lineTo(86, 156);
      ctx.moveTo(172, 102); ctx.lineTo(172, 156);
      ctx.stroke();
      if (isRuin) {
        ctx.fillStyle = 'rgba(72, 115, 56, 0.65)';
        ctx.beginPath();
        ctx.ellipse(76, 62, 30, 14, 0.2, 0, Math.PI * 2);
        ctx.ellipse(180, 194, 28, 12, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  if (key === 'campfire') {
    // Stone ring
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sx = 128 + Math.cos(a) * 66;
      const sy = 148 + Math.sin(a) * 46;
      ctx.fillStyle = i % 2 === 0 ? '#8c8e8a' : '#6c6f6d';
      ctx.strokeStyle = '#242624';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 22, 16, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Crossed logs
    ctx.strokeStyle = '#2e1a0c';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(88, 166); ctx.lineTo(168, 128);
    ctx.moveTo(88, 128); ctx.lineTo(168, 166);
    ctx.stroke();
    ctx.strokeStyle = '#7c4c26';
    ctx.lineWidth = 11;
    ctx.stroke();
    // Bright flame
    const fg = ctx.createRadialGradient(128, 134, 8, 128, 124, 52);
    fg.addColorStop(0, '#fff7b0');
    fg.addColorStop(0.5, '#ff982b');
    fg.addColorStop(1, 'rgba(220, 62, 18, 0.0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(92, 152);
    ctx.quadraticCurveTo(96, 86, 128, 62);
    ctx.quadraticCurveTo(164, 88, 164, 152);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (key === 'standing_torch') {
    ctx.fillStyle = '#6e4522';
    ctx.strokeStyle = '#211409';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(114, 96, 28, 114, 8);
    ctx.fill();
    ctx.stroke();
    // Iron brazier bowl
    ctx.fillStyle = '#3b4047';
    ctx.beginPath();
    ctx.moveTo(92, 94);
    ctx.lineTo(164, 94);
    ctx.lineTo(148, 120);
    ctx.lineTo(108, 120);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Flame
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(102, 92);
    ctx.quadraticCurveTo(104, 48, 128, 32);
    ctx.quadraticCurveTo(154, 48, 154, 92);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3a8';
    ctx.beginPath();
    ctx.ellipse(128, 76, 14, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (key === 'workbench') {
    ctx.fillStyle = '#6e4523';
    ctx.strokeStyle = '#24150a';
    ctx.lineWidth = 5;
    ctx.fillRect(54, 154, 24, 52); ctx.strokeRect(54, 154, 24, 52);
    ctx.fillRect(178, 154, 24, 52); ctx.strokeRect(178, 154, 24, 52);
    const tg = ctx.createLinearGradient(40, 74, 216, 164);
    tg.addColorStop(0, '#c78c52');
    tg.addColorStop(1, '#8c5a2d');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.roundRect(38, 76, 180, 90, 10);
    ctx.fill();
    ctx.stroke();
    // Blueprint parchment & iron mallet
    ctx.fillStyle = '#e8dfc5';
    ctx.fillRect(58, 94, 72, 52);
    ctx.strokeStyle = '#4a6b82';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(66, 102, 56, 36);
    ctx.fillStyle = '#6c7680';
    ctx.strokeStyle = '#1f2326';
    ctx.lineWidth = 4;
    ctx.fillRect(152, 94, 42, 22);
    ctx.strokeRect(152, 94, 42, 22);
    ctx.fillStyle = '#73451f';
    ctx.fillRect(168, 114, 12, 38);
    ctx.strokeRect(168, 114, 12, 38);
    return;
  }

  if (key === 'waystone_shrine') {
    // Pedestal
    ctx.fillStyle = '#6b6a61';
    ctx.strokeStyle = '#22211d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(128, 198, 76, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Carved monolith obelisk
    const og = ctx.createLinearGradient(88, 32, 168, 196);
    og.addColorStop(0, '#b5b1a1');
    og.addColorStop(1, '#636158');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.moveTo(92, 194);
    ctx.lineTo(84, 82);
    ctx.lineTo(128, 26);
    ctx.lineTo(172, 82);
    ctx.lineTo(164, 194);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glowing compass rune ring
    ctx.strokeStyle = '#ffd666';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(128, 112, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff4c2';
    ctx.beginPath();
    ctx.arc(128, 112, 8, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (key === 'cavern_entrance' || key === 'cavern_exit_stairs') {
    const isUp = key === 'cavern_exit_stairs';
    // Stone arch surround
    ctx.fillStyle = '#696d6b';
    ctx.strokeStyle = '#1e2120';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(128, 134, 90, Math.PI, Math.PI * 2);
    ctx.lineTo(218, 204);
    ctx.lineTo(38, 204);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Inner shaft & steps
    ctx.fillStyle = isUp ? '#2e4a5e' : '#14171c';
    ctx.beginPath();
    ctx.arc(128, 138, 62, Math.PI, Math.PI * 2);
    ctx.lineTo(190, 200);
    ctx.lineTo(66, 200);
    ctx.closePath();
    ctx.fill();
    for (let s = 0; s < 4; s++) {
      ctx.fillStyle = isUp ? `rgba(182, 220, 242, ${0.28 + s * 0.16})` : `rgba(130, 126, 118, ${0.72 - s * 0.16})`;
      ctx.fillRect(76 + s * 6, 146 + s * 13, 104 - s * 12, 10);
    }
    // Timber mining beams
    ctx.fillStyle = '#8c5a2d';
    ctx.fillRect(58, 92, 18, 112); ctx.strokeRect(58, 92, 18, 112);
    ctx.fillRect(180, 92, 18, 112); ctx.strokeRect(180, 92, 18, 112);
    ctx.fillRect(50, 82, 156, 20); ctx.strokeRect(50, 82, 156, 20);
    return;
  }

  if (key === 'vault_portal' || key === 'vault_exit_portal') {
    const glow = key === 'vault_portal' ? '#4de5f5' : '#fde047';
    // Obsidian bronze ring
    ctx.fillStyle = '#2d323d';
    ctx.strokeStyle = '#13161c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(128, 128, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#b58443';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 76, 0, Math.PI * 2);
    ctx.stroke();

    const pg = ctx.createRadialGradient(128, 128, 8, 128, 128, 62);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(0.5, glow);
    pg.addColorStop(1, '#102430');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(128, 128, 62, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (key.startsWith('explorer_')) {
    // Explorer frontier survivalist fallback (hot-swapped immediately with 512x512 Flow PNGs)
    ctx.strokeStyle = '#1a1917';
    ctx.lineWidth = 6;
    ctx.fillStyle = '#7a4b26';
    ctx.beginPath();
    ctx.roundRect(70, 108, 42, 66, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3d2818';
    ctx.beginPath();
    ctx.ellipse(108, 198, 18, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(148, 198, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const cg = ctx.createLinearGradient(82, 92, 174, 192);
    cg.addColorStop(0, '#5a734a');
    cg.addColorStop(1, '#394d30');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(128, 146, 52, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e5be96';
    ctx.beginPath();
    ctx.arc(128, 86, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5c432d';
    ctx.beginPath();
    ctx.ellipse(128, 72, 48, 22, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (key.startsWith('creature_cave_skitterer')) {
    ctx.strokeStyle = '#191421';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      for (const ly of [-26, 4, 34]) {
        ctx.beginPath();
        ctx.moveTo(128 + side * 34, 128 + ly);
        ctx.lineTo(128 + side * 78, 128 + ly + 12);
        ctx.stroke();
      }
    }
    const bg = ctx.createRadialGradient(118, 114, 10, 128, 128, 66);
    bg.addColorStop(0, '#725d87');
    bg.addColorStop(1, '#362a42');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(128, 130, 48, 60, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(112, 88, 9, 0, Math.PI * 2);
    ctx.arc(144, 88, 9, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (key.startsWith('creature_spore_spitter')) {
    ctx.strokeStyle = '#142926';
    ctx.lineWidth = 6;
    const g = ctx.createRadialGradient(120, 114, 14, 128, 130, 68);
    g.addColorStop(0, '#6af5db');
    g.addColorStop(0.55, '#2b8a7d');
    g.addColorStop(1, '#1b4744');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(128, 130, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (key.startsWith('creature_stone_charger')) {
    ctx.strokeStyle = '#1b1d21';
    ctx.lineWidth = 7;
    const sg = ctx.createLinearGradient(64, 68, 192, 198);
    sg.addColorStop(0, '#858d96');
    sg.addColorStop(1, '#444a52');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.roundRect(62, 68, 132, 132, 34);
    ctx.fill();
    ctx.stroke();
  }
}

function uploadSourceToSlice(
  gl: WebGL2RenderingContext,
  layer: number,
  targetSize: number,
  source: DecodedAssetSource,
  scratchCanvas: HTMLCanvasElement,
  scratchCtx: CanvasRenderingContext2D
): void {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight : source.height;

  if (sw === targetSize && sh === targetSize) {
    // Fast path: exact dimensions -> direct GPU upload with zero 2D canvas draw!
    gl.texSubImage3D(
      gl.TEXTURE_2D_ARRAY,
      0,
      0,
      0,
      layer,
      targetSize,
      targetSize,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      source
    );
    return;
  }

  scratchCtx.clearRect(0, 0, targetSize, targetSize);
  scratchCtx.drawImage(source, 0, 0, targetSize, targetSize);
  gl.texSubImage3D(
    gl.TEXTURE_2D_ARRAY,
    0,
    0,
    0,
    layer,
    targetSize,
    targetSize,
    1,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    scratchCanvas
  );
}

/**
 * Builds both WebGL2 TEXTURE_2D_ARRAY atlases in a single batched pass.
 * Uses preloaded Flow HD ImageBitmaps directly (zero procedural-to-HD swap flash,
 * only 2 gl.generateMipmap calls total instead of 50).
 */
export function buildHiResWebGL2Atlases(gl: WebGL2RenderingContext): AtlasLookup {
  const bakeStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const [tileScratch, tileScratchCtx] = createOffscreen(ATLAS_RES);
  let hdSlicesUploaded = 0;
  let totalManifestSlices = 0;

  // 1. Tile Texture Array (256x256, 5 mip levels)
  const tileTexture = gl.createTexture();
  if (!tileTexture) throw new Error('Failed to create tile TEXTURE_2D_ARRAY');
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tileTexture);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 5, gl.RGBA8, ATLAS_RES, ATLAS_RES, TILE_ID_LIST.length);

  const tileLayerOf = {} as Record<TileId, number>;
  const pendingTiles: Array<{ layer: number; url: string }> = [];

  TILE_ID_LIST.forEach((tileId, layer) => {
    tileLayerOf[tileId] = layer;
    const url = TILE_IMAGE_PATHS[tileId];
    if (url) totalManifestSlices++;
    const cached = getCachedAssetSource(url);
    if (cached) {
      uploadSourceToSlice(gl, layer, ATLAS_RES, cached, tileScratch, tileScratchCtx);
      hdSlicesUploaded++;
    } else {
      // Fallback only if preloader was bypassed or asset failed
      paintTile(tileScratchCtx, tileId);
      gl.texSubImage3D(
        gl.TEXTURE_2D_ARRAY,
        0,
        0,
        0,
        layer,
        ATLAS_RES,
        ATLAS_RES,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        tileScratch
      );
      if (url) pendingTiles.push({ layer, url });
    }
  });

  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);

  // If any tiles weren't preloaded yet, batch them into a single mipmap rebuild
  if (pendingTiles.length > 0) {
    void Promise.all(
      pendingTiles.map(
        ({ layer, url }) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              if (!gl.isContextLost()) {
                gl.bindTexture(gl.TEXTURE_2D_ARRAY, tileTexture);
                uploadSourceToSlice(gl, layer, ATLAS_RES, img, tileScratch, tileScratchCtx);
              }
              resolve();
            };
            img.onerror = () => resolve();
            img.src = url;
          })
      )
    ).then(() => {
      if (!gl.isContextLost()) {
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tileTexture);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      }
    });
  }

  // 2. High-Resolution 512x512 Sprite Texture Array (Objects + Shadows + 4-Directional Actors)
  const allSpriteKeys: Array<ObjectDefId | ExtraSpriteKey> = [
    ...OBJECT_ID_LIST,
    ...EXTRA_SPRITE_KEYS,
  ];
  const spriteTexture = gl.createTexture();
  if (!spriteTexture) throw new Error('Failed to create sprite TEXTURE_2D_ARRAY');
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, spriteTexture);
  gl.texStorage3D(
    gl.TEXTURE_2D_ARRAY,
    6,
    gl.RGBA8,
    SPRITE_ATLAS_RES,
    SPRITE_ATLAS_RES,
    allSpriteKeys.length
  );

  const [spriteScratch, spriteScratchCtx] = createOffscreen(SPRITE_ATLAS_RES);
  const spriteLayerOf = {} as Record<ObjectDefId | ExtraSpriteKey, number>;
  const pendingSprites: Array<{ layer: number; url: string }> = [];

  allSpriteKeys.forEach((key, layer) => {
    spriteLayerOf[key] = layer;
    const url =
      OBJECT_IMAGE_PATHS[key as ObjectDefId] ?? ACTOR_IMAGE_PATHS[key as ExtraSpriteKey];
    if (url) totalManifestSlices++;
    const cached = getCachedAssetSource(url);
    if (cached) {
      uploadSourceToSlice(gl, layer, SPRITE_ATLAS_RES, cached, spriteScratch, spriteScratchCtx);
      hdSlicesUploaded++;
    } else {
      // Only bakes procedural shadow_soft (or missing-asset fallback)
      paintSprite(tileScratchCtx, key);
      spriteScratchCtx.clearRect(0, 0, SPRITE_ATLAS_RES, SPRITE_ATLAS_RES);
      spriteScratchCtx.drawImage(tileScratch, 0, 0, SPRITE_ATLAS_RES, SPRITE_ATLAS_RES);
      gl.texSubImage3D(
        gl.TEXTURE_2D_ARRAY,
        0,
        0,
        0,
        layer,
        SPRITE_ATLAS_RES,
        SPRITE_ATLAS_RES,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        spriteScratch
      );
      if (url) pendingSprites.push({ layer, url });
    }
  });

  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  if (pendingSprites.length > 0) {
    void Promise.all(
      pendingSprites.map(
        ({ layer, url }) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              if (!gl.isContextLost()) {
                gl.bindTexture(gl.TEXTURE_2D_ARRAY, spriteTexture);
                uploadSourceToSlice(gl, layer, SPRITE_ATLAS_RES, img, spriteScratch, spriteScratchCtx);
              }
              resolve();
            };
            img.onerror = () => resolve();
            img.src = url;
          })
      )
    ).then(() => {
      if (!gl.isContextLost()) {
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, spriteTexture);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      }
    });
  }

  const bakeEnd = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    tileTexture,
    spriteTexture,
    tileLayerOf,
    spriteLayerOf,
    waterLayerIndex: tileLayerOf.river_water,
    bakeDurationMs: Math.max(1, Math.round(bakeEnd - bakeStart)),
    hdSlicesUploaded,
    totalManifestSlices,
  };
}

// ============================================================================
// CACHED HIGH-RES UI ICON PREVIEWS (1:1 MATCH WITH WEBGL2 WORLD ARTWORK)
// ============================================================================

const UI_ICON_SIZE = 96;
const previewUrlCache = new Map<string, string>();
let sharedBakeCanvas: HTMLCanvasElement | null = null;
let sharedBakeCtx: CanvasRenderingContext2D | null = null;
let sharedThumbCanvas: HTMLCanvasElement | null = null;
let sharedThumbCtx: CanvasRenderingContext2D | null = null;

function ensurePreviewCanvases(): boolean {
  if (typeof document === 'undefined') return false;
  if (!sharedBakeCanvas) {
    sharedBakeCanvas = document.createElement('canvas');
    sharedBakeCanvas.width = ATLAS_RES;
    sharedBakeCanvas.height = ATLAS_RES;
    sharedBakeCtx = sharedBakeCanvas.getContext('2d');
    if (sharedBakeCtx) {
      sharedBakeCtx.imageSmoothingEnabled = true;
      sharedBakeCtx.imageSmoothingQuality = 'high';
    }
  }
  if (!sharedThumbCanvas) {
    sharedThumbCanvas = document.createElement('canvas');
    sharedThumbCanvas.width = UI_ICON_SIZE;
    sharedThumbCanvas.height = UI_ICON_SIZE;
    sharedThumbCtx = sharedThumbCanvas.getContext('2d');
    if (sharedThumbCtx) {
      sharedThumbCtx.imageSmoothingEnabled = true;
      sharedThumbCtx.imageSmoothingQuality = 'high';
    }
  }
  return Boolean(sharedBakeCtx && sharedThumbCtx);
}

function finalizePreviewDataUrl(): string {
  if (!sharedBakeCanvas || !sharedThumbCanvas || !sharedThumbCtx) return '';
  sharedThumbCtx.clearRect(0, 0, UI_ICON_SIZE, UI_ICON_SIZE);
  sharedThumbCtx.drawImage(sharedBakeCanvas, 0, 0, UI_ICON_SIZE, UI_ICON_SIZE);
  return sharedThumbCanvas.toDataURL('image/png');
}

export function getTilePreviewUrl(tileId: TileId): string {
  const generated = TILE_IMAGE_PATHS[tileId];
  if (generated) return generated;
  const cacheKey = `tile:${tileId}`;
  const cached = previewUrlCache.get(cacheKey);
  if (cached) return cached;
  if (!ensurePreviewCanvases() || !sharedBakeCtx) return '';
  sharedBakeCtx.clearRect(0, 0, ATLAS_RES, ATLAS_RES);
  paintTile(sharedBakeCtx, tileId);
  const url = finalizePreviewDataUrl();
  previewUrlCache.set(cacheKey, url);
  return url;
}

export function getObjectPreviewUrl(objectId: ObjectDefId): string {
  const generated = OBJECT_IMAGE_PATHS[objectId];
  if (generated) return generated;
  const cacheKey = `object:${objectId}`;
  const cached = previewUrlCache.get(cacheKey);
  if (cached) return cached;
  if (!ensurePreviewCanvases() || !sharedBakeCtx) return '';
  paintSprite(sharedBakeCtx, objectId);
  const url = finalizePreviewDataUrl();
  previewUrlCache.set(cacheKey, url);
  return url;
}

export function getCreaturePreviewUrl(creatureId: string): string {
  const spriteKey = `creature_${creatureId}_front` as ExtraSpriteKey;
  const generated = ACTOR_IMAGE_PATHS[spriteKey];
  if (generated) return generated;
  const cacheKey = `creature:${creatureId}`;
  const cached = previewUrlCache.get(cacheKey);
  if (cached) return cached;
  if (!ensurePreviewCanvases() || !sharedBakeCtx) return '';
  paintSprite(sharedBakeCtx, spriteKey);
  const url = finalizePreviewDataUrl();
  previewUrlCache.set(cacheKey, url);
  return url;
}

