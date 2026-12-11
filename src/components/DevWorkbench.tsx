import {
  Check,
  Code2,
  Download,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Undo2,
  Upload,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createDefaultConfig, validateRegistries } from '../data/config';
import {
  BIOMES,
  CREATURES,
  CREATURE_ID_LIST,
  ITEMS,
  LANDMARKS,
  OBJECTS,
  OBJECT_ID_LIST,
  RECIPES,
  TILES,
  TILE_ID_LIST,
} from '../data/definitions';
import {
  applyDefinitionEdit,
  countActiveOverrides,
  exportOverridePack,
  getGroupMap,
  importOverridePack,
  isDefinitionOverridden,
  resetAllDefinitionOverrides,
  revertDefinitionEdit,
  type ContentGroupKey,
  type ContentOverridePack,
} from '../data/liveOverrides';
import type { CreatureDefId, ItemId, ObjectDefId, TileId } from '../data/types';
import type { GameSession, HudSnapshot } from '../engine/gameSession';
import type { RendererPerfStats } from '../renderer/webgl2WorldRenderer';
import { AssetIcon, type AssetIconKind } from './AssetIcon';
import {
  ActionButton,
  AssetInlineChip,
  AssetSlot,
  DropdownSelect,
  Panel,
  PanelHeader,
  SegmentedTabs,
  SliderControl,
  UI_CARD_CLASS,
  UiDivider,
  UiIcon,
} from './ui/GamePrimitives';

interface DevWorkbenchProps {
  session: GameSession;
  hud: HudSnapshot;
  isSoftwareWebGL: boolean;
  perfStats: RendererPerfStats | null;
  onRefreshHud: () => void;
  onSaveAll: () => Promise<void>;
  onClose: () => void;
}

type DevTab = 'editor' | 'defs' | 'config' | 'world' | 'debug' | 'console';

interface ConsoleEntry {
  text: string;
  level: 'info' | 'ok' | 'err';
}

const CONTENT_GROUPS: ReadonlyArray<{ id: ContentGroupKey; label: string }> = [
  { id: 'items', label: 'Items' },
  { id: 'objects', label: 'Objects' },
  { id: 'tiles', label: 'Tiles' },
  { id: 'creatures', label: 'Creatures' },
  { id: 'recipes', label: 'Recipes' },
  { id: 'biomes', label: 'Biomes' },
  { id: 'depths', label: 'Depths' },
  { id: 'landmarks', label: 'Landmarks' },
];

const GROUP_TO_ICON_KIND: Record<ContentGroupKey, AssetIconKind> = {
  items: 'item',
  objects: 'object',
  tiles: 'tile',
  creatures: 'creature',
  recipes: 'recipe',
  biomes: 'biome',
  depths: 'depth',
  landmarks: 'landmark',
};

const BRUSH_MODES = [
  { id: 'tile', label: 'Tile' },
  { id: 'object', label: 'Object' },
  { id: 'creature', label: 'Creature' },
  { id: 'erase', label: 'Erase' },
] as const;

const BRUSH_SIZES = [
  { id: '1', label: '1×1' },
  { id: '2', label: '2×2' },
  { id: '3', label: '3×3' },
] as const;

export function DevWorkbench({
  session,
  hud,
  isSoftwareWebGL,
  perfStats,
  onRefreshHud,
  onSaveAll,
  onClose,
}: DevWorkbenchProps) {
  const [tab, setTab] = useState<DevTab>('editor');
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [editRevision, setEditRevision] = useState(0);

  // Console state with command history (Up/Down arrow support)
  const [cmdInput, setCmdInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [logs, setLogs] = useState<ConsoleEntry[]>([
    { text: 'Stratawild Developer Console ready. Type "help", "perf", or "clear".', level: 'info' },
  ]);

  // Editor search filter
  const [brushSearch, setBrushSearch] = useState('');

  // Live Definition Editor state
  const [contentGroup, setContentGroup] = useState<ContentGroupKey>('items');
  const [selectedDefId, setSelectedDefId] = useState<string>('wood_pickaxe');
  const [defViewMode, setDefViewMode] = useState<'fields' | 'json'>('fields');
  const [jsonDraft, setJsonDraft] = useState('');
  const [defError, setDefError] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const contentMap = useMemo(
    () => getGroupMap(contentGroup),
    [contentGroup, editRevision]
  );
  const contentKeys = useMemo(() => Object.keys(contentMap), [contentMap]);
  const activeDefId = contentMap[selectedDefId] ? selectedDefId : contentKeys[0];
  const activeDef = contentMap[activeDefId];

  useEffect(() => {
    if (activeDef) {
      setJsonDraft(JSON.stringify(activeDef, null, 2));
      setDefError(null);
    }
  }, [contentGroup, activeDefId, editRevision]);

  const validationIssues = useMemo(() => validateRegistries(), [editRevision]);
  const overrideCount = countActiveOverrides();
  const hasUnsaved = session.unsavedEditsCount > 0;

  const bumpEdits = () => {
    setEditRevision((r) => r + 1);
    setJustSaved(false);
    onRefreshHud();
  };

  const handleSaveAllClick = async () => {
    setSaving(true);
    await onSaveAll();
    setSaving(false);
    setJustSaved(true);
    setEditRevision((r) => r + 1);
    window.setTimeout(() => setJustSaved(false), 2000);
  };

  const applyFieldChange = (fieldKey: string, value: unknown) => {
    if (!activeDef) return;
    const next = { ...activeDef, [fieldKey]: value };
    const res = applyDefinitionEdit(contentGroup, activeDefId, next);
    if (!res.ok) {
      setDefError(res.error ?? 'Validation failed; edit rolled back.');
      return;
    }
    setDefError(null);
    session.markConfigOrDefEdited();
    bumpEdits();
  };

  const applyRawJson = () => {
    try {
      const parsed = JSON.parse(jsonDraft) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setDefError('Definition JSON must be an object.');
        return;
      }
      const res = applyDefinitionEdit(contentGroup, activeDefId, parsed);
      if (!res.ok) {
        setDefError(res.error ?? 'Registry validation failed; edit rolled back.');
        return;
      }
      setDefError(null);
      session.markConfigOrDefEdited();
      bumpEdits();
    } catch (err) {
      setDefError(err instanceof Error ? err.message : 'Invalid JSON syntax');
    }
  };

  const handleExportPack = () => {
    const pack = exportOverridePack();
    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stratawild-edits-${hud.worldSeed.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPackFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ContentOverridePack;
      const res = importOverridePack(parsed);
      if (!res.ok) {
        setDefError(res.error ?? 'Import failed validation.');
        return;
      }
      setDefError(null);
      session.markConfigOrDefEdited();
      bumpEdits();
    } catch {
      setDefError('Could not read JSON edit pack.');
    }
  };

  const runCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setCmdHistory((prev) => [trimmed, ...prev.filter((c) => c !== trimmed)].slice(0, 30));
    setHistoryCursor(-1);

    if (trimmed.toLowerCase() === 'clear') {
      setLogs([{ text: 'Console cleared.', level: 'info' }]);
      setCmdInput('');
      return;
    }

    if (trimmed.toLowerCase() === 'perf') {
      const line = perfStats
        ? `WebGL2 ${perfStats.isSoftwareWebGL ? 'SW' : 'GPU'} · ${perfStats.fps} FPS (${perfStats.frameMs}ms) · DPR ${perfStats.effectiveDpr}x · HD Atlas ${perfStats.hdSlicesUploaded}/${perfStats.totalManifestSlices} (${perfStats.atlasBakeMs}ms bake) · Instances T:${perfStats.tileInstances} S:${perfStats.spriteInstances} FX:${perfStats.fxInstances}`
        : 'Renderer metrics initializing...';
      setLogs((prev) => [
        ...prev.slice(-40),
        { text: `> ${trimmed}`, level: 'info' },
        { text: line, level: 'ok' },
      ]);
      setCmdInput('');
      return;
    }

    const res = session.executeConsoleCommand(trimmed);
    setLogs((prev) => [
      ...prev.slice(-40),
      { text: `> ${trimmed}`, level: 'info' },
      ...(res.text ? [res] : []),
    ]);
    setCmdInput('');
    bumpEdits();
  };

  const toggleDebug = (key: keyof typeof session.debug) => {
    const cur = session.debug[key];
    if (typeof cur === 'boolean') {
      (session.debug[key] as boolean) = !cur;
      onRefreshHud();
    }
  };

  const updateGameplayConfig = <K extends keyof typeof session.world.configSnapshot.gameplay>(
    key: K,
    value: number
  ) => {
    session.world.configSnapshot.gameplay[key] = value;
    session.markConfigOrDefEdited();
    bumpEdits();
  };

  const updateWorldGenConfig = <K extends keyof typeof session.world.configSnapshot.worldGen>(
    key: K,
    value: number
  ) => {
    session.world.configSnapshot.worldGen[key] = value;
    session.markConfigOrDefEdited();
    bumpEdits();
  };

  const query = brushSearch.trim().toLowerCase();
  const filteredTiles = TILE_ID_LIST.filter(
    (id) => !query || TILES[id].name.toLowerCase().includes(query) || id.includes(query)
  );
  const filteredObjects = OBJECT_ID_LIST.filter(
    (id) =>
      !query ||
      OBJECTS[id].name.toLowerCase().includes(query) ||
      OBJECTS[id].category.includes(query) ||
      id.includes(query)
  );
  const filteredCreatures = CREATURE_ID_LIST.filter(
    (id) => !query || CREATURES[id].name.toLowerCase().includes(query) || id.includes(query)
  );

  // Extract editable primitive fields from the active definition for clean mid-run form editing
  const editableFields = useMemo(() => {
    if (!activeDef) return [];
    return Object.entries(activeDef).filter(([key, val]) => {
      if (key === 'id' || key === 'assetId') return false;
      const t = typeof val;
      return t === 'string' || t === 'number' || t === 'boolean';
    });
  }, [activeDef]);

  const navTabs = useMemo(
    () =>
      [
        { id: 'editor', label: 'World Editor' },
        { id: 'defs', label: `Defs${overrideCount > 0 ? ` (${overrideCount})` : ''}` },
        { id: 'config', label: 'Config' },
        { id: 'world', label: 'Region' },
        { id: 'debug', label: 'Debug' },
        { id: 'console', label: 'Console' },
      ] as ReadonlyArray<{ id: DevTab; label: string }>,
    [overrideCount]
  );

  // Live summary metadata & visual drop/ingredient chips for the currently inspected definition
  const defSummary = useMemo(() => {
    if (!activeDef) return null;
    const displayName =
      typeof activeDef.name === 'string'
        ? activeDef.name
        : contentGroup === 'recipes'
          ? ITEMS[(activeDef.outputItemId as ItemId) ?? 'wood_pickaxe']?.name ?? activeDefId
          : activeDefId;

    let meta = activeDefId;
    let tier: number | undefined;
    let chips: Array<{ kind: AssetIconKind; id: string; label: string; meta?: string }> = [];

    if (contentGroup === 'items') {
      const it = ITEMS[activeDefId as ItemId];
      if (it) {
        tier = it.toolTier;
        meta = [
          it.category,
          it.toolTier ? `Tier ${it.toolTier}` : null,
          it.harvestPower ? `${it.harvestPower} Power` : null,
          it.combatDamage ? `${it.combatDamage} DMG` : null,
        ]
          .filter(Boolean)
          .join(' · ');
      }
    } else if (contentGroup === 'objects') {
      const obj = OBJECTS[activeDefId as ObjectDefId];
      if (obj) {
        tier = obj.requiredToolTier;
        meta = `${obj.category} · ${obj.maxHp} HP${obj.requiredToolTier > 0 ? ` · Tier ${obj.requiredToolTier}` : ''}`;
        chips = obj.drops.map((d) => ({
          kind: 'item',
          id: d.itemId,
          label: ITEMS[d.itemId]?.name ?? d.itemId,
          meta: d.min === d.max ? `×${d.min}` : `×${d.min}–${d.max}`,
        }));
      }
    } else if (contentGroup === 'tiles') {
      const tile = TILES[activeDefId as TileId];
      if (tile) {
        tier = tile.excavatable ? tile.requiredToolTier : undefined;
        meta = tile.walkable
          ? `Walkable · ${Math.round(tile.speedMultiplier * 100)}% speed`
          : 'Impassable / Water';
        if (tile.excavateDrop) {
          chips = [
            {
              kind: 'item',
              id: tile.excavateDrop.itemId,
              label: ITEMS[tile.excavateDrop.itemId]?.name ?? tile.excavateDrop.itemId,
              meta: `×${tile.excavateDrop.min}`,
            },
          ];
        }
      }
    } else if (contentGroup === 'creatures') {
      const cr = CREATURES[activeDefId as CreatureDefId];
      if (cr) {
        meta = `${cr.behavior.replace('_', ' ')} · ${cr.maxHp} HP · ${cr.contactDamage} DMG`;
        chips = cr.drops.map((d) => ({
          kind: 'item',
          id: d.itemId,
          label: ITEMS[d.itemId]?.name ?? d.itemId,
          meta: `×${d.min}`,
        }));
      }
    } else if (contentGroup === 'recipes') {
      const rec = RECIPES.find((r) => r.id === activeDefId);
      if (rec) {
        meta = `${rec.category} · Crafts ×${rec.outputCount}`;
        chips = rec.ingredients.map((ing) => ({
          kind: 'item',
          id: ing.itemId,
          label: ITEMS[ing.itemId]?.name ?? ing.itemId,
          meta: `×${ing.count}`,
        }));
      }
    } else if (contentGroup === 'biomes') {
      const bm = BIOMES[activeDefId as keyof typeof BIOMES];
      if (bm) {
        meta = `Primary tile: ${TILES[bm.primaryTile]?.name ?? bm.primaryTile}`;
      }
    }

    return { displayName, meta, tier, chips };
  }, [activeDef, activeDefId, contentGroup, editRevision]);

  const activeRegionNode = session.world.topology[session.activeRegion.regionId];

  return (
    <Panel
      as="aside"
      variant="console"
      className={`fixed top-16 right-4 bottom-20 z-30 flex flex-col overflow-hidden pointer-events-auto transition-[width] duration-150 ${
        expanded ? 'w-[600px]' : 'w-[468px]'
      } max-w-[calc(100vw-2rem)]`}
      aria-label="Developer Workbench"
    >
      {/* Standardized Panel Header */}
      <PanelHeader
        icon={<UiIcon id="ui_icon_workbench" fallback={Wrench} className="w-4 h-4 text-[#e0a84c]" />}
        title="Live Studio & Workbench"
        subtitle={<span className="font-mono-num">WebGL2 {isSoftwareWebGL ? 'SW' : 'GPU'}</span>}
        actions={
          <ActionButton
            variant="subtle"
            size="sm"
            onClick={() => setExpanded((e) => !e)}
            aria-label={expanded ? 'Collapse workbench width' : 'Expand workbench width'}
          >
            {expanded ? 'Compact' : 'Wide'}
          </ActionButton>
        }
        onClose={onClose}
        closeLabel="Close Developer Workbench"
      />

      {/* Standardized Single-Line Navigation Tabs */}
      <div className="px-3 py-2 border-b border-[#c9b78f]/15 bg-[#151b18] shrink-0 overflow-x-auto">
        <SegmentedTabs
          options={navTabs}
          value={tab}
          onChange={setTab}
          ariaLabel="Developer workbench sections"
        />
      </div>

      {/* Main Scrollable Body */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* ======================== WORLD EDITOR TAB ======================== */}
        {tab === 'editor' && (
          <div className="flex-1 min-h-0 flex flex-col p-4 gap-3 overflow-hidden">
            {/* Primary Brush Activation + Undo Row */}
            <div className="flex items-center gap-2 shrink-0">
              <ActionButton
                variant={session.editor.enabled ? 'primary' : 'secondary'}
                onClick={() => {
                  session.editor.enabled = !session.editor.enabled;
                  onRefreshHud();
                }}
                className="flex-1 py-2.5"
              >
                {session.editor.enabled
                  ? 'Brush Active — Click or Drag on Map'
                  : 'Enable World Brush'}
              </ActionButton>

              <ActionButton
                variant="secondary"
                disabled={!session.canUndoEditor()}
                onClick={() => {
                  session.undoEditorStroke();
                  bumpEdits();
                }}
                title="Undo last stroke (Ctrl+Z)"
                aria-label="Undo last world edit stroke"
                className="py-2.5"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </ActionButton>
            </div>

            {/* Standardized Mode Selector + Brush Size Selector */}
            <div className="flex items-center justify-between gap-2 shrink-0">
              <SegmentedTabs
                variant="inset"
                options={BRUSH_MODES}
                value={session.editor.mode}
                onChange={(m) => {
                  session.editor.mode = m;
                  session.editor.enabled = true;
                  onRefreshHud();
                }}
                ariaLabel="World editor brush mode"
                className="flex-1 grid grid-cols-4"
              />

              {session.editor.mode !== 'creature' && (
                <SegmentedTabs
                  variant="inset"
                  options={BRUSH_SIZES}
                  value={String(session.editor.brushSize) as '1' | '2' | '3'}
                  onChange={(sz) => {
                    session.editor.brushSize = Number(sz) as 1 | 2 | 3;
                    onRefreshHud();
                  }}
                  ariaLabel="Brush footprint size"
                  className="shrink-0"
                />
              )}
            </div>

            {/* Search Filter (when not Erase) */}
            {session.editor.mode !== 'erase' && (
              <div className="relative shrink-0">
                <Search className="w-3.5 h-3.5 text-[#8a867c] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={brushSearch}
                  onChange={(e) => setBrushSearch(e.target.value)}
                  placeholder={`Filter ${session.editor.mode}s...`}
                  aria-label={`Filter ${session.editor.mode} palette`}
                  className="w-full pl-8 pr-3 py-2 rounded bg-[var(--ui-bg-slot)] border border-[#c9b78f]/20 text-xs text-[#f2ecdd] placeholder-[#78756c] focus:outline-none focus:border-[#e0a84c]"
                />
              </div>
            )}

            {/* Standardized Scrollable Asset Palette (Real 1:1 WebGL2 Tile, Block & Creature Icons) */}
            <div className="flex-1 min-h-0 overflow-y-auto pr-1">
              {session.editor.mode === 'erase' && (
                <div className={`p-4 text-xs text-[#cfc9b9] leading-relaxed ${UI_CARD_CLASS}`}>
                  Erase mode removes objects, walls, flora, and landmarks inside the{' '}
                  <span className="font-mono-num text-[#f5c76e]">
                    {session.editor.brushSize}×{session.editor.brushSize}
                  </span>{' '}
                  cursor footprint. Ground terrain tiles remain intact. Use{' '}
                  <span className="font-mono-num text-[#f5eedc]">Undo</span> or{' '}
                  <span className="font-mono-num text-[#f5eedc]">Ctrl+Z</span> to revert any stroke.
                </div>
              )}

              {session.editor.mode === 'tile' && (
                <div className="grid grid-cols-2 auto-rows-max gap-2">
                  {filteredTiles.map((tId: TileId) => {
                    const def = TILES[tId];
                    const selected = session.editor.selectedTileId === tId;
                    return (
                      <button
                        key={tId}
                        type="button"
                        onClick={() => {
                          session.editor.selectedTileId = tId;
                          session.editor.enabled = true;
                          onRefreshHud();
                        }}
                        className={`min-h-[52px] p-2 rounded text-left border cursor-pointer flex items-center gap-2.5 ${
                          selected
                            ? 'bg-[var(--ui-bg-slot-active)] border-[#e0a84c] text-[#f5eedc]'
                            : 'bg-[var(--ui-bg-card)] border-[#c9b78f]/16 text-[#cfc9b9] hover:border-[#c9b78f]/42'
                        }`}
                      >
                        <AssetSlot kind="tile" id={tId} size="sm" active={selected} />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium leading-tight truncate">{def.name}</div>
                          <div className="text-[10px] text-[#8f8b80] leading-tight mt-0.5 truncate">
                            {def.walkable ? `${Math.round(def.speedMultiplier * 100)}% speed` : 'Solid / Water'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {session.editor.mode === 'object' && (
                <div className="grid grid-cols-2 auto-rows-max gap-2">
                  {filteredObjects.map((oId: ObjectDefId) => {
                    const def = OBJECTS[oId];
                    const selected = session.editor.selectedObjectId === oId;
                    return (
                      <button
                        key={oId}
                        type="button"
                        onClick={() => {
                          session.editor.selectedObjectId = oId;
                          session.editor.enabled = true;
                          onRefreshHud();
                        }}
                        className={`min-h-[52px] p-2 rounded text-left border cursor-pointer flex items-center gap-2.5 ${
                          selected
                            ? 'bg-[var(--ui-bg-slot-active)] border-[#e0a84c] text-[#f5eedc]'
                            : 'bg-[var(--ui-bg-card)] border-[#c9b78f]/16 text-[#cfc9b9] hover:border-[#c9b78f]/42'
                        }`}
                      >
                        <AssetSlot
                          kind="object"
                          id={oId}
                          size="sm"
                          tier={def.requiredToolTier}
                          active={selected}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium leading-tight truncate">{def.name}</div>
                          <div className="text-[10px] text-[#8f8b80] leading-tight mt-0.5 capitalize truncate">
                            {def.category}
                            {def.requiredToolTier > 0 ? ` · T${def.requiredToolTier}` : ''}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {session.editor.mode === 'creature' && (
                <div className="flex flex-col gap-2">
                  {filteredCreatures.map((cId: CreatureDefId) => {
                    const def = CREATURES[cId];
                    const selected = session.editor.selectedCreatureId === cId;
                    return (
                      <button
                        key={cId}
                        type="button"
                        onClick={() => {
                          session.editor.selectedCreatureId = cId;
                          session.editor.enabled = true;
                          onRefreshHud();
                        }}
                        className={`p-2.5 rounded text-left border cursor-pointer flex items-center gap-3 ${
                          selected
                            ? 'bg-[var(--ui-bg-slot-active)] border-[#e0a84c]'
                            : 'bg-[var(--ui-bg-card)] border-[#c9b78f]/16 hover:border-[#c9b78f]/42'
                        }`}
                      >
                        <AssetSlot kind="creature" id={cId} size="md" active={selected} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#f5eedc] truncate">
                              {def.name}
                            </span>
                            <span className="font-mono-num text-[10px] text-[#e6c37a] shrink-0">
                              {def.maxHp} HP · {def.contactDamage} DMG
                            </span>
                          </div>
                          <p className="text-[11px] text-[#9b9689] mt-0.5 leading-snug">
                            {def.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================== LIVE DEFINITION EDITOR TAB ======================== */}
        {tab === 'defs' && (
          <div className="flex-1 min-h-0 flex flex-col p-4 gap-3 overflow-hidden">
            {/* Validation + Pack Export/Import Row */}
            <div className={`flex items-center justify-between gap-2 px-3 py-2 shrink-0 ${UI_CARD_CLASS}`}>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#b8b3a6]">Validation:</span>
                <span
                  className={`font-mono-num font-semibold ${
                    validationIssues.length === 0 ? 'text-[#86efac]' : 'text-[#fde047]'
                  }`}
                >
                  {validationIssues.length === 0 ? 'PASS (0)' : `${validationIssues.length} warn`}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <ActionButton size="sm" onClick={handleExportPack} title="Export edited definitions as JSON pack">
                  <Download className="w-3 h-3" />
                  <span>Export</span>
                </ActionButton>
                <ActionButton
                  size="sm"
                  onClick={() => importInputRef.current?.click()}
                  title="Import JSON definition pack"
                >
                  <Upload className="w-3 h-3" />
                  <span>Import</span>
                </ActionButton>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImportPackFile(f);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            {/* Category Selector */}
            <div className="shrink-0 flex flex-wrap gap-1">
              {CONTENT_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setContentGroup(g.id);
                    setSelectedDefId('');
                  }}
                  className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
                    contentGroup === g.id
                      ? 'bg-[var(--ui-accent)] text-[#14120e] font-semibold'
                      : 'bg-[var(--ui-bg-card)] text-[#b5b0a2] hover:text-[#f2ecdd]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {/* Definition Selector + Form/JSON Switch + Revert */}
            <div className="flex items-center gap-2 shrink-0">
              <DropdownSelect
                ariaLabel="Select content definition to edit"
                value={activeDefId}
                onChange={setSelectedDefId}
                className="flex-1 min-w-0"
                options={contentKeys.map((k) => ({
                  value: k,
                  label: k,
                  badge: isDefinitionOverridden(contentGroup, k) ? '*' : undefined,
                }))}
              />

              <div className="flex items-center p-0.5 rounded bg-[var(--ui-bg-slot)] border border-[#c9b78f]/20 shrink-0">
                <button
                  type="button"
                  onClick={() => setDefViewMode('fields')}
                  title="Structured Field Editor"
                  className={`p-1.5 rounded cursor-pointer ${
                    defViewMode === 'fields'
                      ? 'bg-[var(--ui-bg-slot-active)] text-[#f5c76e]'
                      : 'text-[#8f8b80] hover:text-[#f2ecdd]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDefViewMode('json')}
                  title="Raw JSON Editor"
                  className={`p-1.5 rounded cursor-pointer ${
                    defViewMode === 'json'
                      ? 'bg-[var(--ui-bg-slot-active)] text-[#f5c76e]'
                      : 'text-[#8f8b80] hover:text-[#f2ecdd]'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {isDefinitionOverridden(contentGroup, activeDefId) && (
                <button
                  type="button"
                  onClick={() => {
                    revertDefinitionEdit(contentGroup, activeDefId);
                    session.markConfigOrDefEdited();
                    bumpEdits();
                  }}
                  title="Revert this definition to default"
                  aria-label={`Revert ${activeDefId} to default`}
                  className="p-2 rounded bg-[#232b26] hover:bg-[#332724] border border-[#c9b78f]/20 text-[#f5c76e] cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Live Visual Preview Header (Matches Game UI AssetSlot 1:1) */}
            {defSummary && (
              <div className={`p-2.5 flex items-start gap-3 shrink-0 ${UI_CARD_CLASS}`}>
                <AssetSlot
                  kind={GROUP_TO_ICON_KIND[contentGroup]}
                  id={activeDefId}
                  size="lg"
                  tier={defSummary.tier}
                  active={isDefinitionOverridden(contentGroup, activeDefId)}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-[#f5eedc] truncate">
                      {defSummary.displayName}
                    </span>
                    <span className="font-mono-num text-[10px] text-[#8f8b80] shrink-0">
                      {activeDefId}
                    </span>
                  </div>
                  <div className="text-xs text-[#a8a396] capitalize mt-0.5 truncate">
                    {defSummary.meta}
                  </div>
                  {defSummary.chips.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5">
                      {defSummary.chips.map((ch, idx) => (
                        <AssetInlineChip
                          key={`${ch.id}-${idx}`}
                          kind={ch.kind}
                          id={ch.id}
                          label={ch.label}
                          meta={ch.meta}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {defError && (
              <div className="px-3 py-2 rounded bg-[#2b1717] border border-[#ef4444]/50 text-xs text-[#fecaca] shrink-0">
                {defError}
              </div>
            )}

            {/* Structured Mid-Run Field Editor OR Raw JSON Editor */}
            <div className="flex-1 min-h-0 overflow-y-auto pr-1">
              {defViewMode === 'fields' && activeDef ? (
                <div className="grid grid-cols-2 auto-rows-max gap-2">
                  {editableFields.map(([fieldKey, val]) => {
                    const inputId = `def-field-${contentGroup}-${activeDefId}-${fieldKey}`;

                    if (typeof val === 'boolean') {
                      return (
                        <div
                          key={fieldKey}
                          className="px-2.5 py-2 rounded bg-[var(--ui-bg-card)] border border-[#c9b78f]/14 flex items-center justify-between gap-2"
                        >
                          <span className="font-mono-num text-[11px] text-[#d6d1c3] truncate">
                            {fieldKey}
                          </span>
                          <button
                            type="button"
                            onClick={() => applyFieldChange(fieldKey, !val)}
                            aria-label={`Toggle ${activeDefId} ${fieldKey}`}
                            className={`px-2.5 py-0.5 rounded text-[11px] font-semibold cursor-pointer shrink-0 ${
                              val
                                ? 'bg-[#314a35] text-[#bbf7d0] border border-[#5da863]/50'
                                : 'bg-[#232725] text-[#9b9689] border border-[#c9b78f]/15'
                            }`}
                          >
                            {val ? 'true' : 'false'}
                          </button>
                        </div>
                      );
                    }

                    if (typeof val === 'number') {
                      return (
                        <div
                          key={fieldKey}
                          className="px-2.5 py-2 rounded bg-[var(--ui-bg-card)] border border-[#c9b78f]/14 flex flex-col gap-1"
                        >
                          <label
                            htmlFor={inputId}
                            className="font-mono-num text-[11px] text-[#a5a092] truncate"
                          >
                            {fieldKey}
                          </label>
                          <input
                            id={inputId}
                            type="number"
                            step={val % 1 !== 0 ? 0.05 : 1}
                            value={val}
                            aria-label={`Edit ${activeDefId} ${fieldKey}`}
                            onChange={(e) => {
                              const parsed = Number(e.target.value);
                              if (!Number.isNaN(parsed)) applyFieldChange(fieldKey, parsed);
                            }}
                            className="w-full px-2 py-1 rounded bg-[var(--ui-bg-slot)] border border-[#c9b78f]/25 text-right font-mono-num text-xs text-[#f5eedc] focus:outline-none focus:border-[#e0a84c]"
                          />
                        </div>
                      );
                    }

                    const isHexColor = typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val);
                    const isCompactString =
                      isHexColor || (typeof val === 'string' && val.length <= 14 && fieldKey !== 'name');

                    return (
                      <div
                        key={fieldKey}
                        className={`px-2.5 py-2 rounded bg-[var(--ui-bg-card)] border border-[#c9b78f]/14 flex flex-col gap-1 ${
                          isCompactString ? '' : 'col-span-2'
                        }`}
                      >
                        <label
                          htmlFor={inputId}
                          className="font-mono-num text-[11px] text-[#a5a092] truncate"
                        >
                          {fieldKey}
                        </label>
                        <div className="flex items-center gap-1.5">
                          {isHexColor && (
                            <input
                              type="color"
                              value={val}
                              aria-label={`Color picker for ${fieldKey}`}
                              onChange={(e) => applyFieldChange(fieldKey, e.target.value)}
                              className="w-7 h-7 rounded bg-transparent border border-[#c9b78f]/25 cursor-pointer shrink-0"
                            />
                          )}
                          <input
                            id={inputId}
                            type="text"
                            value={String(val)}
                            aria-label={`Edit ${activeDefId} ${fieldKey}`}
                            onChange={(e) => applyFieldChange(fieldKey, e.target.value)}
                            className="flex-1 min-w-0 px-2 py-1 rounded bg-[var(--ui-bg-slot)] border border-[#c9b78f]/22 text-xs text-[#f5eedc] focus:outline-none focus:border-[#e0a84c]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5 h-full">
                  <textarea
                    value={jsonDraft}
                    onChange={(e) => setJsonDraft(e.target.value)}
                    spellCheck={false}
                    aria-label="Raw JSON definition editor"
                    className="flex-1 min-h-[240px] p-3 rounded bg-[var(--ui-bg-slot)] border border-[#c9b78f]/22 font-mono-num text-xs text-[#d6e0d0] leading-relaxed focus:outline-none focus:border-[#e0a84c] resize-none"
                  />
                  <ActionButton variant="primary" onClick={applyRawJson} className="w-full">
                    Apply JSON Edit Live
                  </ActionButton>
                </div>
              )}
            </div>

            {overrideCount > 0 && (
              <ActionButton
                variant="danger"
                size="sm"
                onClick={() => {
                  resetAllDefinitionOverrides();
                  session.markConfigOrDefEdited();
                  bumpEdits();
                }}
                className="w-full"
              >
                Reset All {overrideCount} Edited Definitions to Baseline
              </ActionButton>
            )}
          </div>
        )}

        {/* ======================== CONFIG EDITOR TAB ======================== */}
        {tab === 'config' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#f2ecdd]">Live Gameplay Parameters</span>
              <ActionButton
                size="sm"
                onClick={() => {
                  session.world.configSnapshot = createDefaultConfig();
                  session.markConfigOrDefEdited();
                  bumpEdits();
                }}
              >
                Reset Defaults
              </ActionButton>
            </div>

            <div className="flex flex-col gap-2.5">
              {(
                [
                  ['playerMoveSpeed', 'Player Speed (px/s)', 180, 520, 10],
                  ['playerSprintMultiplier', 'Sprint Multiplier', 1.0, 2.0, 0.05],
                  ['miningSpeedMultiplier', 'Mining Speed Multiplier', 0.5, 4.0, 0.1],
                  ['interactReachTiles', 'Interact / Swing Reach (tiles)', 1.5, 4.5, 0.25],
                  ['dayLengthSeconds', 'Day Length (sec)', 30, 600, 15],
                  ['difficultyScale', 'Enemy Difficulty Scale', 0.5, 2.5, 0.1],
                  ['maxConcurrentEnemyAttackers', 'Attack Token Pool Cap', 1, 6, 1],
                ] as const
              ).map(([key, label, min, max, step]) => {
                const val = session.world.configSnapshot.gameplay[key];
                return (
                  <Panel key={key} variant="inset" className="p-3">
                    <SliderControl
                      label={label}
                      min={min}
                      max={max}
                      step={step}
                      value={val}
                      valueLabel={String(val)}
                      onChange={(next) => updateGameplayConfig(key, next)}
                    />
                  </Panel>
                );
              })}
            </div>

            <UiDivider className="my-0.5" />

            <div className="flex flex-col gap-2.5">
              <span className="text-xs font-semibold text-[#f2ecdd]">
                Generation Parameters (Applies to Newly Generated / Regenerated Regions)
              </span>
              {(
                [
                  ['mineralRichnessMultiplier', 'Mineral Richness', 0.4, 2.5, 0.1],
                  ['floraDensityMultiplier', 'Flora Density', 0.4, 2.5, 0.1],
                  ['ruinClusterChance', 'Modular Ruin Chance', 0.0, 1.0, 0.05],
                ] as const
              ).map(([key, label, min, max, step]) => {
                const val = session.world.configSnapshot.worldGen[key];
                return (
                  <Panel key={key} variant="inset" className="p-3">
                    <SliderControl
                      label={label}
                      min={min}
                      max={max}
                      step={step}
                      value={val}
                      valueLabel={String(val)}
                      onChange={(next) => updateWorldGenConfig(key, next)}
                    />
                  </Panel>
                );
              })}
            </div>
          </div>
        )}

        {/* ======================== REGION / WORLD TAB ======================== */}
        {tab === 'world' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col gap-3.5 text-xs">
            <div className={`p-3.5 flex items-start gap-3 ${UI_CARD_CLASS}`}>
              {activeRegionNode && (
                <AssetSlot kind="biome" id={activeRegionNode.biomeId} size="lg" active />
              )}
              <div className="flex flex-col gap-1 font-mono-num text-[11px] text-[#d6d1c3] min-w-0">
                <div className="font-sans text-sm font-semibold text-[#f5eedc]">
                  {hud.regionName} · {hud.biomeName}
                </div>
                <div>World Seed: {hud.worldSeed} (#{session.world.numericSeed})</div>
                <div>Region ID: {hud.regionId} · Seed {hud.regionSeed}</div>
                <div>
                  Grid: {session.activeRegion.width}×{session.activeRegion.height} @{' '}
                  {session.world.configSnapshot.worldGen.tileSizePx}px
                </div>
                <div>
                  Objects: {session.activeRegion.objects.length} · Creatures: {hud.creatureCount} ·
                  Modified: {session.activeRegion.modifiedByPlayer ? 'Yes' : 'No'}
                </div>
              </div>
            </div>

            <ActionButton
              onClick={() => {
                session.regenerateActiveRegion();
                bumpEdits();
              }}
              className="w-full py-2.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Regenerate Active Region from Seed</span>
            </ActionButton>

            <div className="flex flex-col gap-2">
              <div className="text-[#b5b0a2] font-semibold">Handcrafted Landmarks in Region</div>
              {session.activeRegion.landmarksPlaced.map((lm, i) => (
                <div
                  key={i}
                  className={`px-3 py-2 flex items-center justify-between gap-2.5 ${UI_CARD_CLASS}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AssetSlot kind="landmark" id={lm.landmarkId} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#f2ecdd] truncate">
                        {LANDMARKS[lm.landmarkId]?.name ?? lm.landmarkId}
                      </div>
                      <div className="font-mono-num text-[10px] text-[#8f8b80] truncate">
                        {lm.landmarkId}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-num text-[11px] text-[#a5a092] shrink-0">
                    ({lm.tx}, {lm.ty})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ======================== DEBUG OVERLAYS & ENTITIES TAB ======================== */}
        {tab === 'debug' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col gap-3.5 text-xs">
            {/* Live Performance & Single-Pass Atlas Diagnostics */}
            <div className={`p-3 flex flex-col gap-2 ${UI_CARD_CLASS}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#f2ecdd]">
                  Performance &amp; Atlas Diagnostics
                </span>
                <span className="font-mono-num text-[11px] text-[#86efac]">
                  {perfStats
                    ? `${perfStats.fps} FPS · ${perfStats.frameMs} ms`
                    : 'Measuring...'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono-num text-[11px] text-[#c5bfb0]">
                <div>
                  Backend: <span className="text-[#f5eedc]">WebGL2 {isSoftwareWebGL ? 'SW' : 'GPU'}</span>
                </div>
                <div>
                  Scale: <span className="text-[#f5eedc]">{perfStats ? `${perfStats.effectiveDpr}×` : '1×'}</span>
                </div>
                <div>
                  HD Slices:{' '}
                  <span className="text-[#e6c37a]">
                    {perfStats
                      ? `${perfStats.hdSlicesUploaded}/${perfStats.totalManifestSlices}`
                      : '—'}
                  </span>
                </div>
                <div>
                  Atlas Bake:{' '}
                  <span className="text-[#f5eedc]">
                    {perfStats ? `${perfStats.atlasBakeMs} ms` : '—'}
                  </span>
                </div>
                <div className="col-span-2 pt-1 border-t border-[#c9b78f]/12 text-[#a5a092]">
                  Instances — Tiles:{' '}
                  <span className="text-[#f5eedc]">{perfStats?.tileInstances ?? 0}</span> · Sprites:{' '}
                  <span className="text-[#f5eedc]">{perfStats?.spriteInstances ?? 0}</span> · FX:{' '}
                  <span className="text-[#f5eedc]">{perfStats?.fxInstances ?? 0}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['showGrid', 'Tile Grid'],
                  ['showCollisions', 'Collision Footprints'],
                  ['showCoords', 'Tile Coords'],
                  ['showHardness', 'Mining Tiers'],
                  ['showRegionBounds', 'Region Bounds'],
                  ['simPaused', 'Pause Sim'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleDebug(key)}
                  className={`px-3 py-2.5 rounded border text-xs font-medium text-left cursor-pointer ${
                    session.debug[key]
                      ? 'bg-[var(--ui-bg-slot-active)] border-[#e0a84c] text-[#f5eedc]'
                      : 'bg-[var(--ui-bg-card)] border-[#c9b78f]/15 text-[#a5a092] hover:border-[#c9b78f]/35'
                  }`}
                >
                  {label}: {session.debug[key] ? 'ON' : 'OFF'}
                </button>
              ))}
            </div>

            <Panel variant="inset" className="p-3">
              <SliderControl
                label="Time of Day Scrub"
                min={0}
                max={0.99}
                step={0.01}
                value={session.world.timeOfDay}
                valueLabel={session.world.timeOfDay.toFixed(2)}
                onChange={(next) => {
                  session.world.timeOfDay = next;
                  onRefreshHud();
                }}
              />
            </Panel>

            <div className="flex flex-col gap-2">
              <div className="text-[#b5b0a2] font-semibold">
                Runtime Creatures ({session.activeRegion.creatures.length})
              </div>
              {session.activeRegion.creatures.length === 0 ? (
                <div className="text-[#7d7a70]">No creatures in current region.</div>
              ) : (
                session.activeRegion.creatures.map((c) => (
                  <div
                    key={c.uid}
                    className={`px-3 py-2 flex items-center justify-between gap-2.5 ${UI_CARD_CLASS}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AssetSlot kind="creature" id={c.defId} size="sm" />
                      <span className="text-xs font-medium text-[#f2ecdd] truncate">
                        {CREATURES[c.defId].name}
                      </span>
                    </div>
                    <span className="font-mono-num text-[11px] text-[#a5a092] shrink-0">
                      {c.aiState} · {Math.round(c.hp)}/{c.maxHp}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ======================== CONSOLE TAB ======================== */}
        {tab === 'console' && (
          <div className="flex-1 min-h-0 flex flex-col p-4 gap-3 overflow-hidden">
            <div className="flex flex-wrap gap-1.5 shrink-0">
              {(
                [
                  { cmd: 'help', iconItem: null },
                  { cmd: 'perf', iconItem: null },
                  { cmd: 'seed', iconItem: null },
                  { cmd: 'time 0.5', iconItem: null },
                  { cmd: 'time 0.0', iconItem: null },
                  { cmd: 'give stone_pickaxe 1', iconItem: 'stone_pickaxe' as ItemId },
                  { cmd: 'give iron_pickaxe 1', iconItem: 'iron_pickaxe' as ItemId },
                  { cmd: 'give torch_item 10', iconItem: 'torch_item' as ItemId },
                  { cmd: 'heal', iconItem: null },
                  { cmd: 'clear', iconItem: null },
                ] as const
              ).map(({ cmd, iconItem }) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => runCommand(cmd)}
                  className="px-2.5 py-1.5 rounded bg-[var(--ui-bg-card)] hover:bg-[#2a362f] border border-[#c9b78f]/18 font-mono-num text-[11px] text-[#d6d1c3] cursor-pointer inline-flex items-center gap-1.5"
                >
                  {iconItem && <AssetIcon kind="item" id={iconItem} className="w-3.5 h-3.5" />}
                  <span>{cmd}</span>
                </button>
              ))}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto rounded bg-[var(--ui-bg-slot)] border border-[#c9b78f]/16 p-3 font-mono-num text-xs flex flex-col gap-1.5">
              {logs.map((entry, i) => (
                <div
                  key={i}
                  className={
                    entry.level === 'err'
                      ? 'text-[#f87171]'
                      : entry.level === 'ok'
                        ? 'text-[#86efac]'
                        : 'text-[#c9c4b7]'
                  }
                >
                  {entry.text}
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runCommand(cmdInput);
              }}
              className="flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={cmdInput}
                onChange={(e) => setCmdInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' && cmdHistory.length > 0) {
                    e.preventDefault();
                    const nextIdx = Math.min(cmdHistory.length - 1, historyCursor + 1);
                    setHistoryCursor(nextIdx);
                    setCmdInput(cmdHistory[nextIdx]);
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (historyCursor <= 0) {
                      setHistoryCursor(-1);
                      setCmdInput('');
                    } else {
                      const nextIdx = historyCursor - 1;
                      setHistoryCursor(nextIdx);
                      setCmdInput(cmdHistory[nextIdx]);
                    }
                  }
                }}
                placeholder="Type command (Up/Down for history · e.g. perf, give iron_ore 5)"
                aria-label="Developer console command"
                className="flex-1 px-3 py-2 rounded bg-[var(--ui-bg-slot)] border border-[#c9b78f]/25 text-[#f2ecdd] font-mono-num text-xs focus:outline-none focus:border-[#e0a84c]"
              />
              <ActionButton type="submit" variant="primary">
                Run
              </ActionButton>
            </form>
          </div>
        )}
      </div>

      {/* Persistent Bottom Save Bar (Saves World + Region + Config + Live Definition Overrides) */}
      <div className="px-4 py-3 border-t border-[#c9b78f]/20 bg-[var(--ui-bg-header)] flex items-center justify-between gap-3 shrink-0">
        <div className="text-xs text-[#b5b0a2] truncate">
          {justSaved ? (
            <span className="text-[#86efac] font-medium">All edits saved to IndexedDB</span>
          ) : hasUnsaved ? (
            <span className="text-[#f5c76e] font-medium">
              {session.unsavedEditsCount} unsaved edit{session.unsavedEditsCount === 1 ? '' : 's'}
            </span>
          ) : (
            <span>
              {overrideCount > 0
                ? `${overrideCount} saved def edit${overrideCount === 1 ? '' : 's'}`
                : 'All changes saved'}
            </span>
          )}
        </div>

        <ActionButton
          variant={hasUnsaved ? 'primary' : 'secondary'}
          disabled={saving}
          onClick={() => void handleSaveAllClick()}
        >
          {justSaved ? (
            <Check className="w-3.5 h-3.5" />
          ) : (
            <UiIcon id="ui_icon_save" fallback={Save} className="w-3.5 h-3.5" />
          )}
          <span>{saving ? 'Saving...' : justSaved ? 'Saved' : 'Save All Edits'}</span>
        </ActionButton>
      </div>
    </Panel>
  );
}
