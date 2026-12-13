/**
 * Lightweight Typed Event Bus for Cross-System Communication
 * Decouples pure engine simulation, WebGL2 renderer, audio, and React HUD/Dev tools.
 */

import type { SkillId } from '../data/types';

export interface GameEventMap {
  toast: { message: string; tone?: 'info' | 'warn' | 'success' | 'danger' };
  worldChanged: { reason: string };
  regionEntered: { regionId: string; regionName: string; depthName: string };
  inventoryChanged: { reason: string };
  rpgChanged: { reason: string };
  levelUp: { level: number; attrPoints: number; perkPoints: number };
  skillLevelUp: { skillId: SkillId; level: number };
  saveCompleted: { worldId: string; timestamp: number };
  consoleLog: { text: string; level?: 'info' | 'ok' | 'err' };
  openCrafting: { nearWorkbench: boolean };
  openWorldMap: Record<string, never>;
  openCharacter: Record<string, never>;
  openStorage: { containerId: string; title: string };
  playerDamaged: { amount: number; source: string };
  playerDefeated: Record<string, never>;
}

type Listener<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<keyof GameEventMap, Set<Listener<unknown>>>();

  on<K extends keyof GameEventMap>(event: K, fn: Listener<GameEventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as Listener<unknown>);
    return () => {
      set?.delete(fn as Listener<unknown>);
    };
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      (fn as Listener<GameEventMap[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
