import { useCallback, useEffect, useRef, useState } from 'react';
import { CharacterModal } from './components/CharacterModal';
import { CraftingModal } from './components/CraftingModal';
import { DevWorkbench } from './components/DevWorkbench';
import { GameCanvas } from './components/GameCanvas';
import { GameHUD } from './components/GameHUD';
import { OptionsModal } from './components/OptionsModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { StatusModal } from './components/StatusModal';
import { StorageModal } from './components/StorageModal';
import { TitleScreen } from './components/TitleScreen';
import { WorldMapModal } from './components/WorldMapModal';
import { importOverridePack } from './data/liveOverrides';
import type { Direction, RunStats, WorldSaveData } from './data/types';
import { loadUserOptions, saveUserOptions, type UserOptions } from './data/userOptions';
import { GameSession, type HudSnapshot } from './engine/gameSession';
import { soundEngine } from './engine/sound';
import { deleteSavedWorld, listSavedWorlds, loadContentOverrides } from './engine/storage';
import { preloadUiAssets } from './renderer/assetPreloader';
import type { RendererPerfStats } from './renderer/webgl2WorldRenderer';

type ShellState = 'title' | 'playing' | 'paused' | 'gameover';

export default function App() {
  const [shellState, setShellState] = useState<ShellState>('title');
  const [savedWorlds, setSavedWorlds] = useState<WorldSaveData[]>([]);
  const [session, setSession] = useState<GameSession | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [frozenStats, setFrozenStats] = useState<RunStats | null>(null);

  const [options, setOptions] = useState<UserOptions>(() => loadUserOptions());
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [craftingOpen, setCraftingOpen] = useState(false);
  const [characterOpen, setCharacterOpen] = useState(false);
  const [activeStorage, setActiveStorage] = useState<{ containerId: string; title: string } | null>(
    null
  );
  const [worldMapOpen, setWorldMapOpen] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [isSoftwareWebGL, setIsSoftwareWebGL] = useState(false);
  const [perfStats, setPerfStats] = useState<RendererPerfStats | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    tone: 'info' | 'warn' | 'success' | 'danger';
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  // Decode lightweight UI chrome & item icons on boot; heavy world textures load only when entering a world
  useEffect(() => {
    void preloadUiAssets();
  }, []);

  // Sync audio volumes, mute state, and session autosave interval whenever options change
  useEffect(() => {
    soundEngine.setVolumes(options.masterVolume, options.sfxVolume);
    soundEngine.setMuted(options.muted);
    saveUserOptions(options);
    if (session) {
      session.autosaveIntervalSec = options.autosaveSeconds;
    }
  }, [options, session]);

  const handleUpdateOptions = useCallback(
    (next: UserOptions) => {
      if (session && next.defaultCameraZoom !== options.defaultCameraZoom) {
        session.cameraZoom = next.defaultCameraZoom;
      }
      setOptions(next);
    },
    [options.defaultCameraZoom, session]
  );

  // Mirror state machine to document.body.dataset.state immediately
  useEffect(() => {
    document.body.dataset.state = shellState;
  }, [shellState]);

  const refreshSavedWorlds = useCallback(async () => {
    const list = await listSavedWorlds();
    setSavedWorlds(list);
  }, []);

  const showToast = useCallback(
    (message: string, tone: 'info' | 'warn' | 'success' | 'danger' = 'info') => {
      setToast({ message, tone });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 2800);
    },
    []
  );

  const activateSession = useCallback(
    (nextSession: GameSession) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      nextSession.clearInputs();
      nextSession.cameraZoom = options.defaultCameraZoom;
      nextSession.autosaveIntervalSec = options.autosaveSeconds;
      setSession(nextSession);
      setHud(nextSession.getHudSnapshot());
      setCraftingOpen(false);
      setCharacterOpen(false);
      setActiveStorage(null);
      setWorldMapOpen(false);
      setOptionsOpen(false);
      setDevOpen(false);
      setFrozenStats(null);
      document.body.dataset.state = 'playing';
      setShellState('playing');
    },
    [options.autosaveSeconds, options.defaultCameraZoom]
  );

  const handleStartNewWorld = useCallback(
    (seed: string) => {
      const next = GameSession.createNew(seed);
      activateSession(next);
    },
    [activateSession]
  );

  const handleContinueWorld = useCallback(
    async (world: WorldSaveData) => {
      const loaded = await GameSession.loadSaved(world);
      activateSession(loaded);
    },
    [activateSession]
  );

  const handleDeleteWorld = useCallback(
    async (worldId: string) => {
      await deleteSavedWorld(worldId);
      await refreshSavedWorlds();
    },
    [refreshSavedWorlds]
  );

  // Hydrate persisted mid-run content overrides & saved worlds on boot, and handle ?autostart=1
  useEffect(() => {
    let active = true;
    void (async () => {
      const savedPack = await loadContentOverrides();
      if (savedPack && active) {
        importOverridePack(savedPack);
      }
      await refreshSavedWorlds();
      if (!active) return;
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        const next = GameSession.createNew('SUNCREST-74');
        activateSession(next);
      }
    })();
    return () => {
      active = false;
    };
  }, [activateSession, refreshSavedWorlds]);

  // Subscribe to session EventBus
  useEffect(() => {
    if (!session) return;
    const unsubs = [
      session.bus.on('toast', ({ message, tone }) => showToast(message, tone ?? 'info')),
      session.bus.on('inventoryChanged', () => setHud(session.getHudSnapshot())),
      session.bus.on('rpgChanged', () => setHud(session.getHudSnapshot())),
      session.bus.on('regionEntered', () => {
        setActiveStorage(null);
        setHud(session.getHudSnapshot());
      }),
      session.bus.on('worldChanged', () => setHud(session.getHudSnapshot())),
      session.bus.on('openCrafting', () => {
        session.clearInputs();
        setCharacterOpen(false);
        setActiveStorage(null);
        setWorldMapOpen(false);
        setOptionsOpen(false);
        setCraftingOpen(true);
      }),
      session.bus.on('openCharacter', () => {
        session.clearInputs();
        setCraftingOpen(false);
        setActiveStorage(null);
        setWorldMapOpen(false);
        setOptionsOpen(false);
        setCharacterOpen(true);
      }),
      session.bus.on('openStorage', ({ containerId, title }) => {
        session.clearInputs();
        setCraftingOpen(false);
        setCharacterOpen(false);
        setWorldMapOpen(false);
        setOptionsOpen(false);
        setActiveStorage({ containerId, title });
      }),
      session.bus.on('openWorldMap', () => {
        session.clearInputs();
        setCraftingOpen(false);
        setCharacterOpen(false);
        setActiveStorage(null);
        setOptionsOpen(false);
        setWorldMapOpen(true);
      }),
      session.bus.on('playerDefeated', () => {
        setCraftingOpen(false);
        setCharacterOpen(false);
        setActiveStorage(null);
        setWorldMapOpen(false);
        setFrozenStats({ ...session.world.stats });
        setTimeout(() => {
          document.body.dataset.state = 'gameover';
          setShellState('gameover');
        }, 450);
      }),
    ];
    return () => {
      for (const u of unsubs) u();
    };
  }, [session, showToast]);

  // Allow Escape to close Options modal even while on Title Screen
  useEffect(() => {
    if (shellState !== 'title' || !optionsOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOptionsOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [shellState, optionsOpen]);

  // Unified Window Keyboard Listener (WASD, Hotbar 1-8, E Interact, Space Swing, C, M, F2, V, Esc)
  useEffect(() => {
    if (!session || shellState === 'title') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const inInput =
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        document.activeElement?.tagName === 'SELECT';

      if (e.key === 'F2') {
        e.preventDefault();
        setDevOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (optionsOpen) {
          setOptionsOpen(false);
          return;
        }
        if (activeStorage) {
          setActiveStorage(null);
          return;
        }
        if (characterOpen) {
          setCharacterOpen(false);
          return;
        }
        if (craftingOpen) {
          setCraftingOpen(false);
          return;
        }
        if (worldMapOpen) {
          setWorldMapOpen(false);
          return;
        }
        if (shellState === 'playing') {
          session.clearInputs();
          setFrozenStats({ ...session.world.stats });
          document.body.dataset.state = 'paused';
          setShellState('paused');
        } else if (shellState === 'paused') {
          session.clearInputs();
          document.body.dataset.state = 'playing';
          setShellState('playing');
        }
        return;
      }

      if (inInput || shellState !== 'playing') return;

      // Ctrl+Z / Cmd+Z Editor Undo
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && session.canUndoEditor()) {
        e.preventDefault();
        session.undoEditorStroke();
        setHud(session.getHudSnapshot());
        return;
      }

      if (e.code === 'KeyP') {
        e.preventDefault();
        session.clearInputs();
        setFrozenStats({ ...session.world.stats });
        document.body.dataset.state = 'paused';
        setShellState('paused');
        return;
      }

      if (e.code === 'KeyK') {
        e.preventDefault();
        session.clearInputs();
        setCraftingOpen(false);
        setActiveStorage(null);
        setWorldMapOpen(false);
        setOptionsOpen(false);
        setCharacterOpen((prev) => !prev);
        return;
      }

      if (e.code === 'KeyC' || e.code === 'KeyI' || e.code === 'Tab') {
        e.preventDefault();
        session.clearInputs();
        setCharacterOpen(false);
        setActiveStorage(null);
        setWorldMapOpen(false);
        setOptionsOpen(false);
        setCraftingOpen((prev) => !prev);
        return;
      }

      if (e.code === 'KeyM') {
        e.preventDefault();
        session.clearInputs();
        setCraftingOpen(false);
        setCharacterOpen(false);
        setActiveStorage(null);
        setOptionsOpen(false);
        setWorldMapOpen((prev) => !prev);
        return;
      }

      if (e.code === 'KeyV') {
        e.preventDefault();
        setOptions((prev) => ({ ...prev, muted: !prev.muted }));
        return;
      }

      if (craftingOpen || characterOpen || activeStorage || worldMapOpen || optionsOpen) return;

      // Hotbar keys 1-8
      if (e.key >= '1' && e.key <= '8') {
        session.setHotbarIndex(Number(e.key) - 1);
        return;
      }

      // Interact [E] (edge-triggered)
      if (e.code === 'KeyE' && !e.repeat) {
        e.preventDefault();
        void session.interact();
        return;
      }

      // Quick-consume [F] (edge-triggered)
      if (e.code === 'KeyF' && !e.repeat) {
        e.preventDefault();
        session.quickConsume();
        setHud(session.getHudSnapshot());
        return;
      }

      // Space swing in facing direction (edge-triggered)
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        const p = session.world.player;
        session.triggerPrimaryAction(p.x + p.facingX * 96, p.y + p.facingY * 96);
        return;
      }

      // Movement keys
      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight'
      ) {
        session.keysHeld.add(e.code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      session.keysHeld.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [session, shellState, craftingOpen, characterOpen, activeStorage, worldMapOpen, optionsOpen]);

  const handleReturnTitle = useCallback(async () => {
    if (session) {
      await session.saveNow(true);
      session.clearInputs();
    }
    await refreshSavedWorlds();
    setSession(null);
    setHud(null);
    setCraftingOpen(false);
    setCharacterOpen(false);
    setActiveStorage(null);
    setWorldMapOpen(false);
    setOptionsOpen(false);
    setDevOpen(false);
    document.body.dataset.state = 'title';
    setShellState('title');
  }, [session, refreshSavedWorlds]);

  const isSimPaused =
    shellState !== 'playing' ||
    craftingOpen ||
    characterOpen ||
    Boolean(activeStorage) ||
    worldMapOpen ||
    optionsOpen;

  if (shellState === 'title' || !session || !hud) {
    return (
      <>
        <TitleScreen
          savedWorlds={savedWorlds}
          optionsOpen={optionsOpen}
          onStartNewWorld={handleStartNewWorld}
          onContinueWorld={(w) => void handleContinueWorld(w)}
          onDeleteWorld={(id) => void handleDeleteWorld(id)}
          onOpenOptions={() => setOptionsOpen(true)}
        />
        {optionsOpen && (
          <OptionsModal
            options={options}
            onChange={handleUpdateOptions}
            onClose={() => setOptionsOpen(false)}
          />
        )}
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Isolated WebGL2 Instanced World Canvas (Zero-Flash HD Preload Gate) */}
      <GameCanvas
        session={session}
        paused={isSimPaused}
        options={options}
        onHudTick={setHud}
        onPerfTick={setPerfStats}
        onRendererReady={({ isSoftwareWebGL: sw }) => setIsSoftwareWebGL(sw)}
      />

      {/* World-Matched Carved Frontier Perimeter HUD */}
      <GameHUD
        session={session}
        hud={hud}
        options={options}
        perfStats={perfStats}
        muted={options.muted}
        devOpen={devOpen}
        toast={toast}
        onSelectHotbar={(idx) => session.setHotbarIndex(idx)}
        onSwapSlots={(fromIdx, toIdx) => {
          session.swapSlots(fromIdx, toIdx);
          setHud(session.getHudSnapshot());
        }}
        onConsumeSlot={(idx) => {
          session.consumeSlot(idx);
          setHud(session.getHudSnapshot());
        }}
        onOpenCrafting={() => {
          session.clearInputs();
          setCharacterOpen(false);
          setActiveStorage(null);
          setWorldMapOpen(false);
          setOptionsOpen(false);
          setCraftingOpen(true);
        }}
        onOpenCharacter={() => {
          session.clearInputs();
          setCraftingOpen(false);
          setActiveStorage(null);
          setWorldMapOpen(false);
          setOptionsOpen(false);
          setCharacterOpen(true);
        }}
        onOpenWorldMap={() => {
          session.clearInputs();
          setCraftingOpen(false);
          setCharacterOpen(false);
          setActiveStorage(null);
          setOptionsOpen(false);
          setWorldMapOpen(true);
        }}
        onOpenOptions={() => {
          session.clearInputs();
          setCraftingOpen(false);
          setCharacterOpen(false);
          setActiveStorage(null);
          setWorldMapOpen(false);
          setOptionsOpen(true);
        }}
        onToggleDev={() => setDevOpen((prev) => !prev)}
        onSaveNow={() => void session.saveNow(false)}
        onToggleMute={() => setOptions((prev) => ({ ...prev, muted: !prev.muted }))}
        onPause={() => {
          session.clearInputs();
          setFrozenStats({ ...session.world.stats });
          document.body.dataset.state = 'paused';
          setShellState('paused');
        }}
        onTriggerInteract={() => void session.interact()}
      />

      {/* Character Progression, Skills, Perks & Equipped Gear Modal */}
      {characterOpen && (
        <CharacterModal
          hud={hud}
          onSpendAttribute={(attrId) => {
            session.spendAttributePoint(attrId);
            setHud(session.getHudSnapshot());
          }}
          onSpendPerk={(perkId) => {
            session.spendPerkPoint(perkId);
            setHud(session.getHudSnapshot());
          }}
          onEquipGearSlot={(slotIdx) => {
            session.equipArmorOrCharm(slotIdx);
            setHud(session.getHudSnapshot());
          }}
          onUnequipGear={(slotType) => {
            session.unequipArmorOrCharm(slotType);
            setHud(session.getHudSnapshot());
          }}
          onClose={() => setCharacterOpen(false)}
        />
      )}

      {/* Crafting & Inventory Modal */}
      {craftingOpen && (
        <CraftingModal
          hud={hud}
          onCraft={(recipeId) => {
            session.craft(recipeId);
            setHud(session.getHudSnapshot());
          }}
          onSwapSlots={(fromIdx, toIdx) => {
            session.swapSlots(fromIdx, toIdx);
            setHud(session.getHudSnapshot());
          }}
          onEquipSlot={(slotIdx) => {
            const activeIdx = session.equipSlot(slotIdx);
            setHud(session.getHudSnapshot());
            return activeIdx;
          }}
          onEquipGearSlot={(slotIdx) => {
            session.equipArmorOrCharm(slotIdx);
            setHud(session.getHudSnapshot());
          }}
          onConsumeSlot={(slotIdx) => {
            const consumed = session.consumeSlot(slotIdx);
            setHud(session.getHudSnapshot());
            return consumed;
          }}
          onClose={() => setCraftingOpen(false)}
        />
      )}

      {/* Supply Trunk Storage Modal */}
      {activeStorage && (
        <StorageModal
          title={activeStorage.title}
          containerId={activeStorage.containerId}
          hud={hud}
          chestSlots={session.getContainerSlots(activeStorage.containerId).map((s) =>
            s ? { ...s } : null
          )}
          onTransfer={(source, slotIdx) => {
            session.transferContainerSlot(activeStorage.containerId, source, slotIdx);
            setHud(session.getHudSnapshot());
          }}
          onSwapChestSlots={(fromIdx, toIdx) => {
            session.swapContainerSlot(activeStorage.containerId, fromIdx, toIdx);
            setHud(session.getHudSnapshot());
          }}
          onClose={() => setActiveStorage(null)}
        />
      )}

      {/* Connected Region World Map Modal */}
      {worldMapOpen && (
        <WorldMapModal
          session={session}
          onTravelRegion={(regionId) => {
            setWorldMapOpen(false);
            void session.transitionToRegion(regionId, 'waystone');
          }}
          onExpandDirection={(dir: Direction) => {
            session.expandFrontierFromCurrent(dir);
            setHud(session.getHudSnapshot());
          }}
          onClose={() => setWorldMapOpen(false)}
        />
      )}

      {/* Developer Workbench Drawer (World Editor, Live Defs, Config, Region, Debug, Console) */}
      {devOpen && (
        <DevWorkbench
          session={session}
          hud={hud}
          isSoftwareWebGL={isSoftwareWebGL}
          perfStats={perfStats}
          onRefreshHud={() => setHud(session.getHudSnapshot())}
          onSaveAll={async () => {
            await session.saveNow(false);
            setHud(session.getHudSnapshot());
          }}
          onClose={() => setDevOpen(false)}
        />
      )}

      {/* Pause & Game Over Status Modals */}
      {(shellState === 'paused' || shellState === 'gameover') && !optionsOpen && (
        <StatusModal
          mode={shellState}
          stats={frozenStats ?? hud.stats}
          worldSeed={hud.worldSeed}
          onResume={() => {
            session.clearInputs();
            document.body.dataset.state = 'playing';
            setShellState('playing');
          }}
          onOpenOptions={() => setOptionsOpen(true)}
          onSaveNow={() => void session.saveNow(false)}
          onRespawn={() => {
            session.respawnPlayer();
            setHud(session.getHudSnapshot());
            document.body.dataset.state = 'playing';
            setShellState('playing');
          }}
          onReturnTitle={() => void handleReturnTitle()}
        />
      )}

      {/* Options Modal (accessible from Title, Pause, and HUD) */}
      {optionsOpen && (
        <OptionsModal
          options={options}
          onChange={handleUpdateOptions}
          onClose={() => setOptionsOpen(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
