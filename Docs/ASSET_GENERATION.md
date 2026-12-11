# Stratawild — High-Resolution Asset Generation Guide

This document defines the visual direction, structured asset batches, naming conventions, and ready-to-paste **Google Flow (Nano Banana 3)** generation prompts for **Stratawild**.

## Art Direction & Structural Standards (Non-Pixel-Art)

- **Medium & Style**: High-resolution hand-painted digital gouache and crisp stylized ink-line illustration (inspired by modern high-detail top-down survival games rather than retro pixel art).
- **No Pixel Art / No Micro-Sprites**: Assets are authored at **512×512 to 2048×2048 (up to 2K)** and downsampled cleanly in-engine to crisp **96px world tiles** (with 128px–256px GPU/Canvas2D texture buffers) so geological fractures, timber grain, botanical leaves, and stonework remain legible at any camera zoom.
- **Projection & Framing**:
  - **Terrain ground tiles**: Strict orthographic top-down (90°), seamless tileable edges, evenly diffused illumination with no harsh directional cast shadows.
  - **Structures, walls, flora, props, and actors**: Stylized top-down 3/4 overhead projection (~60° pitch) with subtle top-face illumination, carved edge highlights, and grounded base footprint so sprites depth-sort cleanly along the Y-axis.
- **Color Palette**: Earthy natural frontier tones on the surface (mossy pine, warm loam, sunlit limestone, deep slate water), transitioning to cool slate, ochre-flecked limestone, bioluminescent fungal teal, and ember-gold torchlight underground.
- **Directory Structure**:
  - Original Flow outputs: `Assets/Raw/Flow/<batch_id>/`
  - Processed game-ready assets: `public/assets/` or `src/assets/images/`
  - Runtime asset registry: `src/data/assetManifest.ts`

### Currently Integrated Assets

The following high-resolution assets are integrated into `src/data/assetManifest.ts` and hot-loaded directly into both the WebGL2 `TEXTURE_2D_ARRAY` atlases and standardized `AssetIcon` UI slots. Untouched original Flow files are archived under `Assets/Raw/Flow/`.

| Batch | Asset ID | Game-Ready PNG Path | Raw Original Archive |
| :--- | :--- | :--- | :--- |
| Key Art | `art_title_backdrop` | `/src/assets/images/title_key_art_1796803811900.jpg` | Built-in title art |
| Batch 1 (Terrain) | `tex_meadow_grass` | `/src/assets/images/tiles/meadow_grass.png` | `Assets/Raw/Flow/batch_01_terrain/tile_meadow_grass_6998b27a.jpg` |
| Batch 1 (Terrain) | `tex_timberland_moss` | `/src/assets/images/tiles/timberland_moss.png` | `Assets/Raw/Flow/batch_01_terrain/tile_timberland_moss_c8b2b5ed.jpg` |
| Batch 1 (Terrain) | `tex_highland_slate` | `/src/assets/images/tiles/highland_slate.png` | `Assets/Raw/Flow/batch_01_terrain/tile_highland_slate_c8129214.jpg` |
| Batch 1 (Terrain) | `tex_soft_dirt` | `/src/assets/images/tiles/soft_dirt.png` | `Assets/Raw/Flow/batch_01_terrain/tile_soft_dirt_dac03abc.jpg` |
| Batch 1 (Terrain) | `tex_sandy_bank` | `/src/assets/images/tiles/sandy_bank.png` | `Assets/Raw/Flow/batch_01_terrain/tile_sandy_bank_42e4d613.jpg` |
| Batch 1 (Terrain) | `tex_river_water` | `/src/assets/images/tiles/river_water.png` | `Assets/Raw/Flow/batch_01_terrain/tile_river_water_18475bc8.jpg` |
| Batch 1 (Terrain) | `tex_cobble_path` | `/src/assets/images/tiles/cobble_path.png` | `Assets/Raw/Flow/batch_01_terrain/tile_cobble_path_42938fda.jpg` |
| Batch 1 (Terrain) | `tex_cavern_stone` | `/src/assets/images/tiles/limestone_floor.png` | `Assets/Raw/Flow/batch_01_terrain/tile_limestone_floor_61613980.jpg` |
| Batch 1 (Terrain) | `tex_fungal_floor` | `/src/assets/images/tiles/fungal_floor.png` | `Assets/Raw/Flow/batch_01_terrain/tile_fungal_floor_fab9322d.jpg` |
| Batch 1 (Terrain) | `tex_basalt_floor` | `/src/assets/images/tiles/basalt_floor.png` | `Assets/Raw/Flow/batch_01_terrain/tile_basalt_floor_fc6ecb33.jpg` |
| Batch 1 (Terrain) | `tex_ruin_masonry` | `/src/assets/images/tiles/ruin_masonry.png` | `Assets/Raw/Flow/batch_01_terrain/tile_ruin_masonry_baadef80.jpg` |
| Batch 1 (Terrain) | `tex_timber_floor` | `/src/assets/images/tiles/timber_floor.png` | `Assets/Raw/Flow/batch_01_terrain/tile_timber_floor_8247be22.jpg` |
| Batch 2 (Geology) | `geo_limestone_boulder` | `/src/assets/images/geology/limestone_boulder.png` | `Assets/Raw/Flow/batch_02_geology/geo_limestone_boulder_61493de8.jpg` |
| Batch 2 (Geology) | `geo_coal_seam` | `/src/assets/images/geology/coal_seam.png` | `Assets/Raw/Flow/batch_02_geology/geo_coal_seam_4d207482.jpg` |
| Batch 2 (Geology) | `geo_hardstone_wall` | `/src/assets/images/geology/hardstone_wall.png` | `Assets/Raw/Flow/batch_02_geology/geo_hardstone_wall_2bc8265b.jpg` |
| Batch 2 (Geology) | `geo_copper_vein` | `/src/assets/images/geology/copper_vein.png` | `Assets/Raw/Flow/batch_02_geology/geo_copper_vein_baec6b9d.jpg` |
| Batch 2 (Geology) | `geo_iron_vein` | `/src/assets/images/geology/iron_vein.png` | `Assets/Raw/Flow/batch_02_geology/geo_iron_vein_5b6c4b16.jpg` |
| Batch 2 (Geology) | `geo_basalt_monolith` | `/src/assets/images/geology/basalt_monolith.png` | `Assets/Raw/Flow/batch_02_geology/geo_basalt_monolith_a22c6d0c.jpg` |
| Batch 2 (Geology) | `geo_crystal_cluster` | `/src/assets/images/geology/crystal_cluster.png` | `Assets/Raw/Flow/batch_02_geology/geo_crystal_cluster_dca5ad53.jpg` |
| Batch 2 (Geology) | `geo_ruin_wall_segment` | `/src/assets/images/geology/ruin_wall.png` | `Assets/Raw/Flow/batch_02_geology/geo_ruin_wall_segment_49ac45b8.jpg` |
| Batch 2 (Geology) | `geo_timber_wall` | `/src/assets/images/geology/timber_wall.png` | `Assets/Raw/Flow/batch_02_geology/geo_timber_wall_d1ff0a54.jpg` |
| Batch 2 (Geology) | `geo_stone_wall` | `/src/assets/images/geology/stone_wall.png` | `Assets/Raw/Flow/batch_02_geology/geo_stone_wall_8bc1b29c.jpg` |
| Batch 2 (Geology) | `geo_cavern_stalagmite` | `/src/assets/images/geology/cavern_stalagmite.png` | `Assets/Raw/Flow/batch_02_geology/geo_cavern_stalagmite_a87c80d6.jpg` |
| Batch 2 (Geology) | `geo_rubble_pile` | `/src/assets/images/geology/rubble_pile.png` | `Assets/Raw/Flow/batch_02_geology/geo_rubble_pile_b92b5f86.jpg` |
| Batch 3 (Props & Landmarks) | `prop_pine_tree` | `/src/assets/images/props/pine_tree.png` | `Assets/Raw/Flow/batch_03_props_landmarks/prop_pine_tree_7cb78236.jpg` |
| Batch 3 (Props & Landmarks) | `prop_birch_tree` | `/src/assets/images/props/birch_tree.png` | `Assets/Raw/Flow/batch_03_props_landmarks/prop_birch_tree_ed1b9820.jpg` |
| Batch 3 (Props & Landmarks) | `prop_berry_bush` | `/src/assets/images/props/berry_bush.png` | `Assets/Raw/Flow/batch_03_props_landmarks/prop_berry_bush_bcbdff8b.jpg` |
| Batch 3 (Props & Landmarks) | `prop_fiber_reeds` | `/src/assets/images/props/fiber_reeds.png` | `Assets/Raw/Flow/batch_03_props_landmarks/prop_fiber_reeds_5f9aab70.jpg` |
| Batch 3 (Props & Landmarks) | `prop_glow_mushroom` | `/src/assets/images/props/glow_mushroom.png` | `Assets/Raw/Flow/batch_03_props_landmarks/prop_glow_mushroom_aa1737fd.jpg` |
| Batch 3 (Props & Landmarks) | `prop_campfire` | `/src/assets/images/props/campfire.png` | `Assets/Raw/Flow/batch_03_props_landmarks/prop_campfire_ce1d02fb.jpg` |
| Batch 3 (Props & Landmarks) | `prop_standing_torch` | `/src/assets/images/props/standing_torch.png` | `Assets/Raw/Flow/batch_03_props_landmarks/prop_standing_torch_9ce99e7b.jpg` |
| Batch 3 (Props & Landmarks) | `prop_workbench` | `/src/assets/images/props/workbench.png` | `Assets/Raw/Flow/batch_03_props_landmarks/prop_workbench_ad8a1fc0.jpg` |
| Batch 3 (Props & Landmarks) | `prop_storage_chest` | `/src/assets/images/props/storage_chest.png` | `Assets/Raw/Flow/batch_03_props_landmarks/prop_storage_chest_687806dd.jpg` |
| Batch 3 (Props & Landmarks) | `landmark_waystone` | `/src/assets/images/props/waystone_shrine.png` | `Assets/Raw/Flow/batch_03_props_landmarks/landmark_waystone_471d0273.jpg` |
| Batch 3 (Props & Landmarks) | `landmark_cavern_arch` | `/src/assets/images/props/cavern_entrance.png` | `Assets/Raw/Flow/batch_03_props_landmarks/landmark_cavern_arch_c7ef4546.jpg` |
| Batch 3 (Props & Landmarks) | `landmark_vault_gate` | `/src/assets/images/props/vault_portal.png` | `Assets/Raw/Flow/batch_03_props_landmarks/landmark_vault_gate_79717d58.jpg` |
| Batch 4 (Actors) | `actor_explorer_front` | `/src/assets/images/actors/explorer_front.png` | `Assets/Raw/Flow/batch_04_actors/actor_explorer_idle_a52f1220.jpg` |
| Batch 4 (Actors) | `actor_explorer_back` | `/src/assets/images/actors/explorer_back.png` | `Assets/Raw/Flow/batch_04_actors/actor_explorer_back_bbfb4a8e.jpg` |
| Batch 4 (Actors) | `actor_explorer_side` | `/src/assets/images/actors/explorer_side.png` | `Assets/Raw/Flow/batch_04_actors/actor_explorer_side_dd769d6c.jpg` |
| Batch 4 (Actors) | `actor_skitterer_front` | `/src/assets/images/actors/skitterer_front.png` | `Assets/Raw/Flow/batch_04_actors/actor_skitterer_idle_a9e7b55d.jpg` |
| Batch 4 (Actors) | `actor_skitterer_back` | `/src/assets/images/actors/skitterer_back.png` | `Assets/Raw/Flow/batch_04_actors/actor_skitterer_back_bbd85fb1.jpg` |
| Batch 4 (Actors) | `actor_skitterer_side` | `/src/assets/images/actors/skitterer_side.png` | `Assets/Raw/Flow/batch_04_actors/actor_skitterer_side_eb16908c.jpg` |
| Batch 4 (Actors) | `actor_spitter_front` | `/src/assets/images/actors/spitter_front.png` | `Assets/Raw/Flow/batch_04_actors/actor_spitter_idle_2069dc14.jpg` |
| Batch 4 (Actors) | `actor_spitter_back` | `/src/assets/images/actors/spitter_back.png` | `Assets/Raw/Flow/batch_04_actors/actor_spitter_back_aaf83910.jpg` |
| Batch 4 (Actors) | `actor_spitter_side` | `/src/assets/images/actors/spitter_side.png` | `Assets/Raw/Flow/batch_04_actors/actor_spitter_side_b3d7b9ee.jpg` |
| Batch 4 (Actors) | `actor_charger_front` | `/src/assets/images/actors/charger_front.png` | `Assets/Raw/Flow/batch_04_actors/actor_charger_idle_5506f3e7.jpg` |
| Batch 4 (Actors) | `actor_charger_back` | `/src/assets/images/actors/charger_back.png` | `Assets/Raw/Flow/batch_04_actors/actor_charger_back_6fb70482.jpg` |
| Batch 4 (Actors) | `actor_charger_side` | `/src/assets/images/actors/charger_side.png` | `Assets/Raw/Flow/batch_04_actors/actor_charger_side_a81bd0e4.jpg` |
| Batch 5 (UI Chrome) | `ui_panel_modal_9slice` | `/src/assets/images/ui/chrome/ui_panel_modal_9slice.png` | `Assets/Raw/Flow/batch_05_ui_chrome/ui_panel_modal_9slice_d4283686.jpg` |
| Batch 5 (UI Chrome) | `ui_panel_hud_9slice` | `/src/assets/images/ui/chrome/ui_panel_hud_9slice.png` | `Assets/Raw/Flow/batch_05_ui_chrome/ui_panel_hud_9slice_bfd31eea.jpg` |
| Batch 5 (UI Chrome) | `ui_panel_inset_9slice` | `/src/assets/images/ui/chrome/ui_panel_inset_9slice.png` | `Assets/Raw/Flow/batch_05_ui_chrome/ui_panel_inset_9slice_390a5c05.jpg` |
| Batch 5 (UI Chrome) | `ui_panel_console_9slice` | `/src/assets/images/ui/chrome/ui_panel_console_9slice.png` | `Assets/Raw/Flow/batch_05_ui_chrome/ui_panel_console_9slice_db45748f.jpg` |
| Batch 5 (UI Chrome) | `ui_panel_header_9slice` | `/src/assets/images/ui/chrome/ui_panel_header_9slice.png` | `Assets/Raw/Flow/batch_05_ui_chrome/ui_panel_header_9slice_e881d013.jpg` |
| Batch 5 (UI Chrome) | `ui_panel_tooltip_9slice` | `/src/assets/images/ui/chrome/ui_panel_tooltip_9slice.png` | `Assets/Raw/Flow/batch_05_ui_chrome/ui_panel_tooltip_9slice_7ceaf2e0.jpg` |
| Batch 5 (UI Chrome) | `ui_btn_brass_idle_9slice` | `/src/assets/images/ui/chrome/ui_btn_brass_idle_9slice.png` | `Assets/Raw/Flow/batch_05_ui_chrome/ui_btn_brass_idle_9slice_bc2e6fde.jpg` |
| Batch 5 (UI Chrome) | `ui_btn_brass_hover_9slice` | `/src/assets/images/ui/chrome/ui_btn_brass_hover_9slice.png` | `Assets/Raw/Flow/batch_05_ui_chrome/ui_btn_brass_hover_9slice_4db8250c.jpg` |
| Batch 5 (UI Chrome) | `ui_btn_slate_idle_9slice` | `/src/assets/images/ui/chrome/ui_btn_slate_idle_9slice.png` | `Assets/Raw/Flow/batch_05_ui_chrome/ui_btn_slate_idle_9slice_ceaaa14f.jpg` |
| Batch 5 (UI Chrome) | `ui_btn_slate_hover_9slice` | `/src/assets/images/ui/chrome/ui_btn_slate_hover_9slice.png` | `Assets/Raw/Flow/batch_05_ui_chrome/ui_btn_slate_hover_9slice_e1b8ac57.jpg` |
| Batch 5 (UI Chrome) | `ui_btn_danger_9slice` | `/src/assets/images/ui/chrome/ui_btn_danger_9slice.png` | `Assets/Raw/Flow/batch_05_ui_chrome/ui_btn_danger_9slice_e6b6fa8e.jpg` |
| Batch 5 (UI Chrome) | `ui_divider_brass_h` | `/src/assets/images/ui/chrome/ui_divider_brass_h.png` | `Assets/Raw/Flow/batch_05_ui_chrome/ui_divider_brass_h_13e12ab9.jpg` |
| Batch 6 (UI Controls) | `ui_slot_idle_9slice` | `/src/assets/images/ui/controls/ui_slot_idle_9slice.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_slot_idle_9slice_70869bbc.jpg` |
| Batch 6 (UI Controls) | `ui_slot_active_9slice` | `/src/assets/images/ui/controls/ui_slot_active_9slice.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_slot_active_9slice_1710ccb5.jpg` |
| Batch 6 (UI Controls) | `ui_bar_track_9slice` | `/src/assets/images/ui/controls/ui_bar_track_9slice.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_bar_track_9slice_217ccf6b.jpg` |
| Batch 6 (UI Controls) | `ui_bar_fill_vitality_9slice` | `/src/assets/images/ui/controls/ui_bar_fill_vitality_9slice.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_bar_fill_vitality_9slice_8499c9fd.jpg` |
| Batch 6 (UI Controls) | `ui_bar_fill_stamina_9slice` | `/src/assets/images/ui/controls/ui_bar_fill_stamina_9slice.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_bar_fill_stamina_9slice_99e2d648.jpg` |
| Batch 6 (UI Controls) | `ui_bar_fill_amber_9slice` | `/src/assets/images/ui/controls/ui_bar_fill_amber_9slice.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_bar_fill_amber_9slice_674f8233.jpg` |
| Batch 6 (UI Controls) | `ui_minimap_bezel_9slice` | `/src/assets/images/ui/controls/ui_minimap_bezel_9slice.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_minimap_bezel_9slice_63fdedb5.jpg` |
| Batch 6 (UI Controls) | `ui_tab_active_9slice` | `/src/assets/images/ui/controls/ui_tab_active_9slice.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_tab_active_9slice_47469a5c.jpg` |
| Batch 6 (UI Controls) | `ui_tab_idle_9slice` | `/src/assets/images/ui/controls/ui_tab_idle_9slice.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_tab_idle_9slice_3d14e515.jpg` |
| Batch 6 (UI Controls) | `ui_input_field_9slice` | `/src/assets/images/ui/controls/ui_input_field_9slice.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_input_field_9slice_f30d830f.jpg` |
| Batch 6 (UI Controls) | `ui_slider_track_9slice` | `/src/assets/images/ui/controls/ui_slider_track_9slice.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_slider_track_9slice_05ca8ecc.jpg` |
| Batch 6 (UI Controls) | `ui_slider_thumb` | `/src/assets/images/ui/controls/ui_slider_thumb.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_slider_thumb_e36d7f71.jpg` |
| Batch 6 (UI Controls) | `ui_checkbox_frame` | `/src/assets/images/ui/controls/ui_checkbox_frame.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_checkbox_frame_39d6e01c.jpg` |
| Batch 6 (UI Controls) | `ui_checkbox_check` | `/src/assets/images/ui/controls/ui_checkbox_check.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_checkbox_check_edfb92f4.jpg` |
| Batch 6 (UI Controls) | `ui_radio_frame` | `/src/assets/images/ui/controls/ui_radio_frame.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_radio_frame_05fbd8f7.jpg` |
| Batch 6 (UI Controls) | `ui_radio_dot` | `/src/assets/images/ui/controls/ui_radio_dot.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_radio_dot_70fe7cd2.jpg` |
| Batch 6 (UI Controls) | `ui_icon_chevron_down` | `/src/assets/images/ui/controls/ui_icon_chevron_down.png` | `Assets/Raw/Flow/batch_06_ui_controls/ui_icon_chevron_down_760878fb.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_emblem_compass_crest` | `/src/assets/images/ui/icons/ui_emblem_compass_crest.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_emblem_compass_crest_2413dc2d.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_emblem_pause_seal` | `/src/assets/images/ui/icons/ui_emblem_pause_seal.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_emblem_pause_seal_adcce433.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_emblem_fallen_crest` | `/src/assets/images/ui/icons/ui_emblem_fallen_crest.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_emblem_fallen_crest_b82b03d8.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_emblem_options_gear` | `/src/assets/images/ui/icons/ui_emblem_options_gear.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_emblem_options_gear_e0a7bce7.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_emblem_warning_seal` | `/src/assets/images/ui/icons/ui_emblem_warning_seal.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_emblem_warning_seal_f54ff647.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_craft` | `/src/assets/images/ui/icons/ui_icon_craft.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_craft_9f06e31a.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_map_regions` | `/src/assets/images/ui/icons/ui_icon_map_regions.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_map_regions_abe41837.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_workbench` | `/src/assets/images/ui/icons/ui_icon_workbench.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_workbench_c9a8d261.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_save` | `/src/assets/images/ui/icons/ui_icon_save.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_save_8afcc464.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_options` | `/src/assets/images/ui/icons/ui_icon_options.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_options_66bc7395.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_audio_on` | `/src/assets/images/ui/icons/ui_icon_audio_on.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_audio_on_7baf666f_2K.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_audio_off` | `/src/assets/images/ui/icons/ui_icon_audio_off.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_audio_off_3136c244.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_pause` | `/src/assets/images/ui/icons/ui_icon_pause.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_pause_2093c12a.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_console` | `/src/assets/images/ui/icons/ui_icon_console.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_console_13e90afa.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_debug` | `/src/assets/images/ui/icons/ui_icon_debug.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_debug_42be5dc2.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_brush` | `/src/assets/images/ui/icons/ui_icon_brush.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_brush_9e5ef325.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_erase` | `/src/assets/images/ui/icons/ui_icon_erase.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_erase_b2c46e8b.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_delete` | `/src/assets/images/ui/icons/ui_icon_delete.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_delete_365ebf82.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_dice_seed` | `/src/assets/images/ui/icons/ui_icon_dice_seed.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_dice_seed_de407f86.jpg` |
| Batch 7 (UI Emblems & Icons) | `ui_icon_credits` | `/src/assets/images/ui/icons/ui_icon_credits.png` | `Assets/Raw/Flow/batch_07_ui_icons/ui_icon_credits_f636e9f6.jpg` |
| Batch 9 (UI Surface) | `ui_parchment_tile_bg` | `/src/assets/images/ui/textures/ui_parchment_tile_bg.png` | `Assets/Raw/Flow/batch_09_surfaces/ui_bg_cartographer_parchment_12afeb49.jpg` |

**98 high-resolution Flow assets** are now integrated: all 48 core world assets (Batches 1–4: Terrain, Geology & Walls, Flora/Camp/Landmarks, 4-Directional Actors) plus **50/51 UI assets** (Batch 5 Chrome, Batch 6 Controls/Bars/Slots/Tabs, Batch 7 Emblems & UI Icons, and Batch 9 `ui_parchment_tile_bg`). Only `art_loading_backdrop` (Batch 9) and the 15 non-placeable item icons (Batch 8) remain pending.

---

## Batch 1: High-Resolution Seamless Surface & Underground Terrain Tiles

- **Purpose**: Complete seamless ground tile library across Depth 0 (Surface), Depth 1 (Upper Caverns), and Depth 2 (Basalt Vault).
- **Target System**: Tilemap ground renderer (`src/data/definitions.ts` -> `TILES`).
- **Visual Style**: Hand-painted digital gouache with fine natural texture brushwork, crisp geological/botanical detail, cohesive earthy palette, NO pixel art.
- **Perspective & Framing**: Strict 90° top-down orthographic, edge-to-edge seamless tileable square, evenly lit with zero directional shadows.
- **Resolution Target**: 1024×1024 per tile (downsampled to 256×256 mip in engine).
- **Background & Transparency**: Opaque full-bleed square tiles (no transparency needed).
- **Output Format**: 12 individual square image files (`src/assets/images/tiles/<asset_id>.png`).

### Requested Images (12)

1. `tile_meadow_grass` — Lush verdant meadow grass with clover and subtle dark soil depth (surface base)
2. `tile_timberland_moss` — Deep forest pine-needle humus with emerald moss patches (Timberland biome)
3. `tile_highland_slate` — Weathered highland slate stone with alpine moss and gravel (Highland biome)
4. `tile_soft_dirt` — Excavated fertile earth and soft digging soil (excavatable / tilled ground)
5. `tile_sandy_bank` — Warm river shore sand with fine rounded pebbles (water edge transition)
6. `tile_river_water` — Clear deep teal-slate woodland water with painted surface caustic ripples
7. `tile_cobble_path` — Hand-laid mossy frontier flagstone path stones (landmarks & roads)
8. `tile_limestone_floor` — Fractured pale-slate underground limestone cavern floor (Depth 1 base)
9. `tile_fungal_floor` — Damp underground earth woven with faint teal mycelium filaments (Fungal Grotto)
10. `tile_basalt_floor` — Hexagonal dark volcanic basalt slabs with dusty mortar seams (Depth 2 Vault)
11. `tile_ruin_masonry` — Carved ancient sandstone and slate temple paving with subtle moss in cracks
12. `tile_timber_floor` — Player-crafted hand-hewn warm cedar floor planks with iron nails

### Google Flow Prompt (Copy & Paste)

```text
Generate 12 distinct, individual high-resolution (1024x1024) seamless tileable top-down 2D game ground terrain textures for a hand-painted stylized survival sandbox game. Art style: rich digital gouache and detailed painterly brushwork with fine organic textures, high detail, crisp edges, NOT pixel art. Camera: strict 90-degree orthographic top-down view, evenly lit with soft diffused illumination, no directional cast shadows, seamless wrapping on all four edges, no borders, no frames, no text, no watermarks. Produce each of the 12 numbered textures as its own separate image matching these IDs:
1. tile_meadow_grass: Lush verdant wild meadow grass with scattered clover leaves and hints of rich dark soil beneath.
2. tile_timberland_moss: Deep forest floor covered in fallen russet pine needles, soft emerald woodland moss, and dark loam.
3. tile_highland_slate: Weathered grey-blue alpine highland slate stone fractured with gravel and dry olive moss.
4. tile_soft_dirt: Freshly turned warm brown digging soil with small roots and fine loam clumps.
5. tile_sandy_bank: Natural river shore sand blending warm ochre grains with smooth river pebbles.
6. tile_river_water: Deep clear forest stream water in slate-teal tones with subtle hand-painted sunlit ripples.
7. tile_cobble_path: Worn frontier cobblestone road made of rounded grey stones with moss growing in the seams.
8. tile_limestone_floor: Underground limestone cavern floor with layered fractured stone plates and mineral dust.
9. tile_fungal_floor: Damp cavern soil threaded with subtle bioluminescent teal-cyan fungal mycelium veins.
10. tile_basalt_floor: Dark charcoal volcanic basalt hexagonal stone slabs suited for an ancient underground vault.
11. tile_ruin_masonry: Weathered carved temple flagstones with worn geometric border lines and creeping cavern moss.
12. tile_timber_floor: Hand-crafted warm cedar wooden floorboards laid horizontally with subtle grain and iron peg heads.
```

---

## Batch 2: Hybrid Mining Geological Walls, Boulders & Ore Veins

- **Purpose**: Excavatable rock formations and tiered mineral nodes for the hybrid mining system (Tier 1 Stone -> Tier 2 Hardstone/Copper/Iron -> Tier 3 Basalt/Crystal).
- **Target System**: World objects & geological wall strata (`OBJECTS` in `src/data/definitions.ts`).
- **Visual Style**: Hand-painted stylized geological illustration with crisp dark silhouette linework, beveled rock planes, distinct mineral color readability, NO pixel art.
- **Perspective & Framing**: 3/4 top-down overhead view (~60° camera pitch), centered subject filling ~82% of frame with slight vertical relief.
- **Resolution Target**: 1024×1024 per asset.
- **Background & Transparency**: Isolated on a solid flat neutral mid-grey (`#808080`) or clean white backdrop for crisp alpha extraction (document post-process: magic-wand / matting removal + soft 4px ambient contact shadow baked under base).
- **Output Format**: 12 individual image files (`src/assets/images/geology/<asset_id>.png`).

### Requested Images (12)

1. `geo_limestone_boulder` — Tier 1 surface/cavern boulder, rounded layered pale stone
2. `geo_hardstone_wall` — Tier 2 dense blue-grey granite wall block requiring Stone Pickaxe
3. `geo_copper_vein` — Tier 1/2 boulder laced with bright verdigris-rimmed metallic copper seams
4. `geo_iron_vein` — Tier 2 dark slate formation studded with gleaming raw magnetite iron chunks
5. `geo_coal_seam` — Tier 1 fractured rock cluster with glossy black anthracite coal pockets
6. `geo_basalt_monolith` — Tier 3 jagged obsidian-black volcanic pillar requiring Iron Pickaxe
7. `geo_crystal_cluster` — Tier 3 luminous aqua-amber prismatic quartz crystals emerging from dark rock
8. `geo_ruin_wall_segment` — Modular weathered stone ruin wall section with mossy carved trim
9. `geo_timber_wall` — Player-crafted reinforced log palisade wall segment with rope lashing
10. `geo_stone_wall` — Player-crafted dressed masonry defensive wall block
11. `geo_cavern_stalagmite` — Tall ribbed underground limestone stalagmite cluster
12. `geo_rubble_pile` — Mined stone debris and shattered mineral fragments

### Google Flow Prompt (Copy & Paste)

```text
Generate 12 distinct, individual high-resolution (1024x1024) top-down 3/4 overhead game assets of geological rocks, mining walls, and ore veins for a hand-painted survival sandbox game. Art style: detailed digital painterly illustration with crisp dark ink outlines, faceted stone brushwork, rich material contrast, NOT pixel art. Camera: consistent 60-degree top-down overhead RPG perspective, centered single object per image occupying 80% of canvas, isolated on a clean solid neutral #808080 background with no floor plane, no text, no UI. Produce 12 numbered distinct images:
1. geo_limestone_boulder: Rounded pale grey-tan layered limestone rock boulder with minor cracks.
2. geo_hardstone_wall: Thick, dense interlocking blue-grey granite rock wall block with sharp chiseled facets.
3. geo_copper_vein: Rough stone outcrop embedded with warm gleaming orange-bronze copper ore veins and subtle teal patina.
4. geo_iron_vein: Dark iron-rich slate rock formation showing chunky silver-steel metallic ore seams.
5. geo_coal_seam: Craggy grey rock outcrop exposing glossy jet-black layered coal chunks.
6. geo_basalt_monolith: Imposing hexagonal dark charcoal volcanic basalt rock column with sharp geometric planes.
7. geo_crystal_cluster: Translucent glowing seafoam-cyan and amber crystal spires bursting from a dark stone base.
8. geo_ruin_wall_segment: Ancient mossy carved stone ruin wall block with cracked relief bands.
9. geo_timber_wall: Hand-built frontier wooden log palisade wall bound with hemp rope and wood stakes.
10. geo_stone_wall: Sturdy player-built dressed grey stone block wall with clean mortar joints.
11. geo_cavern_stalagmite: Ribbed underground damp limestone stalagmite formation with mineral drip texture.
12. geo_rubble_pile: Low scattered heap of broken stone slabs, gravel, and wood splinters.
```

---

## Batch 3: Surface Flora, Handcrafted Landmarks & Camp Structures

- **Purpose**: Rich environmental storytelling props, harvestable trees/bushes, craftable stations, and signature handcrafted region landmarks.
- **Target System**: Biome flora, crafting stations, and landmarks (`OBJECTS` & `LANDMARKS`).
- **Visual Style**: Painterly illustrated storybook realism with layered foliage tufts, warm wood grain, carved ancient masonry, NO pixel art.
- **Perspective & Framing**: 3/4 top-down overhead (~60° pitch), consistent scale across canopies and props.
- **Resolution Target**: 1024×1024 for props/flora; 2048×2048 (2K) for large landmarks (`landmark_waystone`, `landmark_cavern_arch`, `landmark_vault_gate`).
- **Background & Transparency**: Clean isolated solid `#808080` neutral background for alpha matting extraction.
- **Output Format**: 12 individual PNG assets (`src/assets/images/props/<asset_id>.png`).

### Requested Images (12)

1. `prop_pine_tree` — Tall layered evergreen conifer tree seen from 3/4 top-down
2. `prop_birch_tree` — Broad-canopy golden-green woodland birch tree with white bark base
3. `prop_berry_bush` — Lush leafy wild hedgerow shrub dotted with crimson edible berries
4. `prop_fiber_reeds` — Cluster of tall wild flax and meadow reeds for gathering fiber
5. `prop_glow_mushroom` — Underground giant cavern mushroom with softly glowing teal-gold gills
6. `prop_campfire` — Stone-ringed crackling timber campfire with glowing embers
7. `prop_standing_torch` — Iron-banded wooden brazier torch with warm golden flame
8. `prop_workbench` — Frontier carpenter's timber crafting bench with saw, anvil plate, and blueprints
9. `prop_storage_chest` — Iron-bound oak supply chest with brass clasp
10. `landmark_waystone` — Handcrafted ancient mossy monolith shrine with carved glowing gold compass runes (2K)
11. `landmark_cavern_arch` — Handcrafted timber-braced stone stairway descending into a dark cavern shaft (2K)
12. `landmark_vault_gate` — Handcrafted massive obsidian & bronze subterranean dungeon portal archway (2K)

### Google Flow Prompt (Copy & Paste)

```text
Generate 12 distinct, individual high-resolution (1024x1024 for props, 2048x2048 for landmarks #10-12) top-down 3/4 overhead illustrated game assets for a stylized hand-painted survival sandbox game. Art style: lush painterly digital gouache with crisp warm-ink outlines, rich botanical foliage and carved stone detail, NOT pixel art. Camera: consistent 60-degree top-down overhead perspective, centered single object per image isolated on a flat neutral #808080 background for clean alpha cutout, no terrain ground tile, no text. Produce 12 numbered distinct images:
1. prop_pine_tree: Dense evergreen mountain pine tree with layered dark emerald needle boughs and sturdy brown trunk visible underneath.
2. prop_birch_tree: Lush woodland birch tree with bright sunlit leaf clusters and pale speckled bark trunk.
3. prop_berry_bush: Round leafy wild shrub covered in ripe red forest berries.
4. prop_fiber_reeds: Tuft of tall slender wild flax and marsh grasses tied by natural stems.
5. prop_glow_mushroom: Giant subterranean cavern mushroom with textured indigo cap and softly glowing aqua-teal underside gills.
6. prop_campfire: Ring of river stones surrounding crossed burning timber logs and bright orange embers.
7. prop_standing_torch: Sturdy wooden post topped with a wrought-iron brazier basket holding a bright warm flame.
8. prop_workbench: Rustic wooden survival crafting table with carpentry vice, iron mallet, and rolled parchment plan on top.
9. prop_storage_chest: Heavy oak storage trunk reinforced with hammered iron straps and brass lock.
10. landmark_waystone: Ancient towering carved stone obelisk shrine overgrown with moss, engraved with warm amber runic rings at its center.
11. landmark_cavern_arch: Rugged stone archway reinforced with heavy wooden mine beams framing dark stone stairs descending underground.
12. landmark_vault_gate: Monumental circular volcanic basalt dungeon doorway inlaid with tarnished bronze gears and glowing crystal shards.
```

---

## Batch 4: Explorer Protagonist & Underground Creature Archetypes

- **Purpose**: Readable, expressive high-resolution actor illustrations matching the explorer and 3 mechanically distinct creature archetypes.
- **Target System**: Player entity and enemy AI actors (`CREATURES` in `src/data/definitions.ts`).
- **Visual Style**: Crisp illustrated character art with strong silhouette readability at gameplay zoom, clear directional facing, NO pixel art.
- **Perspective & Framing**: 3/4 top-down overhead view facing South-East (45°) so left/right flipping and directional overlays stay readable.
- **Resolution Target**: 1024×1024 per actor pose.
- **Background & Transparency**: Clean isolated solid `#808080` neutral background for alpha extraction.
- **Output Format**: 8 individual PNG files (`src/assets/images/actors/<asset_id>.png`).

### Requested Images (8)

1. `actor_explorer_idle` — Frontier survivalist in waxed canvas cloak, leather satchel, wide brim hat/hood, carrying utility pack
2. `actor_explorer_swing` — Explorer mid-swing wielding a mining pickaxe with dynamic forward lean
3. `actor_skitterer_idle` — *Cave Skitterer* (Chaser): nimble multi-legged chitinous cavern beetle in slate-violet and ochre
4. `actor_skitterer_lunge` — *Cave Skitterer* crouched in coiled lunge-telegraph posture
5. `actor_spitter_idle` — *Spore Spitter* (Ranged Kiter): bulbous bioluminescent fungal stalker with glowing emerald-teal spore sac
6. `actor_spitter_charge` — *Spore Spitter* swelling brightly before firing a spore volley
7. `actor_charger_idle` — *Stone Charger* (Line-of-Sight Rusher): heavy armored granite-plated subterranean quadruped with amber crystal horns
8. `actor_charger_rush` — *Stone Charger* lowering its plated horned head in an earth-shaking charge pose

### Google Flow Prompt (Copy & Paste)

```text
Generate 8 distinct, individual high-resolution (1024x1024) top-down 3/4 overhead character and creature game sprites for a hand-painted survival sandbox game. Art style: crisp stylized painterly illustration with clean dark silhouettes, tactile leather/chitin/stone textures, strong visual readability at top-down distance, NOT pixel art. Camera: consistent 60-degree top-down overhead perspective facing south-east, centered character occupying 75% of frame, isolated on solid neutral #808080 background with no floor shadow or scenery, no text. Produce 8 numbered distinct images:
1. actor_explorer_idle: Resourceful frontier explorer wearing a weathered olive waxed-canvas poncho, leather backpack, and explorer boots, standing alert.
2. actor_explorer_swing: The same frontier explorer leaning forward in a dynamic tool-swinging strike holding a sturdy pickaxe.
3. actor_skitterer_idle: Agile six-legged subterranean cave beetle creature with dark slate carapace and amber eye spots.
4. actor_skitterer_lunge: The same cave beetle coiled low with mandibles flared ready to leap forward.
5. actor_spitter_idle: Weird subterranean fungal creature with mossy legs and a translucent glowing teal-green spore sac on its back.
6. actor_spitter_charge: The same fungal spitter inflated and pulsing with bright luminous teal spore energy.
7. actor_charger_idle: Heavy broad-shouldered rock-armored subterranean beast with mossy granite plates and glowing amber mineral horns.
8. actor_charger_rush: The same stone-armored beast lowering its horned granite head forward in a powerful charging stance.
```

---

## Batch 5: Dynamic 9-Slice UI Panels, Modals, Console/Workbench Chrome & Buttons

- **Purpose**: Dynamic scalable **9-slice** (`border-image` / 9-patch) UI containers, headers, dividers, and interactive buttons shared across Main Menu, Options, Pause, Game Over, Confirm Dialog, Crafting, World Map, Loading Veil, In-Game Console, and Live Studio / Developer Workbench.
- **Target System**: Shared UI surface primitives (`src/components/ui/UiFrame.tsx`, `src/components/ui/GamePrimitives.tsx`, `src/components/ui/ConfirmModal.tsx`; registered in `src/data/assetManifest.ts` -> `UI_IMAGE_PATHS` & `UI_SLICE_SPECS`).
- **Visual Style & Consistency**: Strictly matches Batches 1–4 — **hand-painted digital gouache with crisp warm-ink linework** (NO pixel art, NO glossy sci-fi neon, NO flat corporate SaaS vectors). Material language: **weathered dark forest-slate stone (`#141a17`–`#1d2621`) framed by hammered aged brass/bronze rivets and beveled trim (`#c98b32`–`#e6c37a`)** with subtle warm parchment top-edge wear.
- **Perspective, Framing & 9-Slice Structural Rules (CRITICAL)**:
  - Every 9-slice asset must be a **perfectly symmetric front-facing orthographic 2D UI element** with **even, clean, straight horizontal and vertical borders** so the four corners stay crisp while the top/bottom/left/right edges and solid center stretch cleanly to any width or height.
  - **Provisional `UI_SLICE_SPECS` defaults** (tuned in `src/data/assetManifest.ts` after inspecting PNG borders): `96px` (`24px` CSS width) for `ui_panel_modal_9slice`, `72px` (`16px`) for `ui_panel_hud_9slice`, `64px` (`14px`) for `ui_panel_inset_9slice` & `ui_panel_console_9slice`, `24 84` for `ui_panel_header_9slice`, `48px` for `ui_panel_tooltip_9slice`, and `48 72` (`12px 18px`) for buttons (`#7–11`).
  - Keep interior center fields **clean, dark, and low-noise** so white/parchment text (`#f3ede0`) and monospace console logs maintain WCAG AA+ contrast.
- **Resolution Target**: `1024×1024` generated in Flow (downsampled to `512×512` PNG for square panels and `512×256` PNG for headers/buttons/dividers in engine).
- **Background & Transparency**: Isolated on a solid flat neutral mid-grey (`#808080`) background outside the outer beveled border. Flow outputs are opaque; post-process by stripping the outer `#808080` matte to clean RGBA transparency with zero halo artifacts.
- **Output Format & Naming**: 12 individual PNG files under `src/assets/images/ui/chrome/<asset_id>.png` (originals archived in `Assets/Raw/Flow/batch_05_ui_chrome/`).

### Requested Images (12)

1. `ui_panel_modal_9slice` — Primary dialog/modal window frame (Options, Pause, Game Over, Confirm Delete, Crafting, World Map, Loading Veil): deep matte slate interior, double-beveled hammered brass corner brackets, clean stretchable edges.
2. `ui_panel_hud_9slice` — Compact HUD frame (Vitals box, Hotbar dock, Toast banner, Landmark ribbon): slimmer carved slate rim with thin burnished bronze inlay.
3. `ui_panel_inset_9slice` — Recessed inner card / sub-panel frame (Option rows, Recipe cards, World Map region cards, Saved World rows, Defs inspector cards): darker sunken slate stone recess with delicate chiseled bevel.
4. `ui_panel_console_9slice` — Developer Workbench & In-Game Console drawer frame: dark slate-charcoal fieldplate with riveted brushed brass corners and clean dark matte center optimized for monospace terminal text.
5. `ui_panel_header_9slice` — Horizontal title bar strip for modals & workbench headers (`PanelHeader`): darker iron-slate band with subtle brass lower rule and end rivets.
6. `ui_panel_tooltip_9slice` — Compact hover tooltip, dropdown listbox menu, and interact prompt plaque (`[E] Attune Waystone`): crisp thin brass hairline frame over dark charcoal slate.
7. `ui_btn_brass_idle_9slice` — Primary action button (`ActionButton variant="primary"` — Start Expedition, Save All Edits, Craft, Done): warm hammered burnished-brass plate with dark carved border and subtle warm specular highlight along top edge.
8. `ui_btn_brass_hover_9slice` — Primary action button hovered state: brighter sunlit gold-brass plate with crisp luminous rim highlight.
9. `ui_btn_slate_idle_9slice` — Secondary action button (`ActionButton variant="secondary"` — Options, New World, Undo, Export/Import): sturdy dark forest-slate stone plate framed in muted bronze.
10. `ui_btn_slate_hover_9slice` — Secondary action button hovered state: lighter mossy-slate surface with warmed golden-brass rim highlight.
11. `ui_btn_danger_9slice` — Destructive / warning button (`ActionButton variant="danger"` — Delete World, Reset Overrides): smoked dark iron-crimson slate plate with dull copper-red border trim.
12. `ui_divider_brass_h` — Horizontal ornamental brass rule divider (`UiDivider`) with tiny riveted diamond finials at left and right ends and a straight centered bar.

### Google Flow Prompt (Copy & Paste)

```text
Generate 12 distinct, individual high-resolution (1024x1024) 2D game UI 9-slice frames and buttons for a hand-painted top-down survival sandbox game ("Stratawild"). Art style: hand-painted digital gouache with crisp dark ink linework, weathered dark forest-slate stone (#141a17) and hammered aged brass/bronze metal trim (#c98b32), earthy frontier craftsmanship, NOT pixel art, NOT glossy sci-fi, NOT neon. Strict orthographic flat 2D front-facing UI assets, perfectly symmetric with straight stretchable horizontal and vertical edges and clean dark low-noise center interiors so text stays readable. Isolated on a clean flat neutral #808080 background outside the outer border for alpha cutout, NO text, NO letters, NO icons inside the frames. Produce 12 numbered distinct images:
1. ui_panel_modal_9slice: Square 9-slice modal window frame with deep matte dark-slate interior, clean straight stone-and-bronze edges, and ornate riveted brass corner brackets.
2. ui_panel_hud_9slice: Square 9-slice slim HUD frame with dark moss-slate fill and a thin beveled burnished bronze border with small corner pins.
3. ui_panel_inset_9slice: Square 9-slice recessed inner card frame with dark sunken slate center and subtle chiseled inner shadow border.
4. ui_panel_console_9slice: Square 9-slice developer console and workbench panel with dark charcoal-slate fieldplate, crisp riveted brass corner plates, and clean dark center for monospace text.
5. ui_panel_header_9slice: Wide horizontal 9-slice panel header bar in dark iron-slate with warm hammered brass bottom trim and subtle corner rivets.
6. ui_panel_tooltip_9slice: Compact horizontal 9-slice plaque frame in deep charcoal-slate with a fine double-lined gold-bronze border.
7. ui_btn_brass_idle_9slice: Wide horizontal 9-slice primary button made of hammered warm aged brass metal with beveled edges and crisp dark ink outline.
8. ui_btn_brass_hover_9slice: Wide horizontal 9-slice primary button in brighter sunlit burnished gold-brass with luminous top bevel highlight.
9. ui_btn_slate_idle_9slice: Wide horizontal 9-slice secondary button made of dark carved forest-slate stone framed by muted tarnished bronze trim.
10. ui_btn_slate_hover_9slice: Wide horizontal 9-slice secondary button in lifted olive-slate stone with warm glowing brass rim highlight.
11. ui_btn_danger_9slice: Wide horizontal 9-slice warning button in dark smoked crimson-iron plate with weathered copper-red beveled border.
12. ui_divider_brass_h: Wide horizontal ornamental aged-brass separator bar with a straight slim center line and small riveted diamond end caps.
```

---

## Batch 6: Dynamic HUD Meters, Inventory Slots, Minimap Bezel & Form Controls

- **Purpose**: Tactile dynamic HUD components, hotbar/satchel/editor slots, segmented tabs, sliders, input fields, hollow minimap bezel, and custom accessible form controls (checkboxes, radio buttons, dropdown chevron) shared across Gameplay HUD, Title Screen, Crafting, Options, and Developer Workbench.
- **Target System**: `GameHUD.tsx`, `GamePrimitives.tsx` (`AssetSlot`, `SegmentedTabs`), `UiFrame.tsx` (`MeterBar`, `MinimapFrame`), `FormControls.tsx` (`SliderControl`, `DropdownSelect`, `CheckboxControl`, `RadioGroup`), `OptionsModal.tsx`, `DevWorkbench.tsx` (`UI_IMAGE_PATHS` & `UI_SLICE_SPECS`).
- **Visual Style & Consistency**: Identical hand-painted gouache slate-and-brass craftsmanship as Batch 5; bold, clean silhouettes so small interactive controls (`16×16px` checkboxes/radios, `20px` slider thumbs, `48×48px` inventory slots) read sharply when downsampled.
- **Perspective, Framing & Dynamic Slice Rules (CRITICAL)**:
  - Strict orthographic flat 2D front-facing UI assets, centered with ~10% uniform `#808080` margin for clean alpha extraction.
  - **Slots (`#1–2`)**: Square 9-slice (`48px` slice inset at `512×512`, rendered at `10px` border width) with dark matte hollow interior so `AssetIcon` sprites pop crisply.
  - **Meter Track (`#3`)**: Horizontal 9-slice (`24 48` slice) recessed trough.
  - **Meter Fill Strips (`#4–6`)**: Clipped proportionally inside `MeterBar` via `overflow-hidden` (NOT `border-image`). Paint clean, evenly illuminated horizontal bars with crisp top/bottom highlights and NO rounded end-cap borders that would distort when clipped at `15%–100%` width.
  - **Minimap Bezel (`#7`)**: Square 9-slice with `fill: false` (`UI_SLICE_SPECS.ui_minimap_bezel_9slice`) — MUST have a **completely empty `#808080` cutout center** (identical to the exterior background) so the live `<canvas>` minimap shows unobstructed inside the bezel.
  - **Form Controls (`#12–17`)**: Centered individual sprites (NOT sprite sheets): slider knob (`#12`), empty square checkbox frame (`#13`), overlaid emerald/brass check glyph (`#14`), circular radio socket (`#15`), centered brass radio pip (`#16`), and downward dropdown chevron (`#17`).
- **Resolution Target**: `1024×1024` generated in Flow (downsampled to `512×512` for minimap bezel, `256×256` for slots, `512×128` for bars/tracks/inputs/tabs, and `128×128` for slider thumb, checkbox/radio parts, and chevron).
- **Background & Transparency**: Isolated on a solid flat neutral `#808080` background (plus flat `#808080` hollow center cutouts on `#7`, `#13`, and `#15`). Strip `#808080` matte to clean RGBA alpha during post-processing.
- **Output Format & Naming**: 17 individual PNG files under `src/assets/images/ui/controls/<asset_id>.png` (originals archived in `Assets/Raw/Flow/batch_06_ui_controls/`).

### Requested Images (17)

1. `ui_slot_idle_9slice` — Recessed square inventory / hotbar / world-editor palette slot in dark obsidian-slate with weathered bronze inner lip.
2. `ui_slot_active_9slice` — Selected / equipped hotbar or brush slot with illuminated burnished-gold double rim and subtle mossy-amber interior glow.
3. `ui_bar_track_9slice` — Recessed horizontal meter trough in dark carved iron-stone with small brass end-brackets (Vitality, Stamina, Loading).
4. `ui_bar_fill_vitality_9slice` — Hand-painted crimson-ruby vitality meter fill strip with subtle vertical bevel sheen and clean uniform horizontal body.
5. `ui_bar_fill_stamina_9slice` — Hand-painted verdant forest-emerald stamina meter fill strip with warm mossy top highlight.
6. `ui_bar_fill_amber_9slice` — Hand-painted warm amber-gold progress fill strip (Loading bar & `SliderControl` active fill).
7. `ui_minimap_bezel_9slice` — Ornate frontier cartographer's square minimap frame with tiny brass compass corner notches and a completely empty `#808080` cutout center.
8. `ui_tab_active_9slice` — Selected navigation tab chrome (Options, Crafting & Workbench tabs) in warm burnished brass with subtle top highlight.
9. `ui_tab_idle_9slice` — Unselected navigation tab chrome in quiet muted dark slate with thin subtle bronze hairline.
10. `ui_input_field_9slice` — Recessed text / seed / dropdown trigger / console command input box in deep charcoal-slate with subtle beveled bronze border.
11. `ui_slider_track_9slice` — Slim horizontal grooved metal slider rail with small rounded end stops (Options & Workbench Config sliders).
12. `ui_slider_thumb` — Tactile octagonal hammered-brass slider knob with dark center pin.
13. `ui_checkbox_frame` — Empty square carved dark-slate checkbox bezel with tarnished bronze outer rim (used by `CheckboxControl` in Options).
14. `ui_checkbox_check` — Crisp hand-painted luminous emerald-and-gold frontier checkmark glyph sized to overlay cleanly inside `ui_checkbox_frame`.
15. `ui_radio_frame` — Empty circular hammered-bronze radio button socket with dark recessed slate well (`RadioGroup`).
16. `ui_radio_dot` — Glowing burnished-brass circular center bead sized to sit centered inside `ui_radio_frame` when selected.
17. `ui_icon_chevron_down` — Compact downward-pointing carved brass chevron arrow (`DropdownSelect` in Workbench `Defs` tab).

### Google Flow Prompt (Copy & Paste)

```text
Generate 17 distinct, individual high-resolution (1024x1024) 2D game UI controls, slots, meter bars, and form elements for a hand-painted survival sandbox game ("Stratawild"). Art style: hand-painted digital gouache with crisp dark ink outlines, dark forest-slate stone (#111714) and hammered aged brass/bronze trim (#c98b32), earthy frontier craft, NOT pixel art, NOT glossy sci-fi. Strict flat 2D orthographic front-facing UI assets, perfectly symmetric and aligned horizontally/vertically for clean 9-slice, 3-slice, and icon scaling. Isolated on a solid flat neutral #808080 background with NO text, NO numbers, NO letters. Produce 17 numbered distinct images:
1. ui_slot_idle_9slice: Square recessed inventory slot frame made of dark carved obsidian-slate with a subtle weathered bronze bevel lip and dark matte hollow center.
2. ui_slot_active_9slice: Square selected inventory slot frame with bright burnished gold-brass outer rim, corner glint accents, and subtle warm olive-slate inner glow.
3. ui_bar_track_9slice: Wide horizontal recessed meter bar trough in dark iron-stone with tiny hammered brass cap brackets on left and right ends.
4. ui_bar_fill_vitality_9slice: Wide horizontal straight-edged hand-painted deep crimson-red vitality bar fill strip with subtle warm top bevel sheen and uniform texture for clean horizontal clipping.
5. ui_bar_fill_stamina_9slice: Wide horizontal straight-edged hand-painted rich forest-emerald green stamina bar fill strip with subtle sunlit top sheen for clean horizontal clipping.
6. ui_bar_fill_amber_9slice: Wide horizontal straight-edged hand-painted glowing honey-amber gold progress bar fill strip with fine metallic sheen for clean horizontal clipping.
7. ui_minimap_bezel_9slice: Square cartographer's minimap border frame made of riveted dark bronze with small compass ticks on the four edges and a completely empty flat #808080 square cutout center.
8. ui_tab_active_9slice: Horizontal rounded-top UI tab button in warm hammered brass with dark ink border and bright top bevel.
9. ui_tab_idle_9slice: Horizontal recessed UI tab button in quiet muted dark slate with thin tarnished bronze edge.
10. ui_input_field_9slice: Wide horizontal sunken text input box in deep charcoal-slate with fine chiseled inner shadow and thin bronze outline.
11. ui_slider_track_9slice: Wide slim horizontal grooved dark-iron slider track bar with small rounded brass end caps.
12. ui_slider_thumb: Centered single octagonal hammered-brass slider knob button with a dark inlaid center rivet.
13. ui_checkbox_frame: Centered square recessed dark-slate checkbox frame with a crisp beveled tarnished-bronze border and empty dark well.
14. ui_checkbox_check: Centered bold hand-painted glowing emerald-green checkmark tick with subtle gold edge highlight and crisp dark ink outline, NO surrounding box.
15. ui_radio_frame: Centered circular recessed dark-slate radio button ring with hammered bronze outer rim and empty dark center well.
16. ui_radio_dot: Centered small solid glowing burnished-gold brass circular bead with dark ink outline, NO surrounding ring.
17. ui_icon_chevron_down: Centered bold downward-pointing V-shaped carved aged-brass chevron arrow with crisp dark ink outline, NO surrounding box.
```

---

## Batch 7: Screen Emblems & Standardized Hand-Painted UI Icons (Menus, HUD, Console & Debug)

- **Purpose**: Replace generic Lucide vector icons across the Title Screen, Loading Veil, Pause/Game Over modals, Delete Confirmation dialog, Options screen, HUD utility bar, In-Game Console, and Developer Workbench with cohesive hand-painted frontier iconography matching Batches 1–4.
- **Target System**: `TitleScreen.tsx`, `GameCanvas.tsx`, `StatusModal.tsx`, `ConfirmModal.tsx`, `OptionsModal.tsx`, `CraftingModal.tsx`, `WorldMapModal.tsx`, `GameHUD.tsx`, `DevWorkbench.tsx` (`UiIcon` & `UiEmblem` -> `UI_IMAGE_PATHS`).
- **Visual Style & Consistency**: Crisp bold hand-painted gouache medallions and icons with strong dark ink silhouettes and warm brass/parchment/emerald/crimson highlights so every icon remains unmistakably legible down to `16×16px`–`24×24px` in HUD/toolbar buttons and `56×56px`–`64×64px` in modal headers.
- **Perspective & Framing**: Flat 2D front-facing emblematic icons, centered inside ~78% of canvas with generous clean padding and strong silhouette separation.
- **Resolution Target**: `1024×1024` generated in Flow (downsampled to `256×256` PNG for emblems `#1–5` and `128×128` PNG for UI icons `#6–20`).
- **Background & Transparency**: Isolated on a solid flat neutral `#808080` background with NO square backdrop box behind the icon (pure object silhouette for clean alpha cutout). Post-process by removing `#808080` matte to clean RGBA alpha.
- **Output Format & Naming**: 20 individual PNG files under `src/assets/images/ui/icons/<asset_id>.png` (originals archived in `Assets/Raw/Flow/batch_07_ui_icons/`).

### Requested Images (20)

1. `ui_emblem_compass_crest` — Main Menu & Loading Veil hexagonal geological strata & golden compass crest medallion.
2. `ui_emblem_pause_seal` — Pause Menu carved slate-and-brass frontier expedition seal (`StatusModal`).
3. `ui_emblem_fallen_crest` — Game Over / Fallen modal cracked waystone & dimming lantern crest (`StatusModal`).
4. `ui_emblem_options_gear` — Options screen brass astrolabe & calibration dial crest (reserved for expanded options header).
5. `ui_emblem_warning_seal` — Destructive action confirmation medallion (`ConfirmModal` — world deletion): weathered crimson-copper wax/bronze warning seal with bold brass exclamation glyph.
6. `ui_icon_craft` — HUD & Crafting modal icon: crossed blacksmith hammer and wooden mallet.
7. `ui_icon_map_regions` — HUD & World Map icon: brass frontier compass rose over rolled parchment map.
8. `ui_icon_workbench` — HUD & Studio Workbench icon: brass engineer's wrench crossed with drafting caliper.
9. `ui_icon_save` — HUD, Pause & Workbench Save button icon: leather-bound expedition ledger with golden bookmark clasp.
10. `ui_icon_options` — Main Menu, Pause, Options & HUD Options icon: tarnished brass precision interlocking gears.
11. `ui_icon_audio_on` — HUD Sound On icon: carved brass hunting horn / acoustic chime with warm golden sound arcs.
12. `ui_icon_audio_off` — HUD Muted icon: brass horn crossed with a muted crimson slash.
13. `ui_icon_pause` — HUD Pause button icon: twin vertical carved brass pillar bars.
14. `ui_icon_console` — Developer Console tab icon: dark slate command tablet with etched golden `>_` prompt glyph.
15. `ui_icon_debug` — Debug Diagnostics tab icon: brass surveyor's magnifying lens over a glowing geological wireframe grid.
16. `ui_icon_brush` — World Editor Brush tool icon: wooden handle sculpting brush tipped with golden pigment.
17. `ui_icon_erase` — World Editor Erase tool icon: forged iron mason's chisel clearing stone fragments.
18. `ui_icon_delete` — Title Screen saved-world delete action icon: riveted dark iron disposal canister / weathered refuse urn with subtle copper-red lid rim.
19. `ui_icon_dice_seed` — Title Screen world-seed randomizer icon: hand-carved bone-and-brass explorer's six-sided die / compass spinner.
20. `ui_icon_credits` — Reserved frontier chronicle / credits scroll icon: rolled warm parchment scroll tied with a crimson ribbon and tiny brass seal.

### Google Flow Prompt (Copy & Paste)

```text
Generate 20 distinct, individual high-resolution (1024x1024) hand-painted 2D game UI emblems and icons for a stylized top-down survival sandbox game ("Stratawild"). Art style: crisp digital gouache illustration with bold dark ink silhouettes, warm burnished brass, weathered parchment, dark slate, and earthy frontier accents, high readability even when scaled down to 20px UI buttons, NOT pixel art, NOT flat minimalist wireframes, NOT neon. Flat 2D front-facing emblematic icons centered cleanly within 78% of the canvas with NO surrounding square frame or background card, isolated on a solid flat neutral #808080 background for alpha cutout, NO text or words (except the ">_" symbol on #14 and "!" symbol on #5). Produce 20 numbered distinct images:
1. ui_emblem_compass_crest: Hexagonal carved dark-slate medallion framed in gold-brass showing layered mountain peaks, subterranean strata lines, and a glowing golden north star.
2. ui_emblem_pause_seal: Ornate circular hammered-bronze expedition seal engraved with twin vertical pause pillars and pine-needle laurel trim.
3. ui_emblem_fallen_crest: Weathered cracked ancient stone waystone emblem with an extinguished iron frontier lantern resting at its base.
4. ui_emblem_options_gear: Intricate hand-painted brass astrolabe gear wheel with inlaid slate calibration rings.
5. ui_emblem_warning_seal: Circular hammered dark-crimson and weathered copper warning medallion displaying a bold carved amber-brass triangle with an exclamation mark inside.
6. ui_icon_craft: Bold readable icon of a forged iron blacksmith hammer crossed over a carpenter's wooden mallet.
7. ui_icon_map_regions: Bold readable icon of an antique brass compass resting atop a lightly unrolled parchment region map.
8. ui_icon_workbench: Bold readable icon of a sturdy hammered-brass mechanic wrench crossed with an artisan drafting caliper.
9. ui_icon_save: Bold readable icon of a stitched leather frontier field journal clasped with a bright gold-brass lock tab.
10. ui_icon_options: Bold readable icon of two interlocking tarnished brass mechanical gears with dark slate centers.
11. ui_icon_audio_on: Bold readable icon of a curved brass frontier horn emitting three crisp warm golden sound-wave arcs.
12. ui_icon_audio_off: Bold readable icon of a dark tarnished brass horn crossed cleanly by a bold crimson diagonal slash.
13. ui_icon_pause: Bold readable icon of two chunky carved burnished-brass vertical bars framed by crisp dark ink outlines.
14. ui_icon_console: Bold readable icon of a dark bevel-edged slate terminal tablet etched with a glowing golden ">_" command prompt symbol.
15. ui_icon_debug: Bold readable icon of a brass surveyor's magnifying glass examining a glowing teal-amber tile grid swatch.
16. ui_icon_brush: Bold readable icon of an angled wooden world-builder's sculpting brush loaded with glowing golden-ochre pigment.
17. ui_icon_erase: Bold readable icon of a forged iron demolition pick-chisel sweeping away small shattered stone fragments.
18. ui_icon_delete: Bold readable icon of a riveted dark iron frontier discard bin with slightly lifted weathered copper-red lid.
19. ui_icon_dice_seed: Bold readable icon of a carved ivory-and-brass frontier six-sided die tilted at a lively angle with inlaid bronze pips.
20. ui_icon_credits: Bold readable icon of a rolled weathered parchment expedition scroll tied neatly with a muted crimson ribbon and wax dot.
```

---

## Batch 8: Hand-Painted Non-Placeable Inventory Item Icons (Tools, Weapons, Ores, Materials & Consumables)

- **Purpose**: Replace the remaining procedural SVG icons in `ItemIcon.tsx` for all **15 non-placeable inventory items** across the 8-slot Hotbar, 16-slot Satchel, Crafting recipe outputs & ingredient chips, and Developer Workbench `Defs` inspector.
- **Asset Reuse Note (No Duplicates)**: The 6 placeable items (`torch_item`, `campfire_kit`, `timber_wall_kit`, `stone_wall_kit`, `timber_floor_kit`, `workbench_kit`) already reuse their live in-world Batches 1–3 PNGs automatically via `AssetIcon.tsx` and are intentionally excluded from this batch.
- **Target System**: `src/components/ItemIcon.tsx` & `src/components/AssetIcon.tsx` (registered in `src/data/assetManifest.ts` -> `ITEM_IMAGE_PATHS`; preloaded via `preloadUiAssets()`).
- **Visual Style & Consistency**: Identical hand-painted digital gouache with crisp dark ink outlines and tactile wood/stone/ore/botanical shading as Batches 2–3, ensuring seamless visual harmony between placeable sprites and non-placeable item icons sitting side-by-side inside `AssetSlot`.
- **Perspective & Framing**: Stylized front/slightly-angled RPG inventory icon view (tools/weapons angled diagonally at 45° bottom-left to top-right for maximum slot fill and instant tier readability; materials/consumables centered cleanly). Each object fills ~78–82% of the square canvas with clear breathing room around the silhouette so hotbar count badges (`bottom-right`) and tool tier badges (`top-right`) remain readable.
- **Resolution Target**: `1024×1024` generated in Flow (downsampled to `256×256` RGBA PNG for crisp display at `16px` inline chips up to `48px` inspector slots).
- **Background & Transparency**: Isolated on a solid flat neutral `#808080` background with NO slot box, NO drop shadow onto a floor, and NO text. Post-process by stripping `#808080` matte to clean RGBA alpha.
- **Output Format & Naming**: 15 individual PNG files under `src/assets/images/items/<item_id>.png` matching the exact `ItemId` keys in `ITEM_IMAGE_PATHS` (originals archived in `Assets/Raw/Flow/batch_08_items/`).

### Requested Images (15)

1. `wood_log` — *Timber Log*: freshly cut warm cedar-brown timber log with pale golden cut rings and textured bark.
2. `stone_chunk` — *Fractured Stone*: angular cluster of chiseled grey-slate limestone fragments with crisp highlights.
3. `plant_fiber` — *Flax Fiber*: neatly tied sheaf of fresh mossy-green wild flax stalks bound with a golden reed band.
4. `wild_berry` — *Wild Berries*: plump sprig of glossy crimson forest berries nestled on two dark-emerald leaves.
5. `coal_ore` — *Anthracite Coal*: faceted chunk of jet-black anthracite coal with subtle steel-blue specular gleam.
6. `copper_ore` — *Raw Copper*: rough stone ore chunk veined with warm burnished orange-copper metal and hints of teal verdigris patina.
7. `iron_ore` — *Magnetite Iron*: heavy dark blue-grey magnetite iron ore nugget with gleaming silver-steel metallic facets.
8. `lumen_crystal` — *Lumen Crystal*: radiant cluster of translucent aqua-cyan prismatic cavern crystals glowing brightly from within.
9. `glow_cap` — *Glow Cap*: harvested bioluminescent underground mushroom with velvety teal-indigo cap and luminous seafoam gills.
10. `wood_pickaxe` — *Wooden Pickaxe* (Tier 1): rugged frontier pickaxe with notched hardwood head lashed by hemp cord onto a sturdy wooden handle.
11. `stone_pickaxe` — *Stone Pickaxe* (Tier 2): reinforced mining pickaxe with heavy knapped blue-grey granite head bound with leather straps onto a cedar shaft.
12. `iron_pickaxe` — *Iron Pickaxe* (Tier 3): master-forged steel-blue iron mining pickaxe with gleaming beveled spikes, brass collar ring, and wrapped leather grip.
13. `timber_axe` — *Frontier Axe* (Tier 1): balanced woodcutter's hatchet with curved forged-slate iron blade and warm ash-wood handle.
14. `stone_spear` — *Flint Spear* (Tier 1 Weapon): sharp knapped pale-flint spearhead tightly lashed with rawhide cord onto a long straight hardwood shaft.
15. `field_ration` — *Trail Rations*: hearty survival pack wrapped in twine-tied waxed parchment showing a crusty oat-bread loaf, dried berries, and herbs.

### Google Flow Prompt (Copy & Paste)

```text
Generate 15 distinct, individual high-resolution (1024x1024) hand-painted 2D RPG inventory item icons for a stylized survival sandbox game ("Stratawild"). Art style: rich digital gouache illustration with crisp dark ink outlines, tactile wood grain, metallic ore sheen, and botanical detail matching hand-painted top-down survival art, NOT pixel art, NOT glossy 3D renders, NOT flat vector icons. Framing: single centered item filling ~80% of the square canvas (angle all tools and weapons diagonally from bottom-left to top-right), NO surrounding inventory slot box, NO ground shadow, NO text or numbers, isolated on a clean solid flat neutral #808080 background for alpha cutout. Produce 15 numbered distinct images:
1. wood_log: Cut bundle of warm cedar-brown timber logs showing detailed bark texture and pale golden wood grain end rings.
2. stone_chunk: Jagged cluster of chiseled grey-slate limestone rock chunks with clean painted stone facets.
3. plant_fiber: Bound bundle of verdant green wild flax reeds and grass fibers tied cleanly in the middle with straw twine.
4. wild_berry: Fresh cluster of glossy ruby-red wild forest berries resting on two small dark green serrated leaves.
5. coal_ore: Chunky faceted lump of glossy jet-black anthracite coal with cool slate-grey specular highlights.
6. copper_ore: Rough grey rock ore nugget shot through with warm gleaming orange-bronze copper seams and hints of teal patina.
7. iron_ore: Heavy dark slate-iron magnetite ore chunk displaying gleaming silver-steel metallic crystalline faces.
8. lumen_crystal: Cluster of translucent glowing seafoam-aqua prismatic crystal shards emerging from a tiny dark rock base.
9. glow_cap: Harvested subterranean cavern mushroom with deep teal cap, pale stem, and softly glowing cyan underside gills.
10. wood_pickaxe: Diagonal Tier 1 wooden mining pickaxe with carved hardwood head bound with hemp rope to a weathered wooden handle.
11. stone_pickaxe: Diagonal Tier 2 stone mining pickaxe with knapped blue-grey granite head lashed with brown leather strips to a sturdy timber shaft.
12. iron_pickaxe: Diagonal Tier 3 forged iron mining pickaxe with gleaming beveled steel-blue spikes, aged brass collar band, and leather-wrapped grip.
13. timber_axe: Diagonal frontier woodcutter's axe with sharp forged-iron curved blade and warm curved ash-wood handle.
14. stone_spear: Diagonal frontier survival spear with razor-sharp knapped pale flint spearhead bound tightly with leather cord to a straight hardwood pole.
15. field_ration: Compact survival trail ration bundle of crusty golden oat bread and dried berries wrapped neatly in twine-tied waxed parchment paper.
```

---

## Batch 9: Loading Backdrop & Seamless Map Parchment Surface (Split by Aspect Ratio)

Because `art_loading_backdrop` is a **16:9 widescreen 2K scenic illustration** while `ui_parchment_tile_bg` is a **1:1 seamless repeating orthographic surface tile**, generate them as two separate Google Flow requests (**9A** and **9B**) so neither asset is distorted or awkwardly cropped.

### Batch 9A: Full-Bleed Loading / Expedition Transition Backdrop (1 Image — 16:9 / 2K)

- **Purpose**: Full-bleed atmospheric backdrop displayed behind the centered loading panel (`GameCanvas.tsx` preload veil) while the WebGL2 world atlas decodes on expedition start.
- **Target System**: `src/components/GameCanvas.tsx` (`UI_IMAGE_PATHS.art_loading_backdrop`, falling back to dimmed `GENERATED_ART_PATHS.titleBackdrop`).
- **Visual Style & Consistency**: Directly matches the Title Screen key art (`art_title_backdrop`) and Batches 1–4 — moody hand-painted digital gouache illustration with rich forest pines, ancient carved mossy stone, warm ember lantern light, and deep twilight slate shadows. Keep the **center 45% of the frame calmer and darker** so the centered loading modal reads with high contrast.
- **Perspective & Framing**: Wide atmospheric landscape illustration (`16:9` aspect ratio), no characters blocking center, no text, no UI elements.
- **Resolution Target**: `2048×1152` (2K 16:9, resized to `1920×1080` optimized JPG/PNG in engine).
- **Background & Transparency**: Opaque full-bleed scenic artwork (no transparency needed).
- **Output Format & Naming**: 1 widescreen file at `src/assets/images/ui/backdrops/art_loading_backdrop.jpg` (or `.png`; original archived in `Assets/Raw/Flow/batch_09_surfaces/`).

#### Google Flow Prompt — Batch 9A (Copy & Paste)

```text
Generate 1 high-resolution 2K (16:9 widescreen, 2048x1152) full-bleed hand-painted atmospheric landscape illustration for a survival sandbox game loading screen ("Stratawild"). Art style: lush digital gouache and crisp stylized storybook ink brushwork matching weathered dark forest-slate, mossy evergreen pines, ancient carved limestone ruins, and warm amber lantern glow, NOT pixel art, NOT photorealistic 3D. Composition: dusk-lit frontier ridge overlooking a misty pine valley and a carved subterranean cavern archway softly glowing with distant warm torchlight; frame the outer edges with detailed pine silhouettes, mossy boulders, and ancient stone masonry while keeping the central region calmer, atmospheric, and slightly darker so a centered UI loading panel stays readable. Full-bleed edge-to-edge painting, NO borders, NO frames, NO text, NO logos, NO characters.
1. art_loading_backdrop: Atmospheric twilight frontier valley and ancient cavern entrance vista in hand-painted gouache with moody slate-blue mist and warm distant ember highlights.
```

### Batch 9B: Seamless Dark Cartographer's Parchment Surface Tile (1 Image — 1:1 Seamless)

- **Purpose**: Subtle repeating textured backdrop layered beneath region cards inside the Connected World Topology modal (`WorldMapModal.tsx`).
- **Target System**: `src/components/WorldMapModal.tsx` (`UI_IMAGE_PATHS.ui_parchment_tile_bg`, tiled at `256×256` beneath a dark slate-tint overlay so card contrast remains high).
- **Visual Style & Consistency**: Subtle weathered dark slate-parchment / aged frontier vellum with faint hand-painted paper grain, delicate faded cartography contour lines, and low visual frequency so it enriches the map modal without competing with region cards or text.
- **Perspective & Framing**: Strict 90° flat top-down orthographic seamless repeating square tile, evenly lit, zero vignette, zero borders, zero text.
- **Resolution Target**: `1024×1024` generated in Flow (verified seamless via 2×2 offset and downsampled to `512×512` PNG in engine).
- **Background & Transparency**: Opaque full-bleed seamless square tile (no transparency needed).
- **Output Format & Naming**: 1 square tile at `src/assets/images/ui/textures/ui_parchment_tile_bg.png` (original archived in `Assets/Raw/Flow/batch_09_surfaces/`).

#### Google Flow Prompt — Batch 9B (Copy & Paste)

```text
Generate 1 high-resolution (1024x1024) seamless tileable flat 2D game UI background texture for a hand-painted survival sandbox game ("Stratawild"). Art style: subtle digital gouache paper craft in dark weathered olive-charcoal and muted smoked parchment tones (#1a201c to #262b24), NOT pixel art, NOT bright cream paper. Camera: strict 90-degree flat orthographic top-down texture, evenly lit with zero vignette, seamless wrapping on all four edges, low visual noise with fine aged vellum fibers and very faint weathered cartographer's topographical contour whispers so UI cards and text placed on top stay effortlessly readable. NO borders, NO frames, NO compasses, NO text, NO words.
1. ui_parchment_tile_bg: Seamless dark weathered frontier cartographer's parchment and slate-vellum surface texture with subtle aged paper grain and whisper-faint topographical lines.
```

---

## Post-Processing & Integration Checklist

1. **Archive Originals First**: Save every untouched Google Flow download into `Assets/Raw/Flow/<batch_name>/` preserving original filenames before any resizing or background removal.
2. **Batch 1 (Terrain)**: Verify seamless edges via 2×2 offset check, resize to `256×256` lossless PNG (`-filter Lanczos -strip -define png:compression-level=9`) to match the GPU tile atlas 1:1.
3. **Batches 2–4 (Objects/Actors)**: Strip the `#808080` matte background cleanly with edge-preserving flood-fill + feathered alpha cleanup, preserve `512×512` RGBA PNGs for the sprite `TEXTURE_2D_ARRAY`, and keep consistent ground anchors (`originY = 0.78–0.93`).
4. **Batches 5–6 (Dynamic 9-Slice UI Chrome, Meters & Controls)**:
   - Strip outer `#808080` matte cleanly to RGBA transparency. For `ui_minimap_bezel_9slice`, also cut out the **inner `#808080` center square** cleanly so the live minimap `<canvas>` renders unobstructed (`fill: false`).
   - Resize to clean even dimensions (`512×512` for square panels & minimap bezel, `512×256` for headers/buttons, `256×256` for slots, `512×128` for meter tracks/fills/tabs/inputs/sliders, `128×128` for slider thumb, checkbox/radio parts, and chevron).
   - Register paths in `src/data/assetManifest.ts` -> `UI_IMAGE_PATHS`, and inspect the actual painted border thickness in pixels to tune `UI_SLICE_SPECS` (`slice`, `borderWidth`, `repeat`, `fill`) without modifying React components — `FrameSurface`, `Panel`, `ActionButton`, `SegmentedTabs`, `AssetSlot`, `MeterBar`, `MinimapFrame`, and `FormControls` upgrade automatically once decoded by `preloadUiAssets()`.
5. **Batch 7 (Screen Emblems & UI Icons)**: Strip `#808080` matte, trim & recenter on a square canvas with ~10% safe margin, export `256×256` RGBA PNG for emblems (`#1–5`) and `128×128` RGBA PNG for UI icons (`#6–20`), and bind paths in `UI_IMAGE_PATHS`.
6. **Batch 8 (Non-Placeable Item Icons)**: Strip `#808080` matte, recenter with ~10% safe margin so hotbar counts/tier badges stay clear, export `256×256` RGBA PNGs to `src/assets/images/items/<item_id>.png`, and bind paths in `ITEM_IMAGE_PATHS` (`ItemIcon.tsx` upgrades automatically once decoded).
7. **Batch 9 (Loading Backdrop & Parchment Tile)**:
   - **9A (`art_loading_backdrop`)**: Verify 16:9 framing & center contrast, export `1920×1080` JPG/PNG to `src/assets/images/ui/backdrops/`, and bind in `UI_IMAGE_PATHS`.
   - **9B (`ui_parchment_tile_bg`)**: Verify seamless tiling via 2×2 offset check, export `512×512` PNG to `src/assets/images/ui/textures/`, and bind in `UI_IMAGE_PATHS`.
8. **Verify Integration**: Run `validateRegistries()` and `npx --yes tsx --test src/data/uiFoundation.test.ts` (updating test assertions for populated paths) plus a live visual pass in-browser to verify zero broken image URLs, clean 9-slice corners, and unobstructed minimap/meter rendering.


