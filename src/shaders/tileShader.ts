/**
 * Pass 1: WebGL2 Dual-Grid Organic Terrain Blending Shader
 *
 * Replaces hard 90-degree square tile seams with C0-continuous, data-driven
 * dual-grid height-splatted transitions across all 12 Flow terrain materials:
 *  - Uniform interiors take a fast 1-sample path (~75% of screen pixels).
 *  - Multi-tile borders blend with world-space organic noise, painted texture
 *    height micro-interlocking, and per-tile cornerRoundness/priority/softness.
 *  - Uses `textureGrad` with continuous world derivatives so `fract()` UVs
 *    never trigger mipmap seam lines at tile boundaries.
 *  - Adds damp darkened shorelines + animated foam shimmer along `river_water`,
 *    and grounded contact bevels around crafted decks (`timber_floor`/`ruin_masonry`).
 */

export const TILE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aClipPos; // -1..+1 fullscreen quad

uniform vec4 uCamera; // xy = cam center world, zw = viewport width/height in world units

out vec2 vWorldPos;

void main() {
  vWorldPos = uCamera.xy + vec2(aClipPos.x, -aClipPos.y) * (uCamera.zw * 0.5);
  gl_Position = vec4(aClipPos, 0.0, 1.0);
}
`;

export const TILE_FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;

uniform sampler2DArray uTileAtlas;
uniform sampler2D uTileGrid;         // R8 NEAREST lookup texture (regionWidth x regionHeight)
uniform vec2 uGridSize;              // float(regionWidth), float(regionHeight)
uniform float uTileSize;             // tileSizePx (96.0)
uniform float uTimeSec;
uniform float uWaterLayerIndex;
uniform float uBlendEnabled;         // 1.0 = organic dual-grid, 0.0 = crisp square grid
uniform vec4 uTileBlendParams[16];   // x=priority, y=edgeNoise, z=edgeSoftness, w=cornerRoundness

in vec2 vWorldPos;
out vec4 fragColor;

// Fast deterministic world-space value noise + 2-octave fBM
float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm2(vec2 p) {
  float n = vnoise(p) * 0.65;
  n += vnoise(p * 2.13 + vec2(17.4, 9.2)) * 0.35;
  return n;
}

int fetchTileLayer(ivec2 coord) {
  ivec2 maxCoord = ivec2(uGridSize) - ivec2(1);
  ivec2 clamped = clamp(coord, ivec2(0), maxCoord);
  return int(texelFetch(uTileGrid, clamped, 0).r * 255.0 + 0.5);
}

vec3 sampleWaterLayer(int layer, vec2 tileCoord, vec2 dTileDx, vec2 dTileDy) {
  // Continuous world-space fBM flow warp (non-periodic; zero grid or dot patterns)
  vec2 flowDrift = vec2(uTimeSec * 0.022, uTimeSec * 0.007);
  vec2 warpUv = tileCoord * 0.72 + vec2(-uTimeSec * 0.065, uTimeSec * 0.04);
  vec2 warp = vec2(
    fbm2(warpUv) - 0.5,
    fbm2(warpUv + vec2(11.7, 5.3)) - 0.5
  );

  // Primary riverbed & water texture at slightly larger world scale to break 1-tile repetition
  float sA = 0.66;
  vec2 uvA = fract(tileCoord * sA + flowDrift + warp * 0.055);
  vec3 colA = textureGrad(uTileAtlas, vec3(uvA, float(layer)), dTileDx * sA, dTileDy * sA).rgb;

  // Rotated counter-drifting secondary sample for subtle organic surface movement without blurring pebbles
  mat2 rotB = mat2(0.883, -0.469, 0.469, 0.883);
  float sB = 0.52;
  vec2 coordB = rotB * (tileCoord * sB);
  vec2 uvB = fract(coordB + vec2(-uTimeSec * 0.013, uTimeSec * 0.017) - warp * 0.048);
  vec2 dBx = rotB * (dTileDx * sB);
  vec2 dBy = rotB * (dTileDy * sB);
  vec3 colB = textureGrad(uTileAtlas, vec3(uvB, float(layer)), dBx, dBy).rgb;

  float blendW = 0.24 + 0.12 * (fbm2(tileCoord * 0.52 + vec2(4.2, -uTimeSec * 0.045)) - 0.5);
  vec3 col = mix(colA, colB, clamp(blendW, 0.16, 0.34));

  // Subtle depth tint variation across broad stream pools (soft organic patches, never periodic)
  float poolDepth = fbm2(tileCoord * 0.38 + vec2(-2.4, 7.1));
  col *= mix(vec3(0.92, 0.96, 0.99), vec3(1.04, 1.03, 1.0), poolDepth);

  // Delicate non-periodic sunlit current ribbons along zero-crossings of two warped noise fields
  vec2 glintCoord = tileCoord * vec2(1.05, 1.85) + vec2(-uTimeSec * 0.13, uTimeSec * 0.035);
  float g1 = fbm2(glintCoord + warp * 1.15);
  float g2 = fbm2(glintCoord * 1.35 - warp * 0.85 + vec2(6.4, -uTimeSec * 0.1));
  float ribbon = 1.0 - smoothstep(0.0, 0.068, abs(g1 - g2));
  float sunMask = smoothstep(0.46, 0.74, g1) * smoothstep(0.36, 0.68, fbm2(tileCoord * 0.85 + vec2(-3.1, uTimeSec * 0.055)));
  col += vec3(0.055, 0.095, 0.105) * ribbon * sunMask;

  return col;
}

vec3 sampleTileLayer(int layer, vec2 tileCoord, vec2 dTileDx, vec2 dTileDy) {
  if (abs(float(layer) - uWaterLayerIndex) < 0.25) {
    return sampleWaterLayer(layer, tileCoord, dTileDx, dTileDy);
  }
  vec2 uv = fract(tileCoord);
  return textureGrad(uTileAtlas, vec3(uv, float(layer)), dTileDx, dTileDy).rgb;
}

void main() {
  vec2 tileCoord = vWorldPos / uTileSize;
  if (tileCoord.x < 0.0 || tileCoord.y < 0.0 || tileCoord.x >= uGridSize.x || tileCoord.y >= uGridSize.y) {
    discard;
  }

  vec2 dTileDx = dFdx(tileCoord);
  vec2 dTileDy = dFdy(tileCoord);

  // Smooth world-space sunlight & cloud-dapple modulation (breaks repetition naturally)
  float macroA = sin(vWorldPos.x * 0.0042 + vWorldPos.y * 0.0029);
  float macroB = cos(vWorldPos.x * 0.0023 - vWorldPos.y * 0.0048);
  float worldTint = 0.94 + 0.08 * (macroA * 0.6 + macroB * 0.4);
  float dapple = 0.97 + 0.045 * sin(vWorldPos.x * 0.017 + sin(vWorldPos.y * 0.013));

  // Crisp square grid fallback when Organic Terrain Blending option is disabled
  if (uBlendEnabled < 0.5) {
    int layer = fetchTileLayer(ivec2(floor(tileCoord)));
    vec3 col = sampleTileLayer(layer, tileCoord, dTileDx, dTileDy);
    fragColor = vec4(col * worldTint * dapple, 1.0);
    return;
  }

  // Dual-grid neighborhood shifted by (-0.5, -0.5) so cell vertices sit at tile centers
  vec2 shifted = tileCoord - 0.5;
  ivec2 b = ivec2(floor(shifted));
  vec2 f = fract(shifted);

  int t00 = fetchTileLayer(b);
  int t10 = fetchTileLayer(b + ivec2(1, 0));
  int t01 = fetchTileLayer(b + ivec2(0, 1));
  int t11 = fetchTileLayer(b + ivec2(1, 1));

  // Fast path (~75% of pixels): uniform interior performs only 1 atlas fetch!
  if (t00 == t10 && t00 == t01 && t00 == t11) {
    vec3 col = sampleTileLayer(t00, tileCoord, dTileDx, dTileDy);
    fragColor = vec4(col * worldTint * dapple, 1.0);
    return;
  }

  // Deduplicate the 4 surrounding corners into 2..4 unique layers with both
  // organic bilinear weights and crisp Chebyshev box weights
  int uLayers[4];
  float wBilin[4];
  float wBox[4];
  int count = 0;

  int cLayers[4];
  cLayers[0] = t00; cLayers[1] = t10; cLayers[2] = t01; cLayers[3] = t11;

  float cBilin[4];
  cBilin[0] = (1.0 - f.x) * (1.0 - f.y);
  cBilin[1] = f.x * (1.0 - f.y);
  cBilin[2] = (1.0 - f.x) * f.y;
  cBilin[3] = f.x * f.y;

  float cBox[4];
  cBox[0] = 1.0 - max(f.x, f.y);
  cBox[1] = 1.0 - max(1.0 - f.x, f.y);
  cBox[2] = 1.0 - max(f.x, 1.0 - f.y);
  cBox[3] = 1.0 - max(1.0 - f.x, 1.0 - f.y);

  float cellRoundness = 1.0;
  for (int i = 0; i < 4; i++) {
    int L = cLayers[i];
    cellRoundness = min(cellRoundness, uTileBlendParams[L].w);
    int found = -1;
    for (int k = 0; k < count; k++) {
      if (uLayers[k] == L) {
        found = k;
        break;
      }
    }
    if (found >= 0) {
      wBilin[found] += cBilin[i];
      wBox[found] = max(wBox[found], cBox[i]);
    } else {
      uLayers[count] = L;
      wBilin[count] = cBilin[i];
      wBox[count] = cBox[i];
      count++;
    }
  }

  // World-space multi-scale organic contour wobble (continuous across all dual-cell boundaries!)
  float noiseMacro = fbm2(tileCoord * 1.35 + vec2(3.7, 11.3)) - 0.5;
  float noiseMid = vnoise(tileCoord * 3.9 + vec2(19.4, 7.1)) - 0.5;
  float noiseFine = vnoise(tileCoord * 8.2 + vec2(29.1, 4.6)) - 0.5;
  float contourNoise = noiseMacro * 0.58 + noiseMid * 0.28 + noiseFine * 0.14;

  vec3 colors[4];
  float heights[4];
  float maxH = -10.0;
  int winner = 0;
  float waterSpatialW = 0.0;
  float archSpatialW = 0.0;

  for (int k = 0; k < 4; k++) {
    if (k >= count) break;
    int L = uLayers[k];
    vec4 params = uTileBlendParams[L];
    float spatialW = mix(wBox[k], wBilin[k], cellRoundness);
    vec3 texCol = sampleTileLayer(L, tileCoord, dTileDx, dTileDy);
    colors[k] = texCol;

    if (abs(float(L) - uWaterLayerIndex) < 0.25) {
      waterSpatialW = spatialW;
    }
    if (params.w < 0.5) {
      archSpatialW = max(archSpatialW, spatialW);
    }

    // Envelope is strictly 0 at w=0 and w=1 -> guarantees ZERO center/seam discontinuity
    float edgeEnv = 4.0 * spatialW * (1.0 - spatialW);
    float lum = dot(texCol, vec3(0.299, 0.587, 0.114));

    // Per-material phase-shifted wobble so seams feel organically hand-painted
    float matPhase = sin(float(L) * 2.718 + tileCoord.x * 3.1 - tileCoord.y * 2.9) * 0.15;
    float wobble = (contourNoise + matPhase * 0.22) * params.y;
    float detailHeight = (lum - 0.45) * 0.13;
    float priorityBias = (params.x - 0.5) * 0.14;

    float h = spatialW + edgeEnv * (wobble + detailHeight + priorityBias);
    heights[k] = h;
    if (h > maxH) {
      maxH = h;
      winner = k;
    }
  }

  // Height-splat soft-max blending using the winning material's edgeSoftness
  float softness = max(0.025, uTileBlendParams[uLayers[winner]].z);
  vec3 blended = vec3(0.0);
  float wSum = 0.0;
  float waterFinalW = 0.0;
  float archFinalW = 0.0;

  for (int k = 0; k < 4; k++) {
    if (k >= count) break;
    float bw = max(0.0, heights[k] - (maxH - softness));
    blended += colors[k] * bw;
    wSum += bw;
    if (abs(float(uLayers[k]) - uWaterLayerIndex) < 0.25) {
      waterFinalW = bw;
    }
    if (uTileBlendParams[uLayers[k]].w < 0.5) {
      archFinalW += bw;
    }
  }

  vec3 col = blended / max(wSum, 0.0001);
  waterFinalW /= max(wSum, 0.0001);
  archFinalW /= max(wSum, 0.0001);

  // Damp shoreline darkening, subtle shallow-water tint & organically broken lapping foam
  if (waterSpatialW > 0.01 && waterSpatialW < 0.99) {
    float wetBand = smoothstep(0.04, 0.55, waterSpatialW) * (1.0 - smoothstep(0.42, 0.62, waterFinalW));
    col *= (1.0 - wetBand * 0.19);
    float shallowBand = smoothstep(0.48, 0.72, waterFinalW) * (1.0 - smoothstep(0.76, 0.98, waterFinalW));
    col = mix(col, col * vec3(1.06, 1.07, 1.03), shallowBand * 0.45);
    float shoreLine = exp(-pow((waterFinalW - 0.50) * 8.5, 2.0));
    float foamNoise = fbm2(tileCoord * 3.1 + vec2(-uTimeSec * 0.14, uTimeSec * 0.09) + contourNoise * 1.4);
    float lap = 0.62 + 0.38 * sin(uTimeSec * 2.1 + foamNoise * 9.0 + contourNoise * 4.5);
    float foamMask = smoothstep(0.36, 0.76, foamNoise * lap);
    col = mix(col, vec3(0.78, 0.88, 0.89), shoreLine * foamMask * 0.26);
  }

  // Subtle grounded rim contact bevel where crafted decks/masonry meet natural soil
  if (archSpatialW > 0.04 && archSpatialW < 0.96) {
    float rimShadow = smoothstep(0.18, 0.46, archSpatialW) * (1.0 - smoothstep(0.35, 0.65, archFinalW));
    col *= (1.0 - rimShadow * 0.14);
  }

  fragColor = vec4(col * worldTint * dapple, 1.0);
}
`;
