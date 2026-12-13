import type { AssetDef, ItemId, ObjectDefId, TileId } from './types';

/**
 * Structured High-Resolution Asset Manifest (Non-Pixel-Art)
 * Maps stable asset IDs to Flow-authored PNG assets (512x512 game-ready,
 * archived originals in Assets/Raw/Flow/) and high-res procedural fallbacks.
 * Matches Docs/ASSET_GENERATION.md.
 */

export const GENERATED_ART_PATHS = {
  titleBackdrop: '/src/assets/images/title_key_art_1796803811900.jpg',
  meadowGrassTile: '/src/assets/images/tiles/meadow_grass.png',
  cavernStoneTile: '/src/assets/images/tiles/limestone_floor.png',
  highlandSlateTile: '/src/assets/images/tiles/highland_slate.png',
} as const;

/**
 * Batch 1 (12/12 integrated): Seamless 256x256 runtime PNG ground terrain tiles
 * (1:1 matched to GPU tile atlas; 1024px originals preserved in Assets/Raw/Flow/).
 */
export const TILE_IMAGE_PATHS: Partial<Record<TileId, string>> = {
  meadow_grass: '/src/assets/images/tiles/meadow_grass.png',
  timberland_moss: '/src/assets/images/tiles/timberland_moss.png',
  highland_slate: '/src/assets/images/tiles/highland_slate.png',
  soft_dirt: '/src/assets/images/tiles/soft_dirt.png',
  sandy_bank: '/src/assets/images/tiles/sandy_bank.png',
  river_water: '/src/assets/images/tiles/river_water.png',
  cobble_path: '/src/assets/images/tiles/cobble_path.png',
  limestone_floor: '/src/assets/images/tiles/limestone_floor.png',
  fungal_floor: '/src/assets/images/tiles/fungal_floor.png',
  basalt_floor: '/src/assets/images/tiles/basalt_floor.png',
  ruin_masonry: '/src/assets/images/tiles/ruin_masonry.png',
  timber_floor: '/src/assets/images/tiles/timber_floor.png',
};

/**
 * Stable IDs for planned Flow UI asset batches (Batches 5, 6, 7 & 9).
 * Registration here does NOT imply an image file exists on disk yet;
 * entries remain `undefined` until the corresponding batch is generated and integrated.
 */
export type UiAssetId =
  // Batch 5: Dynamic 9-Slice Panels, Modals, Console/Workbench Chrome, Buttons & Dividers (12)
  | 'ui_panel_modal_9slice'
  | 'ui_panel_hud_9slice'
  | 'ui_panel_inset_9slice'
  | 'ui_panel_console_9slice'
  | 'ui_panel_header_9slice'
  | 'ui_panel_tooltip_9slice'
  | 'ui_btn_brass_idle_9slice'
  | 'ui_btn_brass_hover_9slice'
  | 'ui_btn_slate_idle_9slice'
  | 'ui_btn_slate_hover_9slice'
  | 'ui_btn_danger_9slice'
  | 'ui_divider_brass_h'
  // Batch 6: Dynamic HUD Bars, Inventory Slots, Minimap Bezel & Form Controls (17)
  | 'ui_slot_idle_9slice'
  | 'ui_slot_active_9slice'
  | 'ui_bar_track_9slice'
  | 'ui_bar_fill_vitality_9slice'
  | 'ui_bar_fill_stamina_9slice'
  | 'ui_bar_fill_amber_9slice'
  | 'ui_minimap_bezel_9slice'
  | 'ui_tab_active_9slice'
  | 'ui_tab_idle_9slice'
  | 'ui_input_field_9slice'
  | 'ui_slider_track_9slice'
  | 'ui_slider_thumb'
  | 'ui_checkbox_frame'
  | 'ui_checkbox_check'
  | 'ui_radio_frame'
  | 'ui_radio_dot'
  | 'ui_icon_chevron_down'
  // Batch 7: Screen Emblems & Standardized Hand-Painted UI Icons (20)
  | 'ui_emblem_compass_crest'
  | 'ui_emblem_pause_seal'
  | 'ui_emblem_fallen_crest'
  | 'ui_emblem_options_gear'
  | 'ui_emblem_warning_seal'
  | 'ui_icon_craft'
  | 'ui_icon_map_regions'
  | 'ui_icon_workbench'
  | 'ui_icon_save'
  | 'ui_icon_options'
  | 'ui_icon_audio_on'
  | 'ui_icon_audio_off'
  | 'ui_icon_pause'
  | 'ui_icon_console'
  | 'ui_icon_debug'
  | 'ui_icon_brush'
  | 'ui_icon_erase'
  | 'ui_icon_delete'
  | 'ui_icon_dice_seed'
  | 'ui_icon_credits'
  // Batch 9: Full-Bleed Loading Backdrop & Seamless Surface Texture (2)
  | 'art_loading_backdrop'
  | 'ui_parchment_tile_bg';

export interface UiSliceSpec {
  /** CSS border-image-slice value in source pixels (e.g. "96" or "0 48 0 48") */
  slice: string;
  /** CSS border-image-width value in runtime px (e.g. "24px" or "0 12px") */
  borderWidth: string;
  /** Optional structural CSS border-width reserving perimeter space so children never paint over thick painted frames */
  boxBorderWidth?: string;
  /** CSS border-image-repeat behavior */
  repeat: 'stretch' | 'round' | 'repeat';
  /** Whether the center region is painted (`fill`) or left transparent (e.g. hollow minimap bezel) */
  fill: boolean;
}

/**
 * Default declarative slice configuration for scalable 9-slice and 3-slice UI frames.
 * Exact slice pixels are tuned from the measured Batch 5-6 PNG dimensions.
 */
export const UI_SLICE_SPECS: Partial<Record<UiAssetId, UiSliceSpec>> = {
  ui_panel_modal_9slice: { slice: '84', borderWidth: '22px', boxBorderWidth: '10px', repeat: 'stretch', fill: true },
  ui_panel_hud_9slice: { slice: '76', borderWidth: '14px', repeat: 'stretch', fill: true },
  ui_panel_inset_9slice: { slice: '44', borderWidth: '10px', repeat: 'stretch', fill: true },
  ui_panel_console_9slice: { slice: '88', borderWidth: '20px', boxBorderWidth: '9px', repeat: 'stretch', fill: true },
  ui_panel_header_9slice: { slice: '18 32 18 32', borderWidth: '8px 14px', repeat: 'stretch', fill: true },
  ui_panel_tooltip_9slice: { slice: '28', borderWidth: '10px', repeat: 'stretch', fill: true },
  ui_btn_brass_idle_9slice: { slice: '28 36', borderWidth: '9px 12px', repeat: 'stretch', fill: true },
  ui_btn_brass_hover_9slice: { slice: '32 38', borderWidth: '9px 12px', repeat: 'stretch', fill: true },
  ui_btn_slate_idle_9slice: { slice: '32 44', borderWidth: '10px 14px', repeat: 'stretch', fill: true },
  ui_btn_slate_hover_9slice: { slice: '28 36', borderWidth: '9px 12px', repeat: 'stretch', fill: true },
  ui_btn_danger_9slice: { slice: '34 44', borderWidth: '10px 14px', repeat: 'stretch', fill: true },
  ui_divider_brass_h: { slice: '0 24 0 24', borderWidth: '0 14px', repeat: 'stretch', fill: true },
  ui_slot_idle_9slice: { slice: '46', borderWidth: '9px', repeat: 'stretch', fill: true },
  ui_slot_active_9slice: { slice: '46', borderWidth: '9px', repeat: 'stretch', fill: true },
  ui_bar_track_9slice: { slice: '10 22', borderWidth: '3px 8px', repeat: 'stretch', fill: true },
  ui_minimap_bezel_9slice: { slice: '72', borderWidth: '16px', repeat: 'stretch', fill: false },
  ui_tab_active_9slice: { slice: '24 96 18 96', borderWidth: '8px 26px 6px 26px', repeat: 'stretch', fill: true },
  ui_tab_idle_9slice: { slice: '24 96 18 96', borderWidth: '8px 26px 6px 26px', repeat: 'stretch', fill: true },
  ui_input_field_9slice: { slice: '12 18', borderWidth: '5px 8px', repeat: 'stretch', fill: true },
  ui_slider_track_9slice: { slice: '6 26', borderWidth: '3px 11px', repeat: 'stretch', fill: true },
};

/**
 * Batches 5-7 & 9 (50/51 Integrated Dynamic Flow UI Assets — see Docs/ASSET_GENERATION.md):
 * 9-slice carved slate-and-brass panels, buttons, HUD meters, slots, console/workbench frames,
 * form controls, screen emblems, standardized UI icons, and cartographer parchment tile.
 * Only `art_loading_backdrop` remains `undefined` (falls back to dimmed key art).
 */
export const UI_IMAGE_PATHS: Record<UiAssetId, string | undefined> = {
  // Batch 5: Dynamic 9-Slice Panels, Modals, Console/Workbench Chrome & Buttons (12/12 integrated)
  ui_panel_modal_9slice: '/src/assets/images/ui/chrome/ui_panel_modal_9slice.png',
  ui_panel_hud_9slice: '/src/assets/images/ui/chrome/ui_panel_hud_9slice.png',
  ui_panel_inset_9slice: '/src/assets/images/ui/chrome/ui_panel_inset_9slice.png',
  ui_panel_console_9slice: '/src/assets/images/ui/chrome/ui_panel_console_9slice.png',
  ui_panel_header_9slice: '/src/assets/images/ui/chrome/ui_panel_header_9slice.png',
  ui_panel_tooltip_9slice: '/src/assets/images/ui/chrome/ui_panel_tooltip_9slice.png',
  ui_btn_brass_idle_9slice: '/src/assets/images/ui/chrome/ui_btn_brass_idle_9slice.png',
  ui_btn_brass_hover_9slice: '/src/assets/images/ui/chrome/ui_btn_brass_hover_9slice.png',
  ui_btn_slate_idle_9slice: '/src/assets/images/ui/chrome/ui_btn_slate_idle_9slice.png',
  ui_btn_slate_hover_9slice: '/src/assets/images/ui/chrome/ui_btn_slate_hover_9slice.png',
  ui_btn_danger_9slice: '/src/assets/images/ui/chrome/ui_btn_danger_9slice.png',
  ui_divider_brass_h: '/src/assets/images/ui/chrome/ui_divider_brass_h.png',

  // Batch 6: Dynamic HUD Bars, Inventory Slots, Minimap Bezel & Form Controls (17/17 integrated)
  ui_slot_idle_9slice: '/src/assets/images/ui/controls/ui_slot_idle_9slice.png',
  ui_slot_active_9slice: '/src/assets/images/ui/controls/ui_slot_active_9slice.png',
  ui_bar_track_9slice: '/src/assets/images/ui/controls/ui_bar_track_9slice.png',
  ui_bar_fill_vitality_9slice: '/src/assets/images/ui/controls/ui_bar_fill_vitality_9slice.png',
  ui_bar_fill_stamina_9slice: '/src/assets/images/ui/controls/ui_bar_fill_stamina_9slice.png',
  ui_bar_fill_amber_9slice: '/src/assets/images/ui/controls/ui_bar_fill_amber_9slice.png',
  ui_minimap_bezel_9slice: '/src/assets/images/ui/controls/ui_minimap_bezel_9slice.png',
  ui_tab_active_9slice: '/src/assets/images/ui/controls/ui_tab_active_9slice.png',
  ui_tab_idle_9slice: '/src/assets/images/ui/controls/ui_tab_idle_9slice.png',
  ui_input_field_9slice: '/src/assets/images/ui/controls/ui_input_field_9slice.png',
  ui_slider_track_9slice: '/src/assets/images/ui/controls/ui_slider_track_9slice.png',
  ui_slider_thumb: '/src/assets/images/ui/controls/ui_slider_thumb.png',
  ui_checkbox_frame: '/src/assets/images/ui/controls/ui_checkbox_frame.png',
  ui_checkbox_check: '/src/assets/images/ui/controls/ui_checkbox_check.png',
  ui_radio_frame: '/src/assets/images/ui/controls/ui_radio_frame.png',
  ui_radio_dot: '/src/assets/images/ui/controls/ui_radio_dot.png',
  ui_icon_chevron_down: '/src/assets/images/ui/controls/ui_icon_chevron_down.png',

  // Batch 7: Screen Emblems & Standardized Hand-Painted UI Icons (20/20 integrated)
  ui_emblem_compass_crest: '/src/assets/images/ui/icons/ui_emblem_compass_crest.png',
  ui_emblem_pause_seal: '/src/assets/images/ui/icons/ui_emblem_pause_seal.png',
  ui_emblem_fallen_crest: '/src/assets/images/ui/icons/ui_emblem_fallen_crest.png',
  ui_emblem_options_gear: '/src/assets/images/ui/icons/ui_emblem_options_gear.png',
  ui_emblem_warning_seal: '/src/assets/images/ui/icons/ui_emblem_warning_seal.png',
  ui_icon_craft: '/src/assets/images/ui/icons/ui_icon_craft.png',
  ui_icon_map_regions: '/src/assets/images/ui/icons/ui_icon_map_regions.png',
  ui_icon_workbench: '/src/assets/images/ui/icons/ui_icon_workbench.png',
  ui_icon_save: '/src/assets/images/ui/icons/ui_icon_save.png',
  ui_icon_options: '/src/assets/images/ui/icons/ui_icon_options.png',
  ui_icon_audio_on: '/src/assets/images/ui/icons/ui_icon_audio_on.png',
  ui_icon_audio_off: '/src/assets/images/ui/icons/ui_icon_audio_off.png',
  ui_icon_pause: '/src/assets/images/ui/icons/ui_icon_pause.png',
  ui_icon_console: '/src/assets/images/ui/icons/ui_icon_console.png',
  ui_icon_debug: '/src/assets/images/ui/icons/ui_icon_debug.png',
  ui_icon_brush: '/src/assets/images/ui/icons/ui_icon_brush.png',
  ui_icon_erase: '/src/assets/images/ui/icons/ui_icon_erase.png',
  ui_icon_delete: '/src/assets/images/ui/icons/ui_icon_delete.png',
  ui_icon_dice_seed: '/src/assets/images/ui/icons/ui_icon_dice_seed.png',
  ui_icon_credits: '/src/assets/images/ui/icons/ui_icon_credits.png',

  // Batch 9: Screen Backdrop & Seamless Surface Texture (1/2 integrated)
  art_loading_backdrop: undefined,
  ui_parchment_tile_bg: '/src/assets/images/ui/textures/ui_parchment_tile_bg.png',
};

/**
 * Batch 8 (15/15 integrated): Hand-painted 256x256 transparent inventory item icons
 * for all 15 non-placeable items (tools, weapons, raw ores/materials, and consumables;
 * originals archived in Assets/Raw/Flow/Batch8_Items/). Placeable items reuse their
 * live in-world Batch 1-3 sprites via AssetIcon.
 */
export const ITEM_IMAGE_PATHS: Partial<Record<ItemId, string | undefined>> = {
  wood_log: '/src/assets/images/items/wood_log.png',
  stone_chunk: '/src/assets/images/items/stone_chunk.png',
  plant_fiber: '/src/assets/images/items/plant_fiber.png',
  wild_berry: '/src/assets/images/items/wild_berry.png',
  coal_ore: '/src/assets/images/items/coal_ore.png',
  copper_ore: '/src/assets/images/items/copper_ore.png',
  iron_ore: '/src/assets/images/items/iron_ore.png',
  lumen_crystal: '/src/assets/images/items/lumen_crystal.png',
  glow_cap: '/src/assets/images/items/glow_cap.png',
  wood_pickaxe: '/src/assets/images/items/wood_pickaxe.png',
  stone_pickaxe: '/src/assets/images/items/stone_pickaxe.png',
  iron_pickaxe: '/src/assets/images/items/iron_pickaxe.png',
  timber_axe: '/src/assets/images/items/timber_axe.png',
  stone_spear: '/src/assets/images/items/stone_spear.png',
  field_ration: '/src/assets/images/items/field_ration.png',
};

/**
 * Batch 2 (Geology & Walls) + Batch 3 (Flora, Camp Stations & Landmarks):
 * 100% of active world ObjectDefIds are now backed by Flow PNG assets.
 */
export const OBJECT_IMAGE_PATHS: Partial<Record<ObjectDefId, string>> = {
  // Batch 2: Geology, Ore Veins & Modular Walls
  limestone_boulder: '/src/assets/images/geology/limestone_boulder.png',
  coal_seam: '/src/assets/images/geology/coal_seam.png',
  hardstone_wall: '/src/assets/images/geology/hardstone_wall.png',
  copper_vein: '/src/assets/images/geology/copper_vein.png',
  iron_vein: '/src/assets/images/geology/iron_vein.png',
  basalt_monolith: '/src/assets/images/geology/basalt_monolith.png',
  crystal_cluster: '/src/assets/images/geology/crystal_cluster.png',
  ruin_wall: '/src/assets/images/geology/ruin_wall.png',
  timber_wall: '/src/assets/images/geology/timber_wall.png',
  stone_wall: '/src/assets/images/geology/stone_wall.png',

  // Batch 3: Surface Flora, Camp Stations & Handcrafted Landmarks
  pine_tree: '/src/assets/images/props/pine_tree.png',
  birch_tree: '/src/assets/images/props/birch_tree.png',
  berry_bush: '/src/assets/images/props/berry_bush.png',
  fiber_reeds: '/src/assets/images/props/fiber_reeds.png',
  glow_mushroom: '/src/assets/images/props/glow_mushroom.png',
  campfire: '/src/assets/images/props/campfire.png',
  standing_torch: '/src/assets/images/props/standing_torch.png',
  workbench: '/src/assets/images/props/workbench.png',
  storage_chest: '/src/assets/images/props/storage_chest.png',
  waystone_shrine: '/src/assets/images/props/waystone_shrine.png',
  cavern_entrance: '/src/assets/images/props/cavern_entrance.png',
  cavern_exit_stairs: '/src/assets/images/props/cavern_entrance.png',
  vault_portal: '/src/assets/images/props/vault_portal.png',
  vault_exit_portal: '/src/assets/images/props/vault_portal.png',
};

/**
 * Batch 4 (12/12 integrated): 4-directional actor sprites for Explorer & 3 Creature Archetypes
 * (Front / Back / Side, mirrored horizontally for West-facing).
 */
export const ACTOR_IMAGE_PATHS: Partial<Record<string, string>> = {
  explorer_front: '/src/assets/images/actors/explorer_front.png',
  explorer_back: '/src/assets/images/actors/explorer_back.png',
  explorer_side: '/src/assets/images/actors/explorer_side.png',
  creature_cave_skitterer_front: '/src/assets/images/actors/skitterer_front.png',
  creature_cave_skitterer_back: '/src/assets/images/actors/skitterer_back.png',
  creature_cave_skitterer_side: '/src/assets/images/actors/skitterer_side.png',
  creature_spore_spitter_front: '/src/assets/images/actors/spitter_front.png',
  creature_spore_spitter_back: '/src/assets/images/actors/spitter_back.png',
  creature_spore_spitter_side: '/src/assets/images/actors/spitter_side.png',
  creature_stone_charger_front: '/src/assets/images/actors/charger_front.png',
  creature_stone_charger_back: '/src/assets/images/actors/charger_back.png',
  creature_stone_charger_side: '/src/assets/images/actors/charger_side.png',
};

export const ASSET_MANIFEST: Record<string, AssetDef> = {
  art_title_backdrop: {
    id: 'art_title_backdrop',
    label: 'Title Screen Key Art Backdrop',
    kind: 'image_art',
    path: GENERATED_ART_PATHS.titleBackdrop,
    resolutionPx: 1920,
    artStyle: 'high_res_painterly',
  },

  // --- Batch 1: Terrain Tiles (12 Flow PNGs) ---
  tex_meadow_grass: {
    id: 'tex_meadow_grass',
    label: 'Verdant Meadow Seamless Terrain',
    kind: 'image_tile',
    path: TILE_IMAGE_PATHS.meadow_grass,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  tex_timberland_moss: {
    id: 'tex_timberland_moss',
    label: 'Timberland Pine Moss Terrain',
    kind: 'image_tile',
    path: TILE_IMAGE_PATHS.timberland_moss,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  tex_highland_slate: {
    id: 'tex_highland_slate',
    label: 'Highland Slate Seamless Terrain',
    kind: 'image_tile',
    path: TILE_IMAGE_PATHS.highland_slate,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  tex_soft_dirt: {
    id: 'tex_soft_dirt',
    label: 'Excavated Loam Dirt Terrain',
    kind: 'image_tile',
    path: TILE_IMAGE_PATHS.soft_dirt,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  tex_sandy_bank: {
    id: 'tex_sandy_bank',
    label: 'River Shore Sandy Bank',
    kind: 'image_tile',
    path: TILE_IMAGE_PATHS.sandy_bank,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  tex_river_water: {
    id: 'tex_river_water',
    label: 'Woodland Stream Water',
    kind: 'image_tile',
    path: TILE_IMAGE_PATHS.river_water,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  tex_cobble_path: {
    id: 'tex_cobble_path',
    label: 'Frontier Cobblestone Path',
    kind: 'image_tile',
    path: TILE_IMAGE_PATHS.cobble_path,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  tex_cavern_stone: {
    id: 'tex_cavern_stone',
    label: 'Limestone Cavern Seamless Floor',
    kind: 'image_tile',
    path: TILE_IMAGE_PATHS.limestone_floor,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  tex_fungal_floor: {
    id: 'tex_fungal_floor',
    label: 'Bioluminescent Fungal Cavern Soil',
    kind: 'image_tile',
    path: TILE_IMAGE_PATHS.fungal_floor,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  tex_basalt_floor: {
    id: 'tex_basalt_floor',
    label: 'Hexagonal Volcanic Basalt Vault Floor',
    kind: 'image_tile',
    path: TILE_IMAGE_PATHS.basalt_floor,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  tex_ruin_masonry: {
    id: 'tex_ruin_masonry',
    label: 'Carved Ancient Ruin Flagstones',
    kind: 'image_tile',
    path: TILE_IMAGE_PATHS.ruin_masonry,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  tex_timber_floor: {
    id: 'tex_timber_floor',
    label: 'Crafted Cedar Timber Floorboards',
    kind: 'image_tile',
    path: TILE_IMAGE_PATHS.timber_floor,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },

  // --- Batch 2: Geology, Ore Veins & Modular Walls (12 Flow Transparent PNGs) ---
  geo_limestone_boulder: {
    id: 'geo_limestone_boulder',
    label: 'Limestone Outcrop Boulder',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.limestone_boulder,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  geo_coal_seam: {
    id: 'geo_coal_seam',
    label: 'Anthracite Coal Seam',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.coal_seam,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  geo_hardstone_wall: {
    id: 'geo_hardstone_wall',
    label: 'Hardstone Granite Strata',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.hardstone_wall,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  geo_copper_vein: {
    id: 'geo_copper_vein',
    label: 'Copper Ore Vein',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.copper_vein,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  geo_iron_vein: {
    id: 'geo_iron_vein',
    label: 'Magnetite Iron Vein',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.iron_vein,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  geo_basalt_monolith: {
    id: 'geo_basalt_monolith',
    label: 'Volcanic Basalt Monolith',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.basalt_monolith,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  geo_crystal_cluster: {
    id: 'geo_crystal_cluster',
    label: 'Prismatic Crystal Cluster',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.crystal_cluster,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  geo_ruin_wall_segment: {
    id: 'geo_ruin_wall_segment',
    label: 'Ancient Ruin Wall Segment',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.ruin_wall,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  geo_timber_wall: {
    id: 'geo_timber_wall',
    label: 'Timber Palisade Wall',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.timber_wall,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  geo_stone_wall: {
    id: 'geo_stone_wall',
    label: 'Dressed Stone Wall',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.stone_wall,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  geo_cavern_stalagmite: {
    id: 'geo_cavern_stalagmite',
    label: 'Cavern Limestone Stalagmite',
    kind: 'image_art',
    path: '/src/assets/images/geology/cavern_stalagmite.png',
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  geo_rubble_pile: {
    id: 'geo_rubble_pile',
    label: 'Mined Stone Rubble Pile',
    kind: 'image_art',
    path: '/src/assets/images/geology/rubble_pile.png',
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },

  // --- Batch 3: Flora, Camp Structures & Handcrafted Landmarks (12 Flow Transparent PNGs) ---
  prop_pine_tree: {
    id: 'prop_pine_tree',
    label: 'Highland Conifer Pine Tree',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.pine_tree,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  prop_birch_tree: {
    id: 'prop_birch_tree',
    label: 'Woodland Silver Birch Tree',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.birch_tree,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  prop_berry_bush: {
    id: 'prop_berry_bush',
    label: 'Wild Crimson Berry Shrub',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.berry_bush,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  prop_fiber_reeds: {
    id: 'prop_fiber_reeds',
    label: 'Wild Flax & Meadow Reeds',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.fiber_reeds,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  prop_glow_mushroom: {
    id: 'prop_glow_mushroom',
    label: 'Bioluminescent Cavern Lumen Cap',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.glow_mushroom,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  prop_campfire: {
    id: 'prop_campfire',
    label: 'Stone-Ringed Frontier Campfire',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.campfire,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  prop_standing_torch: {
    id: 'prop_standing_torch',
    label: 'Iron-Banded Brazier Torch',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.standing_torch,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  prop_workbench: {
    id: 'prop_workbench',
    label: 'Frontier Artisan Workbench',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.workbench,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  prop_storage_chest: {
    id: 'prop_storage_chest',
    label: 'Iron-Bound Oak Supply Chest',
    kind: 'image_art',
    path: '/src/assets/images/props/storage_chest.png',
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  landmark_waystone: {
    id: 'landmark_waystone',
    label: 'Ancient Waystone Monolith Shrine',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.waystone_shrine,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  landmark_cavern_arch: {
    id: 'landmark_cavern_arch',
    label: 'Timber-Braced Cavern Descent Archway',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.cavern_entrance,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  landmark_vault_gate: {
    id: 'landmark_vault_gate',
    label: 'Obsidian & Bronze Basalt Vault Gate',
    kind: 'image_art',
    path: OBJECT_IMAGE_PATHS.vault_portal,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },

  // --- Batch 4: 4-Directional Explorer & Underground Creature Archetypes (12 Flow PNGs) ---
  actor_explorer_front: {
    id: 'actor_explorer_front',
    label: 'Frontier Explorer (Front)',
    kind: 'image_art',
    path: ACTOR_IMAGE_PATHS.explorer_front,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  actor_explorer_back: {
    id: 'actor_explorer_back',
    label: 'Frontier Explorer (Back)',
    kind: 'image_art',
    path: ACTOR_IMAGE_PATHS.explorer_back,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  actor_explorer_side: {
    id: 'actor_explorer_side',
    label: 'Frontier Explorer (Side)',
    kind: 'image_art',
    path: ACTOR_IMAGE_PATHS.explorer_side,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  actor_skitterer_front: {
    id: 'actor_skitterer_front',
    label: 'Cave Skitterer (Front)',
    kind: 'image_art',
    path: ACTOR_IMAGE_PATHS.creature_cave_skitterer_front,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  actor_skitterer_back: {
    id: 'actor_skitterer_back',
    label: 'Cave Skitterer (Back)',
    kind: 'image_art',
    path: ACTOR_IMAGE_PATHS.creature_cave_skitterer_back,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  actor_skitterer_side: {
    id: 'actor_skitterer_side',
    label: 'Cave Skitterer (Side)',
    kind: 'image_art',
    path: ACTOR_IMAGE_PATHS.creature_cave_skitterer_side,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  actor_spitter_front: {
    id: 'actor_spitter_front',
    label: 'Spore Spitter (Front)',
    kind: 'image_art',
    path: ACTOR_IMAGE_PATHS.creature_spore_spitter_front,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  actor_spitter_back: {
    id: 'actor_spitter_back',
    label: 'Spore Spitter (Back)',
    kind: 'image_art',
    path: ACTOR_IMAGE_PATHS.creature_spore_spitter_back,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  actor_spitter_side: {
    id: 'actor_spitter_side',
    label: 'Spore Spitter (Side)',
    kind: 'image_art',
    path: ACTOR_IMAGE_PATHS.creature_spore_spitter_side,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  actor_charger_front: {
    id: 'actor_charger_front',
    label: 'Stone Charger (Front)',
    kind: 'image_art',
    path: ACTOR_IMAGE_PATHS.creature_stone_charger_front,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  actor_charger_back: {
    id: 'actor_charger_back',
    label: 'Stone Charger (Back)',
    kind: 'image_art',
    path: ACTOR_IMAGE_PATHS.creature_stone_charger_back,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },
  actor_charger_side: {
    id: 'actor_charger_side',
    label: 'Stone Charger (Side)',
    kind: 'image_art',
    path: ACTOR_IMAGE_PATHS.creature_stone_charger_side,
    resolutionPx: 512,
    artStyle: 'high_res_painterly',
  },

  // --- Batch 8: Hand-Painted Inventory Item Icons (15 Flow Transparent PNGs) ---
  item_wood_log: {
    id: 'item_wood_log',
    label: 'Timber Log Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.wood_log,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_stone_chunk: {
    id: 'item_stone_chunk',
    label: 'Fractured Stone Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.stone_chunk,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_plant_fiber: {
    id: 'item_plant_fiber',
    label: 'Flax Fiber Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.plant_fiber,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_wild_berry: {
    id: 'item_wild_berry',
    label: 'Wild Berries Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.wild_berry,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_coal_ore: {
    id: 'item_coal_ore',
    label: 'Coal Ore Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.coal_ore,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_copper_ore: {
    id: 'item_copper_ore',
    label: 'Copper Ore Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.copper_ore,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_iron_ore: {
    id: 'item_iron_ore',
    label: 'Iron Ore Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.iron_ore,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_lumen_crystal: {
    id: 'item_lumen_crystal',
    label: 'Lumen Crystal Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.lumen_crystal,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_glow_cap: {
    id: 'item_glow_cap',
    label: 'Glow Cap Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.glow_cap,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_wood_pickaxe: {
    id: 'item_wood_pickaxe',
    label: 'Wooden Pickaxe Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.wood_pickaxe,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_stone_pickaxe: {
    id: 'item_stone_pickaxe',
    label: 'Stone Pickaxe Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.stone_pickaxe,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_iron_pickaxe: {
    id: 'item_iron_pickaxe',
    label: 'Iron Pickaxe Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.iron_pickaxe,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_timber_axe: {
    id: 'item_timber_axe',
    label: 'Frontier Axe Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.timber_axe,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_stone_spear: {
    id: 'item_stone_spear',
    label: 'Stone Spear Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.stone_spear,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
  item_field_ration: {
    id: 'item_field_ration',
    label: 'Field Ration Icon',
    kind: 'image_art',
    path: ITEM_IMAGE_PATHS.field_ration,
    resolutionPx: 256,
    artStyle: 'high_res_painterly',
  },
};
