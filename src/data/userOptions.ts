export type ResolutionScaleMode = 'auto' | 'performance' | 'native';

export interface UserOptions {
  // Display & Graphics
  resolutionMode: ResolutionScaleMode;
  terrainBlending: boolean;
  directionalShadows: boolean;
  postProcessing: boolean;
  vegetationWind: boolean;
  canopyOcclusionFade: boolean;
  ambientLighting: boolean;
  screenShakeScale: number; // 0..1
  defaultCameraZoom: number; // 0.72..1.15
  showFpsCounter: boolean;
  // Audio
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  // Gameplay & Persistence
  autosaveSeconds: number; // 8..60
  showInteractPrompts: boolean;
}

const OPTIONS_STORAGE_KEY = 'stratawild_user_options_v1';

export const DEFAULT_USER_OPTIONS: UserOptions = {
  resolutionMode: 'auto',
  terrainBlending: true,
  directionalShadows: true,
  postProcessing: true,
  vegetationWind: true,
  canopyOcclusionFade: true,
  ambientLighting: true,
  screenShakeScale: 0.85,
  defaultCameraZoom: 0.88,
  showFpsCounter: false,
  masterVolume: 0.85,
  sfxVolume: 0.9,
  muted: false,
  autosaveSeconds: 12,
  showInteractPrompts: true,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function loadUserOptions(): UserOptions {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_USER_OPTIONS };
  }
  try {
    const raw = window.localStorage.getItem(OPTIONS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_OPTIONS };
    const parsed = JSON.parse(raw) as Partial<UserOptions>;
    const mode: ResolutionScaleMode =
      parsed.resolutionMode === 'performance' || parsed.resolutionMode === 'native'
        ? parsed.resolutionMode
        : 'auto';
    return {
      resolutionMode: mode,
      terrainBlending: parsed.terrainBlending ?? DEFAULT_USER_OPTIONS.terrainBlending,
      directionalShadows: parsed.directionalShadows ?? DEFAULT_USER_OPTIONS.directionalShadows,
      postProcessing: parsed.postProcessing ?? DEFAULT_USER_OPTIONS.postProcessing,
      vegetationWind: parsed.vegetationWind ?? DEFAULT_USER_OPTIONS.vegetationWind,
      canopyOcclusionFade: parsed.canopyOcclusionFade ?? DEFAULT_USER_OPTIONS.canopyOcclusionFade,
      ambientLighting: parsed.ambientLighting ?? DEFAULT_USER_OPTIONS.ambientLighting,
      screenShakeScale: clamp(
        typeof parsed.screenShakeScale === 'number'
          ? parsed.screenShakeScale
          : DEFAULT_USER_OPTIONS.screenShakeScale,
        0,
        1
      ),
      defaultCameraZoom: clamp(
        typeof parsed.defaultCameraZoom === 'number'
          ? parsed.defaultCameraZoom
          : DEFAULT_USER_OPTIONS.defaultCameraZoom,
        0.72,
        1.15
      ),
      showFpsCounter: parsed.showFpsCounter ?? DEFAULT_USER_OPTIONS.showFpsCounter,
      masterVolume: clamp(
        typeof parsed.masterVolume === 'number' ? parsed.masterVolume : DEFAULT_USER_OPTIONS.masterVolume,
        0,
        1
      ),
      sfxVolume: clamp(
        typeof parsed.sfxVolume === 'number' ? parsed.sfxVolume : DEFAULT_USER_OPTIONS.sfxVolume,
        0,
        1
      ),
      muted: parsed.muted ?? DEFAULT_USER_OPTIONS.muted,
      autosaveSeconds: clamp(
        typeof parsed.autosaveSeconds === 'number'
          ? parsed.autosaveSeconds
          : DEFAULT_USER_OPTIONS.autosaveSeconds,
        8,
        60
      ),
      showInteractPrompts: parsed.showInteractPrompts ?? DEFAULT_USER_OPTIONS.showInteractPrompts,
    };
  } catch {
    return { ...DEFAULT_USER_OPTIONS };
  }
}

export function saveUserOptions(options: UserOptions): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify(options));
  } catch {
    // Ignore private-mode storage quota exceptions
  }
}
