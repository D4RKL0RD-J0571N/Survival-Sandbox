/**
 * Pass 4: WebGL2 Post-Processing & Quarter-Res Bloom Pipeline
 *
 * Transforms the raw world FBO into a rich, high-contrast hand-painted frontier image:
 *  - Bright-pass extraction + separable 9-tap Gaussian blur (quarter-res bloom)
 *    targeted strictly at glowing flames, lanterns, luminous mushrooms, crystal veins,
 *    and combat sparks (never washing out sunlit stonework).
 *  - Subtle unsharp painterly micro-clarity so dark gouache ink outlines stay razor-crisp.
 *  - Rich shadow-preserving day/night & depth-layer color grading (multiplicative shade
 *    with zero milky haze lift) + warm golden-hour rim light.
 *  - True dark-toe ACES filmic tone curve, subtle vignette, fine paper-grain anti-banding
 *    dither, and critical Low-HP peripheral pulse.
 */

export const POST_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aClipPos; // -1..+1 fullscreen quad
out vec2 vUv;

void main() {
  vUv = aClipPos * 0.5 + 0.5;
  gl_Position = vec4(aClipPos, 0.0, 1.0);
}
`;

export const BLOOM_BRIGHT_FS = `#version 300 es
precision highp float;

uniform sampler2D uSceneTex;
uniform float uThreshold; // ~0.84 surface, ~0.68 underground

in vec2 vUv;
out vec4 fragColor;

void main() {
  vec3 col = texture(uSceneTex, vUv).rgb;
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float peak = max(luma, max(col.r, max(col.g, col.b)) * 0.92);
  // Crisp soft-knee extraction so ONLY genuinely luminous fires, lanterns & crystals bloom
  float knee = 0.14;
  float soft = clamp((peak - uThreshold + knee) / (2.0 * knee), 0.0, 1.0);
  float contrib = max(0.0, peak - uThreshold) + soft * soft * knee * 0.35;
  vec3 bright = col * (contrib / max(peak, 0.001));
  fragColor = vec4(bright, 1.0);
}
`;

export const BLOOM_BLUR_FS = `#version 300 es
precision highp float;

uniform sampler2D uInputTex;
uniform vec2 uTexelStep; // (1/w, 0) for horizontal or (0, 1/h) for vertical

in vec2 vUv;
out vec4 fragColor;

void main() {
  // 9-tap separable Gaussian kernel (smooth atmospheric glow at quarter-res)
  vec3 sum = texture(uInputTex, vUv).rgb * 0.227027;
  sum += texture(uInputTex, vUv + uTexelStep * 1.384615).rgb * 0.316216;
  sum += texture(uInputTex, vUv - uTexelStep * 1.384615).rgb * 0.316216;
  sum += texture(uInputTex, vUv + uTexelStep * 3.230769).rgb * 0.070270;
  sum += texture(uInputTex, vUv - uTexelStep * 3.230769).rgb * 0.070270;
  fragColor = vec4(sum, 1.0);
}
`;

export const POST_COMPOSITE_FS = `#version 300 es
precision highp float;

uniform sampler2D uSceneTex;
uniform sampler2D uBloomTex;
uniform vec2 uInvResolution;
uniform vec4 uAmbientColor;   // rgb = atmospheric shade tint, a = ambient darkness (0..0.72)
uniform vec3 uGradeTint;      // subtle warm/cool filmic color grade multiplier
uniform float uBloomStrength; // ~0.26 surface, ~0.46 caverns/vault
uniform float uVignette;      // 0.18..0.48
uniform float uLowHpPulse;    // 0..1
uniform float uWarmGlow;      // sunrise/dusk directional sun haze (0..1)
uniform float uTimeSec;

in vec2 vUv;
out vec4 fragColor;

// Narkowicz ACES filmic approximation (deep rich blacks, crisp midtones, silky highlight roll-off)
vec3 acesFilmic(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float grainNoise(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
}

void main() {
  vec3 center = texture(uSceneTex, vUv).rgb;

  // Lightweight painterly micro-sharpen (preserves crisp dark gouache ink outlines)
  vec3 nN = texture(uSceneTex, vUv + vec2(0.0, uInvResolution.y)).rgb;
  vec3 nS = texture(uSceneTex, vUv - vec2(0.0, uInvResolution.y)).rgb;
  vec3 nE = texture(uSceneTex, vUv + vec2(uInvResolution.x, 0.0)).rgb;
  vec3 nW = texture(uSceneTex, vUv - vec2(uInvResolution.x, 0.0)).rgb;
  vec3 blur4 = (nN + nS + nE + nW) * 0.25;
  vec3 col = clamp(center + (center - blur4) * 0.16, 0.0, 1.5);

  // Add warm quarter-res atmospheric bloom halation around flames & glowing crystals
  vec3 bloom = texture(uBloomTex, vUv).rgb;
  col += bloom * uBloomStrength;

  // Rich multiplicative day/night & subterranean atmospheric shading (zero milky lift!)
  if (uAmbientColor.a > 0.001) {
    float dark = clamp(uAmbientColor.a, 0.0, 0.76);
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float lightProtect = smoothstep(0.55, 1.05, luma);
    float effDark = dark * (1.0 - lightProtect * 0.68);
    vec3 shadeMult = mix(vec3(1.0), clamp(uAmbientColor.rgb * 1.4 + vec3(0.16), 0.14, 0.85), effDark);
    col *= shadeMult;
  }

  // Subtle golden-hour upper-left directional sun warmth (kept gentle so contrast stays punchy)
  if (uWarmGlow > 0.01) {
    float sunCorner = smoothstep(1.15, 0.0, length(vUv - vec2(0.08, 0.92)));
    col += vec3(0.08, 0.045, 0.012) * sunCorner * uWarmGlow;
  }

  // Gentle color grade + deep-contrast ACES filmic roll-off blended cleanly with hand-painted albedo
  col *= uGradeTint;
  vec3 graded = acesFilmic(col * 0.96);
  col = mix(col, graded, 0.42);

  // Subtle gouache richness & saturation lift (+8%)
  float lumFinal = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lumFinal), col, 1.08);

  // Edge framing vignette + Low-HP crimson pulse
  vec2 centered = (vUv - 0.5) * 2.0;
  float dist = length(centered);
  float vig = smoothstep(0.68, 1.52, dist) * uVignette;
  col *= (1.0 - vig * 0.42);

  if (uLowHpPulse > 0.01) {
    float edge = smoothstep(0.55, 1.32, dist) * uLowHpPulse;
    col = mix(col, vec3(0.56, 0.06, 0.08), edge * 0.55);
  }

  // Imperceptible watercolor paper grain dither (prevents dark banding without muddiness)
  float grain = grainNoise(gl_FragCoord.xy + vec2(fract(uTimeSec * 0.17) * 13.0)) * 0.009;
  col = clamp(col + vec3(grain), 0.0, 1.0);

  fragColor = vec4(col, 1.0);
}
`;
