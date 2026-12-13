import { Archive } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import { ITEMS } from '../data/definitions';
import type { InventorySlot } from '../data/types';
import type { HudSnapshot } from '../engine/gameSession';
import { HOTBAR_SIZE } from '../engine/simulation';
import { AssetSlot, Panel, PanelHeader } from './ui/GamePrimitives';

interface StorageModalProps {
  title: string;
  containerId: string;
  hud: HudSnapshot;
  chestSlots: Array<InventorySlot | null>;
  onTransfer: (source: 'player' | 'chest', slotIdx: number) => void;
  onSwapChestSlots: (fromIdx: number, toIdx: number) => void;
  onClose: () => void;
}

export function StorageModal({
  title,
  hud,
  chestSlots,
  onTransfer,
  onSwapChestSlots,
  onClose,
}: StorageModalProps) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropIdx, setDropIdx] = useState<number | null>(null);

  const handleDragStart = (idx: number, e: DragEvent<HTMLButtonElement>) => {
    if (!chestSlots[idx]) {
      e.preventDefault();
      return;
    }
    setDragIdx(idx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
  };

  const handleDragOver = (idx: number, e: DragEvent<HTMLButtonElement>) => {
    if (dragIdx === null) return;
    e.preventDefault();
    if (dropIdx !== idx) setDropIdx(idx);
  };

  const handleDrop = (idx: number, e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const from = dragIdx ?? Number(e.dataTransfer.getData('text/plain'));
    if (!Number.isNaN(from) && from >= 0 && from !== idx) {
      onSwapChestSlots(from, idx);
    }
    setDragIdx(null);
    setDropIdx(null);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6"
      style={{ backgroundColor: 'rgba(8, 11, 10, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <Panel
        variant="modal"
        className="w-full max-w-[820px] max-h-[84vh] flex flex-col overflow-hidden"
        data-testid="storage-modal"
      >
        <PanelHeader
          icon={<Archive className="w-4 h-4 text-[#e0a84c]" />}
          title={title}
          displayTitle
          subtitle="Click any item stack to transfer between Explorer Satchel and Trunk"
          onClose={onClose}
          closeLabel="Close Supply Trunk"
        />

        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto">
          {/* Player Satchel */}
          <Panel variant="inset" className="p-3.5 flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-[#efe8d8]">Explorer Satchel</h3>
              <span className="text-[11px] text-[#9c988c]">Click to store →</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {hud.inventory.map((slot, idx) => {
                const item = slot ? ITEMS[slot.itemId] : null;
                return (
                  <AssetSlot
                    key={idx}
                    kind="item"
                    id={item?.id ?? null}
                    size="md"
                    active={idx === hud.activeHotbarIndex}
                    hotkey={idx < HOTBAR_SIZE ? idx + 1 : undefined}
                    tier={item?.toolTier}
                    count={slot?.count}
                    label={item ? item.name.split(' ')[0] : undefined}
                    emptyLabel="Empty"
                    dataTestId={`storage-player-slot-${idx}`}
                    className="h-16 w-full"
                    title={item ? `Store ${item.name} in ${title}` : 'Empty Satchel Slot'}
                    onClick={() => {
                      if (slot) onTransfer('player', idx);
                    }}
                  />
                );
              })}
            </div>
          </Panel>

          {/* Supply Trunk */}
          <Panel variant="inset" className="p-3.5 flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-[#efe8d8]">{title} (16 Slots)</h3>
              <span className="text-[11px] text-[#9c988c]">← Click to take · Drag to sort</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {chestSlots.map((slot, idx) => {
                const item = slot ? ITEMS[slot.itemId] : null;
                return (
                  <AssetSlot
                    key={idx}
                    kind="item"
                    id={item?.id ?? null}
                    size="md"
                    dropTarget={dropIdx === idx && dragIdx !== idx}
                    tier={item?.toolTier}
                    count={slot?.count}
                    label={item ? item.name.split(' ')[0] : undefined}
                    emptyLabel="Empty"
                    draggable={Boolean(slot)}
                    dataTestId={`storage-chest-slot-${idx}`}
                    className={`h-16 w-full ${dragIdx === idx ? 'opacity-55' : ''}`}
                    title={item ? `Take ${item.name} to Satchel` : 'Empty Trunk Slot'}
                    onClick={() => {
                      if (slot) onTransfer('chest', idx);
                    }}
                    onDragStart={(e) => handleDragStart(idx, e)}
                    onDragOver={(e) => handleDragOver(idx, e)}
                    onDragLeave={() => {
                      if (dropIdx === idx) setDropIdx(null);
                    }}
                    onDrop={(e) => handleDrop(idx, e)}
                    onDragEnd={() => {
                      setDragIdx(null);
                      setDropIdx(null);
                    }}
                  />
                );
              })}
            </div>
          </Panel>
        </div>
      </Panel>
    </div>
  );
}
