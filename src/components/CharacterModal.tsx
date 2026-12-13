import { Check, Lock, Plus, Shield, Sparkles, User } from 'lucide-react';
import { ITEMS } from '../data/definitions';
import type { AttributeId, PerkId } from '../data/types';
import type { HudSnapshot } from '../engine/gameSession';
import {
  ATTRIBUTE_DEFS,
  ATTRIBUTE_ID_LIST,
  canUnlockPerk,
  MAX_ATTRIBUTE_RANK,
  MAX_CHARACTER_LEVEL,
  MAX_SKILL_LEVEL,
  PERK_DEFS,
  PERK_ID_LIST,
  SKILL_DEFS,
  SKILL_ID_LIST,
  skillXpRequired,
  STATUS_DEFS,
} from '../engine/rpg';
import {
  ActionButton,
  AssetSlot,
  MeterBar,
  Panel,
  PanelHeader,
  UiDivider,
} from './ui/GamePrimitives';

interface CharacterModalProps {
  hud: HudSnapshot;
  onSpendAttribute: (attrId: AttributeId) => void;
  onSpendPerk: (perkId: PerkId) => void;
  onEquipGearSlot: (slotIndex: number) => void;
  onUnequipGear: (slotType: 'armor' | 'charm') => void;
  onClose: () => void;
}

export function CharacterModal({
  hud,
  onSpendAttribute,
  onSpendPerk,
  onEquipGearSlot,
  onUnequipGear,
  onClose,
}: CharacterModalProps) {
  const { rpg } = hud;
  const activeHandSlot = hud.inventory[hud.activeHotbarIndex] ?? null;
  const activeHandItem = activeHandSlot ? ITEMS[activeHandSlot.itemId] : null;
  const armorItem = rpg.equipment.armor ? ITEMS[rpg.equipment.armor.itemId] : null;
  const charmItem = rpg.equipment.charm ? ITEMS[rpg.equipment.charm.itemId] : null;

  const wearableBagSlots = hud.inventory
    .map((slot, index) => ({ slot, index, item: slot ? ITEMS[slot.itemId] : null }))
    .filter((entry) => entry.slot && entry.item?.equipSlot);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6"
      style={{ backgroundColor: 'rgba(8, 11, 10, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Character Progression and Equipment"
    >
      <Panel
        variant="modal"
        className="w-full max-w-[980px] max-h-[88vh] flex flex-col overflow-hidden"
        data-testid="character-modal"
      >
        <PanelHeader
          icon={<User className="w-4 h-4 text-[#e0a84c]" />}
          title={`Explorer Sheet · Level ${rpg.level}`}
          displayTitle
          subtitle={`${rpg.attributePoints} Attr pts · ${rpg.perkPoints} Perk pts · Day ${hud.dayCount}`}
          onClose={onClose}
          closeLabel="Close Character Sheet"
        />

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
          {/* Left Column: Level, Attributes, Equipment & Derived Stats */}
          <div className="md:col-span-6 border-r border-[#c9b78f]/15 p-4 flex flex-col gap-3.5 overflow-y-auto">
            {/* Level & XP Bar */}
            <Panel variant="inset" className="p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-base font-bold text-[#fae7b5]">
                    Level {rpg.level}
                  </span>
                  <span className="text-xs text-[#a5a092]">
                    {rpg.level >= MAX_CHARACTER_LEVEL ? 'Max Frontier Rank' : 'Frontier Pioneer'}
                  </span>
                </div>
                <span className="font-mono-num text-xs text-[#e6c37a]">
                  {rpg.level >= MAX_CHARACTER_LEVEL ? 'MAX' : `${rpg.xp} / ${hud.xpToNext} XP`}
                </span>
              </div>
              <MeterBar
                value={rpg.level >= MAX_CHARACTER_LEVEL ? 1 : rpg.xp}
                max={rpg.level >= MAX_CHARACTER_LEVEL ? 1 : hud.xpToNext}
                tone="amber"
                heightClass="h-2.5"
                ariaLabel="Character Experience"
              />
              <div className="flex items-center justify-between text-[11px] text-[#c2bcad] pt-0.5">
                <span>
                  Unspent Attribute Points:{' '}
                  <strong className="font-mono-num text-[#f5d08a]" data-testid="attr-points-count">
                    {rpg.attributePoints}
                  </strong>
                </span>
                <span>
                  Unspent Perk Points:{' '}
                  <strong className="font-mono-num text-[#9bd18a]" data-testid="perk-points-count">
                    {rpg.perkPoints}
                  </strong>
                </span>
              </div>
            </Panel>

            {/* Primary Attributes */}
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9d2c1]">
                Core Attributes
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {ATTRIBUTE_ID_LIST.map((attrId) => {
                  const def = ATTRIBUTE_DEFS[attrId];
                  const val = rpg.attributes[attrId];
                  const canSpend = rpg.attributePoints > 0 && val < MAX_ATTRIBUTE_RANK;
                  return (
                    <Panel
                      key={attrId}
                      variant="inset"
                      className="px-3 py-2 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <span className="font-semibold text-sm text-[#f2ecdd]">{def.name}</span>
                          <span className="font-mono-num text-[11px] text-[#e6c37a]">
                            Rank {val}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#a8a396] leading-snug">{def.summary}</p>
                      </div>
                      <ActionButton
                        variant={canSpend ? 'primary' : 'secondary'}
                        size="sm"
                        disabled={!canSpend}
                        data-testid={`spend-attr-${attrId}`}
                        onClick={() => onSpendAttribute(attrId)}
                        aria-label={`Increase ${def.name}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </ActionButton>
                    </Panel>
                  );
                })}
              </div>
            </div>

            <UiDivider />

            {/* Equipped Gear & Quick Equip */}
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9d2c1]">
                Equipped Gear &amp; Protection
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <Panel variant="inset" className="p-2.5 flex flex-col items-center text-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-[#9c988c]">
                    Active Hand
                  </span>
                  <AssetSlot
                    kind="item"
                    id={activeHandItem?.id ?? null}
                    size="md"
                    tier={activeHandItem?.toolTier}
                    emptyLabel="Bare"
                  />
                  <span className="text-[11px] font-medium text-[#efe8d8] truncate max-w-full">
                    {activeHandItem ? activeHandItem.name : 'Empty Hand'}
                  </span>
                </Panel>

                <Panel variant="inset" className="p-2.5 flex flex-col items-center text-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-[#9c988c]">
                    Armor Slot
                  </span>
                  <AssetSlot
                    kind="item"
                    id={armorItem?.id ?? null}
                    size="md"
                    tier={armorItem?.toolTier}
                    emptyLabel="None"
                    dataTestId="equipped-armor-slot"
                  />
                  <span className="text-[11px] font-medium text-[#efe8d8] truncate max-w-full">
                    {armorItem ? armorItem.name : 'Unarmored'}
                  </span>
                  {armorItem && (
                    <button
                      type="button"
                      onClick={() => onUnequipGear('armor')}
                      className="text-[10px] text-[#e6c37a] hover:underline cursor-pointer"
                    >
                      Unequip
                    </button>
                  )}
                </Panel>

                <Panel variant="inset" className="p-2.5 flex flex-col items-center text-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-[#9c988c]">
                    Charm Slot
                  </span>
                  <AssetSlot
                    kind="item"
                    id={charmItem?.id ?? null}
                    size="md"
                    tier={charmItem?.toolTier}
                    emptyLabel="None"
                    dataTestId="equipped-charm-slot"
                  />
                  <span className="text-[11px] font-medium text-[#efe8d8] truncate max-w-full">
                    {charmItem ? charmItem.name : 'No Charm'}
                  </span>
                  {charmItem && (
                    <button
                      type="button"
                      onClick={() => onUnequipGear('charm')}
                      className="text-[10px] text-[#e6c37a] hover:underline cursor-pointer"
                    >
                      Unequip
                    </button>
                  )}
                </Panel>
              </div>

              {wearableBagSlots.length > 0 && (
                <Panel variant="inset" className="p-2.5 flex flex-col gap-1.5">
                  <span className="text-[11px] text-[#b5b0a2]">Wearable Gear in Satchel:</span>
                  <div className="flex flex-wrap gap-2">
                    {wearableBagSlots.map(({ item, index }) => (
                      <ActionButton
                        key={`${item!.id}-${index}`}
                        variant="secondary"
                        size="sm"
                        data-testid={`equip-gear-slot-${index}`}
                        onClick={() => onEquipGearSlot(index)}
                      >
                        <Shield className="w-3.5 h-3.5 text-[#e0a84c]" />
                        <span>Equip {item!.name}</span>
                      </ActionButton>
                    ))}
                  </div>
                </Panel>
              )}
            </div>

            {/* Derived Stats & Active Conditions */}
            <Panel variant="inset" className="p-3 grid grid-cols-3 gap-2 text-xs">
              <div>
                <div className="text-[10px] text-[#9c988c]">Armor</div>
                <div className="font-mono-num font-semibold text-[#f5eedc]">{hud.armor} DEF</div>
              </div>
              <div>
                <div className="text-[10px] text-[#9c988c]">Attack DMG</div>
                <div className="font-mono-num font-semibold text-[#f5eedc]">
                  {hud.meleeDamage}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#9c988c]">Crit Chance</div>
                <div className="font-mono-num font-semibold text-[#fde68a]">
                  {Math.round(hud.critChance * 100)}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#9c988c]">Attack Spd</div>
                <div className="font-mono-num font-semibold text-[#f5eedc]">
                  {Math.round(hud.attackSpeedMultiplier * 100)}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#9c988c]">Move Spd</div>
                <div className="font-mono-num font-semibold text-[#f5eedc]">
                  {Math.round(hud.moveSpeedMultiplier * 100)}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#9c988c]">Satiety</div>
                <div className="font-mono-num font-semibold text-[#f5eedc]">
                  {Math.round(rpg.hunger)} / {rpg.maxHunger}
                </div>
              </div>
            </Panel>
          </div>

          {/* Right Column: Skills, Perks & Active Status Conditions */}
          <div className="md:col-span-6 p-4 flex flex-col gap-3.5 overflow-y-auto">
            {/* Active Statuses */}
            {rpg.statusEffects.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9d2c1]">
                  Active Conditions
                </h3>
                <div className="flex flex-col gap-1.5">
                  {rpg.statusEffects.map((st) => {
                    const def = STATUS_DEFS[st.id];
                    return (
                      <Panel
                        key={st.id}
                        variant="inset"
                        className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                          def.tone === 'buff' ? 'border-[#5da863]/45' : 'border-[#ef4444]/45'
                        }`}
                      >
                        <div className="min-w-0">
                          <span
                            className={`font-semibold ${
                              def.tone === 'buff' ? 'text-[#bbf7d0]' : 'text-[#fecaca]'
                            }`}
                          >
                            {def.name}
                          </span>
                          <span className="text-[#a8a396] ml-2">{def.summary}</span>
                        </div>
                        <span className="font-mono-num text-[11px] text-[#d6d1c3] shrink-0">
                          {st.remainingSec < 0 ? 'Aura' : `${Math.ceil(st.remainingSec)}s`}
                        </span>
                      </Panel>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5 Gathering & Survival Skills */}
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9d2c1]">
                Frontier Skills
              </h3>
              <div className="flex flex-col gap-2">
                {SKILL_ID_LIST.map((skillId) => {
                  const def = SKILL_DEFS[skillId];
                  const prog = rpg.skills[skillId];
                  const nextXp = skillXpRequired(prog.level);
                  const maxed = prog.level >= MAX_SKILL_LEVEL;
                  return (
                    <Panel key={skillId} variant="inset" className="px-3 py-2 flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="font-semibold text-sm text-[#f2ecdd]">{def.name}</span>
                          <span className="font-mono-num text-xs text-[#e6c37a]">
                            Rank {prog.level}
                          </span>
                        </div>
                        <span className="font-mono-num text-[11px] text-[#b5b0a2]">
                          {maxed ? 'MASTER' : `${prog.xp} / ${nextXp} XP`}
                        </span>
                      </div>
                      <MeterBar
                        value={maxed ? 1 : prog.xp}
                        max={maxed ? 1 : nextXp}
                        tone="amber"
                        heightClass="h-1.5"
                        ariaLabel={`${def.name} XP`}
                      />
                      <p className="text-[11px] text-[#a5a092]">{def.summary}</p>
                    </Panel>
                  );
                })}
              </div>
            </div>

            <UiDivider />

            {/* Frontier Perks */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9d2c1]">
                  Specializations &amp; Perks
                </h3>
                <span className="font-mono-num text-[11px] text-[#9bd18a]">
                  {rpg.unlockedPerks.length} / {PERK_ID_LIST.length} Unlocked
                </span>
              </div>
              <div className="flex flex-col gap-2">
                {PERK_ID_LIST.map((perkId) => {
                  const def = PERK_DEFS[perkId];
                  const unlocked = rpg.unlockedPerks.includes(perkId);
                  const check = canUnlockPerk(rpg, perkId);
                  return (
                    <Panel
                      key={perkId}
                      variant="inset"
                      className={`px-3 py-2 flex items-center justify-between gap-3 ${
                        unlocked ? 'border-[#5da863]/50' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-[#f2ecdd]">{def.name}</span>
                          <span className="font-mono-num text-[10px] text-[#b5b0a2]">
                            Lv.{def.minLevel}
                            {def.requiredSkill
                              ? ` · ${SKILL_DEFS[def.requiredSkill.skillId].name} ${def.requiredSkill.level}`
                              : ''}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#a8a396] mt-0.5">{def.summary}</p>
                      </div>

                      {unlocked ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold text-[#bbf7d0] bg-[#1b2e21] border border-[#5da863]/45 shrink-0">
                          <Check className="w-3.5 h-3.5" />
                          Active
                        </span>
                      ) : check.allowed ? (
                        <ActionButton
                          variant="primary"
                          size="sm"
                          data-testid={`unlock-perk-${perkId}`}
                          onClick={() => onSpendPerk(perkId)}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Unlock</span>
                        </ActionButton>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] text-[#8d887d] shrink-0"
                          title={check.reason}
                        >
                          <Lock className="w-3 h-3" />
                          {check.reason}
                        </span>
                      )}
                    </Panel>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}
