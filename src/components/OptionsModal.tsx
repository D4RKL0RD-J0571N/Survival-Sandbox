import { RotateCcw, Sliders } from 'lucide-react';
import { useState } from 'react';
import { DEFAULT_USER_OPTIONS, type ResolutionScaleMode, type UserOptions } from '../data/userOptions';
import {
  ActionButton,
  CheckboxControl,
  Panel,
  PanelHeader,
  SegmentedTabs,
  SliderControl,
  UiDivider,
  UiIcon,
} from './ui/GamePrimitives';

interface OptionsModalProps {
  options: UserOptions;
  onChange: (next: UserOptions) => void;
  onClose: () => void;
}

type OptionsTab = 'display' | 'audio' | 'controls';

const OPTION_TABS: ReadonlyArray<{ id: OptionsTab; label: string }> = [
  { id: 'display', label: 'Display & Graphics' },
  { id: 'audio', label: 'Audio' },
  { id: 'controls', label: 'Gameplay & Controls' },
];

const RESOLUTION_MODES: ReadonlyArray<{ id: ResolutionScaleMode; label: string }> = [
  { id: 'performance', label: '1× Perf' },
  { id: 'auto', label: 'Auto' },
  { id: 'native', label: 'Native HiDPI' },
];

const AUTOSAVE_INTERVALS: ReadonlyArray<{ id: '12' | '30' | '60'; label: string }> = [
  { id: '12', label: '12s' },
  { id: '30', label: '30s' },
  { id: '60', label: '60s' },
];

const KEYBIND_ROWS: ReadonlyArray<[string, string]> = [
  ['W A S D / Arrows', 'Move Explorer'],
  ['Shift', 'Sprint'],
  ['Left Click / Space', 'Mine, Chop, Attack, or Place Selected Item'],
  ['E', 'Interact (Waystone, Workbench, Campfire, Portals, Region Borders)'],
  ['1 – 8', 'Select Equipment Hotbar Slot'],
  ['C or Tab', 'Open Crafting & Satchel'],
  ['M', 'Open Connected World Map & Region Expansion'],
  ['Scroll Wheel', 'Zoom Camera In / Out'],
  ['F2', 'Toggle Live Studio & Developer Workbench'],
  ['V', 'Mute / Unmute Audio'],
  ['Esc or P', 'Pause Menu'],
];

export function OptionsModal({ options, onChange, onClose }: OptionsModalProps) {
  const [tab, setTab] = useState<OptionsTab>('display');

  const update = <K extends keyof UserOptions>(key: K, value: UserOptions[K]) => {
    onChange({ ...options, [key]: value });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      style={{ backgroundColor: 'rgba(8, 11, 10, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Game Options"
    >
      <Panel variant="modal" className="w-full max-w-[620px] max-h-[84vh] flex flex-col overflow-hidden">
        <PanelHeader
          icon={<UiIcon id="ui_icon_options" fallback={Sliders} className="w-4 h-4 text-[#e0a84c]" />}
          title="Options"
          subtitle="Applied live and saved automatically"
          displayTitle
          onClose={onClose}
          closeLabel="Close Options"
        />

        <div className="px-4 py-2.5 border-b border-[#c9b78f]/16 bg-[#141a17] shrink-0">
          <SegmentedTabs
            options={OPTION_TABS}
            value={tab}
            onChange={setTab}
            ariaLabel="Options categories"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col gap-3">
          {tab === 'display' && (
            <>
              <Panel variant="inset" className="px-3.5 py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#f3ede0]">Render Resolution Scale</div>
                  <div className="text-[11px] text-[#9b9689] mt-0.5">
                    Auto caps high-DPI scaling for smooth WebGL2 frame times.
                  </div>
                </div>
                <SegmentedTabs
                  variant="inset"
                  options={RESOLUTION_MODES}
                  value={options.resolutionMode}
                  onChange={(m) => update('resolutionMode', m)}
                  ariaLabel="Render resolution scale"
                />
              </Panel>

              <CheckboxControl
                label="Organic Terrain Blending"
                description="Softens ground tile seams with curved contours, grass fringes, and wet shorelines."
                checked={options.terrainBlending}
                onChange={(next) => update('terrainBlending', next)}
              />

              <CheckboxControl
                label="2D Directional Sun Shadows"
                description="Projects live sun-angled shadows from trees, boulders, structures, and actors."
                checked={options.directionalShadows}
                onChange={(next) => update('directionalShadows', next)}
              />

              <CheckboxControl
                label="Post-Processing & Bloom"
                description="Filmic day/night grading, warm light halation around campfires, and subtle gouache clarity."
                checked={options.postProcessing}
                onChange={(next) => update('postProcessing', next)}
              />

              <CheckboxControl
                label="Vegetation Wind Sway Shader"
                description="GPU vertex-wave wind motion on pines, birches, shrubs, and reeds."
                checked={options.vegetationWind}
                onChange={(next) => update('vegetationWind', next)}
              />

              <CheckboxControl
                label="Canopy Fade Behind Trees"
                description="Softly fades tall tree foliage when the Explorer walks behind the canopy."
                checked={options.canopyOcclusionFade}
                onChange={(next) => update('canopyOcclusionFade', next)}
              />

              <CheckboxControl
                label="Dynamic Day/Night & Cavern Lighting"
                description="Surface twilight grading and additive camp/lantern illumination underground."
                checked={options.ambientLighting}
                onChange={(next) => update('ambientLighting', next)}
              />

              <CheckboxControl
                label="Show Compact FPS Readout"
                description="Displays a subtle frames-per-second counter in the top HUD strip."
                checked={options.showFpsCounter}
                onChange={(next) => update('showFpsCounter', next)}
              />

              <UiDivider className="my-0.5" />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Panel variant="inset" className="p-3">
                  <SliderControl
                    label="Screen Shake Intensity"
                    min={0}
                    max={1}
                    step={0.1}
                    value={options.screenShakeScale}
                    valueLabel={`${Math.round(options.screenShakeScale * 100)}%`}
                    onChange={(next) => update('screenShakeScale', next)}
                  />
                </Panel>

                <Panel variant="inset" className="p-3">
                  <SliderControl
                    label="Default Camera Zoom"
                    min={0.7}
                    max={1.25}
                    step={0.05}
                    value={options.defaultCameraZoom}
                    valueLabel={`${Math.round(options.defaultCameraZoom * 100)}%`}
                    onChange={(next) => update('defaultCameraZoom', next)}
                  />
                </Panel>
              </div>
            </>
          )}

          {tab === 'audio' && (
            <>
              <CheckboxControl
                label="Mute All Audio"
                description="Silences synthesized mining, combat, and crafting sound effects."
                checked={options.muted}
                onChange={(next) => update('muted', next)}
              />

              <Panel variant="inset" className="p-3.5">
                <SliderControl
                  label="Master Volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={options.masterVolume}
                  valueLabel={`${Math.round(options.masterVolume * 100)}%`}
                  disabled={options.muted}
                  onChange={(next) => update('masterVolume', next)}
                />
              </Panel>

              <Panel variant="inset" className="p-3.5">
                <SliderControl
                  label="Sound Effects Volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={options.sfxVolume}
                  valueLabel={`${Math.round(options.sfxVolume * 100)}%`}
                  disabled={options.muted}
                  onChange={(next) => update('sfxVolume', next)}
                />
              </Panel>
            </>
          )}

          {tab === 'controls' && (
            <>
              <Panel variant="inset" className="px-3.5 py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#f3ede0]">Autosave Interval</div>
                  <div className="text-[11px] text-[#9b9689] mt-0.5">
                    How often modified regions and inventory persist to IndexedDB.
                  </div>
                </div>
                <SegmentedTabs
                  variant="inset"
                  options={AUTOSAVE_INTERVALS}
                  value={String(options.autosaveSeconds) as '12' | '30' | '60'}
                  onChange={(v) => update('autosaveSeconds', Number(v))}
                  ariaLabel="Autosave interval"
                />
              </Panel>

              <CheckboxControl
                label="Show Nearby Interact Prompts"
                description="Displays contextual [E] prompts above the hotbar near stations and portals."
                checked={options.showInteractPrompts}
                onChange={(next) => update('showInteractPrompts', next)}
              />

              <UiDivider className="my-0.5" />

              <Panel variant="inset" className="p-3.5 flex flex-col gap-2">
                <div className="text-xs font-semibold text-[#f3ede0]">Controls Reference</div>
                <div className="flex flex-col divide-y divide-[#c9b78f]/10">
                  {KEYBIND_ROWS.map(([keys, desc]) => (
                    <div key={keys} className="py-1.5 flex items-center justify-between gap-3 text-xs">
                      <span className="font-mono-num text-[#e6c37a] shrink-0">{keys}</span>
                      <span className="text-[#c5bfb0] text-right">{desc}</span>
                    </div>
                  ))}
                </div>
              </Panel>
            </>
          )}
        </div>

        <div className="px-4 py-3 border-t border-[#c9b78f]/18 bg-[var(--ui-bg-header)] flex items-center justify-between gap-3 shrink-0">
          <ActionButton
            variant="subtle"
            size="sm"
            onClick={() => onChange({ ...DEFAULT_USER_OPTIONS })}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </ActionButton>
          <ActionButton variant="primary" onClick={onClose}>
            Done
          </ActionButton>
        </div>
      </Panel>
    </div>
  );
}
