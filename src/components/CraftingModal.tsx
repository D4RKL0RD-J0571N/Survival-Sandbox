import { Hammer } from 'lucide-react';
import { useState } from 'react';
import { ITEMS, RECIPES } from '../data/definitions';
import type { HudSnapshot } from '../engine/gameSession';
import { canCraftRecipe, countItemInInventory } from '../engine/simulation';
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
  onSelectSlot: (index: number) => void;
  onClose: () => void;
}

const CATEGORY_TABS = [
  { id: 'all', label: 'All' },
  { id: 'tools', label: 'Tools' },
  { id: 'structures', label: 'Structures' },
  { id: 'survival', label: 'Survival' },
] as const;

export function CraftingModal({ hud, onCraft, onSelectSlot, onClose }: CraftingModalProps) {
  const [category, setCategory] = useState<'all' | 'tools' | 'structures' | 'survival'>('all');

  const filteredRecipes = RECIPES.filter((r) => category === 'all' || r.category === category);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6"
      style={{ backgroundColor: 'rgba(8, 11, 10, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Crafting and Inventory"
    >
      <Panel variant="modal" className="w-full max-w-[920px] max-h-[82vh] flex flex-col overflow-hidden">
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
                const craftable = canCraftRecipe(hud.inventory, recipe);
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
                        <div className="flex items-baseline gap-2">
                          <span className="font-semibold text-sm text-[#f2ecdd] truncate">
                            {out.name}
                          </span>
                          {out.toolTier && (
                            <span className="font-mono-num text-[11px] text-[#e6c37a] shrink-0">
                              Tier {out.toolTier}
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

          {/* Right: 16-Slot Satchel Grid */}
          <div className="md:col-span-5 p-4 flex flex-col gap-4 overflow-y-auto">
            <div>
              <h3 className="text-sm font-semibold text-[#efe8d8]">Explorer Satchel (16 Slots)</h3>
              <p className="text-xs text-[#9c988c] mt-0.5">
                First 8 slots map to your quick-access Hotbar (keys 1–8).
              </p>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {hud.inventory.map((slot, idx) => {
                const item = slot ? ITEMS[slot.itemId] : null;
                const isHotbar = idx < 8;
                const active = idx === hud.activeHotbarIndex;
                return (
                  <AssetSlot
                    key={idx}
                    kind="item"
                    id={item?.id ?? null}
                    size="md"
                    active={active}
                    hotkey={isHotbar ? idx + 1 : undefined}
                    tier={item?.toolTier}
                    count={slot?.count}
                    label={item ? item.name.split(' ')[0] : undefined}
                    emptyLabel="Empty"
                    className="h-16 w-full"
                    ariaLabel={
                      item
                        ? `Satchel slot ${idx + 1}: ${item.name} (${slot?.count})`
                        : `Satchel slot ${idx + 1}: Empty`
                    }
                    onClick={() => {
                      if (isHotbar) onSelectSlot(idx);
                    }}
                  />
                );
              })}
            </div>

            <div className="mt-auto flex flex-col gap-2.5 text-xs text-[#a5a092]">
              <UiDivider />
              <div className="flex flex-col gap-1">
                <div className="font-semibold text-[#dfd8c7]">Hybrid Mining Tool Tiers</div>
                <div>Tier 0 (Hand) · Flax Reeds, Berries, Soft Loam</div>
                <div>Tier 1 (Wood Pickaxe) · Limestone Outcrops, Coal Seams</div>
                <div>Tier 2 (Stone Pickaxe) · Hardstone, Copper &amp; Iron Veins</div>
                <div>Tier 3 (Iron Pickaxe) · Volcanic Basalt, Lumen Crystals</div>
              </div>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}
