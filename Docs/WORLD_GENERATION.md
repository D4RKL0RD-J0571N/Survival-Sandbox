# World Generation, Topology & Persistence

Stratawild generates a **finite, deterministically expandable world** made of connected regions across multiple surface biomes, underground cavern strata, and standalone dungeon vaults.

---

## 1. Deterministic Seed Hierarchy

Every region and generation stage derives an independent 32-bit seed from the user's `worldSeed` via Mulberry32 / FNV-1a hashing (`src/engine/prng.ts`). Changing the visit order of regions never changes their terrain, landmarks, or ore veins.

```mermaid
flowchart TD
  WS["User World Seed<br/>e.g. 'SUNCREST-74'"]
  Hash["hashSeed(worldSeed)"]
  Topo["Macro Topology Generator<br/>(World Graph + Grid Coords + Links)"]

  R0["Region Seed: Suncrest Glade<br/>deriveSeed(worldSeed, 'region:0,0:d0')"]
  R1["Region Seed: Cavern Depth 1<br/>deriveSeed(worldSeed, 'region:0,0:d1')"]
  R2["Region Seed: Basalt Vault<br/>deriveSeed(worldSeed, 'dungeon:vault_0')"]

  S1["Stage 1: Terrain Elevation & Moisture"]
  S2["Stage 2: River / Road Carve & Biome Tiles"]
  S3["Stage 3: Handcrafted Landmarks<br/>(Waystone Shrine, Cavern Arch, Vault Gate)"]
  S4["Stage 4: Geological Formations & Flora"]
  S5["Stage 5: Creature Spawns & Safe Start Clearing"]

  WS --> Hash --> Topo
  Topo --> R0
  Topo --> R1
  Topo --> R2
  R0 --> S1 --> S2 --> S3 --> S4 --> S5
```

---

## 2. Connected Region Topology (Depth vs. Biome)

**Depth** (`DepthLayerId`: Surface Frontier `d0`, Limestone Caverns `d1`, Deep Basalt Strata `d2`) and **Biome** (`BiomeId`: Verdant Meadow, Timberland Ridge, Highland Slate, Karst Cavern, Fungal Grotto, Basalt Depths) are modeled as separate concepts.

```mermaid
graph LR
  subgraph Surface["Depth 0 — Surface Frontier (Day/Night Sun Cycle)"]
    S0["Suncrest Glade<br/>(Verdant Meadow)<br/>Start Waystone"]
    S1["Northern Timberland<br/>(Timberland Ridge)"]
    S2["Eastern Highlands<br/>(Highland Slate)"]
    SExp["Expandable Frontier<br/>(Generated on Demand)"]
    S0 <--> S1
    S0 <--> S2
    S1 -. "Expand Frontier" .-> SExp
  end

  subgraph Caverns["Depth 1 — Limestone Caverns (Ambient Darkness)"]
    C0["Karst Hollow<br/>(Karst Cavern)"]
    C1["Lumen Grotto<br/>(Fungal Grotto)"]
    C0 <--> C1
  end

  subgraph Deep["Depth 2 — Deep Strata & Dungeon Instances"]
    D0["Basalt Rift<br/>(Basalt Depths)"]
    V0["Sealed Vault Instance<br/>(Separate Dungeon)"]
    D0 <--> V0
  end

  S0 <== "Cavern Entrance Arch" ==> C0
  C1 <== "Deep Descent Shaft" ==> D0
```

---

## 3. Hybrid Mining & Geological Hardness

Excavation and mining (`src/engine/simulation.ts`) combine freeform terrain digging with tool-tier geological gates:

| Hardness Tier | Minimum Tool Tier | Example Formations & Tiles |
| --- | --- | --- |
| `0` (Soft) | Bare hands / Any tool | Meadow grass, soft dirt, reeds, berry bushes, rubble piles |
| `1` (Frontier) | Tier 1 (`Wooden Pickaxe` / `Frontier Axe`) | Pine/birch timber, limestone boulders, coal seams, timber walls |
| `2` (Reinforced) | Tier 2 (`Stone Pickaxe`) | Copper veins, cavern stalagmites, hardstone walls, ruin masonry |
| `3` (Deep Strata) | Tier 3 (`Iron Pickaxe`) | Iron veins, basalt monoliths, lumen crystal clusters |

---

## 4. On-Demand Generation & IndexedDB Persistence

Regions are generated lazily the first time a player travels into them (`worldGen.ts`) and immediately persisted in IndexedDB (`src/engine/storage.ts`) so every mined boulder, excavated soil patch, placed torch, workbench, chest, and cleared dungeon remains intact across browser reloads and offline sessions.

```mermaid
stateDiagram-v2
  [*] --> TopologyOnly: Create New World (Seed)
  TopologyOnly --> GeneratedInMemory: Enter Region (first visit)
  GeneratedInMemory --> SavedInIndexedDB: Autosave / Manual Save / Travel
  SavedInIndexedDB --> LoadedFromIndexedDB: Re-enter Region or Continue World
  LoadedFromIndexedDB --> ModifiedByPlayer: Mine / Excavate / Build / Dev Edit
  ModifiedByPlayer --> SavedInIndexedDB: Versioned Snapshot Write
```

### Save Compatibility Policy

- Every saved world stores `schemaVersion` alongside a `configSnapshot` so tuning default generation parameters in newer builds never silently mutates an existing player world.
- Mid-run Developer Workbench definition edits are stored separately as portable JSON override packs (`src/data/liveOverrides.ts`) rather than mutating source files.
