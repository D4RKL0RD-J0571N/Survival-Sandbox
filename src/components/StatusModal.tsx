import { Pause, Save, Skull, Sliders } from 'lucide-react';
import type { RunStats } from '../data/types';
import {
  ActionButton,
  Panel,
  UiDivider,
  UiEmblem,
  UiIcon,
} from './ui/GamePrimitives';

interface StatusModalProps {
  mode: 'paused' | 'gameover';
  stats: RunStats;
  worldSeed: string;
  onResume?: () => void;
  onOpenOptions?: () => void;
  onSaveNow?: () => void;
  onRespawn?: () => void;
  onReturnTitle: () => void;
}

export function StatusModal({
  mode,
  stats,
  worldSeed,
  onResume,
  onOpenOptions,
  onSaveNow,
  onRespawn,
  onReturnTitle,
}: StatusModalProps) {
  const isPause = mode === 'paused';

  const emblemFallback = isPause ? (
    <span className="w-12 h-12 rounded-full bg-[#1e2822] border border-[#d9b46c]/45 flex items-center justify-center text-[#e6c37a]">
      <Pause className="w-5 h-5" />
    </span>
  ) : (
    <span className="w-12 h-12 rounded-full bg-[#2e1717] border border-[#ef4444]/50 flex items-center justify-center text-[#fca5a5]">
      <Skull className="w-5 h-5" />
    </span>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      style={{
        background: isPause
          ? 'rgba(8, 11, 10, 0.78)'
          : 'radial-gradient(circle at center, rgba(36, 12, 14, 0.74) 0%, rgba(8, 9, 10, 0.9) 100%)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isPause ? 'Game Paused' : 'Expedition Fallen'}
    >
      <Panel variant="modal" className="w-full max-w-[440px] p-6 flex flex-col gap-5">
        <div className="flex items-center gap-3.5">
          <UiEmblem
            id={isPause ? 'ui_emblem_pause_seal' : 'ui_emblem_fallen_crest'}
            size={48}
            fallback={emblemFallback}
          />
          <div className="flex flex-col gap-0.5 min-w-0">
            <h2 className="font-display text-2xl font-bold text-[#f5eedc] leading-tight">
              {isPause ? 'Expedition Paused' : 'Fallen in the Wilds'}
            </h2>
            <p className="text-xs text-[#a5a092] font-mono-num">World Seed {worldSeed}</p>
          </div>
        </div>

        <UiDivider />

        {/* 3 Tabular Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5">
          <Panel variant="inset" className="p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-[#9b9689]">Days</span>
            <span className="font-mono-num text-lg font-semibold text-[#f5eedc]">
              {stats.daysSurvived}
            </span>
          </Panel>
          <Panel variant="inset" className="p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-[#9b9689]">Regions</span>
            <span className="font-mono-num text-lg font-semibold text-[#f5eedc]">
              {stats.regionsDiscovered}
            </span>
          </Panel>
          <Panel variant="inset" className="p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-[#9b9689]">Gathered</span>
            <span className="font-mono-num text-lg font-semibold text-[#f5eedc]">
              {stats.resourcesGathered}
            </span>
          </Panel>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          {isPause ? (
            <>
              <ActionButton variant="primary" onClick={onResume} className="w-full py-2.5 text-sm">
                Resume Expedition
              </ActionButton>
              {onOpenOptions && (
                <ActionButton variant="secondary" onClick={onOpenOptions} className="w-full py-2.5 text-sm">
                  <UiIcon
                    id="ui_icon_options"
                    fallback={Sliders}
                    className="w-4 h-4"
                    fallbackClassName="w-4 h-4 text-[#e0a84c]"
                  />
                  <span>Options</span>
                </ActionButton>
              )}
              <ActionButton variant="secondary" onClick={onSaveNow} className="w-full py-2.5 text-sm">
                <UiIcon id="ui_icon_save" fallback={Save} className="w-4 h-4" />
                <span>Save Progress to IndexedDB</span>
              </ActionButton>
            </>
          ) : (
            <ActionButton
              variant="primary"
              data-start="true"
              onClick={onRespawn}
              className="w-full py-2.5 text-sm"
            >
              Respawn at Waystone
            </ActionButton>
          )}

          <ActionButton
            variant="subtle"
            onClick={onReturnTitle}
            className="w-full py-2.5 text-sm border border-[#c9b78f]/20"
          >
            Save &amp; Return to Title
          </ActionButton>
        </div>
      </Panel>
    </div>
  );
}
