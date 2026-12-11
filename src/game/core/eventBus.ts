/**
 * Typed cross-system EventBus for communication between gameplay runtime,
 * Phaser presentation, and React UI without hidden globals or 60Hz React renders.
 */

export type GameMode = 'title' | 'playing' | 'paused';
export type CardinalDirection = 'down' | 'up' | 'left' | 'right';

export interface PlayerHudSnapshot {
  readonly tileX: number;
  readonly tileY: number;
  readonly facing: CardinalDirection;
  readonly terrainId: string;
  readonly terrainName: string;
  readonly regionId: string;
  readonly regionName: string;
  readonly landmarkHint: string | null;
}

export interface GameEventMap {
  'mode:changed': { readonly mode: GameMode };
  'player:snapshot': PlayerHudSnapshot;
  'player:resetRequested': undefined;
  'audio:muteChanged': { readonly muted: boolean };
}

type EventKey = keyof GameEventMap;
type EventHandler<K extends EventKey> = (payload: GameEventMap[K]) => void;

export class EventBus {
  private readonly listeners = new Map<EventKey, Set<EventHandler<EventKey>>>();

  on<K extends EventKey>(event: K, handler: EventHandler<K>): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }
    const typedHandler = handler as EventHandler<EventKey>;
    bucket.add(typedHandler);
    return () => {
      bucket?.delete(typedHandler);
    };
  }

  emit<K extends EventKey>(event: K, payload: GameEventMap[K]): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    for (const handler of bucket) {
      handler(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
