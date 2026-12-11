/**
 * Pass 2A: WebGL2 Instanced 2D Directional Sun Shadow Shader
 *
 * Projects the real painted alpha silhouettes from `uSpriteAtlas` onto the ground
 * plane along the dynamic sun vector (time-of-day on surface, subtle directional
 * ambient underground). Syncs with vegetation wind sway so swaying pine and birch
 * canopies cast live, moving shadows across the blended ground!
 */

export const SHADOW_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aQuadPos;      // -0.5..+0.5 centered quad
layout(location = 1) in vec2 aGroundPos;    // world ground anchor x, groundY
layout(location = 2) in vec2 aSize;         // sprite width, height in world px
layout(location = 3) in float aAnchorY;     // normalized foot/base Y in sprite (0.76..0.93)
layout(location = 4) in float aLayer;       // slice index in uSpriteAtlas
layout(location = 5) in float aFlipX;       // 1.0 or -1.0
layout(location = 6) in float aWind;        // vegetation wind strength (matches SPRITE_VS!)
layout(location = 7) in float aOpacity;     // per-instance shadow strength (0..1)

uniform vec4 uCamera;       // xy = cam center world, zw = viewport width/height
uniform float uTimeSec;
uniform vec4 uSunShadow;    // x = skewX, y = scaleY (negative casts slightly up, positive slightly down), z = globalOpacity, w = blurSoftness

out vec2 vUv;
out float vLayer;
out float vHeightNorm;
out float vOpacity;

void main() {
  // Distance above the ground anchor in sprite-local pixels (0 at base, positive toward top)
  float uvY = aQuadPos.y + 0.5;
  float hAboveGround = max(0.0, (aAnchorY - uvY) * aSize.y);
  float hBelowGround = max(0.0, (uvY - aAnchorY) * aSize.y);
  float hNorm = clamp((aAnchorY - uvY) / max(0.05, aAnchorY), 0.0, 1.0);

  float localX = aQuadPos.x * aSize.x;

  // Match SPRITE_VS vegetation cantilever sway so canopy shadows move with the boughs!
  if (aWind > 0.001) {
    float h = clamp(0.5 - aQuadPos.y, 0.0, 1.0);
    float bend = h * h;
    vec2 approxCenter = vec2(aGroundPos.x, aGroundPos.y - (aAnchorY - 0.5) * aSize.y);
    float phase = uTimeSec * 1.45 + approxCenter.x * 0.0048 + approxCenter.y * 0.0029;
    float gust = sin(phase) * 0.65 + sin(phase * 1.87 + 1.15) * 0.35;
    float flutter = sin(uTimeSec * 3.9 + approxCenter.x * 0.019 + approxCenter.y * 0.013) * 0.16;
    float swayPx = (gust + flutter) * aWind * aSize.x * 0.072 * bend;
    localX += swayPx;
  }

  // Project upper silhouette onto ground along sun angle
  vec2 world;
  world.x = aGroundPos.x + localX + hAboveGround * uSunShadow.x;
  world.y = aGroundPos.y + hBelowGround * 0.25 + hAboveGround * uSunShadow.y;

  vec2 uv = aQuadPos + 0.5;
  if (aFlipX < 0.0) uv.x = 1.0 - uv.x;

  vUv = uv;
  vLayer = aLayer;
  vHeightNorm = hNorm;
  vOpacity = aOpacity * uSunShadow.z;

  vec2 ndc = (world - uCamera.xy) / (uCamera.zw * 0.5);
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
}
`;

export const SHADOW_FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;

uniform sampler2DArray uSpriteAtlas;
uniform vec3 uShadowTint; // Cool forest-slate / indigo shadow color

in vec2 vUv;
in float vLayer;
in float vHeightNorm;
in float vOpacity;

out vec4 fragColor;

void main() {
  // Soften silhouette gently toward shadow tip with a lightweight 4-tap penumbra offset
  float spread = 0.002 + vHeightNorm * 0.006;
  float a0 = texture(uSpriteAtlas, vec3(vUv, vLayer)).a;
  float a1 = texture(uSpriteAtlas, vec3(clamp(vUv + vec2(spread, 0.0), 0.002, 0.998), vLayer)).a;
  float a2 = texture(uSpriteAtlas, vec3(clamp(vUv - vec2(spread, 0.0), 0.002, 0.998), vLayer)).a;
  float a3 = texture(uSpriteAtlas, vec3(clamp(vUv + vec2(0.0, spread), 0.002, 0.998), vLayer)).a;
  float softAlpha = a0 * 0.52 + (a1 + a2 + a3) * 0.16;

  // Natural penumbra falloff: grounded and rich near roots/feet, softly feathering at canopy tips
  float tipFade = 1.0 - smoothstep(0.55, 1.0, vHeightNorm) * 0.36;
  float alpha = smoothstep(0.14, 0.65, softAlpha) * vOpacity * tipFade;
  if (alpha < 0.008) discard;

  fragColor = vec4(uShadowTint, alpha);
}
`;
