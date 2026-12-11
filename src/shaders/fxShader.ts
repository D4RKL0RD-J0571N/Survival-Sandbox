/**
 * Pass 3: WebGL2 Instanced SDF FX & Atmospheric Lighting Shaders
 * Renders pooled particles, attack telegraph rings, Stone Charger directional charge lanes,
 * tool swing arcs, glowing torchlight halos, and day/night + cavern ambient lighting.
 */

export const FX_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aQuadPos;      // -1..+1 unit quad
layout(location = 1) in vec2 aWorldPos;     // center x,y
layout(location = 2) in vec2 aScale;        // half-width, half-height
layout(location = 3) in float aRotation;    // radians
layout(location = 4) in vec4 aColor;        // rgba
layout(location = 5) in float aKind;        // 0=soft light glow, 1=ring telegraph, 2=beam/lane, 3=particle orb

uniform vec4 uCamera;

out vec2 vLocal;
out vec4 vColor;
out float vKind;

void main() {
  vec2 scaled = aQuadPos * aScale;
  float c = cos(aRotation);
  float s = sin(aRotation);
  vec2 rotated = vec2(scaled.x * c - scaled.y * s, scaled.x * s + scaled.y * c);
  vec2 world = aWorldPos + rotated;

  vLocal = aQuadPos;
  vColor = aColor;
  vKind = aKind;

  vec2 ndc = (world - uCamera.xy) / (uCamera.zw * 0.5);
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
}
`;

export const FX_FS = `#version 300 es
precision highp float;

in vec2 vLocal;
in vec4 vColor;
in float vKind;

out vec4 fragColor;

void main() {
  float r = length(vLocal);
  float alpha = 0.0;

  if (vKind < 0.5) {
    // Kind 0: Soft radial illumination glow halo
    float falloff = smoothstep(1.0, 0.0, r);
    alpha = falloff * falloff * vColor.a;
  } else if (vKind < 1.5) {
    // Kind 1: Crisp SDF telegraph / target ring
    float ring = smoothstep(0.14, 0.02, abs(r - 0.84));
    float innerFill = smoothstep(0.84, 0.2, r) * 0.18;
    alpha = (ring + innerFill) * vColor.a;
  } else if (vKind < 2.5) {
    // Kind 2: Directional lane / tool swing arc rectangle with soft edges
    float edgeX = smoothstep(1.0, 0.78, abs(vLocal.x));
    float edgeY = smoothstep(1.0, 0.55, abs(vLocal.y));
    float border = smoothstep(0.62, 0.9, abs(vLocal.y)) * 0.65;
    alpha = edgeX * edgeY * (0.35 + border) * vColor.a;
  } else {
    // Kind 3: Crisp soft-rimmed particle / projectile orb
    float core = smoothstep(1.0, 0.22, r);
    alpha = core * vColor.a;
  }

  if (alpha < 0.005) discard;
  fragColor = vec4(vColor.rgb, alpha);
}
`;

export const AMBIENT_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aClipPos; // -1..+1 fullscreen triangle/quad
out vec2 vUv;

void main() {
  vUv = aClipPos * 0.5 + 0.5;
  gl_Position = vec4(aClipPos, 0.0, 1.0);
}
`;

export const AMBIENT_FS = `#version 300 es
precision highp float;

uniform vec4 uAmbientColor;   // rgb = tint color, a = darkness opacity
uniform float uVignette;      // 0..1 edge vignette strength
uniform float uLowHpPulse;    // 0..1 critical low HP peripheral pulse

in vec2 vUv;
out vec4 fragColor;

void main() {
  vec2 centered = (vUv - 0.5) * 2.0;
  float dist = length(centered);
  float vig = smoothstep(0.55, 1.48, dist) * uVignette;

  vec3 col = uAmbientColor.rgb;
  float alpha = clamp(uAmbientColor.a + vig * 0.45, 0.0, 0.82);

  if (uLowHpPulse > 0.01) {
    float edge = smoothstep(0.55, 1.32, dist) * uLowHpPulse;
    col = mix(col, vec3(0.58, 0.06, 0.08), edge);
    alpha = max(alpha, edge * 0.55);
  }

  fragColor = vec4(col, alpha);
}
`;
