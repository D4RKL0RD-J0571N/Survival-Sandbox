import { validateRegistries } from './config';
import {
  BIOMES,
  CREATURES,
  DEPTH_LAYERS,
  ITEMS,
  LANDMARKS,
  OBJECTS,
  RECIPES,
  TILES,
} from './definitions';
import type { ValidationIssue } from './types';

/**
 * Live Content Override & Mid-Run Edit Registry
 * Preserves immutable baseline defaults while allowing safe mid-run edits to any
 * Tile, Object, Item, Recipe, Biome, DepthLayer, Landmark, or Creature definition,
 * with full validation, per-entry revert, reset, and IndexedDB / JSON pack persistence.
 */

export type ContentGroupKey =
  | 'tiles'
  | 'objects'
  | 'items'
  | 'recipes'
  | 'biomes'
  | 'depths'
  | 'landmarks'
  | 'creatures';

export interface ContentOverridePack {
  schemaVersion: number;
  updatedAt: number;
  overrides: Partial<Record<ContentGroupKey, Record<string, Record<string, unknown>>>>;
}

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

// Snapshot pristine baseline definitions once at module initialization
const BASELINES: Record<ContentGroupKey, Record<string, Record<string, unknown>>> = {
  tiles: deepClone(TILES as unknown as Record<string, Record<string, unknown>>),
  objects: deepClone(OBJECTS as unknown as Record<string, Record<string, unknown>>),
  items: deepClone(ITEMS as unknown as Record<string, Record<string, unknown>>),
  recipes: Object.fromEntries(
    RECIPES.map((r) => [r.id, deepClone(r as unknown as Record<string, unknown>)])
  ),
  biomes: deepClone(BIOMES as unknown as Record<string, Record<string, unknown>>),
  depths: deepClone(DEPTH_LAYERS as unknown as Record<string, Record<string, unknown>>),
  landmarks: deepClone(LANDMARKS as unknown as Record<string, Record<string, unknown>>),
  creatures: deepClone(CREATURES as unknown as Record<string, Record<string, unknown>>),
};

const activeOverrides: Partial<Record<ContentGroupKey, Record<string, Record<string, unknown>>>> = {};

function getLiveRecord(group: ContentGroupKey, id: string): Record<string, unknown> | null {
  if (group === 'recipes') {
    const found = RECIPES.find((r) => r.id === id);
    return (found as unknown as Record<string, unknown>) ?? null;
  }
  const map = getGroupMap(group);
  return map[id] ?? null;
}

export function getGroupMap(group: ContentGroupKey): Record<string, Record<string, unknown>> {
  if (group === 'tiles') return TILES as unknown as Record<string, Record<string, unknown>>;
  if (group === 'objects') return OBJECTS as unknown as Record<string, Record<string, unknown>>;
  if (group === 'items') return ITEMS as unknown as Record<string, Record<string, unknown>>;
  if (group === 'recipes') {
    return Object.fromEntries(
      RECIPES.map((r) => [r.id, r as unknown as Record<string, unknown>])
    );
  }
  if (group === 'biomes') return BIOMES as unknown as Record<string, Record<string, unknown>>;
  if (group === 'depths') return DEPTH_LAYERS as unknown as Record<string, Record<string, unknown>>;
  if (group === 'landmarks') return LANDMARKS as unknown as Record<string, Record<string, unknown>>;
  return CREATURES as unknown as Record<string, Record<string, unknown>>;
}

export function isDefinitionOverridden(group: ContentGroupKey, id: string): boolean {
  return Boolean(activeOverrides[group]?.[id]);
}

export function countActiveOverrides(): number {
  let count = 0;
  for (const groupMap of Object.values(activeOverrides)) {
    if (groupMap) count += Object.keys(groupMap).length;
  }
  return count;
}

export interface ApplyOverrideResult {
  ok: boolean;
  issues: ValidationIssue[];
  error?: string;
}

/**
 * Applies a mid-run edit to a live definition and validates all registry cross-references.
 * If validation produces any 'error' severity issue, the edit is rolled back atomically!
 */
export function applyDefinitionEdit(
  group: ContentGroupKey,
  id: string,
  nextValues: Record<string, unknown>
): ApplyOverrideResult {
  const live = getLiveRecord(group, id);
  const baseline = BASELINES[group]?.[id];
  if (!live || !baseline) {
    return { ok: false, issues: [], error: `Definition '${group}.${id}' not found.` };
  }

  // Never allow mutating stable ID
  const sanitized = deepClone(nextValues);
  sanitized.id = id;

  const previousSnapshot = deepClone(live);

  // Apply keys in-place so all existing module references immediately see the live edit
  for (const k of Object.keys(live)) {
    if (!(k in sanitized)) delete live[k];
  }
  Object.assign(live, sanitized);

  const issues = validateRegistries();
  const errors = issues.filter((i) => i.severity === 'error');
  if (errors.length > 0) {
    // Atomic rollback on schema/reference error
    for (const k of Object.keys(live)) {
      if (!(k in previousSnapshot)) delete live[k];
    }
    Object.assign(live, previousSnapshot);
    return {
      ok: false,
      issues,
      error: errors[0].message,
    };
  }

  // Track override delta (or clear if identical to baseline)
  if (JSON.stringify(live) === JSON.stringify(baseline)) {
    if (activeOverrides[group]) {
      delete activeOverrides[group]![id];
      if (Object.keys(activeOverrides[group]!).length === 0) {
        delete activeOverrides[group];
      }
    }
  } else {
    if (!activeOverrides[group]) activeOverrides[group] = {};
    activeOverrides[group]![id] = deepClone(live);
  }

  return { ok: true, issues };
}

export function revertDefinitionEdit(group: ContentGroupKey, id: string): boolean {
  const live = getLiveRecord(group, id);
  const baseline = BASELINES[group]?.[id];
  if (!live || !baseline) return false;

  const restored = deepClone(baseline);
  for (const k of Object.keys(live)) {
    if (!(k in restored)) delete live[k];
  }
  Object.assign(live, restored);

  if (activeOverrides[group]) {
    delete activeOverrides[group]![id];
    if (Object.keys(activeOverrides[group]!).length === 0) {
      delete activeOverrides[group];
    }
  }
  return true;
}

export function resetAllDefinitionOverrides(): void {
  for (const group of Object.keys(BASELINES) as ContentGroupKey[]) {
    for (const id of Object.keys(BASELINES[group])) {
      revertDefinitionEdit(group, id);
    }
  }
}

export function exportOverridePack(): ContentOverridePack {
  return {
    schemaVersion: 1,
    updatedAt: Date.now(),
    overrides: deepClone(activeOverrides),
  };
}

export function importOverridePack(pack: ContentOverridePack): ApplyOverrideResult {
  if (!pack || typeof pack !== 'object' || !pack.overrides) {
    return { ok: false, issues: [], error: 'Invalid override pack format.' };
  }
  resetAllDefinitionOverrides();
  for (const [groupKey, entries] of Object.entries(pack.overrides)) {
    const group = groupKey as ContentGroupKey;
    if (!BASELINES[group] || !entries) continue;
    for (const [id, data] of Object.entries(entries)) {
      if (!BASELINES[group][id] || !data) continue;
      const res = applyDefinitionEdit(group, id, { ...BASELINES[group][id], ...data });
      if (!res.ok) return res;
    }
  }
  return { ok: true, issues: validateRegistries() };
}
