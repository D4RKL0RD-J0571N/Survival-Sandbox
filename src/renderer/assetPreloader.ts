import {
  ACTOR_IMAGE_PATHS,
  ITEM_IMAGE_PATHS,
  OBJECT_IMAGE_PATHS,
  TILE_IMAGE_PATHS,
  UI_IMAGE_PATHS,
  type UiAssetId,
} from '../data/assetManifest';
import type { ItemId } from '../data/types';

export type DecodedAssetSource = ImageBitmap | HTMLImageElement;

export type AssetAvailabilityState =
  | 'unregistered'
  | 'registered_unavailable'
  | 'loading'
  | 'ready'
  | 'failed';

export interface PreloadSnapshot {
  loaded: number;
  total: number;
  failed: number;
  ready: boolean;
  durationMs: number;
}

export interface UiPreloadSnapshot {
  registeredTotal: number;
  configuredTotal: number;
  loaded: number;
  failed: number;
  ready: boolean;
  revision: number;
}

export interface PreloadedAssetBundle {
  sources: Map<string, DecodedAssetSource>;
  total: number;
  loaded: number;
  failed: number;
  durationMs: number;
}

const sourceCache = new Map<string, DecodedAssetSource>();
let preloadPromise: Promise<PreloadedAssetBundle> | null = null;
let snapshot: PreloadSnapshot = {
  loaded: 0,
  total: 0,
  failed: 0,
  ready: false,
  durationMs: 0,
};
const progressListeners = new Set<(snap: PreloadSnapshot) => void>();

// Separate UI & Item image decode registry (never blocks world rendering if an optional UI file fails)
const uiDecodedUrls = new Set<string>();
const uiFailedUrls = new Set<string>();
const uiInFlightUrls = new Map<string, Promise<boolean>>();
let uiPreloadPromise: Promise<UiPreloadSnapshot> | null = null;
const uiListeners = new Set<() => void>();

let uiSnapshot: UiPreloadSnapshot = {
  registeredTotal: Object.keys(UI_IMAGE_PATHS).length + Object.keys(ITEM_IMAGE_PATHS).length,
  configuredTotal: 0,
  loaded: 0,
  failed: 0,
  ready: true,
  revision: 0,
};

function collectUniqueAssetUrls(): string[] {
  const urls = new Set<string>();
  for (const url of Object.values(TILE_IMAGE_PATHS)) {
    if (url) urls.add(url);
  }
  for (const url of Object.values(OBJECT_IMAGE_PATHS)) {
    if (url) urls.add(url);
  }
  for (const url of Object.values(ACTOR_IMAGE_PATHS)) {
    if (url) urls.add(url);
  }
  return Array.from(urls);
}

function collectConfiguredUiUrls(): string[] {
  const urls = new Set<string>();
  for (const url of Object.values(UI_IMAGE_PATHS)) {
    if (typeof url === 'string' && url.trim().length > 0) urls.add(url);
  }
  for (const url of Object.values(ITEM_IMAGE_PATHS)) {
    if (typeof url === 'string' && url.trim().length > 0) urls.add(url);
  }
  return Array.from(urls);
}

function notifyProgress(): void {
  const copy = { ...snapshot };
  for (const listener of progressListeners) {
    listener(copy);
  }
}

function notifyUiListeners(): void {
  uiSnapshot = { ...uiSnapshot, revision: uiSnapshot.revision + 1 };
  for (const listener of uiListeners) {
    listener();
  }
}

function loadViaImageElement(url: string, timeoutMs = 8000): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('Image API unavailable in non-browser environment'));
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    let settled = false;
    const timer =
      typeof setTimeout === 'function'
        ? setTimeout(() => {
            if (settled) return;
            settled = true;
            reject(new Error(`Timed out loading image: ${url}`));
          }, timeoutMs)
        : null;

    const finish = (ok: boolean, err?: Error) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      if (ok) resolve(img);
      else reject(err ?? new Error(`Failed to load image: ${url}`));
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => finish(true))
          .catch(() => {
            // Safari/Chromium may reject decode() on some valid cached images after onload;
            // naturalWidth > 0 confirms the raster is usable.
            finish(img.naturalWidth > 0);
          });
      } else {
        finish(img.naturalWidth > 0);
      }
    };
    img.onerror = () => finish(false, new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

async function decodeUrl(url: string): Promise<DecodedAssetSource> {
  if (typeof createImageBitmap === 'function' && typeof fetch === 'function') {
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
      const blob = await resp.blob();
      return await createImageBitmap(blob);
    } catch {
      return loadViaImageElement(url);
    }
  }
  return loadViaImageElement(url);
}

/**
 * Decodes and caches a single UI or Item image URL exactly once.
 * Never throws; returns true only when decoded and safe to render without flash.
 */
export function ensureUiImageDecoded(url: string, timeoutMs = 6000): Promise<boolean> {
  if (!url) return Promise.resolve(false);
  if (uiDecodedUrls.has(url)) return Promise.resolve(true);
  if (uiFailedUrls.has(url)) return Promise.resolve(false);

  const existing = uiInFlightUrls.get(url);
  if (existing) return existing;

  const task = loadViaImageElement(url, timeoutMs)
    .then((img) => {
      sourceCache.set(url, img);
      uiDecodedUrls.add(url);
      uiInFlightUrls.delete(url);
      return true;
    })
    .catch(() => {
      uiFailedUrls.add(url);
      uiInFlightUrls.delete(url);
      return false;
    });

  uiInFlightUrls.set(url, task);
  return task;
}

export function getPreloadSnapshot(): PreloadSnapshot {
  return { ...snapshot };
}

export function subscribePreloadProgress(listener: (snap: PreloadSnapshot) => void): () => void {
  progressListeners.add(listener);
  listener({ ...snapshot });
  return () => {
    progressListeners.delete(listener);
  };
}

export function getCachedAssetSource(url: string | undefined): DecodedAssetSource | undefined {
  if (!url) return undefined;
  return sourceCache.get(url);
}

/**
 * Pure lifecycle lookup separating:
 * 1. Whether an asset ID is registered in the manifest.
 * 2. Whether a file path is configured and decoded.
 * 3. Whether the decoded URL is ready for rendering.
 */
export function getUiAssetState(id: UiAssetId): AssetAvailabilityState {
  if (!(id in UI_IMAGE_PATHS)) return 'unregistered';
  const url = UI_IMAGE_PATHS[id];
  if (!url) return 'registered_unavailable';
  if (uiDecodedUrls.has(url)) return 'ready';
  if (uiFailedUrls.has(url)) return 'failed';
  if (uiInFlightUrls.has(url)) return 'loading';
  return 'loading';
}

export function getItemAssetState(itemId: ItemId): AssetAvailabilityState {
  if (!(itemId in ITEM_IMAGE_PATHS)) return 'unregistered';
  const url = ITEM_IMAGE_PATHS[itemId];
  if (!url) return 'registered_unavailable';
  if (uiDecodedUrls.has(url)) return 'ready';
  if (uiFailedUrls.has(url)) return 'failed';
  if (uiInFlightUrls.has(url)) return 'loading';
  return 'loading';
}

export function getReadyUiAssetUrl(id: UiAssetId): string | undefined {
  const url = UI_IMAGE_PATHS[id];
  if (!url) return undefined;
  return uiDecodedUrls.has(url) ? url : undefined;
}

export function getReadyItemAssetUrl(itemId: ItemId): string | undefined {
  const url = ITEM_IMAGE_PATHS[itemId];
  if (!url) return undefined;
  return uiDecodedUrls.has(url) ? url : undefined;
}

export function getUiPreloadSnapshot(): UiPreloadSnapshot {
  return uiSnapshot;
}

export function subscribeUiAssetReadiness(listener: () => void): () => void {
  uiListeners.add(listener);
  return () => {
    uiListeners.delete(listener);
  };
}

/**
 * Preloads and decodes all configured (non-undefined) UI and Item image assets.
 * Safe when zero UI assets are configured yet: resolves immediately without errors.
 * Never blocks app boot indefinitely and deduplicates concurrent calls.
 */
export function preloadUiAssets(): Promise<UiPreloadSnapshot> {
  if (uiPreloadPromise) return uiPreloadPromise;

  const urls = collectConfiguredUiUrls();
  const registeredTotal =
    Object.keys(UI_IMAGE_PATHS).length + Object.keys(ITEM_IMAGE_PATHS).length;

  if (urls.length === 0) {
    uiSnapshot = {
      registeredTotal,
      configuredTotal: 0,
      loaded: 0,
      failed: 0,
      ready: true,
      revision: uiSnapshot.revision + 1,
    };
    uiPreloadPromise = Promise.resolve(uiSnapshot);
    return uiPreloadPromise;
  }

  uiSnapshot = {
    registeredTotal,
    configuredTotal: urls.length,
    loaded: 0,
    failed: 0,
    ready: false,
    revision: uiSnapshot.revision + 1,
  };
  notifyUiListeners();

  uiPreloadPromise = Promise.all(
    urls.map(async (url) => {
      const ok = await ensureUiImageDecoded(url);
      if (ok) {
        uiSnapshot = { ...uiSnapshot, loaded: uiSnapshot.loaded + 1 };
      } else {
        uiSnapshot = { ...uiSnapshot, failed: uiSnapshot.failed + 1 };
      }
      notifyUiListeners();
    })
  ).then(() => {
    uiSnapshot = { ...uiSnapshot, ready: true };
    notifyUiListeners();
    return uiSnapshot;
  });

  return uiPreloadPromise;
}

/**
 * Test-only helper for deterministic unit verification of UI asset lifecycle transitions.
 */
export function __resetUiPreloaderForTests(): void {
  uiDecodedUrls.clear();
  uiFailedUrls.clear();
  uiInFlightUrls.clear();
  uiPreloadPromise = null;
  uiSnapshot = {
    registeredTotal: Object.keys(UI_IMAGE_PATHS).length + Object.keys(ITEM_IMAGE_PATHS).length,
    configuredTotal: 0,
    loaded: 0,
    failed: 0,
    ready: true,
    revision: 0,
  };
}

/**
 * Starts parallel off-main-thread decoding of all manifest-registered terrain, geology,
 * flora, landmark, and actor PNGs. Calling this at app boot (during Title Screen)
 * guarantees zero procedural-to-HD swap flash and single-pass GPU mipmap generation.
 */
export function preloadWorldAssets(): Promise<PreloadedAssetBundle> {
  if (preloadPromise) return preloadPromise;

  const urls = collectUniqueAssetUrls();
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  snapshot = {
    loaded: 0,
    total: urls.length,
    failed: 0,
    ready: urls.length === 0,
    durationMs: 0,
  };
  notifyProgress();

  preloadPromise = Promise.all(
    urls.map(async (url) => {
      try {
        const decoded = await decodeUrl(url);
        sourceCache.set(url, decoded);
      } catch {
        snapshot.failed++;
      } finally {
        snapshot.loaded++;
        notifyProgress();
      }
    })
  ).then(() => {
    const finishedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    snapshot = {
      ...snapshot,
      ready: true,
      durationMs: Math.max(1, Math.round(finishedAt - startedAt)),
    };
    notifyProgress();
    return {
      sources: sourceCache,
      total: snapshot.total,
      loaded: snapshot.loaded - snapshot.failed,
      failed: snapshot.failed,
      durationMs: snapshot.durationMs,
    };
  });

  return preloadPromise;
}
