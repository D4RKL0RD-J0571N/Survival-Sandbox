import { ArrowDown, ArrowUp, Compass, Plus } from 'lucide-react';
import { BIOMES, DEPTH_LAYERS } from '../data/definitions';
import type { Direction, RegionTopologyNode } from '../data/types';
import type { GameSession } from '../engine/gameSession';
import {
  ActionButton,
  AssetSlot,
  Panel,
  PanelHeader,
  UiDivider,
  UiIcon,
  useUiAssetUrl,
} from './ui/GamePrimitives';

interface WorldMapModalProps {
  session: GameSession;
  onTravelRegion: (regionId: string) => void;
  onExpandDirection: (dir: Direction) => void;
  onClose: () => void;
}

const DIRECTIONS: Direction[] = ['north', 'east', 'south', 'west'];

export function WorldMapModal({
  session,
  onTravelRegion,
  onExpandDirection,
  onClose,
}: WorldMapModalProps) {
  const parchmentTileUrl = useUiAssetUrl('ui_parchment_tile_bg');
  const nodes = Object.values(session.world.topology);
  const activeId = session.activeRegion.regionId;
  const activeNode = session.world.topology[activeId];

  const byDepth = {
    depth_0_surface: nodes.filter((n) => n.depthLayerId === 'depth_0_surface'),
    depth_1_caverns: nodes.filter((n) => n.depthLayerId === 'depth_1_caverns'),
    depth_2_vault: nodes.filter((n) => n.depthLayerId === 'depth_2_vault'),
  };

  const renderNodeCard = (node: RegionTopologyNode) => {
    const isCurrent = node.id === activeId;
    const biome = BIOMES[node.biomeId];
    return (
      <Panel
        key={node.id}
        variant="inset"
        className={`p-3 flex flex-col gap-2.5 transition-colors ${
          isCurrent
            ? '!bg-[#253129] !border-[#e0a84c] shadow-[0_0_0_1px_rgba(224,168,76,0.35)]'
            : node.discovered
              ? ''
              : 'opacity-80'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <AssetSlot kind="biome" id={node.biomeId} size="sm" active={isCurrent} />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#f2ecdd] truncate">{node.name}</div>
              <div className="text-xs text-[#a5a092] truncate">
                {biome.name} · ({node.gridX}, {node.gridY})
              </div>
            </div>
          </div>
          <span className="font-mono-num text-[11px] text-[#8f8b80] shrink-0">
            #{node.regionSeed % 100000}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#9b9689]">
          <span>Links: {node.links.map((l) => l.direction).join(', ') || 'Portal Only'}</span>
          {node.verticalDownRegionId && (
            <span className="inline-flex items-center gap-0.5 text-[#f5c76e]">
              <ArrowDown className="w-3 h-3" /> Shaft Down
            </span>
          )}
          {node.verticalUpRegionId && (
            <span className="inline-flex items-center gap-0.5 text-[#7dd3fc]">
              <ArrowUp className="w-3 h-3" /> Ascent Up
            </span>
          )}
        </div>

        <div className="pt-1 flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#8a867c]">
            {isCurrent ? 'Current Region' : node.discovered ? 'Charted' : 'Unexplored'}
          </span>
          {!isCurrent && (
            <ActionButton size="sm" onClick={() => onTravelRegion(node.id)}>
              {node.discovered ? 'Waystone Travel' : 'Expedition Jump'}
            </ActionButton>
          )}
        </div>
      </Panel>
    );
  };

  const expandableDirs = activeNode.isDungeonInstance
    ? []
    : DIRECTIONS.filter((d) => !activeNode.links.some((l) => l.direction === d));

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6"
      style={{ backgroundColor: 'rgba(8, 11, 10, 0.74)' }}
      role="dialog"
      aria-modal="true"
      aria-label="World Regions Topology Map"
    >
      <Panel variant="modal" className="w-full max-w-[920px] max-h-[84vh] flex flex-col overflow-hidden">
        <PanelHeader
          icon={<UiIcon id="ui_icon_map_regions" fallback={Compass} className="w-4 h-4 text-[#74b9a8]" />}
          title="Connected World Topology"
          displayTitle
          subtitle={`Seed ${session.world.worldSeed} · ${nodes.length} Regions`}
          onClose={onClose}
          closeLabel="Close World Map"
        />

        {/* Body */}
        <div
          className="flex-1 overflow-y-auto p-5 flex flex-col gap-6"
          style={
            parchmentTileUrl
              ? {
                  backgroundImage: `linear-gradient(rgba(17, 22, 19, 0.88), rgba(17, 22, 19, 0.92)), url("${parchmentTileUrl}")`,
                  backgroundRepeat: 'repeat',
                  backgroundSize: 'auto, 256px 256px',
                }
              : undefined
          }
        >
          {/* Expandable Finite World Control */}
          {expandableDirs.length > 0 && (
            <Panel variant="inset" className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-[#f2ecdd]">
                  Expand Finite Frontier from {activeNode.name}
                </div>
                <div className="text-xs text-[#a5a092]">
                  Deterministically chart and link a new persistent region on demand.
                </div>
              </div>
              <div className="flex items-center gap-2">
                {expandableDirs.map((dir) => (
                  <ActionButton
                    key={dir}
                    size="sm"
                    onClick={() => onExpandDirection(dir)}
                    className="capitalize"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{dir}</span>
                  </ActionButton>
                ))}
              </div>
            </Panel>
          )}

          {/* Depth Layers */}
          {(['depth_0_surface', 'depth_1_caverns', 'depth_2_vault'] as const).map((depthId) => {
            const depth = DEPTH_LAYERS[depthId];
            const layerNodes = byDepth[depthId];
            return (
              <section key={depthId} className="flex flex-col gap-3">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <AssetSlot kind="depth" id={depthId} size="sm" />
                      <h3 className="text-sm font-semibold text-[#f0e9d8]">
                        Depth {depth.depthIndex}: {depth.name}
                      </h3>
                    </div>
                    <span className="text-xs text-[#9c988c]">{depth.description}</span>
                  </div>
                  <UiDivider />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {layerNodes.map(renderNodeCard)}
                </div>
              </section>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
