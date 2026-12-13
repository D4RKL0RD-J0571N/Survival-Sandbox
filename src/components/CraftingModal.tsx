import { ArrowLeftRight, Check, Hammer, Hand, Shield, Sparkles, X } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import { ITEMS, RECIPES } from '../data/definitions';
import type { ItemDef } from '../data/types';
import type { HudSnapshot } from '../engine/gameSession';
import { canCraftRecipe, countItemInInventory, HOTBAR_SIZE } from '../engine/simulation';
import {
  ActionButton,
  AssetInlineChip,
  AssetSlot,
  Panel,
  PanelHeader,
  SegmentedTabs,
  UiDivider,
  UiIcon,
} from './ui/GamePrimitives';

interface CraftingModalProps {
  hud: HudSnapshot;
  onCraft: (recipeId: string) => void;
  onSwapSlots: (fromIndex: number, toIndex: number) => void;
  onEquipSlot: (slotIndex: number) => number;
  onEquipGearSlot: (slotIndex: number) => void;
  onConsumeSlot: (slotIndex: number) => boolean;
  onClose: () => void;
}

const CATEGORY_TABS = [
  { id: 'all', label: 'All' },
  { id: 'tools', label: 'Tools' },
  { id: 'gear', label: 'Gear' },
  { id: 'structures', label: 'Structures' },
  { id: 'survival', label: 'Survival' },
] as const;

function formatItemStats(item: ItemDef): string {
  if (item.category === 'consumable') {
    const parts: string[] = [];
    if (item.healHp) parts.push(`+${item.healHp} Vitality`);
    if (item.healStamina) parts.push(`+${item.healStamina} Stamina`);
    if (item.hungerRestore) parts.push(`+${item.hungerRestore} Hunger`);
    if (item.cureStatuses?.length) parts.push('Cures Toxin');
    return parts.join(' · ') || 'Consumable';
  }
  if (item.category === 'armor' || item.category === 'charm') {
    const parts: string[] = [item.equipSlot === 'charm' ? 'Charm Slot' : 'Armor Slot'];
    if (item.armorBonus) parts.push(`+${item.armorBonus} Armor`);
    if (item.maxHpBonus) parts.push(`+${item.maxHpBonus} HP`);
    if (item.maxStaminaBonus) parts.push(`+${item.maxStaminaBonus} STA`);
    if (item.critChanceBonus) parts.push(`+${Math.round(item.critChanceBonus * 100)}% Crit`);
    if (item.moveSpeedBonus) parts.push(`+${Math.round(item.moveSpeedBonus * 100)}% Move`);
    return parts.join(' · ');
  }
  if (item.category === 'pickaxe' || item.category === 'axe' || item.category === 'weapon') {
    const parts: string[] = [];
    if (item.toolTier) parts.push(`Tier ${item.toolTier}`);
    if (item.harvestPower) parts.push(`${item.harvestPower} Harvest`);
    if (item.combatDamage) parts.push(`${item.combatDamage} DMG`);
    if (item.critChanceBonus) parts.push(`+${Math.round(item.critChanceBonus * 100)}% Crit`);
    if (item.attackSpeedBonus) parts.push(`+${Math.round(item.attackSpeedBonus * 100)}% Spd`);
    return parts.join(' · ');
  }
  if (item.category === 'placeable') return 'Placeable Structure';
  return 'Crafting Material';
}

export function CraftingModal({
  hud,
  onCraft,
  onSwapSlots,
  onEquipSlot,
  onEquipGearSlot,
  onConsumeSlot,
  onClose,
}: CraftingModalProps) {
  const [category, setCategory] = useState<'all' | 'tools' | 'gear' | 'structures' | 'survival'>('all');
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(hud.activeHotbarIndex);
  const [swapSourceIdx, setSwapSourceIdx] = useState<number | null>(null);
  const [dragSourceIdx, setDragSourceIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const filteredRecipes = RECIPES.filter((r) => category === 'all' || r.category === category);

  const selectedSlot = hud.inventory[selectedSlotIdx] ?? null;
  const selectedItem = selectedSlot ? ITEMS[selectedSlot.itemId] : null;
  const isSelectedEquipped = selectedSlotIdx === hud.activeHotbarIndex;
  const isSelectedHotbar = selectedSlotIdx < HOTBAR_SIZE;
  const isSelectedConsumable = selectedItem?.category === 'consumable';
  const isSelectedWearable = Boolean(selectedItem?.equipSlot);
  const swapSourceSlot = swapSourceIdx !== null ? hud.inventory[swapSourceIdx] : null;
  const swapSourceItem = swapSourceSlot ? ITEMS[swapSourceSlot.itemId] : null;
  const needsRestore =
    hud.hp < hud.maxHp || hud.stamina < hud.maxStamina || hud.rpg.hunger < hud.rpg.maxHunger;

  const handleSlotClick = (idx: number) => {
    if (swapSourceIdx !== null) {
      if (swapSourceIdx === idx) {
        setSwapSourceIdx(null);
        return;
      }
      onSwapSlots(swapSourceIdx, idx);
      setSelectedSlotIdx(idx);
      setSwapSourceIdx(null);
      return;
    }
    setSelectedSlotIdx(idx);
  };

  const handleSlotDoubleClick = (idx: number) => {
    setSwapSourceIdx(null);
    const slot = hud.inventory[idx];
    if (!slot) return;
    const item = ITEMS[slot.itemId];
    if (item.category === 'consumable') {
      onConsumeSlot(idx);
      return;
    }
    const equippedIdx = onEquipSlot(idx);
    setSelectedSlotIdx(equippedIdx);
  };

  const handleSlotContextMenu = (idx: number) => {
    setSwapSourceIdx(null);
    const slot = hud.inventory[idx];
    if (!slot) return;
    const item = ITEMS[slot.itemId];
    if (item.category === 'consumable') {
      onConsumeSlot(idx);
      setSelectedSlotIdx(idx);
    } else {
      const equippedIdx = onEquipSlot(idx);
      setSelectedSlotIdx(equippedIdx);
    }
  };

  const handleDragStart = (idx: number, e: DragEvent<HTMLButtonElement>) => {
    if (!hud.inventory[idx]) {
      e.preventDefault();
      return;
    }
    setSwapSourceIdx(null);
    setDragSourceIdx(idx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
  };

  const handleDragOver = (idx: number, e: DragEvent<HTMLButtonElement>) => {
    if (dragSourceIdx === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIdx !== idx) setDragOverIdx(idx);
  };

  const handleDrop = (idx: number, e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const raw = dragSourceIdx ?? Number(e.dataTransfer.getData('text/plain'));
    if (!Number.isNaN(raw) && raw >= 0 && raw !== idx) {
      onSwapSlots(raw, idx);
      setSelectedSlotIdx(idx);
    }
    setDragSourceIdx(null);
    setDragOverIdx(null);
  };

  const handleDragEnd = () => {
    setDragSourceIdx(null);
    setDragOverIdx(null);
  };

  const renderSlotGrid = (startIdx: number, endIdx: number) => (
    <div className="grid grid-cols-4 gap-2">
      {hud.inventory.slice(startIdx, endIdx).map((slot, offset) => {
        const idx = startIdx + offset;
        const item = slot ? ITEMS[slot.itemId] : null;
        const isHotbar = idx < HOTBAR_SIZE;
        const active = idx === hud.activeHotbarIndex;
        const isSelected = idx === selectedSlotIdx || idx === swapSourceIdx;
        const isDropTarget = dragOverIdx === idx && dragSourceIdx !== idx;
        return (
          <AssetSlot
            key={idx}
            kind="item"
            id={item?.id ?? null}
            size="md"
            active={active}
            selected={isSelected}
            dropTarget={isDropTarget}
            hotkey={isHotbar ? idx + 1 : undefined}
            tier={item?.toolTier}
            count={slot?.count}
            label={item ? item.name.split(' ')[0] : undefined}
            emptyLabel="Empty"
            draggable={Boolean(slot)}
            dataTestId={`satchel-slot-${idx}`}
            className={`h-16 w-full ${dragSourceIdx === idx ? 'opacity-55' : ''}`}
            title={
              item
                ? `${item.name} · Drag to swap · Double-click to ${item.category === 'consumable' ? 'consume' : 'equip'}`
                : `Empty ${isHotbar ? `Hotbar Slot ${idx + 1}` : `Satchel Slot ${idx + 1}`}`
            }
            ariaLabel={
              item
                ? `Satchel slot ${idx + 1}: ${item.name} (${slot?.count})${active ? ', equipped' : ''}`
                : `Satchel slot ${idx + 1}: Empty`
            }
            onClick={() => handleSlotClick(idx)}
            onDoubleClick={() => handleSlotDoubleClick(idx)}
            onContextMenu={(e) => {
              e.preventDefault();
              handleSlotContextMenu(idx);
            }}
            onDragStart={(e) => handleDragStart(idx, e)}
            onDragOver={(e) => handleDragOver(idx, e)}
            onDragLeave={() => {
              if (dragOverIdx === idx) setDragOverIdx(null);
            }}
            onDrop={(e) => handleDrop(idx, e)}
            onDragEnd={handleDragEnd}
          />
        );
      })}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6"
      style={{ backgroundColor: 'rgba(8, 11, 10, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Crafting and Inventory"
    >
      <Panel variant="modal" className="w-full max-w-[960px] max-h-[86vh] flex flex-col overflow-hidden">
        <PanelHeader
          icon={<UiIcon id="ui_icon_craft" fallback={Hammer} className="w-4 h-4 text-[#e0a84c]" />}
          title="Field Crafting & Satchel"
          displayTitle
          subtitle={`${hud.nearWorkbench ? 'Workbench Connected' : 'Hand Crafting'} · ${hud.stats.resourcesGathered} gathered`}
          onClose={onClose}
          closeLabel="Close Crafting"
        />

        {/* Body Split */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
          {/* Left: Recipes List */}
          <div className="md:col-span-7 border-r border-[#c9b78f]/15 flex flex-col min-h-0">
            <div className="px-4 py-2.5 border-b border-[#c9b78f]/14 bg-[#151b18] shrink-0">
              <SegmentedTabs
                options={CATEGORY_TABS}
                value={category}
                onChange={setCategory}
                ariaLabel="Crafting categories"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2.5">
              {filteredRecipes.map((recipe) => {
                const out = ITEMS[recipe.outputItemId];
                const craftable = canCraftRecipe(hud.inventory, recipe, hud.nearWorkbench);
                const needsWb = Boolean(recipe.requiresWorkbench);
                const wbBlocked = needsWb && !hud.nearWorkbench;
                return (
                  <Panel
                    key={recipe.id}
                    variant="inset"
                    className="p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <AssetSlot
                        kind="item"
                        id={out.id}
                        size="md"
                        tier={out.toolTier}
                        count={recipe.outputCount > 1 ? recipe.outputCount : undefined}
                      />
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-[#f2ecdd] truncate">
                            {out.name}
                          </span>
                          {out.toolTier && (
                            <span className="font-mono-num text-[11px] text-[#e6c37a] shrink-0">
                              Tier {out.toolTier}
                            </span>
                          )}
                          {needsWb && (
                            <span
                              className={`font-mono-num text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${
                                wbBlocked
                                  ? 'bg-[#2a1f14] border-[#e0a84c]/55 text-[#fbbf24]'
                                  : 'bg-[#19281d] border-[#5da863]/45 text-[#bbf7d0]'
                              }`}
                            >
                              {wbBlocked ? 'Needs Workbench' : 'Workbench'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#a8a396] mt-0.5">{recipe.description}</p>
                        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 mt-2">
                          {recipe.ingredients.map((ing) => {
                            const have = countItemInInventory(hud.inventory, ing.itemId);
                            const ok = have >= ing.count;
                            return (
                              <AssetInlineChip
                                key={ing.itemId}
                                kind="item"
                                id={ing.itemId}
                                label={ITEMS[ing.itemId].name}
                                meta={`${have}/${ing.count}`}
                                tone={ok ? 'ok' : 'missing'}
                              />
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <ActionButton
                      variant="primary"
                      disabled={!craftable}
                      onClick={() => onCraft(recipe.id)}
                    >
                      Craft
                    </ActionButton>
                  </Panel>
                );
              })}
            </div>
          </div>

          {/* Right: 16-Slot Satchel Grid + Selected Slot Inspector */}
          <div className="md:col-span-5 p-4 flex flex-col gap-3 overflow-y-auto">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#efe8d8]">Explorer Satchel (16 Slots)</h3>
                <p className="text-[11px] text-[#9c988c] mt-0.5">
                  Drag any slot to swap · Double-click or use actions below
                </p>
              </div>
              <div className="font-mono-num text-[11px] text-[#c2bcad] shrink-0">
                HP {hud.hp}/{hud.maxHp} · STA {hud.stamina}/{hud.maxStamina}
              </div>
            </div>

            {swapSourceIdx !== null && (
              <div className="px-3 py-2 rounded bg-[#272216] border border-[#e0a84c]/60 text-xs text-[#fae7b5] flex items-center justify-between gap-2">
                <span className="truncate">
                  Click any slot to swap with{' '}
                  <strong>{swapSourceItem ? swapSourceItem.name : `Slot ${swapSourceIdx + 1}`}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSwapSourceIdx(null)}
                  className="text-[#d6ceb9] hover:text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
                  aria-label="Cancel slot swap"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#b5af9e]">
                <span>Quick-Access Hotbar (1–8)</span>
                <span className="font-mono-num text-[#e6c37a]">Active: Slot {hud.activeHotbarIndex + 1}</span>
              </div>
              {renderSlotGrid(0, HOTBAR_SIZE)}
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-[11px] uppercase tracking-wider text-[#9c988c]">
                Reserve Satchel (9–16)
              </div>
              {renderSlotGrid(HOTBAR_SIZE, hud.inventory.length)}
            </div>

            {/* Selected Slot Inspector & Direct Actions */}
            <Panel variant="inset" className="p-3 flex flex-col gap-2.5" data-testid="satchel-inspector">
              {selectedItem && selectedSlot ? (
                <>
                  <div className="flex items-start gap-2.5">
                    <AssetSlot
                      kind="item"
                      id={selectedItem.id}
                      size="md"
                      active={isSelectedEquipped}
                      tier={selectedItem.toolTier}
                      count={selectedSlot.count}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[#f5eedc] truncate">
                          {selectedItem.name}
                        </span>
                        <span className="font-mono-num text-[11px] text-[#9c988c] shrink-0">
                          {isSelectedHotbar ? `Hotbar ${selectedSlotIdx + 1}` : `Satchel ${selectedSlotIdx + 1}`}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#e6c37a] mt-0.5">
                        {formatItemStats(selectedItem)}
                      </div>
                      <p className="text-xs text-[#aba699] mt-1 leading-snug">
                        {selectedItem.roleClue}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {isSelectedConsumable && (
                      <ActionButton
                        variant={needsRestore ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => onConsumeSlot(selectedSlotIdx)}
                        aria-label={`Consume ${selectedItem.name}`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Consume</span>
                      </ActionButton>
                    )}

                    {isSelectedWearable ? (
                      <ActionButton
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setSwapSourceIdx(null);
                          onEquipGearSlot(selectedSlotIdx);
                        }}
                        aria-label={`Wear ${selectedItem.name}`}
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Wear {selectedItem.equipSlot === 'charm' ? 'Charm' : 'Armor'}</span>
                      </ActionButton>
                    ) : isSelectedEquipped ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-[#e6c37a] bg-[#262216] border border-[#e0a84c]/40">
                        <Check className="w-3.5 h-3.5" />
                        Equipped
                      </span>
                    ) : (
                      <ActionButton
                        variant={isSelectedConsumable ? 'secondary' : 'primary'}
                        size="sm"
                        onClick={() => {
                          setSwapSourceIdx(null);
                          const equippedIdx = onEquipSlot(selectedSlotIdx);
                          setSelectedSlotIdx(equippedIdx);
                        }}
                        aria-label={`Equip ${selectedItem.name}`}
                      >
                        <Hand className="w-3.5 h-3.5" />
                        <span>
                          {isSelectedHotbar || isSelectedConsumable ? 'Equip' : 'Equip to Hotbar'}
                        </span>
                      </ActionButton>
                    )}

                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        setSwapSourceIdx((prev) => (prev === selectedSlotIdx ? null : selectedSlotIdx))
                      }
                      aria-label={`Swap ${selectedItem.name} with another slot`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>{swapSourceIdx === selectedSlotIdx ? 'Pick Target…' : 'Swap Slot'}</span>
                    </ActionButton>
                  </div>
                </>
              ) : (
                <div className="text-xs text-[#9c988c] py-1">
                  <div className="font-semibold text-[#dfd8c7]">
                    Empty {isSelectedHotbar ? `Hotbar Slot ${selectedSlotIdx + 1}` : `Satchel Slot ${selectedSlotIdx + 1}`}
                  </div>
                  <p className="mt-0.5">
                    Select any item to equip, consume, or swap slots. Drag items across slots to reorganize.
                  </p>
                </div>
              )}
            </Panel>

            <div className="mt-auto flex flex-col gap-1.5 text-[11px] text-[#9c988c]">
              <UiDivider />
              <div className="font-semibold text-[#d6d1c3]">Mining Tiers</div>
              <div>T0 Hand (Flax/Berries) · T1 Wood (Limestone) · T2 Stone (Iron) · T3 Iron (Basalt/Crystal)</div>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}
