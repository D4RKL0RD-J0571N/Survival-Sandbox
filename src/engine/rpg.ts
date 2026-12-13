import { ITEMS } from '../data/definitions';
import type {
  AppConfig,
  AttributeId,
  InventorySlot,
  ItemId,
  PerkId,
  PlayerRpgState,
  PlayerRuntimeState,
  SkillId,
  StatusEffectId,
} from '../data/types';

export const MAX_CHARACTER_LEVEL = 20;
export const MAX_SKILL_LEVEL = 15;
export const MAX_ATTRIBUTE_RANK = 20;
export const ATTRIBUTE_POINTS_PER_LEVEL = 2;
export const PERK_POINTS_PER_LEVEL = 1;

export interface AttributeDef {
  id: AttributeId;
  name: string;
  shortLabel: string;
  summary: string;
}

export interface SkillDef {
  id: SkillId;
  name: string;
  summary: string;
}

export interface PerkDef {
  id: PerkId;
  name: string;
  minLevel: number;
  requiredSkill?: { skillId: SkillId; level: number };
  summary: string;
}

export interface StatusDef {
  id: StatusEffectId;
  name: string;
  tone: 'buff' | 'debuff';
  summary: string;
}

export const ATTRIBUTE_DEFS: Record<AttributeId, AttributeDef> = {
  might: {
    id: 'might',
    name: 'Might',
    shortLabel: 'MGT',
    summary: '+2 Melee Damage & +1.5 Harvest Power per point.',
  },
  agility: {
    id: 'agility',
    name: 'Agility',
    shortLabel: 'AGI',
    summary: '+2.5% Attack & Move Speed and +1.5% Crit Chance per point.',
  },
  endurance: {
    id: 'endurance',
    name: 'Endurance',
    shortLabel: 'END',
    summary: '+12 Max Vitality, +8 Max Stamina, and +1.5 Stamina/sec per point.',
  },
  craftsmanship: {
    id: 'craftsmanship',
    name: 'Craftsmanship',
    shortLabel: 'CRF',
    summary: '+2.5 Harvest Power, +8% XP Gain, and +4% Bonus Resource chance per point.',
  },
};

export const ATTRIBUTE_ID_LIST: AttributeId[] = ['might', 'agility', 'endurance', 'craftsmanship'];

export const SKILL_DEFS: Record<SkillId, SkillDef> = {
  mining: {
    id: 'mining',
    name: 'Mining',
    summary: '+6% Pickaxe Power & +2.5% Bonus Ore chance per rank.',
  },
  forestry: {
    id: 'forestry',
    name: 'Forestry',
    summary: '+6% Axe & Foraging Power and +3% Bonus Flora chance per rank.',
  },
  combat: {
    id: 'combat',
    name: 'Combat',
    summary: '+5% Weapon Damage & +1% Critical Hit Chance per rank.',
  },
  crafting: {
    id: 'crafting',
    name: 'Crafting',
    summary: '-3% Swing Stamina Cost (up to -30%) & +4% XP per rank.',
  },
  survival: {
    id: 'survival',
    name: 'Survival',
    summary: '+4 Max Vitality & -3% Hunger Decay rate per rank.',
  },
};

export const SKILL_ID_LIST: SkillId[] = ['mining', 'forestry', 'combat', 'crafting', 'survival'];

export const PERK_DEFS: Record<PerkId, PerkDef> = {
  prospector_eye: {
    id: 'prospector_eye',
    name: "Prospector's Eye",
    minLevel: 1,
    requiredSkill: { skillId: 'mining', level: 2 },
    summary: '+20% Mining Power & +15% chance for bonus ore from veins.',
  },
  lumberjack_cadence: {
    id: 'lumberjack_cadence',
    name: 'Timber Cadence',
    minLevel: 1,
    requiredSkill: { skillId: 'forestry', level: 2 },
    summary: '+25% Timber & Flora Power and -2 Stamina per tool swing.',
  },
  iron_skin: {
    id: 'iron_skin',
    name: 'Iron Hide',
    minLevel: 2,
    summary: '+4 Flat Armor & +15 Max Vitality.',
  },
  keen_edge: {
    id: 'keen_edge',
    name: 'Keen Edge',
    minLevel: 2,
    requiredSkill: { skillId: 'combat', level: 2 },
    summary: '+10% Critical Hit Chance & +0.25x Critical Strike Damage.',
  },
  fleet_footed: {
    id: 'fleet_footed',
    name: 'Frontier Stride',
    minLevel: 2,
    summary: '+12% Movement Speed & -20% Sprint Stamina drain.',
  },
  master_smith: {
    id: 'master_smith',
    name: 'Artisan Forge',
    minLevel: 3,
    requiredSkill: { skillId: 'crafting', level: 2 },
    summary: '+15% Melee Damage & +25% XP earned from crafting.',
  },
  deep_delver: {
    id: 'deep_delver',
    name: 'Deep Delver',
    minLevel: 3,
    requiredSkill: { skillId: 'survival', level: 2 },
    summary: 'Immunity to Cavern Chill & +35% Campfire / Ration healing.',
  },
  second_wind: {
    id: 'second_wind',
    name: 'Second Wind',
    minLevel: 4,
    summary: '+4 Stamina/sec regen & defeating enemies restores +12 HP and +18 STA.',
  },
};

export const PERK_ID_LIST: PerkId[] = Object.keys(PERK_DEFS) as PerkId[];

export const STATUS_DEFS: Record<StatusEffectId, StatusDef> = {
  well_fed: {
    id: 'well_fed',
    name: 'Well Fed',
    tone: 'buff',
    summary: '+1.2 Vitality/sec passive regen & +12% Stamina regeneration.',
  },
  hearth_warmth: {
    id: 'hearth_warmth',
    name: 'Hearth Warmth',
    tone: 'buff',
    summary: '+4.5 Vitality/sec hearth aura; staves off Cavern Chill.',
  },
  hungry: {
    id: 'hungry',
    name: 'Hungry',
    tone: 'debuff',
    summary: '-20% Stamina regeneration & -8% Move Speed. Eat berries or rations.',
  },
  spore_poison: {
    id: 'spore_poison',
    name: 'Spore Toxin',
    tone: 'debuff',
    summary: 'Drains 2.5 Vitality/sec. Cure with Trail Rations or Campfire rest [E].',
  },
  cavern_chill: {
    id: 'cavern_chill',
    name: 'Cavern Chill',
    tone: 'debuff',
    summary: 'Subterranean cold slows Stamina regen by 15%. Carry torches or Ward Charm.',
  },
};

export function createInitialRpgState(): PlayerRpgState {
  return {
    level: 1,
    xp: 0,
    attributePoints: 0,
    perkPoints: 0,
    attributes: {
      might: 1,
      agility: 1,
      endurance: 1,
      craftsmanship: 1,
    },
    skills: {
      mining: { level: 1, xp: 0 },
      forestry: { level: 1, xp: 0 },
      combat: { level: 1, xp: 0 },
      crafting: { level: 1, xp: 0 },
      survival: { level: 1, xp: 0 },
    },
    unlockedPerks: [],
    hunger: 100,
    maxHunger: 100,
    statusEffects: [],
    equipment: {
      armor: null,
      charm: null,
    },
  };
}

export function xpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.max(25, Math.round(80 * Math.pow(safeLevel, 1.35)));
}

export function skillXpRequired(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.max(20, Math.round(45 * Math.pow(safeLevel, 1.3)));
}

export interface GrantXpResult {
  xpAdded: number;
  levelsGained: number;
  newLevel: number;
  attrPointsGained: number;
  perkPointsGained: number;
}

export function grantActorXp(rpg: PlayerRpgState, amount: number): GrantXpResult {
  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      xpAdded: 0,
      levelsGained: 0,
      newLevel: rpg.level,
      attrPointsGained: 0,
      perkPointsGained: 0,
    };
  }
  const xpAdded = Math.round(amount);
  if (rpg.level >= MAX_CHARACTER_LEVEL) {
    rpg.xp = 0;
    return {
      xpAdded: 0,
      levelsGained: 0,
      newLevel: rpg.level,
      attrPointsGained: 0,
      perkPointsGained: 0,
    };
  }

  rpg.xp += xpAdded;
  let levelsGained = 0;

  while (rpg.level < MAX_CHARACTER_LEVEL) {
    const needed = xpRequiredForLevel(rpg.level);
    if (needed <= 0 || rpg.xp < needed) break;
    rpg.xp -= needed;
    rpg.level += 1;
    levelsGained += 1;
    rpg.attributePoints += ATTRIBUTE_POINTS_PER_LEVEL;
    rpg.perkPoints += PERK_POINTS_PER_LEVEL;
  }

  if (rpg.level >= MAX_CHARACTER_LEVEL) {
    rpg.xp = 0;
  }

  return {
    xpAdded,
    levelsGained,
    newLevel: rpg.level,
    attrPointsGained: levelsGained * ATTRIBUTE_POINTS_PER_LEVEL,
    perkPointsGained: levelsGained * PERK_POINTS_PER_LEVEL,
  };
}

export interface GrantSkillXpResult {
  skillId: SkillId;
  xpAdded: number;
  levelsGained: number;
  newSkillLevel: number;
  actorLevelResult: GrantXpResult;
}

export function grantSkillXp(
  rpg: PlayerRpgState,
  skillId: SkillId,
  amount: number
): GrantSkillXpResult {
  const skill = rpg.skills[skillId];
  if (!skill || !Number.isFinite(amount) || amount <= 0) {
    return {
      skillId,
      xpAdded: 0,
      levelsGained: 0,
      newSkillLevel: skill?.level ?? 1,
      actorLevelResult: {
        xpAdded: 0,
        levelsGained: 0,
        newLevel: rpg.level,
        attrPointsGained: 0,
        perkPointsGained: 0,
      },
    };
  }

  const xpAdded = Math.round(amount);
  let levelsGained = 0;
  if (skill.level < MAX_SKILL_LEVEL) {
    skill.xp += xpAdded;
    while (skill.level < MAX_SKILL_LEVEL) {
      const needed = skillXpRequired(skill.level);
      if (needed <= 0 || skill.xp < needed) break;
      skill.xp -= needed;
      skill.level += 1;
      levelsGained += 1;
    }
    if (skill.level >= MAX_SKILL_LEVEL) {
      skill.xp = 0;
    }
  }

  const bonusActorXp = levelsGained * 25;
  const actorLevelResult =
    bonusActorXp > 0
      ? grantActorXp(rpg, bonusActorXp)
      : {
          xpAdded: 0,
          levelsGained: 0,
          newLevel: rpg.level,
          attrPointsGained: 0,
          perkPointsGained: 0,
        };

  return {
    skillId,
    xpAdded,
    levelsGained,
    newSkillLevel: skill.level,
    actorLevelResult,
  };
}

export function allocateAttributePoint(
  rpg: PlayerRpgState,
  attrId: AttributeId
): { ok: boolean; reason?: string } {
  if (rpg.attributePoints <= 0) {
    return { ok: false, reason: 'No attribute points available.' };
  }
  const current = rpg.attributes[attrId];
  if (current === undefined) {
    return { ok: false, reason: `Unknown attribute '${attrId}'.` };
  }
  if (current >= MAX_ATTRIBUTE_RANK) {
    return { ok: false, reason: `${ATTRIBUTE_DEFS[attrId].name} is already at max rank.` };
  }
  rpg.attributes[attrId] = current + 1;
  rpg.attributePoints -= 1;
  return { ok: true };
}

export function canUnlockPerk(
  rpg: PlayerRpgState,
  perkId: PerkId
): { allowed: boolean; reason?: string } {
  const def = PERK_DEFS[perkId];
  if (!def) return { allowed: false, reason: 'Unknown perk.' };
  if (rpg.unlockedPerks.includes(perkId)) {
    return { allowed: false, reason: 'Already unlocked.' };
  }
  if (rpg.perkPoints <= 0) {
    return { allowed: false, reason: 'No perk points available.' };
  }
  if (rpg.level < def.minLevel) {
    return { allowed: false, reason: `Requires Level ${def.minLevel}.` };
  }
  if (def.requiredSkill) {
    const skillRank = rpg.skills[def.requiredSkill.skillId]?.level ?? 1;
    if (skillRank < def.requiredSkill.level) {
      const skName = SKILL_DEFS[def.requiredSkill.skillId].name;
      return { allowed: false, reason: `Requires ${skName} Rank ${def.requiredSkill.level}.` };
    }
  }
  return { allowed: true };
}

export function unlockPerk(
  rpg: PlayerRpgState,
  perkId: PerkId
): { ok: boolean; reason?: string } {
  const check = canUnlockPerk(rpg, perkId);
  if (!check.allowed) {
    return { ok: false, reason: check.reason };
  }
  rpg.perkPoints -= 1;
  rpg.unlockedPerks.push(perkId);
  return { ok: true };
}

export interface DerivedPlayerStats {
  maxHp: number;
  maxStamina: number;
  staminaRegenPerSec: number;
  swingStaminaCost: number;
  sprintDrainMultiplier: number;
  meleeDamageBonus: number;
  combatDamageMultiplier: number;
  harvestPowerBonus: number;
  miningSkillMultiplier: number;
  forestrySkillMultiplier: number;
  oreBonusChance: number;
  woodBonusChance: number;
  attackSpeedMultiplier: number;
  moveSpeedMultiplier: number;
  armor: number;
  critChance: number;
  critMultiplier: number;
  xpMultiplier: number;
  craftXpMultiplier: number;
  hungerDecayMultiplier: number;
  healingEffectiveness: number;
}

export function computeDerivedStats(
  rpg: PlayerRpgState,
  activeHandSlot: InventorySlot | null,
  config: AppConfig
): DerivedPlayerStats {
  const mightBonus = Math.max(0, rpg.attributes.might - 1);
  const agiBonus = Math.max(0, rpg.attributes.agility - 1);
  const endBonus = Math.max(0, rpg.attributes.endurance - 1);
  const craftBonus = Math.max(0, rpg.attributes.craftsmanship - 1);

  const miningRank = Math.max(0, (rpg.skills.mining?.level ?? 1) - 1);
  const forestryRank = Math.max(0, (rpg.skills.forestry?.level ?? 1) - 1);
  const combatRank = Math.max(0, (rpg.skills.combat?.level ?? 1) - 1);
  const craftingRank = Math.max(0, (rpg.skills.crafting?.level ?? 1) - 1);
  const survivalRank = Math.max(0, (rpg.skills.survival?.level ?? 1) - 1);

  const hasPerk = (id: PerkId) => rpg.unlockedPerks.includes(id);
  const hasStatus = (id: StatusEffectId) => rpg.statusEffects.some((s) => s.id === id);

  const armorDef = rpg.equipment.armor ? ITEMS[rpg.equipment.armor.itemId] : undefined;
  const charmDef = rpg.equipment.charm ? ITEMS[rpg.equipment.charm.itemId] : undefined;
  const handDef = activeHandSlot ? ITEMS[activeHandSlot.itemId] : undefined;

  const maxHp =
    config.gameplay.playerMaxHp +
    endBonus * 12 +
    survivalRank * 4 +
    (armorDef?.maxHpBonus ?? 0) +
    (charmDef?.maxHpBonus ?? 0) +
    (hasPerk('iron_skin') ? 15 : 0);

  const maxStamina =
    config.gameplay.playerMaxStamina +
    endBonus * 8 +
    (armorDef?.maxStaminaBonus ?? 0) +
    (charmDef?.maxStaminaBonus ?? 0);

  let staminaRegenPerSec =
    config.gameplay.staminaRegenPerSec + endBonus * 1.5 + (hasPerk('second_wind') ? 4 : 0);
  if (hasStatus('well_fed')) staminaRegenPerSec *= 1.12;
  if (hasStatus('hungry')) staminaRegenPerSec *= 0.8;
  if (hasStatus('cavern_chill') && !hasPerk('deep_delver')) staminaRegenPerSec *= 0.85;

  const staminaEfficiency = Math.max(0.7, 1 - craftingRank * 0.03);
  const swingStaminaCost = Math.max(
    4,
    Math.round(
      config.gameplay.swingStaminaCost * staminaEfficiency - (hasPerk('lumberjack_cadence') ? 2 : 0)
    )
  );

  const sprintDrainMultiplier = hasPerk('fleet_footed') ? 0.8 : 1.0;

  const armor =
    (armorDef?.armorBonus ?? 0) +
    (charmDef?.armorBonus ?? 0) +
    (hasPerk('iron_skin') ? 4 : 0);

  const moveSpeedMultiplier = Math.min(
    1.85,
    1 +
      agiBonus * 0.025 +
      (armorDef?.moveSpeedBonus ?? 0) +
      (charmDef?.moveSpeedBonus ?? 0) +
      (hasPerk('fleet_footed') ? 0.12 : 0) -
      (hasStatus('hungry') ? 0.08 : 0)
  );

  const attackSpeedMultiplier = Math.min(
    2.0,
    1 +
      agiBonus * 0.025 +
      (handDef?.attackSpeedBonus ?? 0) +
      (charmDef?.attackSpeedBonus ?? 0)
  );

  const critChance = Math.min(
    0.75,
    0.05 +
      agiBonus * 0.015 +
      combatRank * 0.01 +
      (handDef?.critChanceBonus ?? 0) +
      (charmDef?.critChanceBonus ?? 0) +
      (hasPerk('keen_edge') ? 0.1 : 0)
  );

  const critMultiplier = hasPerk('keen_edge') ? 1.85 : 1.6;

  const meleeDamageBonus = mightBonus * 2;
  const combatDamageMultiplier = 1 + combatRank * 0.05 + (hasPerk('master_smith') ? 0.15 : 0);

  const harvestPowerBonus = mightBonus * 1.5 + craftBonus * 2.5;
  const miningSkillMultiplier = 1 + miningRank * 0.06 + (hasPerk('prospector_eye') ? 0.2 : 0);
  const forestrySkillMultiplier =
    1 + forestryRank * 0.06 + (hasPerk('lumberjack_cadence') ? 0.25 : 0);

  const oreBonusChance = Math.min(
    0.65,
    craftBonus * 0.04 + miningRank * 0.025 + (hasPerk('prospector_eye') ? 0.15 : 0)
  );
  const woodBonusChance = Math.min(0.65, craftBonus * 0.04 + forestryRank * 0.03);

  const xpMultiplier = 1 + craftBonus * 0.08 + craftingRank * 0.04;
  const craftXpMultiplier = hasPerk('master_smith') ? 1.25 : 1.0;

  const hungerDecayMultiplier = Math.max(0.55, 1 - survivalRank * 0.03);
  const healingEffectiveness = hasPerk('deep_delver') ? 1.35 : 1.0;

  return {
    maxHp: Math.round(maxHp),
    maxStamina: Math.round(maxStamina),
    staminaRegenPerSec,
    swingStaminaCost,
    sprintDrainMultiplier,
    meleeDamageBonus,
    combatDamageMultiplier,
    harvestPowerBonus,
    miningSkillMultiplier,
    forestrySkillMultiplier,
    oreBonusChance,
    woodBonusChance,
    attackSpeedMultiplier,
    moveSpeedMultiplier,
    armor,
    critChance,
    critMultiplier,
    xpMultiplier,
    craftXpMultiplier,
    hungerDecayMultiplier,
    healingEffectiveness,
  };
}

export function calculatePlayerAttackDamage(
  baseWeaponDamage: number,
  derived: DerivedPlayerStats,
  enemyDefense: number,
  rngRoll: number
): { damage: number; isCrit: boolean } {
  const isCrit = rngRoll < derived.critChance;
  const scaled = (baseWeaponDamage + derived.meleeDamageBonus) * derived.combatDamageMultiplier;
  const raw = isCrit ? scaled * derived.critMultiplier : scaled;
  const damage = Math.max(1, Math.round(raw - Math.max(0, enemyDefense)));
  return { damage, isCrit };
}

export function calculateIncomingPlayerDamage(
  rawEnemyDamage: number,
  derived: DerivedPlayerStats
): { damage: number; absorbed: number } {
  const raw = Math.max(1, Math.round(rawEnemyDamage));
  const armor = Math.max(0, Math.round(derived.armor));
  const damage = Math.max(1, raw - armor);
  return {
    damage,
    absorbed: Math.max(0, raw - damage),
  };
}

export function hasStatusEffect(rpg: PlayerRpgState, id: StatusEffectId): boolean {
  return rpg.statusEffects.some((s) => s.id === id);
}

export function applyOrRefreshStatus(
  rpg: PlayerRpgState,
  id: StatusEffectId,
  remainingSec: number,
  source?: string
): boolean {
  const existing = rpg.statusEffects.find((s) => s.id === id);
  if (existing) {
    if (remainingSec < 0 || existing.remainingSec < 0) {
      existing.remainingSec = remainingSec;
    } else {
      existing.remainingSec = Math.max(existing.remainingSec, remainingSec);
    }
    if (source) existing.source = source;
    return false;
  }
  rpg.statusEffects.push({ id, remainingSec, source });
  return true;
}

export function removeStatusEffect(rpg: PlayerRpgState, id: StatusEffectId): boolean {
  const idx = rpg.statusEffects.findIndex((s) => s.id === id);
  if (idx < 0) return false;
  rpg.statusEffects.splice(idx, 1);
  return true;
}

export interface SurvivalTickContext {
  sprinting: boolean;
  nearHearth: boolean;
  nearLightOrWarmth: boolean;
  isUnderground: boolean;
  hasChillImmunity: boolean;
  dt: number;
}

export interface SurvivalTickResult {
  hpDelta: number;
  poisonDamageApplied: number;
  starvationDamageApplied: number;
  diedFromStatus: boolean;
  expiredStatuses: StatusEffectId[];
}

export function tickSurvivalAndStatuses(
  player: PlayerRuntimeState,
  derived: DerivedPlayerStats,
  ctx: SurvivalTickContext
): SurvivalTickResult {
  const rpg = player.rpg;
  const expiredStatuses: StatusEffectId[] = [];

  // 1. Hunger decay (slow, readable survival pressure)
  const baseDecay = ctx.sprinting ? 0.36 : 0.19;
  rpg.hunger = Math.max(0, rpg.hunger - baseDecay * derived.hungerDecayMultiplier * ctx.dt);

  // Sync hunger-driven statuses
  if (rpg.hunger < 25) {
    removeStatusEffect(rpg, 'well_fed');
    applyOrRefreshStatus(rpg, 'hungry', -1, 'Low Hunger');
  } else {
    removeStatusEffect(rpg, 'hungry');
  }

  // 2. Environmental hearth & cavern chill aura statuses
  if (ctx.nearHearth) {
    applyOrRefreshStatus(rpg, 'hearth_warmth', -1, 'Campfire / Waystone');
  } else {
    removeStatusEffect(rpg, 'hearth_warmth');
  }

  const charmWard = rpg.equipment.charm?.itemId === 'lumen_charm';
  if (ctx.isUnderground && !ctx.nearLightOrWarmth && !ctx.hasChillImmunity && !charmWard) {
    applyOrRefreshStatus(rpg, 'cavern_chill', -1, 'Cold Caverns');
  } else {
    removeStatusEffect(rpg, 'cavern_chill');
  }

  // 3. Timed statuses decay & HP effects
  let hpDelta = 0;
  let poisonDamageApplied = 0;
  let starvationDamageApplied = 0;

  for (let i = rpg.statusEffects.length - 1; i >= 0; i--) {
    const st = rpg.statusEffects[i];
    if (st.id === 'well_fed') {
      hpDelta += 1.2 * ctx.dt;
    } else if (st.id === 'hearth_warmth') {
      hpDelta += 4.5 * derived.healingEffectiveness * ctx.dt;
    } else if (st.id === 'spore_poison') {
      const dmg = 2.5 * ctx.dt;
      hpDelta -= dmg;
      poisonDamageApplied += dmg;
    }

    if (st.remainingSec > 0) {
      // Campfire warmth speeds toxin recovery 2x
      const tickRate = st.id === 'spore_poison' && ctx.nearHearth ? 2.0 : 1.0;
      st.remainingSec -= ctx.dt * tickRate;
      if (st.remainingSec <= 0) {
        expiredStatuses.push(st.id);
        rpg.statusEffects.splice(i, 1);
      }
    }
  }

  if (rpg.hunger <= 0) {
    const starve = 0.85 * ctx.dt;
    hpDelta -= starve;
    starvationDamageApplied += starve;
  }

  if (hpDelta !== 0) {
    player.hp = Math.max(0, Math.min(player.maxHp, player.hp + hpDelta));
  }

  return {
    hpDelta,
    poisonDamageApplied,
    starvationDamageApplied,
    diedFromStatus: player.hp <= 0,
    expiredStatuses,
  };
}

export interface EquipGearResult {
  ok: boolean;
  slotType?: 'armor' | 'charm';
  equippedItemId?: ItemId;
  swappedOutItemId?: ItemId;
  reason?: string;
}

/**
 * Atomically equips an armor or charm item from `inventory[slotIndex]` into
 * `rpg.equipment[slotType]`, swapping any currently equipped piece back into `inventory[slotIndex]`.
 */
export function equipGearFromInventory(
  inventory: Array<InventorySlot | null>,
  rpg: PlayerRpgState,
  slotIndex: number
): EquipGearResult {
  if (slotIndex < 0 || slotIndex >= inventory.length) {
    return { ok: false, reason: 'Invalid satchel slot.' };
  }
  const src = inventory[slotIndex];
  if (!src) {
    return { ok: false, reason: 'Slot is empty.' };
  }
  const def = ITEMS[src.itemId];
  if (!def || !def.equipSlot) {
    return { ok: false, reason: `${def?.name ?? 'Item'} cannot be worn in an equipment slot.` };
  }

  const slotType = def.equipSlot;
  const prevEquipped = rpg.equipment[slotType];

  if (src.count > 1) {
    // Only take 1 unit if stacked; if swapping, need an empty slot
    if (prevEquipped) {
      const emptyIdx = inventory.findIndex((s) => s === null);
      if (emptyIdx < 0) {
        return { ok: false, reason: 'Satchel is full to swap equipped gear.' };
      }
      inventory[emptyIdx] = prevEquipped;
    }
    src.count -= 1;
    rpg.equipment[slotType] = { itemId: src.itemId, count: 1 };
  } else {
    inventory[slotIndex] = prevEquipped ? { ...prevEquipped } : null;
    rpg.equipment[slotType] = { itemId: src.itemId, count: 1 };
  }

  return {
    ok: true,
    slotType,
    equippedItemId: src.itemId,
    swappedOutItemId: prevEquipped?.itemId,
  };
}

/**
 * Unequips an armor or charm back into the first available inventory slot.
 * Refuses cleanly if the satchel is full so items are never destroyed.
 */
export function unequipGearToInventory(
  inventory: Array<InventorySlot | null>,
  rpg: PlayerRpgState,
  slotType: 'armor' | 'charm'
): { ok: boolean; unequippedItemId?: ItemId; reason?: string } {
  const current = rpg.equipment[slotType];
  if (!current) {
    return { ok: false, reason: `No ${slotType} equipped.` };
  }
  const emptyIdx = inventory.findIndex((s) => s === null);
  if (emptyIdx < 0) {
    return { ok: false, reason: 'Satchel is full. Free a slot before unequipping.' };
  }
  inventory[emptyIdx] = { ...current };
  rpg.equipment[slotType] = null;
  return { ok: true, unequippedItemId: current.itemId };
}
