import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildBorderImageStyle,
  clampSliderValue,
  ratioToSliderValue,
  sliderValueToPercent,
  snapSliderValue,
} from '../components/ui/sliderMath';
import {
  __resetUiPreloaderForTests,
  getItemAssetState,
  getReadyItemAssetUrl,
  getReadyUiAssetUrl,
  getUiAssetState,
  getUiPreloadSnapshot,
  preloadUiAssets,
} from '../renderer/assetPreloader';
import {
  ITEM_IMAGE_PATHS,
  UI_IMAGE_PATHS,
  UI_SLICE_SPECS,
  type UiAssetId,
} from './assetManifest';
import { validateRegistries } from './config';
import type { ItemId } from './types';

const ORIGINAL_40_UI_IDS: readonly UiAssetId[] = [
  'ui_panel_modal_9slice',
  'ui_panel_hud_9slice',
  'ui_panel_inset_9slice',
  'ui_panel_console_9slice',
  'ui_panel_header_9slice',
  'ui_panel_tooltip_9slice',
  'ui_btn_brass_idle_9slice',
  'ui_btn_brass_hover_9slice',
  'ui_btn_slate_idle_9slice',
  'ui_btn_slate_hover_9slice',
  'ui_btn_danger_9slice',
  'ui_divider_brass_h',
  'ui_slot_idle_9slice',
  'ui_slot_active_9slice',
  'ui_bar_track_9slice',
  'ui_bar_fill_vitality_9slice',
  'ui_bar_fill_stamina_9slice',
  'ui_bar_fill_amber_9slice',
  'ui_minimap_bezel_9slice',
  'ui_tab_active_9slice',
  'ui_tab_idle_9slice',
  'ui_input_field_9slice',
  'ui_slider_track_9slice',
  'ui_slider_thumb',
  'ui_emblem_compass_crest',
  'ui_emblem_pause_seal',
  'ui_emblem_fallen_crest',
  'ui_emblem_options_gear',
  'ui_icon_craft',
  'ui_icon_map_regions',
  'ui_icon_workbench',
  'ui_icon_save',
  'ui_icon_options',
  'ui_icon_audio_on',
  'ui_icon_audio_off',
  'ui_icon_pause',
  'ui_icon_console',
  'ui_icon_debug',
  'ui_icon_brush',
  'ui_icon_erase',
];

const NEW_UI_IDS: readonly UiAssetId[] = [
  'ui_checkbox_frame',
  'ui_checkbox_check',
  'ui_radio_frame',
  'ui_radio_dot',
  'ui_icon_chevron_down',
  'ui_emblem_warning_seal',
  'ui_icon_delete',
  'ui_icon_dice_seed',
  'ui_icon_credits',
  'art_loading_backdrop',
  'ui_parchment_tile_bg',
];

const PENDING_UI_IDS: ReadonlySet<UiAssetId> = new Set(['art_loading_backdrop']);

const NON_PLACEABLE_ITEM_IDS: readonly ItemId[] = [
  'wood_log',
  'stone_chunk',
  'plant_fiber',
  'wild_berry',
  'coal_ore',
  'copper_ore',
  'iron_ore',
  'lumen_crystal',
  'glow_cap',
  'wood_pickaxe',
  'stone_pickaxe',
  'iron_pickaxe',
  'timber_axe',
  'stone_spear',
  'field_ration',
];

test('UI_IMAGE_PATHS preserves all 51 IDs, verifies all 50 integrated PNGs exist on disk, and keeps pending assets undefined', () => {
  const allIds = [...ORIGINAL_40_UI_IDS, ...NEW_UI_IDS];
  let configuredCount = 0;

  for (const id of allIds) {
    assert.ok(id in UI_IMAGE_PATHS, `Missing UI asset ID: ${id}`);
    const relUrl = UI_IMAGE_PATHS[id];
    if (PENDING_UI_IDS.has(id)) {
      assert.equal(relUrl, undefined, `Pending asset ${id} must remain undefined`);
    } else {
      assert.ok(typeof relUrl === 'string' && relUrl.startsWith('/src/assets/images/ui/'), `Expected integrated path for ${id}`);
      const diskPath = path.join(process.cwd(), relUrl.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Integrated UI asset missing on disk: ${diskPath}`);
      configuredCount += 1;
    }
  }

  assert.equal(configuredCount, 50);
  assert.equal(Object.keys(UI_IMAGE_PATHS).length, allIds.length);
});

test('ITEM_IMAGE_PATHS registers all 15 non-placeable items and verifies all 15 PNGs exist on disk', () => {
  for (const id of NON_PLACEABLE_ITEM_IDS) {
    assert.ok(id in ITEM_IMAGE_PATHS, `Missing ITEM_IMAGE_PATHS entry: ${id}`);
    const relUrl = ITEM_IMAGE_PATHS[id];
    assert.ok(
      typeof relUrl === 'string' && relUrl.startsWith('/src/assets/images/items/'),
      `Expected integrated item path for ${id}`
    );
    const diskPath = path.join(process.cwd(), relUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Integrated item asset missing on disk: ${diskPath}`);
  }
  assert.equal(Object.keys(ITEM_IMAGE_PATHS).length, 15);
});

test('UI_SLICE_SPECS enforces hollow minimap bezel, filled panel frames, and 3-slice brass divider', () => {
  assert.equal(UI_SLICE_SPECS.ui_minimap_bezel_9slice?.fill, false);
  assert.equal(UI_SLICE_SPECS.ui_panel_modal_9slice?.fill, true);
  assert.equal(UI_SLICE_SPECS.ui_panel_hud_9slice?.fill, true);
  assert.equal(UI_SLICE_SPECS.ui_panel_inset_9slice?.fill, true);
  assert.equal(UI_SLICE_SPECS.ui_panel_console_9slice?.fill, true);
  assert.equal(UI_SLICE_SPECS.ui_divider_brass_h?.fill, true);
});

test('UI asset preloader reports configured states and resolves safely in headless Node without throwing', async () => {
  __resetUiPreloaderForTests();

  assert.equal(getUiAssetState('ui_panel_modal_9slice'), 'loading');
  assert.equal(getUiAssetState('art_loading_backdrop'), 'registered_unavailable');
  assert.equal(getUiAssetState('nonexistent_ui_key' as UiAssetId), 'unregistered');
  assert.equal(getItemAssetState('wood_pickaxe'), 'loading');
  assert.equal(getItemAssetState('not_an_item' as ItemId), 'unregistered');
  assert.equal(getReadyUiAssetUrl('art_loading_backdrop'), undefined);
  assert.equal(getReadyItemAssetUrl('wood_pickaxe'), undefined);

  const snap = await preloadUiAssets();
  assert.equal(snap.ready, true);
  assert.equal(snap.configuredTotal, 65);
  assert.equal(getUiPreloadSnapshot().ready, true);
});

test('validateRegistries passes with zero issues', () => {
  const issues = validateRegistries();
  assert.deepEqual(issues, []);
});

test('sliderMath clamps, snaps, converts percentages, and builds border-image styles cleanly', () => {
  assert.equal(clampSliderValue(-5, 0, 10), 0);
  assert.equal(clampSliderValue(15, 0, 10), 10);
  assert.equal(clampSliderValue(Number.NaN, 2, 10), 2);

  assert.equal(snapSliderValue(0.37, 0, 1, 0.1), 0.4);
  assert.equal(snapSliderValue(0.73, 0.7, 1.25, 0.05), 0.75);
  assert.equal(snapSliderValue(1.5, 0.7, 1.25, 0.05), 1.25);

  assert.equal(sliderValueToPercent(0.5, 0, 1), 50);
  assert.equal(sliderValueToPercent(5, 5, 5), 0);
  assert.equal(ratioToSliderValue(0.5, 0, 10, 1), 5);
  assert.equal(ratioToSliderValue(-1, 0, 10, 1), 0);
  assert.equal(ratioToSliderValue(2, 0, 10, 1), 10);

  // Undefined URL returns undefined (CSS fallback active)
  assert.equal(buildBorderImageStyle(undefined, UI_SLICE_SPECS.ui_panel_modal_9slice), undefined);

  // Filled modal frame emits `fill`
  const modalStyle = buildBorderImageStyle(
    '/assets/ui/ui_panel_modal_9slice.png',
    UI_SLICE_SPECS.ui_panel_modal_9slice
  );
  assert.ok(modalStyle);
  assert.equal(modalStyle.borderImageSource, 'url("/assets/ui/ui_panel_modal_9slice.png")');
  assert.ok(String(modalStyle.borderImageSlice).endsWith(' fill'));

  // Hollow minimap bezel omits `fill`
  const minimapStyle = buildBorderImageStyle(
    '/assets/ui/ui_minimap_bezel_9slice.png',
    UI_SLICE_SPECS.ui_minimap_bezel_9slice
  );
  assert.ok(minimapStyle);
  assert.ok(!String(minimapStyle.borderImageSlice).includes('fill'));
});
