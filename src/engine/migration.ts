import { SAVE_SCHEMA_VERSION } from '../data/config';
import type {
  AttributeId,
  InventorySlot,
  PlayerRpgState,
  RegionRuntimeState,
  SkillId,
  WorldSaveData,
} from '../data/types';
import {
  ATTRIBUTE_ID_LIST,
  createInitialRpgState,
  SKILL_ID_LIST,
} from './rpg';

function normalizeRpgState(raw: Partial<PlayerRpgState> | undefined): PlayerRpgState {
  const base = createInitialRpgState();
  if (!raw || typeof raw !== 'object') return base;

  const attributes = { ...base.attributes };
  if (raw.attributes && typeof raw.attributes === 'object') {
    for (const attrId of ATTRIBUTE_ID_LIST as AttributeId[]) {
      const val = raw.attributes[attrId];
      if (typeof val === 'number' && Number.isFinite(val) && val >= 1) {
        attributes[attrId] = Math.floor(val);
      }
    }
  }

  const skills = { ...base.skills };
  if (raw.skills && typeof raw.skills === 'object') {
    for (const skId of SKILL_ID_LIST as SkillId[]) {
      const entry = raw.skills[skId];
      if (entry && typeof entry === 'object') {
        skills[skId] = {
          level:
            typeof entry.level === 'number' && Number.isFinite(entry.level) && entry.level >= 1
              ? Math.floor(entry.level)
              : 1,
          xp:
            typeof entry.xp === 'number' && Number.isFinite(entry.xp) && entry.xp >= 0
              ? entry.xp
              : 0,
        };
      }
    }
  }

  return {
    level:
      typeof raw.level === 'number' && Number.isFinite(raw.level) && raw.level >= 1
        ? Math.floor(raw.level)
        : 1,
    xp: typeof raw.xp === 'number' && Number.isFinite(raw.xp) && raw.xp >= 0 ? raw.xp : 0,
    attributePoints:
      typeof raw.attributePoints === 'number' && Number.isFinite(raw.attributePoints) && raw.attributePoints >= 0
        ? Math.floor(raw.attributePoints)
        : 0,
    perkPoints:
      typeof raw.perkPoints === 'number' && Number.isFinite(raw.perkPoints) && raw.perkPoints >= 0
        ? Math.floor(raw.perkPoints)
        : 0,
    attributes,
    skills,
    unlockedPerks: Array.isArray(raw.unlockedPerks) ? [...raw.unlockedPerks] : [],
    hunger:
      typeof raw.hunger === 'number' && Number.isFinite(raw.hunger)
        ? Math.max(0, Math.min(raw.maxHunger ?? 100, raw.hunger))
        : base.hunger,
    maxHunger:
      typeof raw.maxHunger === 'number' && Number.isFinite(raw.maxHunger) && raw.maxHunger > 0
        ? raw.maxHunger
        : base.maxHunger,
    statusEffects: Array.isArray(raw.statusEffects)
      ? raw.statusEffects.map((s) => ({ ...s }))
      : [],
    equipment: {
      armor: raw.equipment?.armor ? { ...raw.equipment.armor } : null,
      charm: raw.equipment?.charm ? { ...raw.equipment.charm } : null,
    },
  };
}

/**
 * Migrates any saved WorldSaveData from v1 (or earlier compatible versions) up to
 * SAVE_SCHEMA_VERSION without discarding existing player inventories, worlds, or stats.
 */
export function migrateWorldSaveData(raw: unknown): WorldSaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<WorldSaveData>;
  if (
    typeof candidate.schemaVersion !== 'number' ||
    candidate.schemaVersion < 1 ||
    candidate.schemaVersion > SAVE_SCHEMA_VERSION ||
    !candidate.worldId ||
    !candidate.player ||
    !candidate.topology
  ) {
    return null;
  }

  return {
    ...(candidate as WorldSaveData),
    schemaVersion: SAVE_SCHEMA_VERSION,
    player: {
      ...candidate.player,
      inventory: Array.isArray(candidate.player.inventory)
        ? candidate.player.inventory.map((s) => (s ? { ...s } : null))
        : [],
      rpg: normalizeRpgState(candidate.player.rpg),
    },
  };
}

/**
 * Migrates stored RegionRuntimeState records from v1 to v2, ensuring container storage maps exist.
 */
export function migrateRegionState(
  raw: unknown,
  recordSchemaVersion = SAVE_SCHEMA_VERSION
): RegionRuntimeState | null {
  if (!raw || typeof raw !== 'object') return null;
  if (recordSchemaVersion < 1 || recordSchemaVersion > SAVE_SCHEMA_VERSION) return null;

  const candidate = raw as Partial<RegionRuntimeState>;
  if (!candidate.regionId || !Array.isArray(candidate.tiles) || !Array.isArray(candidate.objects)) {
    return null;
  }

  const normalizedContainers: Record<string, Array<InventorySlot | null>> = {};
  if (candidate.containers && typeof candidate.containers === 'object') {
    for (const [k, slots] of Object.entries(candidate.containers)) {
      if (Array.isArray(slots)) {
        normalizedContainers[k] = slots.map((s) => (s ? { ...s } : null));
      }
    }
  }

  return {
    ...(candidate as RegionRuntimeState),
    containers: normalizedContainers,
    creatures: Array.isArray(candidate.creatures) ? candidate.creatures : [],
    landmarksPlaced: Array.isArray(candidate.landmarksPlaced) ? candidate.landmarksPlaced : [],
  };
}
