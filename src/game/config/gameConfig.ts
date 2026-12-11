/**
 * Layer 2: Configuration.
 * Centralizes tunable gameplay, world, and camera parameters so balance and
 * presentation feel can evolve independently of gameplay scripts.
 */

export interface WorldConfig {
  readonly tileSize: number;
  readonly widthInTiles: number;
  readonly heightInTiles: number;
  readonly spawnTile: {
    readonly x: number;
    readonly y: number;
  };
}

export interface PlayerConfig {
  readonly moveSpeedPxPerSec: number;
  readonly hitboxWidth: number;
  readonly hitboxHeight: number;
  readonly hitboxOffsetX: number;
  readonly hitboxOffsetY: number;
  readonly stepDistancePx: number;
}

export interface CameraConfig {
  readonly zoom: number;
  readonly followLerpX: number;
  readonly followLerpY: number;
  readonly deadzoneWidth: number;
  readonly deadzoneHeight: number;
  readonly titleOrbitRadiusPx: number;
  readonly titleOrbitSpeedRadPerSec: number;
}

export interface GameConfig {
  readonly id: string;
  readonly world: WorldConfig;
  readonly player: PlayerConfig;
  readonly camera: CameraConfig;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  id: 'base:config.prototype_v1',
  world: {
    tileSize: 24,
    widthInTiles: 44,
    heightInTiles: 32,
    spawnTile: { x: 22, y: 16 },
  },
  player: {
    moveSpeedPxPerSec: 112,
    hitboxWidth: 14,
    hitboxHeight: 10,
    hitboxOffsetX: 5,
    hitboxOffsetY: 13,
    stepDistancePx: 26,
  },
  camera: {
    zoom: 2.5,
    followLerpX: 0.14,
    followLerpY: 0.14,
    deadzoneWidth: 32,
    deadzoneHeight: 24,
    titleOrbitRadiusPx: 42,
    titleOrbitSpeedRadPerSec: 0.24,
  },
};
