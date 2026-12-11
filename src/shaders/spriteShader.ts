/**
 * Pass 2: WebGL2 Instanced High-Resolution (512x512) Sprite & Vegetation Wind Shader
 * Draws ground contact shadows, wind-animated flora, geological formations, handcrafted landmarks,
 * 4-directional explorer, and 4-directional creatures in a single instanced draw call.
 *
 * Vegetation Wind Model:
 *   - Vertex pass: pins roots/trunk base (uv.y = 1.0 -> h = 0.0) solidly in the ground while
 *     bending upper canopy quadratically (h^2) along a travelling world-space wind gust wave
 *     plus secondary branch flutter and realistic arc dip.
 *   - Fragment pass: adds subtle high-frequency canopy leaf-rustle UV ripple on outer foliage
 *     and gentle sunlit gust sheen across swaying crowns.
 */

export const SPRITE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aQuadPos;      // -0.5..+0.5 centered quad
layout(location = 1) in vec2 aWorldPos;     // quad center x,y
layout(location = 2) in vec2 aSize;         // width, height in world px
layout(location = 3) in float aLayer;       // slice index in 512x512 sprite sampler2DArray
layout(location = 4) in float aRotation;    // radians (actors / impacts)
layout(location = 5) in float aFlash;       // 0..1 white/warm hit flash
layout(location = 6) in float aAlpha;       // 0..1 opacity
layout(location = 7) in float aFlipX;       // 1.0 or -1.0
layout(location = 8) in float aShade;       // brightness/damage modulation
layout(location = 9) in float aWind;        // 0 = rigid, >0 = base-pinned vegetation sway amplitude

uniform vec4 uCamera; // xy = cam center world, zw = viewport width/height in world units
uniform float uTimeSec;

out vec2 vUv;
out float vLayer;
out float vFlash;
out float vAlpha;
out float vShade;
out float vWind;
out float vGust;
out vec2 vWorldAnchor;

void main() {
  vec2 scaled = aQuadPos * aSize;

  float gustVal = 0.0;
  if (aWind > 0.001) {
    // h = 0.0 at base/roots (aQuadPos.y = +0.5), h = 1.0 at top crown (aQuadPos.y = -0.5)
    float h = clamp(0.5 - aQuadPos.y, 0.0, 1.0);
    float bend = h * h;

    // Travelling world-space wind gust wave + organic harmonic
    float phase = uTimeSec * 1.45 + aWorldPos.x * 0.0048 + aWorldPos.y * 0.0029;
    float gust = sin(phase) * 0.65 + sin(phase * 1.87 + 1.15) * 0.35;
    float flutter = sin(uTimeSec * 3.9 + aWorldPos.x * 0.019 + aWorldPos.y * 0.013) * 0.16;
    gustVal = gust;

    // Horizontal cantilever sway with subtle downward arc dip as crown leans
    float swayPx = (gust + flutter) * aWind * aSize.x * 0.072 * bend;
    scaled.x += swayPx;
    scaled.y += abs(swayPx) * 0.14 * h;
  }

  float c = cos(aRotation);
  float s = sin(aRotation);
  vec2 rotated = vec2(scaled.x * c - scaled.y * s, scaled.x * s + scaled.y * c);
  vec2 world = aWorldPos + rotated;

  vec2 uv = aQuadPos + 0.5;
  if (aFlipX < 0.0) uv.x = 1.0 - uv.x;

  vUv = uv;
  vLayer = aLayer;
  vFlash = aFlash;
  vAlpha = aAlpha;
  vShade = aShade;
  vWind = aWind;
  vGust = gustVal;
  vWorldAnchor = aWorldPos;

  vec2 ndc = (world - uCamera.xy) / (uCamera.zw * 0.5);
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
}
`;

export const SPRITE_FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;

uniform sampler2DArray uSpriteAtlas;
uniform float uTimeSec;

in vec2 vUv;
in float vLayer;
in float vFlash;
in float vAlpha;
in float vShade;
in float vWind;
in float vGust;
in vec2 vWorldAnchor;

out vec4 fragColor;

void main() {
  vec2 uv = vUv;
  float leafSheen = 0.0;

  if (vWind > 0.001) {
    // 0 at base/roots, 1 at top of foliage
    float canopyH = clamp(1.0 - uv.y, 0.0, 1.0);
    // Stronger rustle on upper & outer boughs, zero on trunk base
    float outerWeight = smoothstep(0.14, 0.72, canopyH) * (0.35 + 0.65 * abs(uv.x - 0.5) * 2.0);
    float rustlePhase = uTimeSec * 3.4 + vWorldAnchor.x * 0.03 + uv.x * 9.5 + uv.y * 6.5;
    float gustBoost = 0.55 + 0.45 * abs(vGust);
    vec2 ripple = vec2(
      sin(rustlePhase) * 0.0065,
      cos(rustlePhase * 1.31 + 0.7) * 0.0038
    ) * min(vWind, 1.4) * outerWeight * gustBoost;

    uv = clamp(uv + ripple, vec2(0.002), vec2(0.998));
    // Subtle sunlit breeze shimmer on swaying crown tips
    leafSheen = max(0.0, vGust) * canopyH * canopyH * 0.045 * min(vWind, 1.2);
  }

  vec4 tex = texture(uSpriteAtlas, vec3(uv, vLayer));
  float alpha = tex.a * vAlpha;
  if (alpha < 0.01) discard;

  vec3 col = tex.rgb * (vShade + leafSheen);
  col = mix(col, vec3(1.0, 0.96, 0.88), clamp(vFlash, 0.0, 1.0));
  fragColor = vec4(col, alpha);
}
`;
