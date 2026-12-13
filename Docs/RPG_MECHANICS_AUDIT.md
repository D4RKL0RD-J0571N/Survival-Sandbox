# Stratawild — Comprehensive RPG Mechanics Audit & Implementation Roadmap

> **Audit Basis:** Direct inspection of Stratawild source files (`src/data/*`, `src/engine/*`, `src/components/*`, `src/renderer/*`, `src/game/*`), persistence (`src/engine/storage.ts`), and automated tests (`npm test`).  
> **Reference Baseline:** [RPG Mechanics Implementation Guide](https://github.com/D4RKL0RD-J0571N/Project-Registry/blob/main/handoff/RPG_MECHANICS_IMPLEMENTATION_GUIDE.md), [RPG Systems Index](https://github.com/D4RKL0RD-J0571N/Project-Registry/blob/main/knowledge-base/rpg/index.md), and `UNITY_TEMPLATE_ARCHITECTURE 3.md`.

---

## 0. Architectural Reality Check (Active Runtime vs. Unused Legacy Prototype)

Before classifying systems, note an important codebase boundary discovered during inspection:

- **Active Playable Runtime (`src/App.tsx`, `src/main.tsx`)**: Uses `src/data/*` + `src/engine/*` + `src/renderer/webgl2WorldRenderer.ts` + `src/components/*` with IndexedDB persistence (`stratawild_sandbox_db`).
- **Unused Legacy Stage-1 Skeleton (`src/game/*`)**: Contains `src/game/core/eventBus.ts`, `src/game/core/registry.ts`, `src/game/runtime/gameSession.ts`, `src/game/runtime/playerState.ts`, `src/game/runtime/regionState.ts`, `src/game/simulation/movement.ts`, and `src/game/definitions/*`. **Nothing in `src/App.tsx` or `src/main.tsx` imports `src/game/*`** (and `phaser` in `package.json` is similarly unused by the active WebGL2 renderer).
- **Audit Scope:** All classifications below reflect the **active playable runtime** (`src/engine/*`, `src/data/*`, `src/components/*`).

---

## 1. Executive Summary Classification Matrix

| Domain | Mechanic | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Character Foundation** | Primary attributes & stat allocation | **Implemented** | `Might`, `Agility`, `Endurance`, `Craftsmanship` in `src/engine/rpg.ts`; point allocation in `CharacterModal` (`[K]`). |
| | Health & Stamina pools | **Implemented** | Dynamically scaled by Endurance, Survival rank, gear, and perks via `computeDerivedStats()`. |
| | Derived stats & modifiers | **Implemented** | `computeDerivedStats()` aggregates Armor, Melee DMG, Crit %, Attack/Move speed, Harvest power, Bonus drop chance, XP %, Hunger decay. |
| | Character level, XP & thresholds | **Implemented** | `grantActorXp()` multi-level loop (`xpRequiredForLevel`), level-up vitals refresh, +2 Attribute & +1 Perk pt/level (`MAX_CHARACTER_LEVEL = 20`). |
| | Status effects & conditions | **Implemented** | Timed & aura `StatusEffectInstance` loop (`well_fed`, `hearth_warmth`, `hungry`, `spore_poison`, `cavern_chill`) ticked in `GameSession.step()`. |
| **Inventory & Equipment** | Item definitions & runtime slots | **Implemented** | Extended `ItemDef` with `equipSlot`, `armorBonus`, `maxHpBonus`, `maxStaminaBonus`, `critChanceBonus`, `attackSpeedBonus`, `moveSpeedBonus`, `hungerRestore`, `cureStatuses`. |
| | Stack management & limits | **Implemented** | `addItemToInventory`, `consumeItemFromInventory`, `swapInventorySlots`, `quickTransferSlot` across satchel & trunks. |
| | Inventory capacity & containers | **Implemented** | 16-slot satchel + buildable/starter `storage_chest` (`Supply Trunk`, 16 persistent container slots per region in IndexedDB + `StorageModal`). |
| | Equipment slots & equipping | **Implemented** | Active hotbar hand slot + dedicated `armor` and `charm` equipment slots (`equipGearFromInventory`, `unequipGearToInventory`). |
| | Equipment-derived stat modifiers | **Implemented** | `fiber_tunic`, `copper_cuirass`, `iron_mail`, `lumen_charm`, `copper_blade`, `iron_spear` modify live combat, armor, speed & chill immunity. |
| | Item durability & degradation | **Missing** | Deferred intentionally so tool/gear progression prioritizes material tiers first. |
| | Consumables | **Implemented** | `consumeItemAtSlot` restores HP, Stamina, and Hunger, grants `well_fed` when full-bellied, and cures `spore_poison` (`field_ration`). |
| | Loot & dropped items | **Partially Implemented** | Deterministic bonus yield procs added (`oreBonusChance`/`woodBonusChance`), though full-satchel drops still do not spawn world ground bags. |
| **Skills & Progression** | Skill definitions & categories | **Implemented** | 5 skills (`mining`, `forestry`, `combat`, `crafting`, `survival`) defined in `src/engine/rpg.ts`. |
| | Skill XP & independent progression | **Implemented** | Learn-by-doing XP awarded by mining, chopping, fighting, crafting, consuming, exploring, and surviving days; each rank grants +25 Character XP. |
| | Skill unlocks, perks & attributes | **Implemented** | 8 unlockable Perks (`PERK_DEFS`) with character level & skill rank prerequisites + combat/harvest/survival modifiers. |
| **Combat** | Damage calculation | **Implemented** | `calculatePlayerAttackDamage()` applies weapon DMG, Might, Combat rank, Perks, Crit rolls, and enemy `defense`. |
| | Physical & armor mitigation | **Implemented** | `calculateIncomingPlayerDamage()` subtracts derived `armor` (floor 1 DMG) on all creature melee & projectile hits. |
| | Critical hits & weapon properties | **Implemented** | Weapon `critChanceBonus` & `attackSpeedBonus` differentiate spears, blades, and tools with gold CRIT callouts & hitstop. |
| | Enemy attributes & AI | **Implemented** | 3 archetypes + attack token pool + enemy `defense`, `xpReward`, and `spore_poison` projectile status application. |
| | Death, defeat & recovery | **Implemented** | Waystone respawn restores full scaled HP/STA, recovers hunger floor, and clears negative combat/environment statuses. |
| **Survival & World** | Hunger & Satiety | **Implemented** | `hunger` decays on exploration/sprinting (slowed by Survival rank), applies `hungry` below 25%, `well_fed` after eating above 75%, and starvation DoT at 0%. |
| | Resource gathering & tool tiers | **Implemented** | Hybrid T0–T3 tool gating scaled by `Might`, `Craftsmanship`, `Mining`/`Forestry` skill ranks, and `Prospector's Eye`/`Timber Cadence` perks. |
| | Environmental hazards & recovery | **Implemented** | Subterranean `cavern_chill` away from torches/campfires/Lumen Charm, Spore Spitter toxin, and Campfire `[E]` heal + toxin cleanse + `hearth_warmth`. |
| | Node regeneration | **Implemented** | `regrowDailyWildFlora()` replenishes wild berries, reeds, and glow mushrooms on day rollover. |
| **Additional RPG** | Quests, NPCs, Dialogue, Factions | **Missing** | Reserved for Tier 4 milestone. |
| | Crafting station enforcement | **Implemented** | `canCraftRecipe` and `craftRecipe` enforce `requiresWorkbench` on Tier 2/3 RPG gear (`copper_blade`, `iron_spear`, `copper_cuirass`, `iron_mail`, `lumen_charm`). |
| | Save schema migration | **Implemented** | `SAVE_SCHEMA_VERSION = 2` with non-destructive `v1 → v2` migration (`src/engine/migration.ts`) hooked into `src/engine/storage.ts`. |
| | Exploration & world events | **Implemented** | Undiscovered region entry awards `+25` Character XP & `+20` Survival XP (`transitionToRegion`). |

---

## 2. Detailed System-by-System Audit

### 2.1 Character Foundation

#### A. Attributes, Vitals & Derived Stats
1. **Existing Source Files & Entry Points:** `src/data/types.ts` (`PlayerRuntimeState`, `GameplayConfig`), `src/data/config.ts` (`createDefaultConfig`), `src/engine/simulation.ts` (`createInitialPlayer`, `getEquippedToolStats`), `src/engine/gameSession.ts` (`step`, `applyDamageToPlayer`).
2. **Current Functionality:** Player has `hp`/`maxHp` (100), `stamina`/`maxStamina` (100), `x/y`, `facingX/facingY`, `activeHotbarIndex`, `inventory`, and respawn coordinates. Sprint consumes `16 stamina/s`; swings cost `11` stamina; stamina regenerates at `22/s` when not sprinting/swinging; campfire/waystone aura restores `+4.5 HP/s`.
3. **Missing Functionality:** Primary attributes (e.g., Might, Agility, Endurance, Craftsmanship), attribute points, derived stat aggregation (max HP/stamina scaling, armor/mitigation, crit chance, harvest power, move/attack speed bonuses), and character level/XP.
4. **Runtime State Ownership:** `WorldSaveData.player` (`PlayerRuntimeState`) inside `GameSession`.
5. **Dependencies:** Read by `GameSession.step()`, `performSwing()`, `applyDamageToPlayer()`, `consumeItemAtSlot()`, `GameHUD`.
6. **Persistence & Save Integration:** `PlayerRuntimeState` is serialized inside `WorldSaveData` in IndexedDB (`worlds` store).
7. **Tests & Verification Coverage:** `src/engine/simulation.test.ts` tests `createInitialPlayer` and `consumeItemAtSlot` clamping.

#### B. Character Progression, XP & Status Effects
1. **Existing Source Files & Entry Points:** `src/data/types.ts` (`RunStats`), `src/engine/gameSession.ts` (`playerInvulnTimer`, `playerHurtFlash`).
2. **Current Functionality:** `RunStats` tracks cumulative counters (`daysSurvived`, `regionsDiscovered`, `maxDepthReached`, `resourcesGathered`, `structuresBuilt`, `creaturesDefeated`). Combat uses transient `playerInvulnTimer` (0.65s) and `playerHurtFlash` (0.28s).
3. **Missing Functionality:** Character XP, level thresholds, multi-level-up loop, level-up rewards/points, and timed/stackable `StatusEffect` system (buffs/debuffs/DoTs/ailments).
4. **Runtime State Ownership:** None for XP/statuses (transient timers sit on `GameSession`).
5. **Dependencies:** Should feed from combat, gathering, crafting, and exploration; feed into `step()`, HUD, and Character UI.
6. **Persistence & Save Integration:** `RunStats` persists in `WorldSaveData.stats`. Status effects and RPG progression do not exist yet.
7. **Tests & Verification Coverage:** None.

---

### 2.2 Inventory and Equipment

#### A. Item Definitions, Stacks & Satchel
1. **Existing Source Files & Entry Points:** `src/data/types.ts` (`ItemDef`, `InventorySlot`), `src/data/definitions.ts` (`ITEMS`, 21 items), `src/engine/simulation.ts` (`INVENTORY_SIZE = 16`, `HOTBAR_SIZE = 8`, `addItemToInventory`, `consumeItemFromInventory`, `consumeFromSlot`, `swapInventorySlots`, `equipInventorySlot`, `consumeItemAtSlot`), `src/components/CraftingModal.tsx`, `src/components/GameHUD.tsx`.
2. **Current Functionality:** 21 data-driven items across `pickaxe`, `axe`, `weapon`, `placeable`, `consumable`, and `material`. Full stack merging, slot swapping, hotbar promotion, and consumable healing with overfill protection.
3. **Missing Functionality:**
   - Dedicated **Equipment Slots** (Mainhand/Weapon, Armor/Chest, Charm/Accessory) distinct from consumable/placeable hotbar slots.
   - **Wearable gear** (`armor`, `accessory`) with passive stat modifiers.
   - **World Storage Containers** (`storage_chest` art exists at `src/assets/images/props/storage_chest.png` and in `Docs/WORLD_AND_GAME_DESIGN.md`, but has no `ObjectDef`, runtime container map, or UI).
   - **Full-satchel loot handling** (currently `grantLoot` silently discards items that do not fit).
   - **Item durability** (missing; optional/deferred if not enhancing fun yet).
4. **Runtime State Ownership:** `WorldSaveData.player.inventory` (16-element array).
5. **Dependencies:** Crafting (`craftRecipe`), Harvesting (`grantLoot`), Combat (`getEquippedToolStats`), Building (`tryPlaceFromSlot`), HUD/CraftingModal.
6. **Persistence & Save Integration:** Persisted directly in `WorldSaveData.player.inventory`.
7. **Tests & Verification Coverage:** `src/engine/simulation.test.ts` thoroughly covers `swapInventorySlots`, `equipInventorySlot`, `consumeItemAtSlot`, and `craftRecipe`.

---

### 2.3 Skills and Progression

1. **Existing Source Files & Entry Points:** None. (`RunStats` only counts raw totals.)
2. **Current Functionality:** None.
3. **Missing Functionality:** Skill definitions, use-based XP acquisition, independent skill levels and threshold curves, skill-to-actor XP coupling, passive skill bonuses (mining damage, forestry efficiency, melee damage/crit, crafting mastery, survival resilience), and unlockable perks.
4. **Runtime State Ownership:** None.
5. **Dependencies:** Actions in `GameSession` (mining, chopping, combat, crafting, exploration) + Derived Stats + UI.
6. **Persistence & Save Integration:** None.
7. **Tests & Verification Coverage:** None.

---

### 2.4 Combat

1. **Existing Source Files & Entry Points:** `src/data/definitions.ts` (`CREATURES`, `ITEMS`), `src/engine/simulation.ts` (`getEquippedToolStats`, `stepCreaturesAI`), `src/engine/targeting.ts` (`resolveCrosshairTarget`), `src/engine/gameSession.ts` (`performSwing`, `applyDamageToPlayer`, `respawnPlayer`), `src/components/StatusModal.tsx`.
2. **Current Functionality:**
   - 3 enemy archetypes (`cave_skitterer`, `spore_spitter`, `stone_charger`) with distinct AI policies (`chaser`, `ranged_kiter`, `los_charger`), windup telegraphs, ranged spore projectiles, and attack token pooling (`maxConcurrentEnemyAttackers = 3`).
   - Unified crosshair targeting (`targeting.ts`) + melee arc cleave, knockback, hitstop, screen trauma, and Waystone respawn on death.
3. **Missing Functionality:**
   - Attribute & skill scaling on player melee damage.
   - Critical hit chance/multiplier & weapon speed differentiation.
   - Player armor / damage mitigation (`applyDamageToPlayer` applies unmitigated raw damage).
   - Enemy defense/armor, XP rewards, and combat status effects (e.g., Spore Poison from Spore Spitter).
   - Depth/tier creature scaling or elite variants.
4. **Runtime State Ownership:** `activeRegion.creatures`, `GameSession.projectiles`, `GameSession.isGameOver`, `player.hp`.
5. **Dependencies:** `targeting.ts`, `ITEMS`, `CREATURES`, `EventBus`, `soundEngine`.
6. **Persistence & Save Integration:** Creature states persist per region in `STORE_REGIONS`.
7. **Tests & Verification Coverage:** `simulation.test.ts` tests AI state transitions, attack token cap, and projectile spawns; `targeting.test.ts` tests crosshair hit detection. Player damage/mitigation/crit math has no tests yet.

---

### 2.5 Survival and World Interaction

1. **Existing Source Files & Entry Points:** `src/engine/simulation.ts` (`evaluateObjectHarvest`, `resolveCircleWorldCollision`), `src/engine/gameSession.ts` (`step`, `interact`, `getNearbyPrompt`, `tryPlaceFromSlot`), `src/engine/worldGen.ts`.
2. **Current Functionality:**
   - Hybrid T0–T3 tool-gated harvesting with preferred tool multiplier (`1.45x` / `0.65x`) and ground tile excavation.
   - Day/Night clock (`dayLengthSeconds = 240`), region traversal (horizontal borders + vertical cavern/vault portals), Waystone attunement, Campfire warmth aura (`+4.5 HP/s`) & `[E]` heal (`+25 HP`).
3. **Missing Functionality:**
   - Hunger/Satiety survival meter & food synergy (currently `wild_berry`, `glow_cap`, `field_ration` are purely HP/stamina potions).
   - Environmental status conditions (e.g., night/cavern chill away from light/hearths, spore hazard).
   - Campfire rest-to-dawn / condition recovery.
   - Flora/resource node regeneration across days.
   - Workbench proximity enforcement for Tier 2/3 recipes (`isNearWorkbench()` is displayed in UI but ignored by `craftRecipe()`).
4. **Runtime State Ownership:** `WorldSaveData.dayCount`, `WorldSaveData.timeOfDay`, `RegionRuntimeState.tiles/objects`, `PlayerRuntimeState`.
5. **Dependencies:** `worldGen.ts`, `OBJECTS`, `TILES`, `ITEMS`, `WebGL2WorldRenderer`.
6. **Persistence & Save Integration:** World time/day in `STORE_WORLDS`; modified tiles/objects in `STORE_REGIONS`.
7. **Tests & Verification Coverage:** `simulation.test.ts` tests T0–T3 harvest gates and sub-tile circle/AABB collisions.

---

### 2.6 Additional RPG Foundations

1. **Existing Source Files & Entry Points:** `src/engine/worldGen.ts` (`createWorldTopology`, `expandWorldTopology`), `src/engine/storage.ts` (IndexedDB `worlds`, `regions`, `content_overrides`), `src/components/WorldMapModal.tsx`, `src/components/DevWorkbench.tsx`.
2. **Current Functionality:** Deterministic multi-depth world topology (Surface → Upper Caverns → Basalt Vault), on-demand frontier expansion, live content override/modding workbench.
3. **Missing Functionality:**
   - **Save Schema Migration Pipeline (`v1 → v2`)**: `storage.ts` currently rejects any saved world or region whose `schemaVersion !== SAVE_SCHEMA_VERSION`. Adding any new persisted RPG fields without a migration pipeline would break existing saves!
   - **NPCs, Schedules, Dialogue, Quests, Factions**: Completely absent (planned in `Docs/RPG_FRAMEWORK_BRIDGE.md`, zero runtime code).
   - **World Caches / Discovery Rewards / Events**: Discovering new regions updates `regionsDiscovered` counter only.
4. **Runtime State Ownership:** `WorldSaveData.topology`, `storage.ts`.
5. **Dependencies:** Everything saved in IndexedDB.
6. **Persistence & Save Integration:** `storage.ts` (`DB_NAME = 'stratawild_sandbox_db'`, `DB_VERSION = 2`).
7. **Tests & Verification Coverage:** `simulation.test.ts` tests deterministic topology and expansion; `liveOverrides.test.ts` tests override packs. No save migration tests exist.

---

## 3. Dependency-Aware RPG Implementation Roadmap

To build an interconnected survival RPG rather than disconnected counters, systems must be implemented in strict dependency order:

### Tier 1 — Save Compatibility & Core Character Foundation *(Implement First)*
1. **Versioned Save Migration Pipeline (`v1 → v2`)** (`src/engine/storage.ts`, `src/engine/migration.ts`):
   - Non-destructive migration of existing `v1` `WorldSaveData` and `RegionRuntimeState` saves so all worlds remain playable.
2. **Primary Attributes, Character Progression & Derived Stats** (`src/engine/rpg.ts`):
   - `PlayerRpgState`: `level`, `xp`, `attributePoints`, `perkPoints`, `attributes` (`might`, `agility`, `endurance`, `craftsmanship`), `skills`, `unlockedPerks`, `hunger`, `maxHunger`, `statusEffects`, `equipment`.
   - Pure `computeDerivedStats()` combining Base Config + Attributes + Skills + Perks + Equipment + Status Effects.
   - Multi-threshold `grantActorXp()` loop with explicit curve and level cap.
3. **Use-Based Skills & Perks** (`src/engine/rpg.ts`):
   - 5 skills (`mining`, `forestry`, `combat`, `crafting`, `survival`) fed directly by real gameplay actions (harvesting, chopping, fighting, crafting, exploring/surviving), awarding Character XP on skill-ups and unlocking milestone Perks.

### Tier 2 — Equipment, Combat Depth & Survival Conditions *(Implement Second)*
4. **Dedicated Equipment Slots & Wearable Gear** (`src/data/definitions.ts`, `src/engine/simulation.ts`):
   - `armor` and `charm` equipment slots (`equipment: { armor, charm }`) with atomic satchel-to-gear swaps (`equipArmorOrCharm`, `unequipSlot`), plus craftable gear (`fiber_tunic`, `copper_cuirass`, `iron_mail`, `lumen_charm`, `copper_blade`, `iron_spear`).
5. **Combat Math, Critical Hits, Armor Mitigation & Status Effects** (`src/engine/rpg.ts`, `src/engine/gameSession.ts`):
   - Damage formula incorporating `might` + `combat` skill + weapon damage + critical hit rolls + enemy defense.
   - Incoming damage mitigated by player `armor` + `endurance`.
   - Timed Status Effects (`well_fed`, `hearth_warmth`, `spore_poison`, `cavern_chill`, `hungry`) ticked in `GameSession.step()` and rendered in HUD.
6. **Survival Loop, Storage Trunk & Crafting Station Rules** (`src/data/definitions.ts`, `src/engine/gameSession.ts`, `src/components/StorageModal.tsx`):
   - Hunger/Satiety decay & food restoration; Campfire rest/warmth/cure + optional Rest-to-Dawn.
   - Wire existing `storage_chest.png` as buildable/starter **Storage Trunk** with persistent region `containers`.
   - Enforce `requiresWorkbench` on Tier 2/3 recipes (`craftRecipe(inv, id, nearWorkbench)`).
   - Daily flora regrowth on day rollover + exploration XP on new region discovery.

### Tier 3 — Character UI, HUD Integration & Tests *(Implement Alongside Tiers 1–2)*
7. **Explorer Character Sheet & HUD Upgrades**:
   - Compact Level/XP indicator, Hunger bar, Equipment summary, and active Status Effect badges in `GameHUD`.
   - New `CharacterModal` (`[K]` / `[R]` / HUD button) for allocating Attribute Points, spending Perk Points, inspecting Derived Stats, equipping Armor/Charms, and viewing Skills.
   - `StorageModal` for `[E] Open` Storage Trunk transfers.

### Tier 4 — Future RPG Expansion *(Subsequent Milestones)*
8. **NPCs, Daily Schedules, Dialogue & Quests** (adapting `VisualNovelEngine` / `Neighborly Sim` patterns):
   - Scheduled frontier NPCs (e.g., Frontier Quartermaster, Cavern Scholar) with in-world dialogue, quest tracking, and blueprint unlocks.
9. **Factions, Dungeon Bosses & Procedural Run Modifiers**:
   - Vault Warden boss encounter, faction reputation, and world events.

---

## 4. Implementation Progress Log

- **Audit & Roadmap Completed:** `Docs/RPG_MECHANICS_AUDIT.md` created and updated.
- **Tier 1 Completed (`src/engine/migration.ts`, `src/engine/storage.ts`, `src/engine/rpg.ts`):** Save schema migrated cleanly `v1 → v2`; 4 Attributes, Character Level/XP curve, 5 use-based Skills, 8 Perks, and unified `computeDerivedStats()` implemented and tested.
- **Tier 2 Completed (`src/data/definitions.ts`, `src/engine/simulation.ts`, `src/engine/gameSession.ts`):** Wearable `armor` & `charm` gear slots, craftable weapons/armor/charms, critical strike & armor mitigation combat math, Hunger & Status Effect loop (`well_fed`, `hearth_warmth`, `hungry`, `spore_poison`, `cavern_chill`), workbench recipe gating, daily flora regrowth, exploration XP, and persistent `storage_chest` (`Supply Trunk`) containers wired end-to-end.
- **Tier 3 Completed (`src/components/CharacterModal.tsx`, `src/components/StorageModal.tsx`, `src/components/GameHUD.tsx`, `src/components/CraftingModal.tsx`, `src/engine/rpg.test.ts`):** Full Character Sheet UI (`[K]`), Storage Trunk UI (`[E]`), HUD Vitals/Hunger/XP/Status indicators, and automated `node:test` coverage.
- **Next Active Target (Tier 4):** Frontier NPCs, Quest Tracker, Vault Boss Encounter, and Dropped Loot Bags on full satchel.
