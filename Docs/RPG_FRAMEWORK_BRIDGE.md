# Stratawild — Past C# RPG Frameworks → TypeScript Architecture Bridge

This document catalogs the reusable RPG and engine abstractions extracted from your audited Unity/C# Project Registry, maps where each pattern originally lived, explains how it translates cleanly to **Stratawild's TypeScript + React + WebGL2 + IndexedDB** stack (without C#/Unity ceremony), and links them directly to the **18 Graveyard Keeper reference captures**.

---

## 1. Memory Recovery Map: Which Past Project Had Which RPG Abstraction

| Past C# Project | Key Reusable Abstractions Found | RPG / Survival Relevance to Stratawild |
| :--- | :--- | :--- |
| **`Side Scroller`** (`SideScroller_audit.md`, `code_encyclopedia.md`) | `BaseAttribute` (max/current/passive + combat regen), `BaseSkill` (use-based XP & level-ups feeding character XP/perk points), `StatsComponent`, `StatesComponent` (bitmask status effects: Poison, Sleep, Electrified, Enchanted, Death), `WheelMenu` (radial menu), `ChoiceSystem`, `TimeManager` (minute/day rollover), `DebugCommandFactory` | **Highest direct RPG value.** Use-based skills (Mining, Forestry, Forging, Foraging, Combat), status effects, perk points, and radial quick-wheel fit a survival-sandbox RPG naturally. |
| **`Prototype RGP`** (`Prototype_RGP_audit.md`) | Async `GameStateMachine` (`IGameState` with async enter/exit), strict `EntityData` (blueprint) vs `EntityInstance` (runtime) split, `IIdentifiable`, domain module boundaries (`Actors`, `Items`, `Containers`, `Magic`) | Clean scene/zone/dungeon transitions (Surface ↔ Interior ↔ Cavern ↔ Vault), container instances (trunks/stockpiles), and future rune/magic abilities. |
| **`DatingSimEngine` & `VisualNovelEngine`** | NPC Schedules & Locations, World Flags, Dialogue & Choice framework, `TimeManager` with days/weekends (`OnTimeChanged`, `OnNewDay`), localization keys (`displayNameKey`, `descriptionKey`), generic `ManagerBase<TInstance, TData, TDatabase>` | Directly powers **Graveyard Keeper-style NPCs** (scheduled visitors like the Bishop/Trader, in-world dialogue bubbles, quest flags, blueprint unlocks, weekly day cycle). |
| **`2DRPG`** (`2dRPG_audit.md`) | Interface-based world interaction (`IInteractable`), modular actor controllers (`MovementController`, `AttributesController`), event-driven `OnMove` / `OnInteract` | Clean contextual interaction contract (`[E] Open`, `[E] Put`, `[E] Talk`, `[E] Enter`, `[F] Dig/Chop/Mine`). |
| **`3D Learning Prototype`** | Generic `Entity<T>` / `ActorData` DTOs, `AttributeCollection`, factory-based `GameBuilder` entity construction, DTO `SaveSystem` | Clean entity spawning factories and strict serialization DTOs (never serializing live renderer/UI objects). |
| **`Snake-Prototype` & `project_management_prototype`** | `ServiceLocator`, Generic Typed `GameEventManager` Bus (`Input → RequestEvent → System → ResponseEvent`), `GameBootstrapper` (4-phase init + central tick), `MenuManager` (`Push`/`Pop` UI stack), `Manager / View` separation | Eliminates scattered callbacks; lets HUD, Sound, Quest Flags, Tutorials, and Debug Event Log subscribe cleanly to gameplay events. |
| **`Maze` & `1DayGame`** | Decoupled `MazeAlgorithm` vs `MazeVisuals` vs `MazePlacement`, `ObjectPool<T>` / `IPoolable`, `IEchoRevealable` (sonar/pulse reveal) | Modular underground dungeon generation (separate layout math from biome dressing) + cavern sonar/torch reveal mechanics. |
| **`Horror Prototype`** | Composable AI modules (`DetectionModule`, `NavigationModule`, `EnemyController`), shared `Health` / `Damageable` | Upgrades Stratawild creatures from monolithic switch-cases into composable vision/aggro/pathing/damage behaviors. |
| **`UNITY_TEMPLATE_ARCHITECTURE v4.0` & `Unity Tools Analysis`** | **Design-Guided Development (DGD)** (Explore → Stabilize → Harden), **Save Migration Pipeline (`v1 → v2 → v3`)**, **Typed Event Bus + Runtime Debugger**, AI Governance docs (`DECISIONS.md`, `EVENTS.md`, `STATES.md`, `CONTEXT.md`) | Keeps Stratawild from stalling in over-engineering; ensures player saves survive every new RPG system added. |

---

## 2. What's Different in TypeScript / React / WebGL2 vs. Unity / C#

Porting abstractions conceptually is powerful—copying C# idioms verbatim is a trap. Here is how each Unity/C# pattern translates idiomatically into Stratawild:

| Unity / C# Pattern | Idiomatic Stratawild (TypeScript + React + WebGL2) Equivalent | Why It's Better Here |
| :--- | :--- | :--- |
| `ScriptableObject` (`EntityData`, `ItemData`) | `readonly` typed Definition records in `src/data/definitions.ts` + runtime validator (`validateRegistries()`) | Zero engine coupling, instant hot-edit, JSON-moddable, works identically in Node unit tests and browser. |
| `MonoBehaviour` Component Composition (`BaseActor`) | Plain serializable data interfaces (`ActorRuntimeState`) + pure functional systems (`tickAttributes()`, `tickStatuses()`, `gainSkillXp()`) | Zero GC churn, trivial deterministic testing in `node:test`, direct IndexedDB serialization without DTO duplication. |
| `ServiceLocator` + `GameBootstrapper` | Explicit `GameSession` composition root + dependency-injected pure modules (`src/engine/*`) | TypeScript ES modules already prevent scene-order magic; explicit constructor/session wiring avoids global static state. |
| Generic C# `GameEventManager<T>` (reflection/type keys) | **Discriminated Union Typed EventBus** (`GameEventMap` with `bus.emit('skill:levelUp', payload)` / `bus.on(...)`) | 100% compile-time autocomplete & exhaustiveness checking with zero runtime reflection overhead. |
| C# `IEnumerator` / `Task` Async State Machine | Lightweight finite state machine (`SessionMode`: `'playing' \| 'dialogue' \| 'blueprint_place' \| 'interior_transition' \| 'paused'`) with async Promises | Native JS `async/await` handles region/interior fades & IndexedDB saves without Unity coroutine wrappers. |
| `UnityEngine.ObjectPool<GameObject>` | Typed numeric SoA pools (like `ParticlePool` in `src/engine/gameSession.ts`) & preallocated WebGL2 `Float32Array` instance buffers | Already runs at zero per-frame allocations in WebGL2. |
| uGUI `MenuManager` (`Stack<MenuNode>`) | React modal stack state (`uiStack: ModalRoute[]`) with Esc-to-pop & focus management | Declarative React rendering + shared `GamePrimitives` 9-slice frames. |
| `BinaryFormatter` / FileStream `SaveLoadManager` | **Versioned IndexedDB JSON Store + `MigrationPipeline` (`v1 → v2 → v3`)** | Already browser-native, inspectable, safe across schema evolution as RPG features grow. |
| Unity Editor Windows (`EventDebugger`, `SO Browser`) | In-game **DevTools / Content Browser / Live Event Inspector** (React overlay toggled by hotkey) | Works live in browser, desktop Electron, and Android Capacitor builds. |

---

## 3. New Mechanics Observed in Graveyard Keeper Batch 2 (Screenshots 10–18)

Combining the second batch of 9 screenshots with your C# RPG frameworks unlocks a cohesive **Survival-Management RPG** loop:

1. **Physical Heavy-Carry Mechanic** (`image_69795bfe.png`, `image_dfaebb8e.png`): Picking up bulky items (logs, stone slabs, ore crates) overhead with `[E] Take` / `[E] Put` directly onto workbenches, stockpiles, or carts.
2. **Seamless Interior Instances** (`image_dfaebb8e.png`): Walking into a hillside cellar/morgue/cabin transitions into a dark-walled interior room with wall sconces, localized warm light pools, and clearable rubble blockages gating room expansion.
3. **Buildable Zone Blueprint Grid** (`image_b78c7b54.png`): Interacting with a zone Blueprint Desk overlays a green/red buildable plot grid right over the live world with zone quality/score bonuses (`Graveyard quality`, `Camp Comfort / Outpost Rating`).
4. **Timed Hold-Action Progress Bars & Item Condition** (`image_d80a5a7e.png`): Holding `[F]` displays a crisp overhead progress bar + required tool icon; world objects can carry condition/freshness percentages.
5. **Letterboxed In-World NPC Dialogue + Tech Unlocks** (`image_5e7b49a4.png`, `image_9ac2fc26.png`, `image_313d198e.png`): Cinematic letterbox framing, color-coded speaker bubbles above NPC/player heads, and quest completion awarding **Blueprints / Tech Unlocks** (feeding directly into the Blueprint Desk!).
6. **Illustrated Step-by-Step Micro-Tutorials** (`image_395413c8.png`): Short visual sprite-sequence diagrams (`Desk → Frame → Dig → Place → Decorate`) instead of text walls.
7. **Drifting Ground Fog Layer** (`image_582b69de.png`): Soft translucent mist drifting over ground tiles and lower props while taller canopies rise above it.

---

## 4. Copy-Pasteable Deep-Analysis Master Prompt

Use the prompt below whenever you want an AI (or our next turn here!) to perform a complete, structured architectural & game-design synthesis across Graveyard Keeper's design, your past C# frameworks, and Stratawild:

```markdown
You are acting as a Principal Game Systems Architect & Game Designer.

### Goal
Perform a deep architectural and game-design synthesis to evolve **Stratawild** (a TypeScript + React + WebGL2 + IndexedDB 2D top-down survival sandbox) into a cohesive **Survival-Sandbox RPG** inspired by *Graveyard Keeper*, while salvaging the strongest RPG & systems abstractions from my past Unity/C# projects without importing Unity/C# ceremony or over-engineering.

### Inputs to Cross-Analyze
1. **Current Stratawild Codebase**:
   - Data layer (`src/data/types.ts`, `src/data/definitions.ts`, `src/data/config.ts`, `src/data/assetManifest.ts`)
   - Engine & worldgen (`src/engine/worldGen.ts`, `src/engine/gameSession.ts`, `src/engine/simulation.ts`, `src/engine/targeting.ts`, `src/engine/storage.ts`)
   - 4-Pass WebGL2 renderer (`src/renderer/webgl2WorldRenderer.ts`, `src/shaders/*`)
   - Existing cohesion bible (`Docs/WORLD_AND_GAME_DESIGN.md`)
2. **Graveyard Keeper Reference Analysis (18 captures + Lazy Bear devlogs)**:
   - Scale ratios (compact ~1.1u player vs 3.3u trees, 4.5u buildings, 2.5u cliffs)
   - 5-layer ground cohesion (dual-grid blending + off-grid micro-decals + curved roads + drifting fog + shadows/LUTs)
   - World-space UX (`[E]`/`[F]` verbs, hold-progress bars, tool-tier/lock icons, heavy-carry `[E] Take`/`[E] Put`, zone blueprint placement grids, letterboxed in-world NPC dialogue bubbles, illustrated micro-tutorials, tech/blueprint unlocks, interior room instances)
3. **Past C#/Unity Portfolio Abstractions to Salvage & Translate**:
   - *Side Scroller*: `BaseAttribute` (passive/combat regen), use-based `BaseSkill` → character XP/perks, bitmask `StatesComponent`, `WheelMenu`, `TimeManager`, `DebugCommandFactory`
   - *Prototype RGP*: Async `GameStateMachine`, strict Data/Instance separation, `Containers` & `Magic` boundaries
   - *DatingSimEngine / VisualNovelEngine*: NPC schedules, world flags, dialogue/choice trees, day-of-week cycle, localization keys
   - *Snake-Prototype / Project Management*: Typed `GameEventBus` (`Input → Request → System → Response`), 4-phase bootstrap, `MenuStack`
   - *Maze / 1DayGame / Horror*: Decoupled generator/visualizer/placement, `IEchoRevealable`, modular AI (`Detection` + `Navigation` + `Damageable`)
   - *Template v4.0 (DGD)*: Phase-based pragmatism (Explore → Stabilize → Harden), versioned `SaveMigrationPipeline`, `EVENTS.md` / `DECISIONS.md` / `STATES.md`

### Required Deliverables
1. **Genre & Core Loop Alignment**: Define the exact unified core loop connecting Survival Gathering → Heavy Carry & Homestead Blueprints → Use-Based RPG Skills & Perks → NPC Schedules/Quests/Dialogue → Underground Exploration & Dungeon Instances.
2. **C# → TypeScript Translation Blueprint**: For each salvaged RPG subsystem, specify:
   - Exact TypeScript interfaces (Definitions vs. Runtime State vs. Save DTO)
   - How it fits Stratawild's 4-layer architecture (no singletons, no MonoBehaviour wrappers, pure testable domain functions)
   - Event contracts for a typed discriminated-union `EventBus`
   - Save schema migration path (`v1 → v2 → ...`) so existing IndexedDB worlds never break
3. **Scope & Anti-Overengineering Audit (DGD Filter)**:
   - Classify every candidate system into **Must-Have Now (Vertical Slice)**, **Next Milestone**, or **Defer / Cut** with concrete reasoning so architecture accelerates shipping instead of becoming the game.
4. **Visual & Behavioral Cohesion Spec**:
   - Concrete scale numbers, Pass 1B decals & ground fog spec, blueprint-zone overlay UX, hold-action `[F]` timing, and NPC dialogue/schedule data format.
5. **Executable Milestone Plan**:
   - Break implementation into small, playtestable milestones with acceptance criteria, unit tests (`node:test`), and any required new Google Flow asset batches documented separately so code is never blocked on art.
```
