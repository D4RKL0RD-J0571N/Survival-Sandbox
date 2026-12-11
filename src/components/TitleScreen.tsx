import { RefreshCw, Sliders, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GENERATED_ART_PATHS } from '../data/assetManifest';
import type { WorldSaveData } from '../data/types';
import {
  ActionButton,
  ConfirmModal,
  Panel,
  UiDivider,
  UiEmblem,
  UiIcon,
} from './ui/GamePrimitives';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  savedWorlds: WorldSaveData[];
  optionsOpen: boolean;
  onStartNewWorld: (seed: string) => void;
  onContinueWorld: (world: WorldSaveData) => void;
  onDeleteWorld: (worldId: string) => void;
  onOpenOptions: () => void;
}

const SAMPLE_SEEDS = ['SUNCREST-74', 'KARST-209', 'TIMBERFALL-18', 'BASALT-404', 'VALLEY-88'];

function TitleCrestFallback() {
  return (
    <svg viewBox="0 0 64 68" className="w-full h-full" aria-hidden="true">
      <polygon
        points="32,2 60,18 60,50 32,66 4,50 4,18"
        fill="#1f2824"
        stroke="#d9b46c"
        strokeWidth="2.4"
      />
      <path
        d="M12 42 L26 26 L36 36 L44 28 L52 42 Z"
        fill="#4d6e42"
        stroke="#d9b46c"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M12 48 H52" stroke="#c49a52" strokeWidth="2" />
      <path d="M18 54 H46" stroke="#70858c" strokeWidth="2" />
      <circle cx="32" cy="18" r="4" fill="#f2cf7e" />
    </svg>
  );
}

export function TitleScreen({
  savedWorlds,
  optionsOpen,
  onStartNewWorld,
  onContinueWorld,
  onDeleteWorld,
  onOpenOptions,
}: TitleScreenProps) {
  const [seed, setSeed] = useState('SUNCREST-74');
  const [artLoaded, setArtLoaded] = useState(true);
  const [pendingDeleteWorld, setPendingDeleteWorld] = useState<WorldSaveData | null>(null);

  const primarySaved = savedWorlds[0] ?? null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (optionsOpen || pendingDeleteWorld || document.activeElement?.tagName === 'INPUT') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (primarySaved) {
          onContinueWorld(primarySaved);
        } else {
          onStartNewWorld(seed);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onContinueWorld, onStartNewWorld, optionsOpen, pendingDeleteWorld, primarySaved, seed]);

  const randomizeSeed = () => {
    const base = SAMPLE_SEEDS[Math.floor(Math.random() * SAMPLE_SEEDS.length)].split('-')[0];
    setSeed(`${base}-${Math.floor(100 + Math.random() * 899)}`);
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#121715] flex flex-col justify-between">
      {/* Full-bleed High-Resolution Key Art Backdrop */}
      {artLoaded ? (
        <img
          src={GENERATED_ART_PATHS.titleBackdrop}
          alt="Sunlit frontier valley opening into a carved cavern archway"
          referrerPolicy="no-referrer"
          onError={() => setArtLoaded(false)}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 72% 45%, #465d40 0%, #1d2825 52%, #0e1312 100%)',
          }}
        />
      )}

      {/* Measured contrast scrim strictly over the left calm misty negative space */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(12,16,15,0.92) 0%, rgba(12,16,15,0.74) 36%, rgba(12,16,15,0.22) 64%, rgba(12,16,15,0.08) 100%)',
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-28 pointer-events-none"
        style={{
          background: 'linear-gradient(to top, rgba(10,13,12,0.88) 0%, rgba(10,13,12,0) 100%)',
        }}
      />

      {/* Asymmetric Left-Third Composition */}
      <section className="relative z-10 flex-1 flex items-center px-8 md:px-16">
        <div className="w-full max-w-[432px] flex flex-col gap-6">
          {/* Crest Emblem (ready for ui_emblem_compass_crest) + Fraunces Typographic Wordmark */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-4">
              <UiEmblem
                id="ui_emblem_compass_crest"
                size={64}
                fallback={<TitleCrestFallback />}
              />
              <div className="flex flex-col gap-1.5 min-w-0">
                <h1
                  className="font-display text-[44px] sm:text-[48px] font-bold leading-none tracking-[-0.02em] text-[#f5eedc]"
                  style={{
                    textShadow: '0 3px 10px rgba(8, 11, 10, 0.92), 0 0 2px rgba(10, 14, 12, 0.95)',
                  }}
                >
                  Stratawild
                </h1>
                <UiDivider className="max-w-[220px]" />
              </div>
            </div>

            <p className="text-[15px] leading-relaxed text-[#d7d2c4] max-w-[38ch]">
              Chart connected frontier regions, carve through tiered underground strata, and build camps that persist across every expedition.
            </p>
          </div>

          {/* Primary Actions & World Seed Setup */}
          <div className="flex flex-col gap-4">
            {primarySaved && (
              <ActionButton
                variant="primary"
                size="lg"
                data-start="true"
                onClick={() => onContinueWorld(primarySaved)}
                className="w-full py-3.5 px-5 text-base tracking-tight justify-between"
              >
                <span>Continue Expedition</span>
                <span className="font-mono-num text-xs opacity-85">
                  Day {primarySaved.dayCount} · {primarySaved.worldSeed}
                </span>
              </ActionButton>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              <label htmlFor="world-seed-input" className="text-xs font-medium text-[#b8b3a6]">
                World Seed
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="world-seed-input"
                  type="text"
                  value={seed}
                  onChange={(e) => setSeed(e.target.value.toUpperCase().slice(0, 20))}
                  placeholder="SUNCREST-74"
                  className="flex-1 px-3.5 py-2.5 rounded-md ui-input-field text-[#f2ecdd] font-mono-num text-sm"
                />
                <ActionButton
                  variant="secondary"
                  onClick={randomizeSeed}
                  aria-label="Randomize world seed"
                  className="p-2.5"
                >
                  <UiIcon id="ui_icon_dice_seed" fallback={RefreshCw} className="w-4 h-4" />
                </ActionButton>
              </div>

              <div className="flex items-center gap-2">
                <ActionButton
                  variant={primarySaved ? 'secondary' : 'primary'}
                  size="lg"
                  data-start={primarySaved ? undefined : 'true'}
                  onClick={() => onStartNewWorld(seed)}
                  className={`flex-1 ${primarySaved ? 'py-3 text-sm' : 'py-3.5 text-base'}`}
                >
                  {primarySaved ? 'New World from Seed' : 'Start Expedition'}
                </ActionButton>
                <ActionButton
                  variant="secondary"
                  size="lg"
                  onClick={onOpenOptions}
                  aria-label="Open Game Options"
                  className={`px-4 text-sm ${primarySaved ? 'py-3' : 'py-3.5'}`}
                >
                  <UiIcon
                    id="ui_icon_options"
                    fallback={Sliders}
                    className="w-4 h-4"
                    fallbackClassName="w-4 h-4 text-[#e0a84c]"
                  />
                  <span>Options</span>
                </ActionButton>
              </div>
            </div>

            {/* Additional Saved Worlds */}
            {savedWorlds.length > 0 && (
              <div className="pt-2 flex flex-col gap-2">
                <UiDivider />
                <span className="text-xs text-[#9c998f]">Saved Worlds (IndexedDB)</span>
                <div className="max-h-32 overflow-y-auto flex flex-col gap-1.5 pr-1">
                  {savedWorlds.slice(0, 4).map((w) => (
                    <Panel
                      key={w.worldId}
                      variant="inset"
                      className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => onContinueWorld(w)}
                        className="flex-1 text-left text-[#e5decb] hover:text-[#f5c76e] truncate cursor-pointer ui-focus-ring rounded"
                      >
                        <span className="font-mono-num font-medium">{w.worldSeed}</span>
                        <span className="text-[#949186] ml-2">
                          Day {w.dayCount} · {w.stats.regionsDiscovered} Regions
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteWorld(w)}
                        aria-label={`Delete saved world ${w.worldSeed}`}
                        className="p-1 rounded text-[#8f8b81] hover:text-[#f87171] hover:bg-[#2c1b1a]/70 ui-focus-ring cursor-pointer transition-colors"
                      >
                        <UiIcon id="ui_icon_delete" fallback={Trash2} className="w-3.5 h-3.5" />
                      </button>
                    </Panel>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Clean Single-Line Flat Control Hint in Bottom Safe Margin */}
      <footer className="relative z-10 px-8 md:px-16 py-4 text-xs text-[#b7b2a4] flex items-center justify-between gap-4">
        <p className="truncate">
          WASD Move · Click Mine &amp; Build · E Interact · 1-8 Hotbar · C Craft · M Map · F2 Dev Tools · Esc Pause
        </p>
        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton />
        </div>
      </footer>

      {/* Safe Destructive Confirmation for Saved World Deletion */}
      {pendingDeleteWorld && (
        <ConfirmModal
          title={`Delete World ${pendingDeleteWorld.worldSeed}?`}
          description={`This permanently removes Day ${pendingDeleteWorld.dayCount} (${pendingDeleteWorld.stats.regionsDiscovered} discovered regions) and all saved terrain edits from browser storage.`}
          confirmLabel="Delete World"
          cancelLabel="Keep World"
          tone="danger"
          onCancel={() => setPendingDeleteWorld(null)}
          onConfirm={() => {
            const targetId = pendingDeleteWorld.worldId;
            setPendingDeleteWorld(null);
            onDeleteWorld(targetId);
          }}
        />
      )}
    </main>
  );
}
