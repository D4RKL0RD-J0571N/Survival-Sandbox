# Stratawild — World & Game Design Cohesion Bible

> **Reference Case Study**: *Graveyard Keeper* (Lazy Bear Games) — combining direct visual analysis of 9 gameplay reference captures with Lazy Bear Games' published technical postmortems (lead programmer **Svyatoslav Cherkasov**, *"Graveyard Keeper: How the graphics effects are made"*, Game Developer / Steam) and a live audit of Stratawild's current engine (`src/data/definitions.ts`, `src/data/config.ts`, `src/engine/worldGen.ts`, `src/renderer/webgl2WorldRenderer.ts`).

---

## 1. What Makes Graveyard Keeper Feel Cohesive

Cohesion in a top-down 2D survival/management sandbox is **not** just art quality—it is the alignment of **five interlocking disciplines**:

1. **Strict Scale Hierarchy** — every prop, tree, rock, and building obeys a believable size relationship to the player's body.
2. **Multi-Layer Ground Breaking** — tiled ground is never left visually bare; organic blending is paired with off-grid splats, curved dirt roads, wheel ruts, pebbles, dry grass, and edge flora.
3. **Engine-Driven Atmosphere & Depth** — 2D sprites behave as physical volumes in light, fog, wind, and color-graded time-of-day moods.
4. **Spatial Storytelling & Functional Zoning** — starter spaces are designed as believable workyards with sightlines, storage, stockpiles, and clear wilderness frontiers rather than random prop scatter.
5. **Diegetic World-Space Interaction UX** — contextual `[E]` / `[F]` prompts, tool-requirement badges, padlock gates, and dedicated tool slots eliminate hotbar friction and keep eyes on the world.

---

## 2. Verified Engineering Lessons from Lazy Bear Games

In *"Graveyard Keeper: How the graphics effects are made"* (Svyatoslav Cherkasov, Game Developer / Gamasutra & Steam), Lazy Bear Games documented the exact rendering & design techniques behind their world cohesion:

| Lazy Bear Technique | How Graveyard Keeper Does It | Stratawild Status Today | Next Upgrade for Stratawild |
| :--- | :--- | :--- | :--- |
| **Dynamic Sprite Shadows ("Sprites as Shadows")** | Dedicated shadow sprites rotate, skew, and stretch dynamically relative to sun & local lights. | **Implemented** — Pass 2A (`shadowShader.ts`) projects real sprite silhouettes with wind sync & sun arc. | Add soft distance attenuation & ground-contact AO darkening under multi-tile landmarks. |
| **LUT Color Grading** | ~10 authored 3D RGB Look-Up Tables shift entire world mood by time of day (noon, twilight, night) and world zone (swamp, dungeon, interior). | **Partial** — Pass 4 (`postProcessShader.ts`) applies analytical tint multipliers + ACES filmic tone mapping. | Add strip-LUT or biome-specific color grading presets (`meadow_noon`, `dusk_gold`, `cavern_teal`, `vault_obsidian`, `marsh_mist`). |
| **Normal Maps for 2D Volume** | Flat 2D sprites are paired with hand-painted 4-direction normal maps so torches, ovens, and campfires illuminate curved/faceted rock, wood, and foliage dynamically. | **Not yet implemented** — Pass 3 uses radial additive light halos over unlit sprite albedo. | Optional Pass 2B normal-map / pseudo-normal rim lighting driven by top 4 nearest point lights. |
| **Light 3D Distribution (Vertical Occlusion)** | Shader measures vertical delta between light source and sprite; if the sprite stands *below/behind* a light source relative to the camera, light falls off smoothly instead of illuminating back faces. | **Not yet implemented** — radial lights currently add uniformly regardless of vertical facing. | Add vertical-offset falloff (`dot` / `smoothstep` on `light.y - spriteGroundY`) in light pass. |
| **Object Altitude Simulation & Fog** | Objects store simulated height/altitude so drifting ground fog flows *around* elevated cliffs/structures instead of washing flatly across the screen. | **Not yet implemented** — depth layers only have uniform ambient darkness. | Add ground-hugging drifting mist layer beneath tall sprite canopies (marshes & Depth 1 Caverns). |
| **Terrain Splatting & Variance Layering** | Shader-based terrain blending plus layered off-grid variance splats break up tile-grid repetition completely. | **Partial** — Pass 1 (`tileShader.ts`) has dual-grid organic tile blending, but **no off-grid decal/splat layer yet**. | Add **Pass 1B: Ground Decals & Micro-Clutter** (pebbles, wildflowers, dry straw, dirt wear, stepping stones). |
| **Wind & Environmental Shaders** | Vertex-animated grass tufts, reeds, and tree canopies sway gently in wind. | **Implemented** — `spriteShader.ts` + `shadowShader.ts` apply synchronized vertex wind sway to flora. | Extend subtle wind sway to new ground micro-clutter (grass tufts, wildflowers, cattails). |
| **Interlocked Progression ("Plate-Spinning" Loop)** | World map sections gate progression via visible physical locks (tools, tech unlocks, clearable debris) rather than invisible walls. | **Partial** — Mining tool tiers (T0–T3) exist, but world-space gate icons & dedicated tool slots do not. | Add world-space `[E]`/`[F]` prompts, tool-tier / lock icons, storage trunks, and bulk stockpiles. |

*(Note: For subsequent work such as Graveyard Keeper 2, Lazy Bear evolved asset production by modeling buildings/props in 3D in Blender and projecting pixel art onto them via an orthographic camera for consistent perspective and lighting. Stratawild's high-res hand-painted 3/4 overhead ~60° projection achieves a parallel look without pixel-art constraints—as long as every asset respects one unified scale and ground-anchor rule.)*

---

## 3. Scale Ratio Bible (Exact Reference Measurements vs. Stratawild)

Analyzing the 9 reference screenshots reveals **why Graveyard Keeper feels expansive and tactile**: the player is compact (**~1.1 tiles tall**), making trees (**3.2–3.8 tiles**), cliff ridges (**2.5 tiles**), and the Keeper's cottage (**~4.5×4.5 tiles**) feel genuinely monumental.

In Stratawild today (`tileSizePx = 96`), the Explorer is drawn at **`136px` (`1.42` tiles tall)**—making trees (`2.65–2.75` tiles) less than `2×` the player's height and boulders (`1.04` tiles) smaller than the player's torso!

### Scale Audit & Target Cohesion Ratios (`1.0u = 1 Tile = 96px`)

| Visual Tier | Graveyard Keeper Benchmark | Stratawild Today (`definitions.ts` / renderer) | **Stratawild Cohesion Target** | Collision Footprint |
| :--- | :--- | :--- | :--- | :--- |
| **0. Ground Micro-Clutter** (wildflowers, pebbles, twigs, grass tufts, lily pads) | **0.25 – 0.60u** (off-grid, zero collision) | *None* | **0.28 – 0.62u** (off-grid Pass 1B decals) | None (`walkable`) |
| **1. Player Explorer** | **~0.85w × 1.15h u** | `136px` (**1.42u** — too large!) | **`104–110px` (1.08 – 1.15u)** | Circle `r = 0.22u` at feet |
| **2. Small Interactive Props** (chest, signpost, barrel, grindstone, campfire, blueprint desk) | **0.85 – 1.20u** | `campfire: 1.28u`, `limestone_boulder: 1.04u` | **0.90 – 1.25u** (`storage_chest: 1.08u`, `campfire: 1.18u`) | Small AABB / Circle `r = 0.28–0.34u` |
| **3. Medium Props & Stations** (berry bush, workbench, lantern post, stockpile rack, stone well, rock cluster) | **1.25 – 2.10u** | `berry_bush: 1.32u`, `workbench: 1.48u`, `standing_torch: 1.52u` | **1.30 – 2.05u** (`workbench: 1.55u`, `standing_torch: 1.75u`, rock outcrops clustered!) | Tight base collider (`r = 0.32–0.44u`) |
| **4. Tall Flora & Elevation Cliffs** (deciduous/pine trees, vertical cliff faces) | **3.00 – 3.85u** (trees = **3.1–3.5× player**) | `pine_tree: 2.75u`, `birch_tree: 2.65u` (only **1.9× player**) | **`pine_tree: 3.45u`, `birch_tree: 3.25u`** (**~3.0× player!**) | Tiny trunk `r = 0.16–0.18u` + canopy fade (`alpha ≈ 0.38`) |
| **5. Major Landmarks & Buildings** (cottage, shrine, cavern arch, vault gate) | **4.00 – 5.00u** (over **3.8× player**) | `waystone: 2.85u`, `cavern_arch: 2.45u`, `vault_gate: 2.55u` | **`waystone: 3.40u`, `cavern_arch: 3.10u`, `vault_gate: 3.25u`, `frontier_cabin: 4.40u`** | Multi-tile masonry base + recessed porch/doorway |
| **6. Fauna / Creatures** | Clear silhouette stepping vs. player | `skitterer: 106px`, `spitter: 124px`, `charger: 154px` | **`skitterer: 92px (0.96u)`, `spitter: 112px (1.17u)`, `charger: 156px (1.63u)`** | Circle `r = 0.20–0.32u` |

> **Key Takeaway**: Simply shrinking the Explorer from `136px → 108px`, scaling trees from `2.65–2.75u → 3.25–3.45u`, and scaling landmarks from `2.45–2.85u → 3.10–3.50u` immediately restores a **3:1 tree-to-player ratio** and makes every forest clearing, camp, and cavern arch feel three times more grounded—with zero new art required!

---

## 4. Breaking the Tile Grid: The 5-Layer Ground Cohesion Stack

Even with Stratawild's dual-grid organic blending (`tileShader.ts`), large stretches of one biome tile still feel flat compared to Graveyard Keeper. Inspecting the reference captures shows how Lazy Bear completely erases grid awareness by stacking **5 visual layers**:

```mermaid
flowchart TB
    L1["Pass 1A: Dual-Grid Blended Base Terrain<br/>(meadow_grass, soft_dirt, timberland_moss, water)<br/>— Already Implemented in tileShader.ts"]
    L2["Pass 1B: Off-Grid Ground Splats & Micro-Decals (NEW)<br/>Dry straw patches, worn dirt ruts, mud fringes,<br/>scattered pebbles, wildflowers, cobble stepping stones"]
    L3["Pass 2A: Dynamic 2D Directional Sun Shadows<br/>Real sprite silhouettes skewed by sun arc + wind<br/>— Already Implemented in shadowShader.ts"]
    L4["Pass 2B: Y-Sorted 3/4 Props, Clustered Geology & Canopy-Fade Flora<br/>Tight base colliders, hero+satellite rock clusters,<br/>3.3x tall trees that fade to 38% behind canopy"]
    L5["Pass 3 & 4: Occluded Point Lights, Low Mist, Bloom & Zone LUTs<br/>Vertical light occlusion, marsh/cavern mist,<br/>quarter-res bloom + time-of-day / biome grading"]

    L1 --> L2 --> L3 --> L4 --> L5
```

### Four World-Generation Cohesion Rules (Fixing `worldGen.ts`)

1. **Curved Spline Roads Instead of Straight Cardinal Lines**
   - Today `paintPath()` in `src/engine/worldGen.ts` stamps rigid straight lines from `(cx, cy)` to edges.
   - **Target**: Use deterministic quadratic/cubic Bezier splines with gentle organic sway (`±2–3` tiles), variable road width (`1.6–2.4` tiles), worn `soft_dirt` edges flanking `cobble_path` stepping stones, and roadside pebble/lantern accents at bends.
2. **Clustered Geology & Forest Groves (Poisson / Hero + Satellite Placement)**
   - Today `worldGen.ts` rolls `rng.next()` independently per tile, creating salt-and-pepper uniform scatter.
   - **Target**:
     - **Rock Outcrops**: Place a hero boulder/vein (`scale 1.15–1.30u`) accompanied by 2–3 smaller satellite rocks / `rubble_pile` props (`0.45–0.75u`) on neighboring sub-tile offsets.
     - **Forest Groves**: Gate tree placement by a low-frequency grove noise (`fbm2D > 0.48`) so regions alternate between **sunlit open meadows** (sightlines!) and **dense, overlapping tree clusters** where canopy fade shines.
     - **Wetland / Shoreline Ecology**: Place `fiber_reeds`, wet moss decals, lily pads, and glow caps strictly along water-bank gradients (`moisture 0.62–0.74`).
3. **Visual Elevation & Multi-Tile Cliffs (Plateau Framing)**
   - In Graveyard Keeper (`image_03ae31d2.png`), a **2.5-tile-tall sculpted cliff ridge** separates upper meadow terrain from the lower swamp, replacing flat perimeter walls with real geographic drama.
   - **Target**: Replace random 1-tile perimeter walls along unlinked region borders with cohesive sculpted ridge/cliff bands and natural highland terraces.
4. **Already-Available Assets Ready to Wire Immediately**
   - `prop_storage_chest` (`/src/assets/images/props/storage_chest.png`) — already in `ASSET_MANIFEST`, ready to become an interactive camp **Storage Trunk (`[E] Open`)**!
   - `geo_rubble_pile` (`/src/assets/images/geology/rubble_pile.png`) — already in `ASSET_MANIFEST`, ideal as satellite scatter around limestone/copper/iron outcrops and cavern collapses!
   - `geo_cavern_stalagmite` (`/src/assets/images/geology/cavern_stalagmite.png`) — already in `ASSET_MANIFEST`, ready to give Depth 1 & 2 vertical silhouette variety!

---

## 5. Spatial Storytelling: The Cohesive Starting Homestead (`surf_0_0`)

Compare Graveyard Keeper's starting homestead (`image_ad6825b2.png`, `image_d9963765.png`) with Stratawild's current `abandoned_miners_camp`:

```mermaid
flowchart LR
    subgraph Homestead["Cohesive Frontier Camp (surf_0_0 West Clearing)"]
        direction TB
        H1["Shelter / Hearth Core<br/>Campfire + Bedroll/Cabin Porch<br/>(Safe Respawn & Rest)"]
        H2["Immediate Workyard Ring<br/>Storage Trunk [E] Open<br/>Artisan Workbench [E] Craft<br/>Low Stone/Timber Yard Wall"]
        H3["Bulk Stockpile Strip<br/>Timber Rack + Stone Pallet<br/>Cobbled Stepping Walk"]
        H1 --- H2 --- H3
    end

    subgraph Road["Curved Frontier Trail"]
        R1["Lantern Post at Bend<br/>Wooden Signpost [E] Inspect<br/>Worn Dirt + Pebble Decals"]
    end

    subgraph Landmarks["Region Sightlines"]
        L1["North-East: Waystone Shrine<br/>(Fast Travel & Attunement)"]
        L2["East Ridge: Cavern Descent Shaft<br/>(Guarded by Limestone & Coal)"]
        L3["South-West: Wild Meadow & Creek<br/>(Berries, Flax, Birch Groves)"]
    end

    Homestead --> Road
    Road --> L1
    Road --> L2
    Road --> L3
```

### Why This Layout Works Immediately for the Player
- **Zero-text onboarding**: Within 3 seconds of spawning, the player sees a warm hearth, a storage trunk, a workbench, timber/stone stockpiles, a lantern-lit curved path leading to the Waystone, and wild birch/limestone nodes just outside the low yard wall.
- **Clear inside vs. outside**: Low perimeter stone/timber yard walls with open path gaps create a sense of *home* vs. *wilderness* without trapping the player.
- **Natural sightline pacing**: Opening `surf_0_0` keeps safe foraging & Tier 1 mining along the curved trail, while harder Tier 2 seams (Hardstone, Copper) sit visibly near the Cavern Shaft ridge—inviting curiosity and giving a concrete reason to craft a Stone Pickaxe.

---

## 6. Gameplay & Interaction Cohesion (Behavior & UX)

From the Graveyard Keeper screenshots (`image_03ae31d2.png`, `image_3a95d4a0.png`, `image_157a290f.png`, `image_7c097235.png`, `image_ad6825b2.png`), four behavioral UX rules dramatically elevate moment-to-moment feel:

### 1. Diegetic World-Space Contextual Prompts
Instead of relying solely on bottom-screen HUD prompts or hover tooltips, float compact, high-contrast prompts directly above the active target/player when within reach (`interactReachTiles`):
- **Interactables**: `[E] Open` (Storage Trunk), `[E] Craft` (Workbench / Signpost), `[E] Rest` (Campfire), `[E] Attune` (Waystone), `[E] Descend` (Cavern Shaft).
- **Harvestable / Blocked Resources**:
  - When player holds/owns a valid tool: crisp target bracket + subtle `[LMB]` / tool icon.
  - When a rock/vein requires a higher tool tier (e.g., Copper Vein needs Tier 2): display a **world-space forbidden / pickaxe tier badge** (just like Graveyard Keeper's `[F] ⊘ ⛏` in `image_03ae31d2.png`) so the player understands *instantly* why a strike deflected!
  - When a path/gate/node is progression-locked: display a **padlock icon** (`image_3a95d4a0.png`).

### 2. Dedicated Tool Belt / Smart Contextual Tool Use
In Graveyard Keeper (`image_157a290f.png`), the Character screen separates **Inventory (20 slots)** from **6 Dedicated Tool Equipment Slots** (Axe, Pickaxe, Shovel, Hammer, Sword, Sickle).
- **Stratawild adaptation**:
  - Keep the fast **8-slot Action Hotbar** for weapons, placeables, torches, and rations, **OR** add a **Smart Tool Assist** mode where clicking a tree automatically swings your best carried Axe and clicking an ore vein automatically swings your best carried Pickaxe—eliminating tedious hotbar-swapping while mining & logging!
  - Pair this with a **Storage Trunk (`prop_storage_chest`)** split modal (`Backpack | Storage Trunk`) + **Camp Stockpile Readout** (showing stored Timber & Stone when crafting near your camp, inspired by `image_7c097235.png`).

### 3. Smooth Canopy Fade & Grounded Y-Sorting
- In `image_616b4b5b.png`, walking behind a tree fades the canopy smoothly to **~35–40% opacity** rather than snapping abruptly.
- **Stratawild today**: `webgl2WorldRenderer.ts` snaps `spriteAlpha` instantly between `1.0` and `0.52` on a single frame.
- **Upgrade**: Track per-object smooth interpolated `alpha` (`lerp` over `~180ms` toward `0.38`) and widen canopy occlusion checks to match the taller `3.25–3.45u` trees and multi-tile landmarks.

### 4. Unified Field Journal Modal (`Character | Crafting | World Map | Codex`)
- Consolidating Inventory/Equipment, Crafting/Tech Unlocks, and Region Topology Map into a tabbed modal (while keeping `[C]`, `[M]`, `[I]` direct shortcuts) mirrors Graveyard Keeper's cohesive 4-tab menu (`image_157a290f.png`) and reinforces the feeling of a single handcrafted expedition journal.

---

## 7. Phased Implementation Roadmap for Stratawild

All phases strictly preserve Stratawild's 4-layer architecture (**Definitions → Config → Runtime → Presentation**), deterministic regional seeds, and save-schema compatibility:

### Phase 1 — Scale Rebalance, Smooth Canopy Fade & World-Space Prompts *(Zero New Art Needed)*
- Rebalance Explorer draw size (`136px → 108px`), tall trees (`2.65–2.75u → 3.25–3.45u`), landmarks (`2.45–2.85u → 3.10–3.50u`), and creature sizes in `src/data/definitions.ts` & `src/renderer/webgl2WorldRenderer.ts`.
- Wire already-generated assets (`prop_storage_chest`, `geo_rubble_pile`, `geo_cavern_stalagmite`) into `OBJECTS`.
- Upgrade canopy fade from instant snap (`0.52`) to smooth per-object opacity interpolation (`~0.38`).
- Add Graveyard-Keeper-style world-space `[E]` contextual prompts + tool-tier / lock badges right in `renderOverlay2D()`.

### Phase 2 — Organic WorldGen, Curved Roads, Groves & Ground Micro-Decals (Pass 1B)
- Replace cardinal `paintPath()` in `src/engine/worldGen.ts` with organic curved Bezier trails and weathered shoulders.
- Upgrade flora/geology scatter to **grove noise + hero/satellite outcrop clustering** (rock + rubble clusters, shoreline reeds).
- Add a lightweight **Pass 1B Ground Decal Layer** (non-colliding, off-grid procedural/atlas splats: dry grass patches, dirt wear, wildflowers, roadside pebbles, stepping stones) rendered between Pass 1 (tiles) and Pass 2A (shadows).
- Redesign `surf_0_0`'s starter clearing into a cohesive **Frontier Homestead Yard** (campfire, workbench, storage trunk, low yard walls, curved path to Waystone & Cavern Shaft).

### Phase 3 — Storage Trunks, Smart Tool Assist & Homestead Stockpiles
- Add persistent container state (`containers: Record<string, InventorySlot[]>`) to region/world saves (bump or backward-compat extend save schema cleanly).
- Implement `[E] Open` split Inventory + Storage Trunk UI modal and optional Camp Stockpile crafting pull (craft at Workbench using nearby Trunk materials).
- Add optional **Smart Contextual Tool Assist** (auto-picks best carried Axe/Pickaxe when harvesting if no placeable/weapon is explicitly forced).

### Phase 4 — Lazy Bear Lighting & Atmosphere Polish + New Art Batches
- Add **Zone & Time-of-Day LUT Color Grading** inside `POST_COMPOSITE_FS` (`meadow`, `dusk`, `night`, `cavern`, `vault`).
- Add **Vertical Light Occlusion** (Lazy Bear's *"Light 3D Distribution"*) and low drifting mist particles/layer for wetlands and caverns.
- Document and generate **Batch 9 (Ground Decals & Micro-Clutter)** and **Batch 10 (Homestead Architecture, Stockpile Racks & Multi-Tile Cliffs)** in `Docs/ASSET_GENERATION.md` once Phases 1–2 are playtested.

---

## 8. Planned Future Art Batches (Reference Only — Not Yet Generated)

When ready to commission art via Google Flow (Nano Banana 3), add full prompts to `Docs/ASSET_GENERATION.md` following the existing Batch 1–8 format:

- **Batch 9 — Off-Grid Ground Splats & Micro-Clutter (up to 16 images)**: Dry grass patch, worn mud splat, moss fringe, white/yellow/orange wildflower clusters, pebble trios, fallen twigs/brambles, lily pads, cattails, cobble stepping stones, forest root mushrooms.
- **Batch 10 — Homestead & Geographic Elevation (up to 16 images)**: Frontier timber cabin (4.5×4.5u), timber stockpile rack, stone stockpile pallet, stone water well, wooden signpost, hanging trail lantern post, blueprint desk, dry-stone low yard wall segments, modular cliff ridge faces (straight, inner/outer corners, stair ramp).
