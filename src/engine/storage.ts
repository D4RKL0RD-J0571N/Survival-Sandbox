import { SAVE_SCHEMA_VERSION } from '../data/config';
import type { ContentOverridePack } from '../data/liveOverrides';
import type { RegionRuntimeState, WorldSaveData } from '../data/types';
import { migrateRegionState, migrateWorldSaveData } from './migration';

/**
 * Versioned IndexedDB Persistence Layer for Stratawild
 * Persists worlds, individually generated/modified regions, AND mid-run
 * content definition overrides so all edits survive browser reloads.
 */

const DB_NAME = 'stratawild_sandbox_db';
const DB_VERSION = 2;
const STORE_WORLDS = 'worlds';
const STORE_REGIONS = 'regions';
const STORE_OVERRIDES = 'content_overrides';
const GLOBAL_OVERRIDES_KEY = 'active_overrides';

interface StoredRegionRecord {
  compoundKey: string; // `${worldId}::${regionId}`
  worldId: string;
  regionId: string;
  schemaVersion: number;
  state: RegionRuntimeState;
}

interface StoredOverrideRecord {
  key: string;
  pack: ContentOverridePack;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable in this environment'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_WORLDS)) {
        db.createObjectStore(STORE_WORLDS, { keyPath: 'worldId' });
      }
      if (!db.objectStoreNames.contains(STORE_REGIONS)) {
        const regStore = db.createObjectStore(STORE_REGIONS, { keyPath: 'compoundKey' });
        regStore.createIndex('by_world', 'worldId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_OVERRIDES)) {
        db.createObjectStore(STORE_OVERRIDES, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveContentOverrides(pack: ContentOverridePack): Promise<void> {
  try {
    const db = await openDatabase();
    const record: StoredOverrideRecord = { key: GLOBAL_OVERRIDES_KEY, pack };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_OVERRIDES, 'readwrite');
      tx.objectStore(STORE_OVERRIDES).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful fallback
  }
}

export async function loadContentOverrides(): Promise<ContentOverridePack | null> {
  try {
    const db = await openDatabase();
    const result = await new Promise<StoredOverrideRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_OVERRIDES, 'readonly');
      const req = tx.objectStore(STORE_OVERRIDES).get(GLOBAL_OVERRIDES_KEY);
      req.onsuccess = () => resolve(req.result as StoredOverrideRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result?.pack ?? null;
  } catch {
    return null;
  }
}

export async function saveWorldMetadata(world: WorldSaveData): Promise<void> {
  try {
    const db = await openDatabase();
    const record: WorldSaveData = {
      ...world,
      schemaVersion: SAVE_SCHEMA_VERSION,
      updatedAt: Date.now(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_WORLDS, 'readwrite');
      tx.objectStore(STORE_WORLDS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful silent fallback if browser blocks storage
  }
}

export async function saveRegionState(worldId: string, region: RegionRuntimeState): Promise<void> {
  try {
    const db = await openDatabase();
    const record: StoredRegionRecord = {
      compoundKey: `${worldId}::${region.regionId}`,
      worldId,
      regionId: region.regionId,
      schemaVersion: SAVE_SCHEMA_VERSION,
      state: {
        ...region,
        lastVisitedAt: Date.now(),
      },
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_REGIONS, 'readwrite');
      tx.objectStore(STORE_REGIONS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful fallback
  }
}

export async function loadRegionState(
  worldId: string,
  regionId: string
): Promise<RegionRuntimeState | null> {
  try {
    const db = await openDatabase();
    const result = await new Promise<StoredRegionRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_REGIONS, 'readonly');
      const req = tx.objectStore(STORE_REGIONS).get(`${worldId}::${regionId}`);
      req.onsuccess = () => resolve(req.result as StoredRegionRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!result) return null;
    return migrateRegionState(result.state, result.schemaVersion);
  } catch {
    return null;
  }
}

export async function listSavedWorlds(): Promise<WorldSaveData[]> {
  try {
    const db = await openDatabase();
    const all = await new Promise<WorldSaveData[]>((resolve, reject) => {
      const tx = db.transaction(STORE_WORLDS, 'readonly');
      const req = tx.objectStore(STORE_WORLDS).getAll();
      req.onsuccess = () => resolve((req.result as WorldSaveData[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return all
      .map((w) => migrateWorldSaveData(w))
      .filter((w): w is WorldSaveData => Boolean(w))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function deleteSavedWorld(worldId: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_WORLDS, STORE_REGIONS], 'readwrite');
      tx.objectStore(STORE_WORLDS).delete(worldId);
      const regionStore = tx.objectStore(STORE_REGIONS);
      const index = regionStore.index('by_world');
      const cursorReq = index.openCursor(IDBKeyRange.only(worldId));
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}
