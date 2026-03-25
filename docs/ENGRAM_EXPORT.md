# YGOEngine — Knowledge Base Export

> Exported from Engram persistent memory on 2026-03-24.
> This file contains all architectural decisions, discoveries, specs, and progress
> from the initial development session. Use it as context for continuing work.

---

## Table of Contents

1. [Session Summary](#session-summary)
2. [Architecture Decisions](#architecture-decisions)
3. [SDD Artifacts](#sdd-artifacts)
   - [Proposal](#proposal)
   - [Specification](#specification)
   - [Design](#design)
   - [Tasks](#tasks)
4. [Technical Discoveries](#technical-discoveries)
5. [Implementation Progress](#implementation-progress)
6. [Open Blockers](#open-blockers)

---

## Session Summary

**Goal**: Design and begin implementing a Yu-Gi-Oh! duel engine (YGOCore → WASM) for the Duelist Playground web app, creating the first known public WASM port of ygopro-core.

**User Preferences**:
- Rioplatense Spanish communication
- Project is open source (AGPL-3.0 OK)
- Hybrid architecture: WASM in browser for practice + server authoritative for PvP
- Two repos: `ygoengine` (engine) + `duelist-pg-app` (app consumer)

**App Stack**: Vue 3 + TypeScript 5.9 + Pinia 3 + Tailwind v4 + FastAPI + PostgreSQL 16

**Accomplished**:
- Full SDD pipeline: Exploration → Proposal → Spec → Design → Tasks
- Analyzed duelist-pg-app: Vue 3 + FastAPI + PostgreSQL, MVP ~90% complete
- Analyzed ygopro-core: C++17, pure C API, Lua 5.3, coroutine-driven
- Phase 1: ygoengine repo scaffolded (pnpm workspace, packages, submodules, CMake builds, docs)
- Phase 2: @ygoengine/protocol — binary parser/encoder with 56 tests
- Phase 2: @ygoengine/wasm — OcgCore wrapper with 78 tests (134 total)
- Phase 3: duelist-pg-app integration — adapters, duel store, data pipelines, game board UI (20 new files, 3486 lines)
- WASM COMPILATION SUCCESS: ocgcore.wasm (1.9MB) + ocgcore.js (69KB)
- Smoke test: all 8 OCG_* functions + runtime methods + memory management verified
- Game board UI redesigned to match 5×7 grid layout

**Remaining**:
- Phase 4: Practice validation (tests, feature flag)
- Resolve blockers: card data gaps (setcodes), Lua script hosting
- Phase 5-7: WebSocket PvP, server engine, matchmaking

**Relevant Files**:
- `ygoengine/packages/protocol/src/` — binary message parser/encoder
- `ygoengine/packages/wasm-wrapper/src/` — OcgCore.ts typed WASM wrapper
- `ygoengine/wasm/CMakeLists.txt` — Emscripten build config
- `ygoengine/wasm/dist/ocgcore.{js,wasm}` — compiled WASM output (1.9MB)
- `ygoengine/core/` — ygopro-core git submodule (edo9300 fork)
- `duelist-pg-app/frontend/src/engine/` — adapters, data pipeline, script loader
- `duelist-pg-app/frontend/src/components/duel/` — game board components
- `duelist-pg-app/frontend/src/stores/duel.ts` — Pinia duel state store
- `duelist-pg-app/frontend/src/views/DuelView.vue` — main duel view

---

## Architecture Decisions

### 1. Hybrid WASM + Server for Duel Engine

**Decision**: Hybrid approach — WASM in browser for practice/solo mode + server-side authoritative engine for PvP duels.

**Why**: Backend is Python FastAPI — FFI to C++ is complex. WASM avoids that for solo play. Server authority needed for PvP anti-cheat. Best of both worlds.

**Impact**: New module in duelist-pg-app — both frontend (WASM loader + game board UI) and backend (WebSocket + game microservice). No WebSocket infrastructure exists yet.

### 2. Separate Repo for Engine

**Decision**: YGOCore WASM engine lives in its own repo `ygoengine`, separate from `duelist-pg-app`.

**Why**: Separation of concerns — engine is universal infrastructure (WASM + protocol parser), Duelist Playground is a consumer. C++/Lua builds shouldn't contaminate Vue+FastAPI CI. Engine is reusable by other projects.

**Structure**:
- `ygoengine/` contains: vendored ygopro-core, Emscripten build, WASM output, binary protocol parser (TS npm package), native server build
- `duelist-pg-app/` consumes `@ygoengine/protocol` and `@ygoengine/wasm` as dependencies

**Versioning**: Protocol parser is an npm package published from ygoengine. Backend consumes native binary artifact from ygoengine releases independently of frontend package versions.

### 3. Key Technical Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| WASM compilation | Emscripten with Asyncify | Standard for C++ → WASM, Asyncify handles blocking Lua script loads |
| Card data delivery | IndexedDB cache from `/api/cards` | Incremental updates, reuses existing API |
| Lua script delivery | Lazy-load from CDN with IndexedDB cache | Only ~50 scripts per duel; lazy load keeps payload small |
| Engine adapter pattern | Interface: `LocalEngine` + `RemoteEngine` | UI code is transport-agnostic |
| PvP engine host | Native C++ binary via Python asyncio.subprocess | Fastest option, avoids adding Node.js to stack |
| State persistence | PostgreSQL JSONB on `duels` table | Follows existing stack (no Redis for state) |
| WebSocket auth | JWT in first message (not query param) | Query params leak in logs/proxies |
| Game board layout | CSS Grid (5×7) with Tailwind | Maintainable, matches existing patterns |

---

## SDD Artifacts

### Proposal

**Change**: `ygocore-wasm-engine`

**Intent**: Integrate the YGOCore C++ engine via WebAssembly to enable a fully functional, rules-enforced duel engine for Duelist Playground.

**Scope**:
- In: WASM compilation, binary protocol parser, game board UI, WebSocket PvP, matchmaking
- Out: AI opponents, 3D animations, tag duels, Rush/Speed formats

**Phases**:
1. WASM Compilation
2. Binary Protocol Parser
3. Game Board UI
4. Local Integration (Practice Mode)
5. WebSocket Infrastructure
6. PvP Server
7. Matchmaking

**Rollout**:
- Alpha: Solo practice (feature-flagged)
- Beta: PvP with invite-link rooms
- GA: Matchmaking queue + spectators + history

**Success Criteria**:
- Users can start a local solo duel with full rule enforcement
- Users can complete a PvP duel without desyncs

---

### Specification

#### Domain: Engine

**WASM Compilation**: Must export `OCG_CreateDuel`, `OCG_DuelProcess`, `OCG_DuelGetMessage`, `OCG_DuelSetResponse`, `OCG_StartDuel`, `OCG_DestroyDuel`. Lua scripts lazy-loaded. C function pointers bridged to JS.

**Binary Protocol Parser**: Must parse MSG_* binary messages to TypeScript objects and serialize responses back using DataView.

**Local Practice Mode**: Client must run WASM engine locally for single-player practice via Pinia.

#### Domain: UI

**Game Board**: Responsive 5×7 grid with Monster (5+2 EMZ), Spell/Trap (5), Field, Deck, GY, Banished, Extra Deck, and Hand zones per player. Phase bar and LP display.

#### Domain: Server

**WebSocket**: FastAPI endpoint `/ws/duel/{duel_id}`, JSON envelope with base64 binary payload. 120s reconnection window.

**PvP**: Authoritative engine. MUST NOT broadcast hidden information (hand, deck order, face-down cards).

**Matchmaking**: REST endpoints for casual/ranked queues. WebSocket connection token on match.

---

### Design

See full design in the [Design section of this document](#design-details) below, including:
- System architecture diagram
- Data flow for practice and PvP modes
- WASM module design (Emscripten + Asyncify)
- Binary message protocol layer
- Game state management (Pinia)
- Component architecture
- WebSocket architecture
- Server engine runner
- Database schema (duels + matchmaking_queue tables)
- Security considerations
- Performance targets

---

### Tasks

#### Phase 1: ygoengine Foundation ✅
- [x] 1.1 Create workspace root (package.json, pnpm-workspace, tsconfig.base)
- [x] 1.2 Vendor ygopro-core + scaffold CMake builds
- [x] 1.3 Create @ygoengine/protocol and @ygoengine/wasm package manifests
- [x] 1.4 Documentation (card-data audit, script hosting, workflow)

#### Phase 2: Shared Engine Packages ✅ (TS only, WASM compiled)
- [x] 2.1 Implement protocol parser/encoder + 56 tests
- [x] 2.2 Implement WASM wrapper + 78 tests
- [x] 2.3 WASM compilation (ocgcore.wasm 1.9MB + ocgcore.js 69KB)
- [ ] 2.4 Native server binary build (not yet done)

#### Phase 3: duelist-pg Practice Shell ✅
- [x] 3.1 Configure package consumption (npm file: path)
- [x] 3.2 DuelEngineAdapter + LocalEngine + useDuelStore
- [x] 3.3 CardDataCache + DataReader + ScriptCache + ScriptLoader
- [x] 3.4 DuelView + game board components + animation queue + routes

#### Phase 4: Practice Validation (PENDING)
- [ ] 4.1 Vitest coverage for duel store/adapters
- [ ] 4.2 Playwright E2E for solo duel
- [ ] 4.3 Feature flag gating (DUEL_ENGINE_ENABLED)

#### Phase 5: PvP Infrastructure (PENDING)
- [ ] 5.1 WebSocket endpoint + Redis + Vite proxy
- [ ] 5.2 RemoteEngine adapter
- [ ] 5.3 Reconnection/auth tests

#### Phase 6: Authoritative Duel Server (PENDING)
- [ ] 6.1 Engine process manager (asyncio.subprocess)
- [ ] 6.2 DB models + migration
- [ ] 6.3 Hidden info filtering (CRITICAL anti-cheat)
- [ ] 6.4 API + E2E tests

#### Phase 7: Matchmaking + Release (PENDING)
- [ ] 7.1 Matchmaking service + LobbyView
- [ ] 7.2 E2E tests
- [ ] 7.3 Package publishing/versioning
- [ ] 7.4 Switch to published packages in production

---

## Technical Discoveries

### WASM Compilation

- Emscripten flags MUST use `-sKEY=VALUE` format (no spaces, no quotes). CMake `"-s" "KEY='value'"` breaks the linker.
- `onelua.c` is a Lua unity build — must exclude when compiling individual .c files (causes duplicate symbols like `lua_newstate`, `lua_close`)
- Also exclude `lua.c` (standalone interpreter main) and `ltests.c` (test harness)
- Lua compiled as C++ (`LANGUAGE CXX` property) to avoid longjmp/exception UB — correct for embedded use
- Asyncify enabled for async ScriptReader callback bridging (+10-15% binary size)
- ALLOW_MEMORY_GROWTH + 64MB initial memory. MODULARIZE for ESM loading.
- Emscripten 5 with Asyncify doesn't expose HEAPU8/HEAPU32 directly on Module object
- Emsdk v5.0.4 installed at `/Users/alvasolis/DEV/tools/emsdk`
- ygopro-core has a nested git submodule for Lua at `core/lua/src/` — must use `--recurse-submodules`

### C Struct Layouts (WASM32)

- `OCG_DuelOptions` = **100 bytes**: seed[4×u64]@0, flags[u64]@32, team1@40, team2@52, callbacks@64/72/80/88, enableUnsafe@96
- `OCG_NewCardInfo` = **24 bytes**: team@0, duelist@1, (pad)@2, code@4, con@8, (pad)@9, loc@12, seq@16, pos@20
- `OcgDuelStatus`: END=0, AWAITING=1, CONTINUE=2 (initial assumptions were wrong)
- `OcgCardData.race` and `.flags` are `uint64_t` → must be `bigint` in TypeScript; `number` silently truncates
- C field names (`con`/`loc`/`seq`) differ from English (`controller`/`location`/`sequence`)
- LINK_MARKER_* constants in C header are octal literals

### Binary Protocol

- All multi-byte values: **little-endian**
- Multi-message buffer: `[uint32 length][uint8 type][payload...] repeated`
- `loc_info` struct = uint8 controller + uint8 location + uint32 sequence + uint32 position (10 bytes)
- `MSG_NEW_PHASE` writes **uint16** for phase (not uint32)
- `MSG_DRAW`: uint8 player + uint32 count + per card: uint32 code + uint32 position (NOT loc_info)
- `MSG_SELECT_CHAIN`: includes spe_count, forced, two hint_timing uint32 values before count
- `MSG_SELECT_BATTLECMD` attackables: **uint8** sequence; `MSG_SELECT_IDLECMD` repositionables: **uint8** sequence
- Card selection response: `[int32 type=0][uint32 count][uint32 indices...]`, type=-1 = cancel
- Idle/Battle cmd response: action_type in low 16 bits, index in high 16 bits of int32

### Data Pipeline

- `DataReaderCallback` signature: `(code, data) => void` — mutates data in-place, does NOT return
- IndexedDB cannot store `bigint` — serialize as string, deserialize with `BigInt()`
- Card data from `/api/cards` is LOSSY: `setcodes` and `alias` unavailable from YGOProDeck API
- `/api/cards` max page_size = 100 → bulk load requires ~130 requests for 13K cards
- `formatScriptName(code)`: `c` + zero-padded 8-digit passcode + `.lua`
- Utility scripts always loaded: `utility.lua`, `constant.lua`, `c0.lua`
- `setcodes` pointer in OCG_CardData: must allocate null-terminated uint16 array in WASM heap

### Frontend

- passlib + bcrypt bug on Python 3.14 — replaced with direct `bcrypt` library usage
- DuelView is full-screen fixed layout (`fixed inset-0 z-[100]`)
- Game board is 5×7 CSS Grid: `grid-template-columns: 3.5rem repeat(5, 1fr) 3.5rem`

---

## Implementation Progress

| Metric | Value |
|--------|-------|
| Total commits (ygoengine) | 5 |
| Total commits (duelist-pg-app) | 2 |
| Tests passing | 134 (56 protocol + 78 wasm) |
| WASM binary | ocgcore.wasm 1.9MB + ocgcore.js 69KB |
| New files (ygoengine) | ~20 |
| New files (duelist-pg-app) | ~22 |
| Lines added (duelist-pg-app) | ~3,500 |

---

## Open Blockers

| Blocker | Impact | Action Required |
|---------|--------|-----------------|
| `setcodes`/`alias`/`category` missing in card data | Engine can't resolve archetype effects | Import from EDOPro `.cdb` SQLite files |
| Lua scripts — no hosting strategy implemented | No scripts = no duels | Clone ProjectIgnis/CardScripts, host as static files or CDN |
| Emscripten not persistent in PATH | Must `source emsdk_env.sh` before each build | Add to shell profile: `echo 'source /path/to/emsdk_env.sh' >> ~/.zprofile` |
| Native server binary (task 2.4) | Needed for PvP server | Build with cmake (not Emscripten) |

---

## Design Details

### System Architecture

```
CLIENT (Browser)
  Vue 3 App
  ├── DuelView.vue
  │   ├── GameBoard (5×7 grid, zones, piles)
  │   ├── PlayerHand (×2)
  │   ├── PhaseBar
  │   └── DuelLog
  ├── useDuelStore (Pinia)
  │   ├── game state (zones, LP, phase, chain)
  │   └── animation queue
  └── DuelEngine adapter
      ├── LocalEngine (WASM direct) ← practice mode
      └── RemoteEngine (WebSocket)  ← PvP mode

  Packages: @ygoengine/protocol, @ygoengine/wasm
  IndexedDB: card data cache + Lua script cache

SERVER (FastAPI)
  /ws/duel/{room_id}
  DuelWSManager
  ├── auth (JWT first-message)
  ├── room state
  └── msg filtering (hidden info)
  EngineRunner (asyncio.subprocess → native binary)
  PostgreSQL (duels table, matchmaking_queue)
```

### Database Schema

```sql
CREATE TABLE duels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id VARCHAR(50) UNIQUE NOT NULL,
    player1_id UUID REFERENCES users(id),
    player2_id UUID REFERENCES users(id),
    player1_deck JSONB NOT NULL,
    player2_deck JSONB NOT NULL,
    winner_id UUID REFERENCES users(id),
    status VARCHAR(20) DEFAULT 'waiting',
    game_state JSONB,
    started_at TIMESTAMP,
    finished_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE matchmaking_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) UNIQUE NOT NULL,
    deck_id UUID REFERENCES decks(id) NOT NULL,
    format VARCHAR(50) DEFAULT 'standard',
    enqueued_at TIMESTAMP DEFAULT now()
);
```

### Performance Targets

| Metric | Target |
|--------|--------|
| WASM module load | < 3s on 4G |
| Card data first load | < 2s (cached after) |
| PvP message round-trip | < 100ms p95 |
| Game board render | 60fps |
| WASM bundle | < 2MB gzipped |
