import { CREATURES, DEPTH_LAYERS, OBJECTS, TILES } from '../data/definitions';
import { DEFAULT_USER_OPTIONS, type UserOptions } from '../data/userOptions';
import type { GameSession } from '../engine/gameSession';
import { getObjectWorldCollider } from '../engine/simulation';
import { getObjectVisualHitbox } from '../engine/targeting';
import { AMBIENT_FS, AMBIENT_VS, FX_FS, FX_VS } from '../shaders/fxShader';
import {
  BLOOM_BLUR_FS,
  BLOOM_BRIGHT_FS,
  POST_COMPOSITE_FS,
  POST_VS,
} from '../shaders/postProcessShader';
import { createProgram, detectSoftwareWebGL } from '../shaders/shaderUtils';
import { SHADOW_FS, SHADOW_VS } from '../shaders/shadowShader';
import { SPRITE_FS, SPRITE_VS } from '../shaders/spriteShader';
import { TILE_FS, TILE_VS } from '../shaders/tileShader';
import { buildHiResWebGL2Atlases, type AtlasLookup } from './hiresAtlasBuilder';
import {
  buildTileBlendUniformArray,
  MAX_TILE_BLEND_LAYERS,
  syncTileGridBytes,
} from './terrainBlend';

/**
 * 4-Pass WebGL2 World Renderer for Stratawild
 *   Pass 1 : Dual-grid organic terrain blending shader (1 fullscreen quad + R8 tile lookup)
 *   Pass 2A: 2D directional sun shadows projected from real sprite silhouettes & synced with wind
 *   Pass 2B: Zero-GC pooled Y-sorted instanced contact shadows, flora, geology, landmarks & actors
 *   Pass 3 : Instanced additive lights, telegraphs, swing arcs & pooled particles
 *   Pass 4 : Offscreen Scene FBO + Quarter-Res Bloom + Filmic Post-Processing Composite
 */

const MAX_SHADOWS = 2048;
const SHADOW_STRIDE = 9; // groundX, groundY, w, h, anchorY, layer, flipX, wind, opacity

const MAX_SPRITES = 2048;
const SPRITE_STRIDE = 11; // x, y, w, h, layer, rot, flash, alpha, flipX, shade, wind

const MAX_FX = 2048;
const FX_STRIDE = 10; // x, y, sx, sy, rot, r, g, b, a, kind

export interface RendererPerfStats {
  fps: number;
  frameMs: number;
  tileInstances: number;
  spriteInstances: number;
  fxInstances: number;
  atlasBakeMs: number;
  hdSlicesUploaded: number;
  totalManifestSlices: number;
  isSoftwareWebGL: boolean;
  effectiveDpr: number;
}

interface DrawSpriteItem {
  sortY: number;
  x: number;
  y: number;
  w: number;
  h: number;
  layer: number;
  rot: number;
  flash: number;
  alpha: number;
  flipX: number;
  shade: number;
  wind: number;
}

interface RenderTarget {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  width: number;
  height: number;
}

type FacingDir = 'front' | 'back' | 'side';

function resolveDirectionalFacing(dx: number, dy: number): { dir: FacingDir; flipX: number } {
  if (Math.abs(dy) > Math.abs(dx) * 1.15) {
    return { dir: dy < 0 ? 'back' : 'front', flipX: 1 };
  }
  return { dir: 'side', flipX: dx < 0 ? -1 : 1 };
}

function getVegetationWindStrength(defId: string, category: string): number {
  if (category !== 'flora') return 0;
  if (defId === 'fiber_reeds') return 1.35;
  if (defId === 'pine_tree') return 0.82;
  if (defId === 'birch_tree') return 0.92;
  if (defId === 'berry_bush') return 0.65;
  if (defId === 'glow_mushroom') return 0.35;
  return 0.7;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function computeSunShadowParams(depthIndex: number, timeOfDay: number): {
  skewX: number;
  scaleY: number;
  opacity: number;
  tint: [number, number, number];
} {
  if (depthIndex > 0) {
    // Subterranean ambient directional cast (soft, grounded, cool slate)
    return {
      skewX: 0.28,
      scaleY: -0.2,
      opacity: 0.34,
      tint: [0.03, 0.045, 0.08],
    };
  }
  const daylight = Math.max(0, Math.sin(timeOfDay * Math.PI));
  // Smooth sun arc: morning -> crisp angled midday -> long golden dusk stretch
  const arc = Math.sin((timeOfDay - 0.36) * Math.PI * 1.35);
  const skewX = 0.44 + arc * 0.56;
  const scaleY = -(0.24 + (1 - daylight) * 0.11);
  const opacity = 0.2 + daylight * 0.3;
  return {
    skewX,
    scaleY,
    opacity,
    tint: [0.04, 0.07, 0.11],
  };
}

function createRenderTarget(
  gl: WebGL2RenderingContext,
  width: number,
  height: number
): RenderTarget | null {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const tex = gl.createTexture();
  const fbo = gl.createFramebuffer();
  if (!tex || !fbo) {
    if (tex) gl.deleteTexture(tex);
    if (fbo) gl.deleteFramebuffer(fbo);
    return null;
  }

  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);

  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteFramebuffer(fbo);
    gl.deleteTexture(tex);
    return null;
  }

  return { fbo, tex, width: w, height: h };
}

function destroyRenderTarget(gl: WebGL2RenderingContext, rt: RenderTarget | null): void {
  if (!rt) return;
  gl.deleteFramebuffer(rt.fbo);
  gl.deleteTexture(rt.tex);
}

export class WebGL2WorldRenderer {
  readonly gl: WebGL2RenderingContext;
  readonly isSoftwareRenderer: boolean;
  effectiveDpr: number;
  viewportW = 1280;
  viewportH = 720;

  private options: UserOptions = { ...DEFAULT_USER_OPTIONS };
  readonly perfStats: RendererPerfStats;

  private readonly atlas: AtlasLookup;

  // Pass 1: Dual-Grid Organic Terrain
  private readonly tileProg: WebGLProgram;
  private readonly tileVao: WebGLVertexArrayObject;
  private readonly tileQuadVbo: WebGLBuffer;
  private readonly tileGridTex: WebGLTexture;
  private tileGridBytes: Uint8Array | null = null;
  private tileGridW = 0;
  private tileGridH = 0;
  private tileGridRegionId = '';
  private readonly tileBlendLut = new Float32Array(MAX_TILE_BLEND_LAYERS * 4);
  private readonly uTileCamera: WebGLUniformLocation | null;
  private readonly uTileAtlas: WebGLUniformLocation | null;
  private readonly uTileGrid: WebGLUniformLocation | null;
  private readonly uTileGridSize: WebGLUniformLocation | null;
  private readonly uTileSize: WebGLUniformLocation | null;
  private readonly uTileTime: WebGLUniformLocation | null;
  private readonly uTileWaterIdx: WebGLUniformLocation | null;
  private readonly uTileBlendEnabled: WebGLUniformLocation | null;
  private readonly uTileBlendParams: WebGLUniformLocation | null;

  // Pass 2A: 2D Directional Sun Shadows
  private readonly shadowProg: WebGLProgram;
  private readonly shadowVao: WebGLVertexArrayObject;
  private readonly shadowDynVbo: WebGLBuffer;
  private readonly uShadowCamera: WebGLUniformLocation | null;
  private readonly uShadowAtlas: WebGLUniformLocation | null;
  private readonly uShadowTime: WebGLUniformLocation | null;
  private readonly uShadowSun: WebGLUniformLocation | null;
  private readonly uShadowTint: WebGLUniformLocation | null;

  // Pass 2B: Y-Sorted Instanced Sprites
  private readonly spriteProg: WebGLProgram;
  private readonly spriteVao: WebGLVertexArrayObject;
  private readonly spriteQuadVbo: WebGLBuffer;
  private readonly spriteDynVbo: WebGLBuffer;
  private readonly uSpriteCamera: WebGLUniformLocation | null;
  private readonly uSpriteAtlas: WebGLUniformLocation | null;
  private readonly uSpriteTime: WebGLUniformLocation | null;

  // Pass 3: Additive Lights & FX
  private readonly fxProg: WebGLProgram;
  private readonly fxVao: WebGLVertexArrayObject;
  private readonly fxQuadVbo: WebGLBuffer;
  private readonly fxDynVbo: WebGLBuffer;
  private readonly uFxCamera: WebGLUniformLocation | null;

  // Fallback Direct Ambient Overlay (when postProcessing === false)
  private readonly ambientProg: WebGLProgram;
  private readonly ambientVao: WebGLVertexArrayObject;
  private readonly ambientVbo: WebGLBuffer;
  private readonly uAmbientColor: WebGLUniformLocation | null;
  private readonly uAmbientVignette: WebGLUniformLocation | null;
  private readonly uAmbientLowHp: WebGLUniformLocation | null;

  // Pass 4: Post-Processing & Quarter-Res Bloom
  private readonly bloomBrightProg: WebGLProgram;
  private readonly uBrightScene: WebGLUniformLocation | null;
  private readonly uBrightThreshold: WebGLUniformLocation | null;

  private readonly bloomBlurProg: WebGLProgram;
  private readonly uBlurInput: WebGLUniformLocation | null;
  private readonly uBlurStep: WebGLUniformLocation | null;

  private readonly postCompositeProg: WebGLProgram;
  private readonly uPostScene: WebGLUniformLocation | null;
  private readonly uPostBloom: WebGLUniformLocation | null;
  private readonly uPostInvRes: WebGLUniformLocation | null;
  private readonly uPostAmbient: WebGLUniformLocation | null;
  private readonly uPostGradeTint: WebGLUniformLocation | null;
  private readonly uPostBloomStrength: WebGLUniformLocation | null;
  private readonly uPostVignette: WebGLUniformLocation | null;
  private readonly uPostLowHp: WebGLUniformLocation | null;
  private readonly uPostWarmGlow: WebGLUniformLocation | null;
  private readonly uPostTime: WebGLUniformLocation | null;

  private sceneRt: RenderTarget | null = null;
  private bloomRtA: RenderTarget | null = null;
  private bloomRtB: RenderTarget | null = null;

  // Zero-GC pre-allocated dynamic instance buffers
  private readonly shadowBuffer = new Float32Array(MAX_SHADOWS * SHADOW_STRIDE);
  private readonly spriteBuffer = new Float32Array(MAX_SPRITES * SPRITE_STRIDE);
  private readonly fxBuffer = new Float32Array(MAX_FX * FX_STRIDE);

  // Zero-GC pre-allocated sprite draw pool
  private readonly spritePool: DrawSpriteItem[];
  private readonly sortScratch: DrawSpriteItem[] = [];
  private spritePoolUsed = 0;

  // Last exact rendered camera state (for pixel-exact screenToWorld picking)
  private hasRenderedCamera = false;
  private lastCamX = 0;
  private lastCamY = 0;
  private lastWorldW = 1280;
  private lastWorldH = 720;

  private smoothedFrameMs = 16.6;
  private lastRenderStamp = 0;
  private destroyed = false;

  constructor(private readonly canvas: HTMLCanvasElement, initialOptions?: UserOptions) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      throw new Error('WebGL2 is required to run Stratawild.');
    }
    this.gl = gl;
    this.isSoftwareRenderer = detectSoftwareWebGL(gl);
    if (initialOptions) {
      this.options = { ...initialOptions };
    }
    this.effectiveDpr = this.computeEffectiveDpr();

    // Pre-allocate sprite pool once (zero per-frame object allocation)
    this.spritePool = new Array<DrawSpriteItem>(MAX_SPRITES);
    for (let i = 0; i < MAX_SPRITES; i++) {
      this.spritePool[i] = {
        sortY: 0,
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        layer: 0,
        rot: 0,
        flash: 0,
        alpha: 1,
        flipX: 1,
        shade: 1,
        wind: 0,
      };
    }

    this.atlas = buildHiResWebGL2Atlases(gl);

    this.perfStats = {
      fps: 60,
      frameMs: 16.6,
      tileInstances: 0,
      spriteInstances: 0,
      fxInstances: 0,
      atlasBakeMs: this.atlas.bakeDurationMs,
      hdSlicesUploaded: this.atlas.hdSlicesUploaded,
      totalManifestSlices: this.atlas.totalManifestSlices,
      isSoftwareWebGL: this.isSoftwareRenderer,
      effectiveDpr: this.effectiveDpr,
    };

    // --- Pass 1: Dual-Grid Organic Terrain Program ---
    this.tileProg = createProgram(gl, TILE_VS, TILE_FS);
    this.uTileCamera = gl.getUniformLocation(this.tileProg, 'uCamera');
    this.uTileAtlas = gl.getUniformLocation(this.tileProg, 'uTileAtlas');
    this.uTileGrid = gl.getUniformLocation(this.tileProg, 'uTileGrid');
    this.uTileGridSize = gl.getUniformLocation(this.tileProg, 'uGridSize');
    this.uTileSize = gl.getUniformLocation(this.tileProg, 'uTileSize');
    this.uTileTime = gl.getUniformLocation(this.tileProg, 'uTimeSec');
    this.uTileWaterIdx = gl.getUniformLocation(this.tileProg, 'uWaterLayerIndex');
    this.uTileBlendEnabled = gl.getUniformLocation(this.tileProg, 'uBlendEnabled');
    this.uTileBlendParams = gl.getUniformLocation(this.tileProg, 'uTileBlendParams');

    this.tileVao = gl.createVertexArray()!;
    this.tileQuadVbo = gl.createBuffer()!;
    gl.bindVertexArray(this.tileVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tileQuadVbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.tileGridTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.tileGridTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // --- Pass 2B: Sprite & Vegetation Wind Program ---
    this.spriteProg = createProgram(gl, SPRITE_VS, SPRITE_FS);
    this.uSpriteCamera = gl.getUniformLocation(this.spriteProg, 'uCamera');
    this.uSpriteAtlas = gl.getUniformLocation(this.spriteProg, 'uSpriteAtlas');
    this.uSpriteTime = gl.getUniformLocation(this.spriteProg, 'uTimeSec');

    this.spriteVao = gl.createVertexArray()!;
    this.spriteQuadVbo = gl.createBuffer()!;
    this.spriteDynVbo = gl.createBuffer()!;
    gl.bindVertexArray(this.spriteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteQuadVbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteDynVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.spriteBuffer.byteLength, gl.DYNAMIC_DRAW);
    const sStrideBytes = SPRITE_STRIDE * 4;
    const sAttribs: Array<[number, number, number]> = [
      [1, 2, 0], [2, 2, 8], [3, 1, 16], [4, 1, 20], [5, 1, 24], [6, 1, 28], [7, 1, 32], [8, 1, 36], [9, 1, 40],
    ];
    for (const [loc, size, offset] of sAttribs) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, sStrideBytes, offset);
      gl.vertexAttribDivisor(loc, 1);
    }

    // --- Pass 2A: 2D Directional Sun Shadows Program (reuses spriteQuadVbo) ---
    this.shadowProg = createProgram(gl, SHADOW_VS, SHADOW_FS);
    this.uShadowCamera = gl.getUniformLocation(this.shadowProg, 'uCamera');
    this.uShadowAtlas = gl.getUniformLocation(this.shadowProg, 'uSpriteAtlas');
    this.uShadowTime = gl.getUniformLocation(this.shadowProg, 'uTimeSec');
    this.uShadowSun = gl.getUniformLocation(this.shadowProg, 'uSunShadow');
    this.uShadowTint = gl.getUniformLocation(this.shadowProg, 'uShadowTint');

    this.shadowVao = gl.createVertexArray()!;
    this.shadowDynVbo = gl.createBuffer()!;
    gl.bindVertexArray(this.shadowVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteQuadVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.shadowDynVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.shadowBuffer.byteLength, gl.DYNAMIC_DRAW);
    const shStrideBytes = SHADOW_STRIDE * 4;
    const shAttribs: Array<[number, number, number]> = [
      [1, 2, 0], [2, 2, 8], [3, 1, 16], [4, 1, 20], [5, 1, 24], [6, 1, 28], [7, 1, 32],
    ];
    for (const [loc, size, offset] of shAttribs) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, shStrideBytes, offset);
      gl.vertexAttribDivisor(loc, 1);
    }

    // --- Pass 3: FX Program ---
    this.fxProg = createProgram(gl, FX_VS, FX_FS);
    this.uFxCamera = gl.getUniformLocation(this.fxProg, 'uCamera');

    this.fxVao = gl.createVertexArray()!;
    this.fxQuadVbo = gl.createBuffer()!;
    this.fxDynVbo = gl.createBuffer()!;
    gl.bindVertexArray(this.fxVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fxQuadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.fxDynVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.fxBuffer.byteLength, gl.DYNAMIC_DRAW);
    const fStrideBytes = FX_STRIDE * 4;
    const fAttribs: Array<[number, number, number]> = [
      [1, 2, 0], [2, 2, 8], [3, 1, 16], [4, 4, 20], [5, 1, 36],
    ];
    for (const [loc, size, offset] of fAttribs) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, fStrideBytes, offset);
      gl.vertexAttribDivisor(loc, 1);
    }

    // --- Fallback Ambient Overlay Program & Shared Fullscreen VAO ---
    this.ambientProg = createProgram(gl, AMBIENT_VS, AMBIENT_FS);
    this.uAmbientColor = gl.getUniformLocation(this.ambientProg, 'uAmbientColor');
    this.uAmbientVignette = gl.getUniformLocation(this.ambientProg, 'uVignette');
    this.uAmbientLowHp = gl.getUniformLocation(this.ambientProg, 'uLowHpPulse');

    this.ambientVao = gl.createVertexArray()!;
    this.ambientVbo = gl.createBuffer()!;
    gl.bindVertexArray(this.ambientVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ambientVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // --- Pass 4: Post-Processing & Quarter-Res Bloom Programs ---
    this.bloomBrightProg = createProgram(gl, POST_VS, BLOOM_BRIGHT_FS);
    this.uBrightScene = gl.getUniformLocation(this.bloomBrightProg, 'uSceneTex');
    this.uBrightThreshold = gl.getUniformLocation(this.bloomBrightProg, 'uThreshold');

    this.bloomBlurProg = createProgram(gl, POST_VS, BLOOM_BLUR_FS);
    this.uBlurInput = gl.getUniformLocation(this.bloomBlurProg, 'uInputTex');
    this.uBlurStep = gl.getUniformLocation(this.bloomBlurProg, 'uTexelStep');

    this.postCompositeProg = createProgram(gl, POST_VS, POST_COMPOSITE_FS);
    this.uPostScene = gl.getUniformLocation(this.postCompositeProg, 'uSceneTex');
    this.uPostBloom = gl.getUniformLocation(this.postCompositeProg, 'uBloomTex');
    this.uPostInvRes = gl.getUniformLocation(this.postCompositeProg, 'uInvResolution');
    this.uPostAmbient = gl.getUniformLocation(this.postCompositeProg, 'uAmbientColor');
    this.uPostGradeTint = gl.getUniformLocation(this.postCompositeProg, 'uGradeTint');
    this.uPostBloomStrength = gl.getUniformLocation(this.postCompositeProg, 'uBloomStrength');
    this.uPostVignette = gl.getUniformLocation(this.postCompositeProg, 'uVignette');
    this.uPostLowHp = gl.getUniformLocation(this.postCompositeProg, 'uLowHpPulse');
    this.uPostWarmGlow = gl.getUniformLocation(this.postCompositeProg, 'uWarmGlow');
    this.uPostTime = gl.getUniformLocation(this.postCompositeProg, 'uTimeSec');

    gl.bindVertexArray(null);
  }

  private computeEffectiveDpr(): number {
    const rawDpr = window.devicePixelRatio || 1;
    if (this.options.resolutionMode === 'performance') return 1;
    if (this.options.resolutionMode === 'native') return Math.min(rawDpr, 2);
    return this.isSoftwareRenderer ? 1 : Math.min(rawDpr, 1.5);
  }

  private ensurePostRenderTargets(pw: number, ph: number): boolean {
    if (!this.options.postProcessing) return false;
    const bw = Math.max(1, pw >> 2);
    const bh = Math.max(1, ph >> 2);

    if (
      this.sceneRt &&
      this.bloomRtA &&
      this.bloomRtB &&
      this.sceneRt.width === pw &&
      this.sceneRt.height === ph &&
      this.bloomRtA.width === bw &&
      this.bloomRtA.height === bh
    ) {
      return true;
    }

    const gl = this.gl;
    destroyRenderTarget(gl, this.sceneRt);
    destroyRenderTarget(gl, this.bloomRtA);
    destroyRenderTarget(gl, this.bloomRtB);

    this.sceneRt = createRenderTarget(gl, pw, ph);
    this.bloomRtA = createRenderTarget(gl, bw, bh);
    this.bloomRtB = createRenderTarget(gl, bw, bh);

    if (!this.sceneRt || !this.bloomRtA || !this.bloomRtB) {
      destroyRenderTarget(gl, this.sceneRt);
      destroyRenderTarget(gl, this.bloomRtA);
      destroyRenderTarget(gl, this.bloomRtB);
      this.sceneRt = null;
      this.bloomRtA = null;
      this.bloomRtB = null;
      return false;
    }
    return true;
  }

  applyOptions(nextOptions: UserOptions): void {
    this.options = { ...nextOptions };
    const nextDpr = this.computeEffectiveDpr();
    if (nextDpr !== this.effectiveDpr) {
      this.effectiveDpr = nextDpr;
      this.perfStats.effectiveDpr = nextDpr;
      this.resize(this.viewportW, this.viewportH);
    }
  }

  resize(cssWidth: number, cssHeight: number): void {
    this.viewportW = Math.max(1, cssWidth);
    this.viewportH = Math.max(1, cssHeight);
    const pw = Math.round(this.viewportW * this.effectiveDpr);
    const ph = Math.round(this.viewportH * this.effectiveDpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    this.gl.viewport(0, 0, pw, ph);
    if (this.options.postProcessing) {
      this.ensurePostRenderTargets(pw, ph);
    }
  }

  screenToWorld(
    clientX: number,
    clientY: number,
    rect: DOMRect,
    session: GameSession
  ): { x: number; y: number } {
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const camX = this.hasRenderedCamera ? this.lastCamX : session.cameraX;
    const camY = this.hasRenderedCamera ? this.lastCamY : session.cameraY;
    const worldW = this.hasRenderedCamera ? this.lastWorldW : this.viewportW / session.cameraZoom;
    const worldH = this.hasRenderedCamera ? this.lastWorldH : this.viewportH / session.cameraZoom;
    return {
      x: camX + (sx / Math.max(1, rect.width) - 0.5) * worldW,
      y: camY + (sy / Math.max(1, rect.height) - 0.5) * worldH,
    };
  }

  private pushSprite(
    sortY: number,
    x: number,
    y: number,
    w: number,
    h: number,
    layer: number,
    rot: number,
    flash: number,
    alpha: number,
    flipX: number,
    shade: number,
    wind: number
  ): void {
    if (this.spritePoolUsed >= MAX_SPRITES) return;
    const it = this.spritePool[this.spritePoolUsed++];
    it.sortY = sortY;
    it.x = x;
    it.y = y;
    it.w = w;
    it.h = h;
    it.layer = layer;
    it.rot = rot;
    it.flash = flash;
    it.alpha = alpha;
    it.flipX = flipX;
    it.shade = shade;
    it.wind = wind;
    this.sortScratch.push(it);
  }

  private syncTileGridTexture(session: GameSession): void {
    const gl = this.gl;
    const region = session.activeRegion;
    const w = region.width;
    const h = region.height;
    const resized = !this.tileGridBytes || this.tileGridW !== w || this.tileGridH !== h;
    const regionChanged = this.tileGridRegionId !== region.regionId;

    if (resized) {
      this.tileGridBytes = new Uint8Array(w * h);
      this.tileGridBytes.fill(255);
      this.tileGridW = w;
      this.tileGridH = h;
    }

    const dirty = syncTileGridBytes(region.tiles, this.atlas.tileLayerOf, this.tileGridBytes!);
    if (resized || regionChanged || dirty) {
      this.tileGridRegionId = region.regionId;
      gl.bindTexture(gl.TEXTURE_2D, this.tileGridTex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (resized) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.R8,
          w,
          h,
          0,
          gl.RED,
          gl.UNSIGNED_BYTE,
          this.tileGridBytes
        );
      } else {
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          0,
          0,
          w,
          h,
          gl.RED,
          gl.UNSIGNED_BYTE,
          this.tileGridBytes
        );
      }
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    }
  }

  render(session: GameSession, overlayCtx?: CanvasRenderingContext2D | null): void {
    if (this.destroyed) return;
    const now = performance.now();
    if (this.lastRenderStamp > 0) {
      const dtMs = Math.max(1, Math.min(250, now - this.lastRenderStamp));
      this.smoothedFrameMs = this.smoothedFrameMs * 0.88 + dtMs * 0.12;
      this.perfStats.frameMs = Number(this.smoothedFrameMs.toFixed(1));
      this.perfStats.fps = Math.round(1000 / Math.max(1, this.smoothedFrameMs));
    }
    this.lastRenderStamp = now;

    const gl = this.gl;
    const region = session.activeRegion;
    const node = session.getActiveNode();
    const depthDef = DEPTH_LAYERS[node.depthLayerId];
    const ts = session.world.configSnapshot.worldGen.tileSizePx;

    // Camera with configurable trauma^2 screen shake
    const shakeMag = session.trauma * session.trauma * 18 * this.options.screenShakeScale;
    const shakeX = shakeMag * Math.sin(session.timeSec * 52.3);
    const shakeY = shakeMag * Math.cos(session.timeSec * 61.7);
    const camX = session.cameraX + shakeX;
    const camY = session.cameraY + shakeY;
    const worldW = this.viewportW / session.cameraZoom;
    const worldH = this.viewportH / session.cameraZoom;

    // Store exact camera projection for pixel-exact pointer picking
    this.hasRenderedCamera = true;
    this.lastCamX = camX;
    this.lastCamY = camY;
    this.lastWorldW = worldW;
    this.lastWorldH = worldH;

    const minX = camX - worldW * 0.5 - ts * 3.5;
    const maxX = camX + worldW * 0.5 + ts * 3.5;
    const minY = camY - worldH * 0.5 - ts * 3.5;
    const maxY = camY + worldH * 0.5 + ts * 3.5;

    const pw = this.canvas.width;
    const ph = this.canvas.height;
    const usePost = this.ensurePostRenderTargets(pw, ph);

    if (usePost && this.sceneRt) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneRt.fbo);
      gl.viewport(0, 0, this.sceneRt.width, this.sceneRt.height);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, pw, ph);
    }

    gl.clearColor(0.06, 0.08, 0.075, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // =========================================================================
    // PASS 1: DUAL-GRID ORGANIC TERRAIN BLENDING (1 FULLSCREEN DRAW CALL)
    // =========================================================================
    const startTx = Math.max(0, Math.floor(minX / ts));
    const endTx = Math.min(region.width - 1, Math.ceil(maxX / ts));
    const startTy = Math.max(0, Math.floor(minY / ts));
    const endTy = Math.min(region.height - 1, Math.ceil(maxY / ts));
    this.perfStats.tileInstances =
      endTx >= startTx && endTy >= startTy ? (endTx - startTx + 1) * (endTy - startTy + 1) : 0;

    this.syncTileGridTexture(session);
    buildTileBlendUniformArray(this.atlas.tileLayerOf, this.tileBlendLut);

    gl.useProgram(this.tileProg);
    gl.uniform4f(this.uTileCamera, camX, camY, worldW, worldH);
    gl.uniform2f(this.uTileGridSize, region.width, region.height);
    gl.uniform1f(this.uTileSize, ts);
    gl.uniform1f(this.uTileTime, session.timeSec);
    gl.uniform1f(this.uTileWaterIdx, this.atlas.waterLayerIndex);
    gl.uniform1f(this.uTileBlendEnabled, this.options.terrainBlending ? 1.0 : 0.0);
    gl.uniform4fv(this.uTileBlendParams, this.tileBlendLut);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas.tileTexture);
    gl.uniform1i(this.uTileAtlas, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.tileGridTex);
    gl.uniform1i(this.uTileGrid, 1);

    gl.bindVertexArray(this.tileVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // =========================================================================
    // PASS 2A & 2B: COLLECT 2D DIRECTIONAL SHADOWS + Y-SORTED SPRITES
    // =========================================================================
    this.spritePoolUsed = 0;
    const items = this.sortScratch;
    items.length = 0;

    let shadowCount = 0;
    const pushShadow = (
      groundX: number,
      groundY: number,
      w: number,
      h: number,
      anchorY: number,
      layer: number,
      flipX: number,
      wind: number,
      opacity: number
    ) => {
      if (shadowCount >= MAX_SHADOWS) return;
      const o = shadowCount * SHADOW_STRIDE;
      this.shadowBuffer[o + 0] = groundX;
      this.shadowBuffer[o + 1] = groundY;
      this.shadowBuffer[o + 2] = w;
      this.shadowBuffer[o + 3] = h;
      this.shadowBuffer[o + 4] = anchorY;
      this.shadowBuffer[o + 5] = layer;
      this.shadowBuffer[o + 6] = flipX;
      this.shadowBuffer[o + 7] = wind;
      this.shadowBuffer[o + 8] = opacity;
      shadowCount++;
    };

    const shadowLayer = this.atlas.spriteLayerOf.shadow_soft;
    const player = session.world.player;
    const playerFootY = player.y + 20;
    const windEnabled = this.options.vegetationWind;
    const canopyFadeEnabled = this.options.canopyOcclusionFade;
    const dirShadowsEnabled = this.options.directionalShadows;

    // Region objects
    for (let i = 0; i < region.objects.length; i++) {
      const obj = region.objects[i];
      const wx = (obj.tx + 0.5) * ts;
      const groundY = (obj.ty + 0.76) * ts;
      if (wx < minX || wx > maxX || groundY < minY || groundY > maxY) continue;
      const def = OBJECTS[obj.defId];
      const size = ts * def.scale;
      const anchorY = def.anchorY ?? 0.78;
      const dmgRatio = obj.hp / obj.maxHp;
      const isTree = obj.defId === 'pine_tree' || obj.defId === 'birch_tree';
      const wind = windEnabled ? getVegetationWindStrength(obj.defId, def.category) : 0;
      const flipX = def.category === 'landmark' ? 1 : (obj.variant & 1) === 1 ? -1 : 1;
      const layer = this.atlas.spriteLayerOf[obj.defId];

      // Projected 2D directional sun shadow from real sprite silhouette
      if (dirShadowsEnabled && obj.defId !== 'campfire') {
        const shOp = isTree ? 0.95 : def.category === 'landmark' ? 0.92 : 0.82;
        pushShadow(wx, groundY - 2, size, size, anchorY, layer, flipX, wind, shOp);
      }

      // Grounded contact ambient-occlusion shadow directly beneath the trunk/base
      const shadowW = isTree ? size * 0.54 : def.category === 'landmark' ? size * 0.64 : size * 0.76;
      const shadowH = isTree ? size * 0.24 : def.category === 'landmark' ? size * 0.28 : size * 0.36;
      const contactAlpha = dirShadowsEnabled
        ? isTree
          ? 0.38
          : 0.44
        : isTree
          ? 0.52
          : 0.62;
      this.pushSprite(
        groundY - 240,
        wx,
        groundY - 4,
        shadowW,
        shadowH,
        shadowLayer,
        0,
        0,
        contactAlpha,
        1,
        1,
        0
      );

      // Canopy transparency when player stands behind a tall tree's foliage
      let spriteAlpha = 1;
      if (canopyFadeEnabled && isTree) {
        const behindBase = playerFootY < groundY - 6;
        const withinHorizontal = Math.abs(player.x - wx) < size * 0.42;
        const withinCanopyHeight = groundY - playerFootY < size * 0.88;
        if (behindBase && withinHorizontal && withinCanopyHeight) {
          spriteAlpha = 0.52;
        }
      }

      const centerY = groundY - (anchorY - 0.5) * size;
      this.pushSprite(
        groundY,
        wx,
        centerY,
        size,
        size,
        layer,
        0,
        dmgRatio < 0.99 ? (1 - dmgRatio) * 0.18 : 0,
        spriteAlpha,
        flipX,
        0.9 + dmgRatio * 0.1,
        wind
      );
    }

    // Creatures
    for (let i = 0; i < region.creatures.length; i++) {
      const c = region.creatures[i];
      if (c.x < minX || c.x > maxX || c.y < minY || c.y > maxY) continue;
      const cDef = CREATURES[c.defId];
      const facing = resolveDirectionalFacing(Math.cos(c.facingAngle), Math.sin(c.facingAngle));
      const spriteKey = `creature_${c.defId}_${facing.dir}` as const;
      const footY = c.y + 18;
      const bob = Math.sin(session.timeSec * 8 + i) * 3.5;
      const windupPulse = c.aiState === 'windup' ? 0.5 + 0.5 * Math.sin(session.timeSec * 32) : 0;
      const dyingFrac = c.aiState === 'dying' ? Math.max(0, c.deathTimer / 0.36) : 1;
      const drawW = cDef.sizePx * (1 + windupPulse * 0.1);
      const drawH = cDef.sizePx * (1 - windupPulse * 0.07);
      const centerY = footY - (0.9 - 0.5) * drawH + bob;
      const layer = this.atlas.spriteLayerOf[spriteKey];

      if (dirShadowsEnabled && dyingFrac > 0.05) {
        pushShadow(c.x, footY - 1, drawW, drawH, 0.9, layer, facing.flipX, 0, 0.88 * dyingFrac);
      }

      this.pushSprite(
        footY - 240,
        c.x,
        footY - 2,
        cDef.sizePx * 0.72,
        cDef.sizePx * 0.32,
        shadowLayer,
        0,
        0,
        (dirShadowsEnabled ? 0.44 : 0.65) * dyingFrac,
        1,
        1,
        0
      );

      this.pushSprite(
        footY,
        c.x,
        centerY,
        drawW,
        drawH,
        layer,
        c.aiState === 'dying' ? (1 - dyingFrac) * 1.3 : 0,
        Math.max(c.hitFlashTimer > 0 ? 0.95 : 0, windupPulse * 0.45),
        dyingFrac,
        facing.flipX,
        1,
        0
      );
    }

    // Player Explorer
    const gaitWave = Math.sin(session.playerWalkDist * 0.07);
    const gaitBob = Math.abs(gaitWave) * -4.5;
    const swingActive = session.playerSwingTimer > 0;
    const swingFrac = swingActive ? Math.sin((session.playerSwingTimer / 0.24) * Math.PI) : 0;
    const lookDx = swingActive ? Math.cos(session.playerSwingAngle) : player.facingX;
    const lookDy = swingActive ? Math.sin(session.playerSwingAngle) : player.facingY;
    const playerFacing = resolveDirectionalFacing(lookDx, lookDy);
    const playerSpriteKey = `explorer_${playerFacing.dir}` as const;
    const playerSize = 136;
    const playerCenterY = playerFootY - (0.93 - 0.5) * playerSize + gaitBob;
    const playerLayer = this.atlas.spriteLayerOf[playerSpriteKey];

    if (dirShadowsEnabled) {
      pushShadow(player.x, playerFootY - 1, playerSize, playerSize, 0.93, playerLayer, playerFacing.flipX, 0, 0.9);
    }

    this.pushSprite(
      playerFootY - 240,
      player.x,
      playerFootY - 2,
      72,
      32,
      shadowLayer,
      0,
      0,
      dirShadowsEnabled ? 0.46 : 0.68,
      1,
      1,
      0
    );
    this.pushSprite(
      playerFootY,
      player.x + (swingActive ? Math.cos(session.playerSwingAngle) * swingFrac * 10 : 0),
      playerCenterY + (swingActive ? Math.sin(session.playerSwingAngle) * swingFrac * 6 : 0),
      playerSize * (1 + swingFrac * 0.06),
      playerSize * (1 - swingFrac * 0.04),
      playerLayer,
      swingActive ? swingFrac * 0.18 * (lookDx < 0 ? -1 : 1) : gaitWave * 0.025,
      session.playerHurtFlash > 0 ? 0.85 : 0,
      1,
      playerFacing.flipX,
      1,
      0
    );

    // --- Draw Pass 2A: 2D Directional Sun Shadows ---
    if (dirShadowsEnabled && shadowCount > 0) {
      const sun = computeSunShadowParams(depthDef.depthIndex, session.world.timeOfDay);
      gl.useProgram(this.shadowProg);
      gl.uniform4f(this.uShadowCamera, camX, camY, worldW, worldH);
      gl.uniform1f(this.uShadowTime, session.timeSec);
      gl.uniform4f(this.uShadowSun, sun.skewX, sun.scaleY, sun.opacity, 1.0);
      gl.uniform3f(this.uShadowTint, sun.tint[0], sun.tint[1], sun.tint[2]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas.spriteTexture);
      gl.uniform1i(this.uShadowAtlas, 0);

      gl.bindVertexArray(this.shadowVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.shadowDynVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.shadowBuffer.subarray(0, shadowCount * SHADOW_STRIDE));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, shadowCount);
    }

    // --- Draw Pass 2B: Y-Sorted Sprites ---
    items.sort((a, b) => a.sortY - b.sortY);
    const spriteCount = Math.min(items.length, MAX_SPRITES);
    this.perfStats.spriteInstances = spriteCount;

    for (let i = 0; i < spriteCount; i++) {
      const it = items[i];
      const o = i * SPRITE_STRIDE;
      this.spriteBuffer[o + 0] = it.x;
      this.spriteBuffer[o + 1] = it.y;
      this.spriteBuffer[o + 2] = it.w;
      this.spriteBuffer[o + 3] = it.h;
      this.spriteBuffer[o + 4] = it.layer;
      this.spriteBuffer[o + 5] = it.rot;
      this.spriteBuffer[o + 6] = it.flash;
      this.spriteBuffer[o + 7] = it.alpha;
      this.spriteBuffer[o + 8] = it.flipX;
      this.spriteBuffer[o + 9] = it.shade;
      this.spriteBuffer[o + 10] = it.wind;
    }

    if (spriteCount > 0) {
      gl.useProgram(this.spriteProg);
      gl.uniform4f(this.uSpriteCamera, camX, camY, worldW, worldH);
      gl.uniform1f(this.uSpriteTime, session.timeSec);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas.spriteTexture);
      gl.uniform1i(this.uSpriteAtlas, 0);

      gl.bindVertexArray(this.spriteVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteDynVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.spriteBuffer.subarray(0, spriteCount * SPRITE_STRIDE));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, spriteCount);
    }

    // =========================================================================
    // COMPUTE DAY/NIGHT & DEPTH ATMOSPHERE PARAMETERS
    // =========================================================================
    let ambR = 0.05;
    let ambG = 0.08;
    let ambB = 0.14;
    let ambA = depthDef.baseAmbientDarkness;
    let warmGlow = 0.0;
    let gradeR = 1.0;
    let gradeG = 1.0;
    let gradeB = 1.0;

    if (depthDef.hasDayNightCycle) {
      const tod = session.world.timeOfDay;
      const daylight = Math.max(0, Math.sin(tod * Math.PI));
      const duskWarmth =
        Math.exp(-Math.pow((tod - 0.78) * 7.5, 2)) + Math.exp(-Math.pow((tod - 0.24) * 7.5, 2));
      ambA = (1 - daylight) * 0.44;
      ambR = 0.06 + duskWarmth * 0.36;
      ambG = 0.08 + duskWarmth * 0.14;
      ambB = 0.18 - duskWarmth * 0.08;
      warmGlow = Math.min(1, duskWarmth * 0.85 + daylight * 0.18);
      gradeR = 1.0 + duskWarmth * 0.08 - (1 - daylight) * 0.05;
      gradeG = 1.0 + daylight * 0.02 - (1 - daylight) * 0.02;
      gradeB = 0.96 - duskWarmth * 0.06 + (1 - daylight) * 0.09;
    } else if (depthDef.depthIndex === 1) {
      gradeR = 0.93;
      gradeG = 1.01;
      gradeB = 1.06;
    } else {
      gradeR = 1.03;
      gradeG = 0.96;
      gradeB = 1.07;
    }

    const hpFrac = player.hp / Math.max(1, player.maxHp);
    const lowHpPulse =
      hpFrac < 0.3 ? ((0.3 - hpFrac) / 0.3) * (0.65 + 0.35 * Math.sin(session.timeSec * 6.5)) : 0;

    // Direct-mode ambient quad ONLY when post-processing is turned off
    if (!usePost && this.options.ambientLighting) {
      gl.useProgram(this.ambientProg);
      gl.uniform4f(this.uAmbientColor, ambR, ambG, ambB, ambA);
      gl.uniform1f(this.uAmbientVignette, depthDef.depthIndex > 0 ? 0.55 : 0.22);
      gl.uniform1f(this.uAmbientLowHp, lowHpPulse);
      gl.bindVertexArray(this.ambientVao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // =========================================================================
    // PASS 3: INSTANCED ADDITIVE LIGHTS, TELEGRAPHS, SWING ARCS & PARTICLES
    // =========================================================================
    let fxCount = 0;
    const pushFx = (
      x: number,
      y: number,
      sx: number,
      sy: number,
      rot: number,
      r: number,
      g: number,
      b: number,
      a: number,
      kind: number
    ) => {
      if (fxCount >= MAX_FX) return;
      const o = fxCount * FX_STRIDE;
      this.fxBuffer[o + 0] = x;
      this.fxBuffer[o + 1] = y;
      this.fxBuffer[o + 2] = sx;
      this.fxBuffer[o + 3] = sy;
      this.fxBuffer[o + 4] = rot;
      this.fxBuffer[o + 5] = r;
      this.fxBuffer[o + 6] = g;
      this.fxBuffer[o + 7] = b;
      this.fxBuffer[o + 8] = a;
      this.fxBuffer[o + 9] = kind;
      fxCount++;
    };

    if (this.options.ambientLighting && ambA > 0.12) {
      const flicker = 1 + Math.sin(session.timeSec * 7.2) * 0.04;
      pushFx(
        player.x,
        player.y,
        ts * 3.1 * flicker,
        ts * 3.1 * flicker,
        0,
        1.0,
        0.82,
        0.52,
        Math.min(0.45, ambA * 0.85),
        0
      );
    }

    if (this.options.ambientLighting) {
      for (let i = 0; i < region.objects.length; i++) {
        const obj = region.objects[i];
        const def = OBJECTS[obj.defId];
        if (!def.lightRadius || !def.lightColor) continue;
        const wx = (obj.tx + 0.5) * ts;
        const wy = (obj.ty + 0.5) * ts;
        if (wx < minX - ts * 3 || wx > maxX + ts * 3 || wy < minY - ts * 3 || wy > maxY + ts * 3) continue;
        const [lr, lg, lb] = hexToRgb(def.lightColor);
        const pulse = 1 + Math.sin(session.timeSec * 5.8 + i * 1.7) * 0.06;
        const rad = def.lightRadius * ts * pulse;
        const lightAlpha = depthDef.depthIndex > 0 ? 0.52 : 0.16 + ambA * 0.52;
        pushFx(wx, wy, rad, rad, 0, lr, lg, lb, lightAlpha, 0);
      }
    }

    for (const c of region.creatures) {
      if (c.aiState !== 'windup') continue;
      const cDef = CREATURES[c.defId];
      const pulse = 0.65 + 0.35 * Math.sin(session.timeSec * 28);
      if (cDef.behavior === 'los_charger') {
        const dx = c.targetX - c.x;
        const dy = c.targetY - c.y;
        const angle = Math.atan2(dy, dx);
        const laneLen = ts * 2.6;
        pushFx(
          c.x + Math.cos(angle) * laneLen,
          c.y + Math.sin(angle) * laneLen,
          laneLen,
          34,
          angle,
          0.98,
          0.52,
          0.16,
          0.72 * pulse,
          2
        );
      } else if (cDef.behavior === 'ranged_kiter') {
        pushFx(c.x, c.y, 54, 54, 0, 0.34, 0.96, 0.82, 0.85 * pulse, 1);
      } else {
        pushFx(c.x, c.y, 50, 50, 0, 0.96, 0.38, 0.28, 0.85 * pulse, 1);
      }
    }

    if (session.playerSwingTimer > 0) {
      const frac = session.playerSwingTimer / 0.24;
      const swingDist = session.playerSwingDist || 52;
      const sx = player.x + Math.cos(session.playerSwingAngle) * swingDist;
      const sy = player.y + Math.sin(session.playerSwingAngle) * swingDist;
      pushFx(sx, sy, 48, 22, session.playerSwingAngle, 1.0, 0.92, 0.72, frac * 0.78, 2);
    }

    for (const pr of session.projectiles) {
      const [prR, prG, prB] = hexToRgb(pr.color);
      pushFx(pr.x, pr.y, 18, 18, 0, prR, prG, prB, 0.95, 3);
      pushFx(pr.x, pr.y, 38, 38, 0, prR, prG, prB, 0.36, 0);
    }

    const pool = session.particles;
    for (let i = 0; i < pool.count; i++) {
      const a = Math.max(0, pool.life[i] / pool.maxLife[i]);
      pushFx(pool.x[i], pool.y[i], pool.size[i], pool.size[i], 0, pool.r[i], pool.g[i], pool.b[i], a, 3);
    }

    this.perfStats.fxInstances = fxCount;

    if (fxCount > 0) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(this.fxProg);
      gl.uniform4f(this.uFxCamera, camX, camY, worldW, worldH);
      gl.bindVertexArray(this.fxVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fxDynVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.fxBuffer.subarray(0, fxCount * FX_STRIDE));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, fxCount);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    // =========================================================================
    // PASS 4: QUARTER-RES BLOOM + FILMIC POST-PROCESSING COMPOSITE
    // =========================================================================
    if (usePost && this.sceneRt && this.bloomRtA && this.bloomRtB) {
      gl.disable(gl.BLEND);
      gl.bindVertexArray(this.ambientVao);

      // 4A. Bright-pass extract into quarter-res bloomRtA
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomRtA.fbo);
      gl.viewport(0, 0, this.bloomRtA.width, this.bloomRtA.height);
      gl.useProgram(this.bloomBrightProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneRt.tex);
      gl.uniform1i(this.uBrightScene, 0);
      gl.uniform1f(this.uBrightThreshold, depthDef.depthIndex > 0 ? 0.68 : 0.85);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      // 4B. Horizontal Gaussian blur bloomRtA -> bloomRtB
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomRtB.fbo);
      gl.viewport(0, 0, this.bloomRtB.width, this.bloomRtB.height);
      gl.useProgram(this.bloomBlurProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomRtA.tex);
      gl.uniform1i(this.uBlurInput, 0);
      gl.uniform2f(this.uBlurStep, 1.0 / this.bloomRtA.width, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      // 4C. Vertical Gaussian blur bloomRtB -> bloomRtA
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomRtA.fbo);
      gl.viewport(0, 0, this.bloomRtA.width, this.bloomRtA.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomRtB.tex);
      gl.uniform1i(this.uBlurInput, 0);
      gl.uniform2f(this.uBlurStep, 0.0, 1.0 / this.bloomRtB.height);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      // 4D. Final filmic composite onto default screen framebuffer
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, pw, ph);
      gl.useProgram(this.postCompositeProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneRt.tex);
      gl.uniform1i(this.uPostScene, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomRtA.tex);
      gl.uniform1i(this.uPostBloom, 1);
      gl.uniform2f(this.uPostInvRes, 1.0 / pw, 1.0 / ph);
      gl.uniform4f(
        this.uPostAmbient,
        ambR,
        ambG,
        ambB,
        this.options.ambientLighting ? ambA : 0.0
      );
      gl.uniform3f(this.uPostGradeTint, gradeR, gradeG, gradeB);
      gl.uniform1f(this.uPostBloomStrength, depthDef.depthIndex > 0 ? 0.44 : 0.25);
      gl.uniform1f(this.uPostVignette, depthDef.depthIndex > 0 ? 0.46 : 0.2);
      gl.uniform1f(this.uPostLowHp, lowHpPulse);
      gl.uniform1f(this.uPostWarmGlow, this.options.ambientLighting ? warmGlow : 0.0);
      gl.uniform1f(this.uPostTime, session.timeSec);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      gl.enable(gl.BLEND);
    }

    gl.bindVertexArray(null);

    if (overlayCtx) {
      this.renderOverlay2D(overlayCtx, session, camX, camY, worldW, worldH);
    }
  }

  private renderOverlay2D(
    ctx: CanvasRenderingContext2D,
    session: GameSession,
    camX: number,
    camY: number,
    worldW: number,
    worldH: number
  ): void {
    const w = this.viewportW;
    const h = this.viewportH;
    ctx.clearRect(0, 0, w, h);

    const toScreenX = (wx: number) => ((wx - camX) / worldW + 0.5) * w;
    const toScreenY = (wy: number) => ((wy - camY) / worldH + 0.5) * h;
    const zoom = session.cameraZoom;
    const ts = session.world.configSnapshot.worldGen.tileSizePx;
    const region = session.activeRegion;

    const dbg = session.debug;
    if (dbg.showGrid || dbg.showCoords || dbg.showCollisions || dbg.showHardness || dbg.showRegionBounds) {
      const startTx = Math.max(0, Math.floor((camX - worldW * 0.5) / ts));
      const endTx = Math.min(region.width - 1, Math.ceil((camX + worldW * 0.5) / ts));
      const startTy = Math.max(0, Math.floor((camY - worldH * 0.5) / ts));
      const endTy = Math.min(region.height - 1, Math.ceil((camY + worldH * 0.5) / ts));

      ctx.save();
      if (dbg.showGrid) {
        ctx.strokeStyle = 'rgba(232, 236, 224, 0.22)';
        ctx.lineWidth = 1;
        for (let tx = startTx; tx <= endTx + 1; tx++) {
          const sx = toScreenX(tx * ts);
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, h);
          ctx.stroke();
        }
        for (let ty = startTy; ty <= endTy + 1; ty++) {
          const sy = toScreenY(ty * ts);
          ctx.beginPath();
          ctx.moveTo(0, sy);
          ctx.lineTo(w, sy);
          ctx.stroke();
        }
      }

      if (dbg.showCollisions) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = 1.25;
        for (let ty = startTy; ty <= endTy; ty++) {
          for (let tx = startTx; tx <= endTx; tx++) {
            const tileWalkable = TILES[region.tiles[ty * region.width + tx]].walkable;
            if (!tileWalkable) {
              const sx = toScreenX(tx * ts);
              const sy = toScreenY(ty * ts);
              ctx.fillRect(sx, sy, ts * zoom, ts * zoom);
              ctx.strokeRect(sx, sy, ts * zoom, ts * zoom);
            }
          }
        }

        ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
        ctx.lineWidth = 1.75;
        for (const obj of region.objects) {
          if (obj.tx < startTx - 1 || obj.tx > endTx + 1 || obj.ty < startTy - 1 || obj.ty > endTy + 1) continue;
          const col = getObjectWorldCollider(obj, ts);
          if (!col) continue;
          if (col.shape === 'circle') {
            const sx = toScreenX(col.cx);
            const sy = toScreenY(col.cy);
            ctx.beginPath();
            ctx.arc(sx, sy, col.r * zoom, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            const sx = toScreenX(col.minX);
            const sy = toScreenY(col.minY);
            const bw = (col.maxX - col.minX) * zoom;
            const bh = (col.maxY - col.minY) * zoom;
            ctx.fillRect(sx, sy, bw, bh);
            ctx.strokeRect(sx, sy, bw, bh);
          }
        }

        ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
        ctx.lineWidth = 1.5;
        for (const c of region.creatures) {
          if (c.aiState === 'dying') continue;
          const sx = toScreenX(c.x);
          const sy = toScreenY(c.y + 12);
          ctx.beginPath();
          ctx.arc(sx, sy, 16 * zoom, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        const p = session.world.player;
        ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.95)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(toScreenX(p.x), toScreenY(p.y + 16), 15 * zoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (dbg.showCoords) {
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(244, 240, 226, 0.72)';
        ctx.textAlign = 'left';
        for (let ty = startTy; ty <= endTy; ty++) {
          for (let tx = startTx; tx <= endTx; tx++) {
            if ((tx + ty) % 2 !== 0) continue;
            ctx.fillText(`${tx},${ty}`, toScreenX(tx * ts) + 4, toScreenY(ty * ts) + 12);
          }
        }
      }

      if (dbg.showHardness) {
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        for (const obj of region.objects) {
          const def = OBJECTS[obj.defId];
          if (def.requiredToolTier === 0 || def.requiredToolTier >= 99) continue;
          const sx = toScreenX((obj.tx + 0.5) * ts);
          const sy = toScreenY((obj.ty + 0.5) * ts);
          ctx.fillStyle = 'rgba(18, 22, 20, 0.85)';
          ctx.fillRect(sx - 18, sy - 10, 36, 18);
          ctx.fillStyle =
            def.requiredToolTier === 1 ? '#fde047' : def.requiredToolTier === 2 ? '#fb923c' : '#38bdf8';
          ctx.fillText(`T${def.requiredToolTier}`, sx, sy + 3);
        }
      }

      if (dbg.showRegionBounds) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.strokeRect(toScreenX(0), toScreenY(0), region.width * ts * zoom, region.height * ts * zoom);
      }
      ctx.restore();
    }

    // Tile Brush Editor Hover Footprint (1x1, 2x2, or 3x3)
    if (session.editor.enabled) {
      const centerTx = Math.floor(session.hoverWorldX / ts);
      const centerTy = Math.floor(session.hoverWorldY / ts);
      if (centerTx >= 0 && centerTy >= 0 && centerTx < region.width && centerTy < region.height) {
        const size = session.editor.mode === 'creature' ? 1 : session.editor.brushSize;
        const half = Math.floor(size / 2);
        const startOffset = size === 2 ? 0 : -half;
        const sx = toScreenX((centerTx + startOffset) * ts);
        const sy = toScreenY((centerTy + startOffset) * ts);
        const span = size * ts * zoom;
        ctx.fillStyle =
          session.editor.mode === 'erase' ? 'rgba(248, 113, 113, 0.16)' : 'rgba(251, 191, 36, 0.14)';
        ctx.strokeStyle = session.editor.mode === 'erase' ? '#f87171' : '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.fillRect(sx + 2, sy + 2, span - 4, span - 4);
        ctx.strokeRect(sx + 2, sy + 2, span - 4, span - 4);
      }
    } else if (session.pointerActive) {
      // Unified Gameplay Crosshair Target Reticle (1:1 synchronized with performSwing & building)
      this.renderGameplayReticle(ctx, session, toScreenX, toScreenY, zoom, ts);
    }

    // Damaged Objects & Creatures Health Bars
    for (const obj of region.objects) {
      if (obj.hp >= obj.maxHp || !OBJECTS[obj.defId].destructible) continue;
      const sx = toScreenX((obj.tx + 0.5) * ts);
      const sy = toScreenY(obj.ty * ts) - 6;
      const bw = 46;
      ctx.fillStyle = 'rgba(15, 18, 17, 0.85)';
      ctx.fillRect(sx - bw / 2, sy, bw, 6);
      ctx.fillStyle = '#e5a93c';
      ctx.fillRect(sx - bw / 2 + 1, sy + 1, (bw - 2) * Math.max(0, obj.hp / obj.maxHp), 4);
    }

    for (const c of region.creatures) {
      if (c.aiState === 'dying' || c.hp >= c.maxHp) continue;
      const sx = toScreenX(c.x);
      const sy = toScreenY(c.y) - 42 * zoom;
      const bw = 52;
      ctx.fillStyle = 'rgba(15, 18, 17, 0.88)';
      ctx.fillRect(sx - bw / 2, sy, bw, 7);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(sx - bw / 2 + 1, sy + 1, (bw - 2) * Math.max(0, c.hp / c.maxHp), 5);
    }

    // Subtle Landmark Signposts floating cleanly above tall scaled landmarks
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const obj of region.objects) {
      const def = OBJECTS[obj.defId];
      if (def.category !== 'landmark') continue;
      const wx = (obj.tx + 0.5) * ts;
      const groundY = (obj.ty + 0.76) * ts;
      if (Math.hypot(wx - session.world.player.x, groundY - session.world.player.y) > ts * 5.8) continue;
      const size = ts * def.scale;
      const anchorY = def.anchorY ?? 0.85;
      const rawSx = toScreenX(wx);
      const rawSy = toScreenY(groundY - size * anchorY - 10);
      const tw = ctx.measureText(def.name).width + 18;
      const sx = Math.max(tw / 2 + 12, Math.min(w - tw / 2 - 12, rawSx));
      const sy = Math.max(26, Math.min(h - 108, rawSy));
      ctx.fillStyle = 'rgba(14, 18, 16, 0.82)';
      ctx.beginPath();
      ctx.roundRect(sx - tw / 2, sy - 14, tw, 22, 4);
      ctx.fill();
      ctx.fillStyle = '#f2e8cf';
      ctx.fillText(def.name, sx, sy + 1);
    }

    // Floating Damage & Resource Callouts
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const call of session.callouts) {
      const sx = toScreenX(call.x);
      const sy = toScreenY(call.y);
      ctx.globalAlpha = Math.max(0, Math.min(1, call.life / call.maxLife));
      ctx.fillStyle = 'rgba(10, 12, 11, 0.88)';
      ctx.fillText(call.text, sx + 1, sy + 1);
      ctx.fillStyle = call.color;
      ctx.fillText(call.text, sx, sy);
    }
    ctx.globalAlpha = 1;
  }

  private renderGameplayReticle(
    ctx: CanvasRenderingContext2D,
    session: GameSession,
    toScreenX: (wx: number) => number,
    toScreenY: (wy: number) => number,
    zoom: number,
    ts: number
  ): void {
    const target = session.getCrosshairTarget();
    const aimSx = toScreenX(target.aimX);
    const aimSy = toScreenY(target.aimY);

    ctx.save();

    if (target.kind === 'creature' && target.creature) {
      const sx = toScreenX(target.hitX);
      const sy = toScreenY(target.hitY);
      const r = 24 * zoom;
      ctx.strokeStyle = target.inReach ? 'rgba(248, 113, 113, 0.92)' : 'rgba(203, 213, 225, 0.55)';
      ctx.lineWidth = 2;
      if (!target.inReach) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (target.kind === 'object' && target.object) {
      const hb = getObjectVisualHitbox(target.object, ts);
      const gx = toScreenX(hb.groundX);
      const gy = toScreenY(hb.groundY - 4);
      const rx = Math.max(22, (hb.maxX - hb.minX) * 0.44) * zoom;
      const ry = Math.max(10, rx * 0.44);
      const accent = !target.inReach
        ? 'rgba(203, 213, 225, 0.48)'
        : target.valid
          ? 'rgba(232, 194, 114, 0.92)'
          : 'rgba(245, 158, 11, 0.88)';

      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      if (!target.inReach) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(gx, gy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle corner bracket ticks framing the aimed object's interactive footprint
      const bx = toScreenX(hb.minX);
      const by = toScreenY(hb.minY);
      const bw = (hb.maxX - hb.minX) * zoom;
      const bh = (hb.maxY - hb.minY) * zoom;
      const tick = Math.min(11, Math.max(6, bw * 0.16));
      ctx.strokeStyle = !target.inReach
        ? 'rgba(203, 213, 225, 0.34)'
        : target.valid
          ? 'rgba(245, 224, 168, 0.72)'
          : 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(bx, by + tick);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + tick, by);
      // Top-right
      ctx.moveTo(bx + bw - tick, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw, by + tick);
      // Bottom-left
      ctx.moveTo(bx, by + bh - tick);
      ctx.lineTo(bx, by + bh);
      ctx.lineTo(bx + tick, by + bh);
      // Bottom-right
      ctx.moveTo(bx + bw - tick, by + bh);
      ctx.lineTo(bx + bw, by + bh);
      ctx.lineTo(bx + bw, by + bh - tick);
      ctx.stroke();
    } else if (
      target.kind === 'excavate_tile' ||
      target.kind === 'place_tile' ||
      target.kind === 'place_object'
    ) {
      const sx = toScreenX(target.tx * ts);
      const sy = toScreenY(target.ty * ts);
      const span = ts * zoom;
      const isBuild = target.kind === 'place_tile' || target.kind === 'place_object';

      const strokeCol = !target.inReach
        ? 'rgba(203, 213, 225, 0.42)'
        : target.valid
          ? isBuild
            ? 'rgba(134, 239, 172, 0.88)'
            : 'rgba(232, 194, 114, 0.72)'
          : 'rgba(248, 113, 113, 0.85)';
      const fillCol = !target.inReach
        ? 'rgba(203, 213, 225, 0.05)'
        : target.valid
          ? isBuild
            ? 'rgba(74, 222, 128, 0.13)'
            : 'rgba(232, 194, 114, 0.08)'
          : 'rgba(248, 113, 113, 0.14)';

      ctx.fillStyle = fillCol;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = isBuild ? 2 : 1.6;
      if (!target.inReach) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.roundRect(sx + 3, sy + 3, span - 6, span - 6, 8);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Precision aim dot locked right at the world point under the mouse cursor
    ctx.fillStyle = target.inReach && target.valid ? 'rgba(247, 236, 200, 0.9)' : 'rgba(203, 213, 225, 0.55)';
    ctx.beginPath();
    ctx.arc(aimSx, aimSy, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Compact status tag only when hovering a named target that is blocked or out of reach
    if (target.directHover && target.blockedReason && target.label) {
      const text = `${target.label} · ${target.blockedReason}`;
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(text).width + 14;
      const lx = Math.max(tw / 2 + 10, Math.min(this.viewportW - tw / 2 - 10, aimSx));
      const ly = Math.max(24, aimSy - 20);
      ctx.fillStyle = 'rgba(14, 18, 16, 0.82)';
      ctx.beginPath();
      ctx.roundRect(lx - tw / 2, ly - 13, tw, 20, 4);
      ctx.fill();
      ctx.fillStyle = target.inReach ? '#fbbf24' : '#cbd5e1';
      ctx.textAlign = 'center';
      ctx.fillText(text, lx, ly + 1);
    }

    ctx.restore();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    const gl = this.gl;
    destroyRenderTarget(gl, this.sceneRt);
    destroyRenderTarget(gl, this.bloomRtA);
    destroyRenderTarget(gl, this.bloomRtB);
    gl.deleteTexture(this.tileGridTex);
    gl.deleteTexture(this.atlas.tileTexture);
    gl.deleteTexture(this.atlas.spriteTexture);
    gl.deleteBuffer(this.tileQuadVbo);
    gl.deleteVertexArray(this.tileVao);
    gl.deleteProgram(this.tileProg);
    gl.deleteBuffer(this.shadowDynVbo);
    gl.deleteVertexArray(this.shadowVao);
    gl.deleteProgram(this.shadowProg);
    gl.deleteBuffer(this.spriteQuadVbo);
    gl.deleteBuffer(this.spriteDynVbo);
    gl.deleteVertexArray(this.spriteVao);
    gl.deleteProgram(this.spriteProg);
    gl.deleteBuffer(this.fxQuadVbo);
    gl.deleteBuffer(this.fxDynVbo);
    gl.deleteVertexArray(this.fxVao);
    gl.deleteProgram(this.fxProg);
    gl.deleteBuffer(this.ambientVbo);
    gl.deleteVertexArray(this.ambientVao);
    gl.deleteProgram(this.ambientProg);
    gl.deleteProgram(this.bloomBrightProg);
    gl.deleteProgram(this.bloomBlurProg);
    gl.deleteProgram(this.postCompositeProg);
  }
}
