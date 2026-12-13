import {
  Compass,
  Hammer,
  Pause,
  Save,
  Shield,
  Sliders,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { CREATURES, ITEMS, OBJECTS, TILES } from '../data/definitions';
import type { UserOptions } from '../data/userOptions';
import type { GameSession, HudSnapshot } from '../engine/gameSession';
import { MAX_CHARACTER_LEVEL, STATUS_DEFS } from '../engine/rpg';
import { HOTBAR_SIZE } from '../engine/simulation';
import type { RendererPerfStats } from '../renderer/webgl2WorldRenderer';
import { AssetIcon } from './AssetIcon';
import {
  AssetSlot,
  MeterBar,
  MinimapFrame,
  Panel,
  UI_HUD_CLASS,
  UiDivider,
  UiIcon,
} from './ui/GamePrimitives';

interface GameHUDProps {
  session: GameSession;
  hud: HudSnapshot;
  options: UserOptions;
  perfStats: RendererPerfStats | null;
  muted: boolean;
  devOpen: boolean;
  toast: { message: string; tone: 'info' | 'warn' | 'success' | 'danger' } | null;
  onSelectHotbar: (index: number) => void;
  onSwapSlots: (fromIndex: number, toIndex: number) => void;
  onConsumeSlot: (slotIndex: number) => void;
  onOpenCrafting: () => void;
  onOpenCharacter: () => void;
  onOpenWorldMap: () => void;
  onOpenOptions: () => void;
  onToggleDev: () => void;
  onSaveNow: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onTriggerInteract: () => void;
}

function formatTimeLabel(tod: number): string {
  const hours = Math.floor(tod * 24) % 24;
  const mins = Math.floor((tod * 24 - Math.floor(tod * 24)) * 60);
  const period = tod < 0.22 || tod > 0.85 ? 'Night' : tod < 0.35 ? 'Dawn' : tod < 0.7 ? 'Day' : 'Dusk';
  return `${period} ${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function GameHUD({
  session,
  hud,
  options,
  perfStats,
  muted,
  devOpen,
  toast,
  onSelectHotbar,
  onSwapSlots,
  onConsumeSlot,
  onOpenCrafting,
  onOpenCharacter,
  onOpenWorldMap,
  onOpenOptions,
  onToggleDev,
  onSaveNow,
  onToggleMute,
  onPause,
  onTriggerInteract,
}: GameHUDProps) {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const minimapBaseRef = useRef<HTMLCanvasElement | null>(null);
  const minimapBaseKeyRef = useRef<string>('');
  const trailHpRef = useRef<number>(hud.hp);
  const [dragHotbarIdx, setDragHotbarIdx] = useState<number | null>(null);
  const [dropHotbarIdx, setDropHotbarIdx] = useState<number | null>(null);

  // Delayed damage trail decay
  if (hud.hp > trailHpRef.current) {
    trailHpRef.current = hud.hp;
  } else {
    trailHpRef.current += (hud.hp - trailHpRef.current) * 0.25;
  }

  // Render cached terrain + objects onto offscreen canvas, then blit + draw player marker
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reg = session.activeRegion;
    const mw = canvas.width;
    const mh = canvas.height;
    const cellW = mw / reg.width;
    const cellH = mh / reg.height;

    const baseKey = `${reg.regionId}:${reg.objects.length}:${hud.stats.structuresBuilt}:${hud.stats.resourcesGathered}:${session.unsavedEditsCount}`;
    if (!minimapBaseRef.current) {
      minimapBaseRef.current = document.createElement('canvas');
      minimapBaseRef.current.width = mw;
      minimapBaseRef.current.height = mh;
    }

    if (minimapBaseKeyRef.current !== baseKey) {
      minimapBaseKeyRef.current = baseKey;
      const bctx = minimapBaseRef.current.getContext('2d');
      if (bctx) {
        bctx.fillStyle = '#121614';
        bctx.fillRect(0, 0, mw, mh);

        for (let ty = 0; ty < reg.height; ty++) {
          for (let tx = 0; tx < reg.width; tx++) {
            const tDef = TILES[reg.tiles[ty * reg.width + tx]];
            bctx.fillStyle = tDef.mapColor;
            bctx.fillRect(tx * cellW, ty * cellH, Math.ceil(cellW), Math.ceil(cellH));
          }
        }

        for (const obj of reg.objects) {
          const def = OBJECTS[obj.defId];
          bctx.fillStyle = def.mapColor;
          const pad = def.category === 'landmark' ? -1 : 0;
          bctx.fillRect(
            obj.tx * cellW + pad,
            obj.ty * cellH + pad,
            Math.max(2, cellW - pad * 2),
            Math.max(2, cellH - pad * 2)
          );
        }
      }
    }

    ctx.drawImage(minimapBaseRef.current, 0, 0);

    // Player marker
    const px = (hud.playerTileX + 0.5) * cellW;
    const py = (hud.playerTileY + 0.5) * cellH;
    ctx.fillStyle = '#141715';
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
  }, [
    session,
    devOpen,
    hud.regionId,
    hud.playerTileX,
    hud.playerTileY,
    hud.stats.structuresBuilt,
    hud.stats.resourcesGathered,
  ]);

  const activeSlot = hud.inventory[hud.activeHotbarIndex];
  const activeItem = activeSlot ? ITEMS[activeSlot.itemId] : null;
  const unspentPoints = hud.rpg.attributePoints + hud.rpg.perkPoints;
  const xpPct =
    hud.rpg.level >= MAX_CHARACTER_LEVEL
      ? 100
      : Math.min(100, Math.round((hud.rpg.xp / Math.max(1, hud.xpToNext)) * 100));

  return (
    <>
      <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-4">
      {/* TOP PERIMETER ROW (Left Vitals + Right Minimap & Compact Utility Controls) */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Carved Frontier Vitals, Hunger, Level & Location */}
        <Panel variant="hud" className="pointer-events-auto px-4 py-3 flex flex-col gap-2 min-w-[274px]">
          {/* Compact Level, Armor & XP Strip */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className="font-mono-num font-bold text-[#fae7b5]"
                data-testid="hud-player-level"
              >
                LV {hud.rpg.level}
              </span>
              <span className="font-mono-num text-[11px] text-[#c2bcad] inline-flex items-center gap-1">
                <Shield className="w-3 h-3 text-[#d9a24a]" />
                {hud.armor}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-[11px] text-[#a8a396]">
                {hud.rpg.level >= MAX_CHARACTER_LEVEL ? 'MAX XP' : `${hud.rpg.xp}/${hud.xpToNext} XP`}
              </span>
              {unspentPoints > 0 && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenCharacter();
                  }}
                  className="font-mono-num text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#2d2614] border border-[#e0a84c]/70 text-[#fde68a] cursor-pointer hover:brightness-110"
                >
                  +{unspentPoints} PT [K]
                </button>
              )}
            </div>
          </div>
          <div className="w-full h-1 rounded-full bg-[#111513] overflow-hidden border border-[#c9b78f]/15">
            <div
              className="h-full bg-[#e6b355] transition-[width] duration-200"
              style={{ width: `${xpPct}%` }}
            />
          </div>

          {/* Vitality Bar with Delayed Damage Ghost Trail */}
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold tracking-wider text-[#d9d2c1]">VITALITY</span>
              <span className="font-mono-num text-sm font-semibold text-[#f5eedc]">
                {hud.hp} / {hud.maxHp}
              </span>
            </div>
            <MeterBar
              value={hud.hp}
              max={hud.maxHp}
              trailValue={trailHpRef.current}
              tone="vitality"
              heightClass="h-3.5"
              ariaLabel="Vitality"
            />
          </div>

          {/* Stamina + Hunger Compact Split */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between text-[11px]">
                <span className="font-medium tracking-wider text-[#aba699]">STAMINA</span>
                <span className="font-mono-num text-xs text-[#d6d1c3]">{hud.stamina}</span>
              </div>
              <MeterBar
                value={hud.stamina}
                max={hud.maxStamina}
                tone="stamina"
                heightClass="h-2.5"
                ariaLabel="Stamina"
              />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between text-[11px]">
                <span className="font-medium tracking-wider text-[#aba699]">HUNGER</span>
                <span className="font-mono-num text-xs text-[#e6c37a]" data-testid="hud-hunger-value">
                  {Math.round(hud.rpg.hunger)}%
                </span>
              </div>
              <MeterBar
                value={Math.round(hud.rpg.hunger)}
                max={hud.rpg.maxHunger}
                tone="amber"
                heightClass="h-2.5"
                ariaLabel="Hunger"
              />
            </div>
          </div>

          {/* Active Status Condition Indicators (only shown when active) */}
          {hud.rpg.statusEffects.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5" data-testid="hud-status-list">
              {hud.rpg.statusEffects.map((st) => {
                const def = STATUS_DEFS[st.id];
                return (
                  <span
                    key={st.id}
                    title={def.summary}
                    className={`font-mono-num text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                      def.tone === 'buff'
                        ? 'bg-[#19281d] border-[#5da863]/55 text-[#bbf7d0]'
                        : 'bg-[#2b1819] border-[#ef4444]/55 text-[#fecaca]'
                    }`}
                  >
                    {def.name}
                    {st.remainingSec > 0 ? ` ${Math.ceil(st.remainingSec)}s` : ''}
                  </span>
                );
              })}
            </div>
          )}

          <UiDivider />

          {/* Clean Unboxed Location, Time & Optional FPS Metadata */}
          <div className="flex items-center justify-between gap-2 text-xs text-[#c2bcad]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-medium text-[#efe8d8] truncate">{hud.regionName}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{hud.depthName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num shrink-0">
                Day {hud.dayCount} {hud.depthIndex === 0 ? `(${formatTimeLabel(hud.timeOfDay)})` : ''}
              </span>
            </div>
            {options.showFpsCounter && perfStats && (
              <span className="font-mono-num text-[11px] text-[#e6c37a] shrink-0">
                {perfStats.fps} FPS
              </span>
            )}
          </div>
        </Panel>

        {/* Top-Right: Utility Icon Strip + Compact Cached Terrain Minimap */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCharacter();
              }}
              aria-label="Open Character Progression and Gear (K)"
              title="Character Attributes, Skills & Gear [K]"
              data-testid="hud-character-btn"
              className={`h-9 px-3 text-[#efe8d8] hover:border-[#e0a84c] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ui-focus-ring ${UI_HUD_CLASS}`}
            >
              <User className="w-4 h-4 text-[#e0a84c]" />
              <span>Hero</span>
              {unspentPoints > 0 && (
                <span className="font-mono-num text-[10px] font-bold px-1 rounded bg-[#e0a84c] text-[#14110c]">
                  {unspentPoints}
                </span>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCrafting();
              }}
              aria-label="Open Crafting and Inventory (C or I)"
              title="Crafting & Satchel [C / I]"
              className={`h-9 px-3 text-[#efe8d8] hover:border-[#e0a84c] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ui-focus-ring ${UI_HUD_CLASS}`}
            >
              <UiIcon
                id="ui_icon_craft"
                fallback={Hammer}
                className="w-5 h-5"
                fallbackClassName="w-4 h-4 text-[#d9a24a]"
              />
              <span>Craft &amp; Bag</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenWorldMap();
              }}
              aria-label="Open Connected World Map (M)"
              title="World Regions Map [M]"
              className={`h-9 px-3 text-[#efe8d8] hover:border-[#e0a84c] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ui-focus-ring ${UI_HUD_CLASS}`}
            >
              <UiIcon
                id="ui_icon_map_regions"
                fallback={Compass}
                className="w-5 h-5"
                fallbackClassName="w-4 h-4 text-[#74b9a8]"
              />
              <span>Regions</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleDev();
              }}
              aria-label="Toggle Developer Workbench (F2)"
              title="Developer Tools & World Editor [F2]"
              className={`h-9 w-9 flex items-center justify-center transition-colors cursor-pointer ui-focus-ring ${UI_HUD_CLASS} ${
                devOpen ? 'border-[#e0a84c] text-[#f5c76e]' : 'text-[#d9d2c1] hover:border-[#e0a84c]'
              }`}
            >
              <UiIcon id="ui_icon_workbench" fallback={Wrench} className="w-5 h-5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onSaveNow();
              }}
              aria-label="Save World to IndexedDB"
              title="Save World Now"
              className={`h-9 w-9 text-[#d9d2c1] hover:border-[#e0a84c] flex items-center justify-center transition-colors cursor-pointer ui-focus-ring ${UI_HUD_CLASS}`}
            >
              <UiIcon id="ui_icon_save" fallback={Save} className="w-5 h-5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenOptions();
              }}
              aria-label="Open Game Options"
              title="Options"
              className={`h-9 w-9 text-[#d9d2c1] hover:border-[#e0a84c] flex items-center justify-center transition-colors cursor-pointer ui-focus-ring ${UI_HUD_CLASS}`}
            >
              <UiIcon id="ui_icon_options" fallback={Sliders} className="w-5 h-5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute Audio (V)' : 'Mute Audio (V)'}
              title="Toggle Sound [V]"
              className={`h-9 w-9 text-[#d9d2c1] hover:border-[#e0a84c] flex items-center justify-center transition-colors cursor-pointer ui-focus-ring ${UI_HUD_CLASS}`}
            >
              {muted ? (
                <UiIcon
                  id="ui_icon_audio_off"
                  fallback={VolumeX}
                  className="w-5 h-5"
                  fallbackClassName="w-4 h-4 text-[#f87171]"
                />
              ) : (
                <UiIcon id="ui_icon_audio_on" fallback={Volume2} className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause Game (Escape)"
              title="Pause [Esc]"
              className={`h-9 w-9 text-[#d9d2c1] hover:border-[#e0a84c] flex items-center justify-center transition-colors cursor-pointer ui-focus-ring ${UI_HUD_CLASS}`}
            >
              <UiIcon id="ui_icon_pause" fallback={Pause} className="w-5 h-5" />
            </button>
          </div>

          {/* Live Cached Terrain Minimap with Hollow Bezel Frame */}
          {!devOpen && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenWorldMap();
              }}
              aria-label="Region Minimap — click to open World Map"
              className={`pointer-events-auto p-1.5 cursor-pointer hover:border-[#e0a84c] transition-colors ui-focus-ring ${UI_HUD_CLASS}`}
            >
              <MinimapFrame>
                <canvas
                  ref={minimapRef}
                  data-testid="minimap-canvas"
                  width={144}
                  height={112}
                  className="block rounded-sm"
                />
              </MinimapFrame>
              <div className="mt-1 flex items-center justify-between text-[11px] font-mono-num text-[#b5b0a2] px-0.5">
                <span>{hud.biomeName}</span>
                <span>
                  {hud.playerTileX},{hud.playerTileY}
                </span>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* BOTTOM PERIMETER: Active World Brush Banner OR Nearby Interact Prompt + Tactile 8-Slot Hotbar */}
      <div className="flex flex-col items-center gap-2">
        {session.editor.enabled ? (
          (() => {
            const mode = session.editor.mode;
            const brushPreview =
              mode === 'tile'
                ? {
                    kind: 'tile' as const,
                    id: session.editor.selectedTileId,
                    name: TILES[session.editor.selectedTileId]?.name ?? session.editor.selectedTileId,
                  }
                : mode === 'object'
                  ? {
                      kind: 'object' as const,
                      id: session.editor.selectedObjectId,
                      name: OBJECTS[session.editor.selectedObjectId]?.name ?? session.editor.selectedObjectId,
                    }
                  : mode === 'creature'
                    ? {
                        kind: 'creature' as const,
                        id: session.editor.selectedCreatureId,
                        name: CREATURES[session.editor.selectedCreatureId]?.name ?? session.editor.selectedCreatureId,
                      }
                    : null;
            return (
              <div
                className={`pointer-events-auto px-3 py-1.5 border-[#e0a84c]/70 text-xs text-[#fae7b5] flex items-center gap-2.5 ${UI_HUD_CLASS}`}
              >
                {brushPreview && (
                  <div className="w-6 h-6 rounded bg-[#101512] border border-[#c9b78f]/25 flex items-center justify-center shrink-0">
                    <AssetIcon kind={brushPreview.kind} id={brushPreview.id} className="w-5 h-5" />
                  </div>
                )}
                <span className="font-semibold">
                  {brushPreview ? brushPreview.name : 'Erase Objects'}
                </span>
                <span className="font-mono-num text-[#e6c37a]">
                  {mode === 'creature' ? 'Spawn' : `${session.editor.brushSize}×${session.editor.brushSize}`}
                </span>
                <span className="text-[#b8b3a6]">· Click map · Ctrl+Z Undo</span>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    session.editor.enabled = false;
                    onSelectHotbar(hud.activeHotbarIndex);
                  }}
                  className="px-2 py-0.5 rounded bg-[#2d3931] hover:bg-[#3a4a40] text-[#f5eedc] font-medium cursor-pointer"
                >
                  Exit Brush
                </button>
              </div>
            );
          })()
        ) : (
          options.showInteractPrompts &&
          hud.nearbyPrompt && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerInteract();
              }}
              className={`pointer-events-auto px-4 py-1.5 border-[#d9a24a]/65 text-[#fae7b5] text-xs font-semibold hover:border-[#f5c76e] cursor-pointer whitespace-nowrap ${UI_HUD_CLASS}`}
            >
              {hud.nearbyPrompt.label}
            </button>
          )
        )}

        {/* Active Item Name + Role Clue + Direct Consume Cue */}
        <div className="text-xs hud-stroke text-[#efe8d8] font-medium flex items-center gap-2">
          {activeItem ? (
            <>
              <span className="font-semibold text-[#f5d08a]">{activeItem.name}</span>
              <span className="text-[#c5bfb0]" aria-hidden="true">
                ·
              </span>
              <span className="text-[#d9d4c7]">{activeItem.roleClue}</span>
              {activeItem.category === 'consumable' && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onConsumeSlot(hud.activeHotbarIndex);
                  }}
                  aria-label={`Consume ${activeItem.name} (F)`}
                  className={`pointer-events-auto ml-1 px-2.5 py-0.5 text-[11px] font-semibold text-[#bbf7d0] border-[#5da863]/75 hover:border-[#86efac] inline-flex items-center gap-1 cursor-pointer ${UI_HUD_CLASS}`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Consume [F]</span>
                </button>
              )}
            </>
          ) : (
            <span className="text-[#c9c4b7]">Empty Hand · Tier 0 Foraging (Flax, Berries, Soft Dirt)</span>
          )}
        </div>

        {/* Standardized 8-Slot Hotbar (Click to Equip, Drag to Swap, Right-Click Consumables to Eat) */}
        <Panel
          variant="hud"
          className="pointer-events-auto p-1.5 flex items-center gap-1.5"
          role="toolbar"
          aria-label="Equipment Hotbar"
        >
          {Array.from({ length: HOTBAR_SIZE }).map((_, idx) => {
            const slot = hud.inventory[idx];
            const item = slot ? ITEMS[slot.itemId] : null;
            const active = idx === hud.activeHotbarIndex;
            const handleDragStart = (e: DragEvent<HTMLButtonElement>) => {
              if (!slot) {
                e.preventDefault();
                return;
              }
              setDragHotbarIdx(idx);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', String(idx));
            };
            const handleDragOver = (e: DragEvent<HTMLButtonElement>) => {
              if (dragHotbarIdx === null) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dropHotbarIdx !== idx) setDropHotbarIdx(idx);
            };
            const handleDrop = (e: DragEvent<HTMLButtonElement>) => {
              e.preventDefault();
              const from = dragHotbarIdx ?? Number(e.dataTransfer.getData('text/plain'));
              if (!Number.isNaN(from) && from >= 0 && from !== idx) {
                onSwapSlots(from, idx);
              }
              setDragHotbarIdx(null);
              setDropHotbarIdx(null);
            };
            return (
              <AssetSlot
                key={idx}
                kind="item"
                id={item?.id ?? null}
                size="lg"
                active={active}
                dropTarget={dropHotbarIdx === idx && dragHotbarIdx !== idx}
                hotkey={idx + 1}
                tier={item?.toolTier}
                count={slot?.count}
                draggable={Boolean(slot)}
                dataTestId={`hotbar-slot-${idx}`}
                onClick={() => onSelectHotbar(idx)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (item?.category === 'consumable') {
                    onConsumeSlot(idx);
                  } else {
                    onSelectHotbar(idx);
                  }
                }}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragLeave={() => {
                  if (dropHotbarIdx === idx) setDropHotbarIdx(null);
                }}
                onDrop={handleDrop}
                onDragEnd={() => {
                  setDragHotbarIdx(null);
                  setDropHotbarIdx(null);
                }}
                title={
                  item
                    ? `${item.name}${item.category === 'consumable' ? ' · Right-click or [F] to consume' : ''} · Drag to reorder`
                    : `Hotbar Slot ${idx + 1}: Empty`
                }
                className={`${active ? '-translate-y-0.5' : ''} ${dragHotbarIdx === idx ? 'opacity-55' : ''}`}
                ariaLabel={
                  item ? `Slot ${idx + 1}: ${item.name} (${slot?.count})` : `Slot ${idx + 1}: Empty`
                }
              />
            );
          })}
        </Panel>
      </div>
      </div>

      {/* CENTER-TOP FEEDBACK TOAST (root z-50 stacking context, always crisp above modals) */}
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 pointer-events-none z-50">
          <Panel
            variant="hud"
            className={`px-4 py-2 text-xs font-medium whitespace-nowrap ${
              toast.tone === 'warn'
                ? 'border-[#e0a84c]/70 text-[#fde68a]'
                : toast.tone === 'success'
                  ? 'border-[#5da863]/70 text-[#bbf7d0]'
                  : toast.tone === 'danger'
                    ? 'border-[#ef4444]/70 text-[#fecaca]'
                    : 'text-[#f2ecdd]'
            }`}
          >
            {toast.message}
          </Panel>
        </div>
      )}
    </>
  );
}
