# YGOEngine + Duelist Playground — Project Handoff

> Last updated: March 25, 2026

## Overview

This project is the **first known public WebAssembly port of YGOCore** (the ygopro-core C++ Yu-Gi-Oh! duel engine) paired with a full-stack web application called **Duelist Playground** — an all-in-one Yu-Gi-Oh! deckbuilding and dueling platform.

**Current state**: The app has a working deckbuilder, card database, probability calculator, deck hub (community sharing), user authentication, and the foundational WASM duel engine integration. Practice mode (single-player dueling against yourself) is wired up but **not yet committed**. Card sync has a networking bug being investigated.

**License**: AGPL-3.0-or-later

---

## Architecture

### Two Repositories (Nested)

This project consists of **two separate git repos**:

1. **`ygoengine`** — The duel engine. Contains the WASM build system, TypeScript protocol/wrapper packages, and the C++ core as a git submodule. This is the outer repo.

2. **`duelist-pg-app`** — The web application. A Vue 3 + FastAPI full-stack app that *consumes* ygoengine packages. This is a separate git repo that lives *inside* the ygoengine directory (it has its own `.git`). It is NOT a git submodule — it's an independent repo nested at `duelist-pg-app/`.

### Tech Stack

| Layer | Technology |
|-------|-----------|
| **C++ Engine** | edo9300/ygopro-core (C++17, Lua 5.3, coroutine-driven) |
| **WASM Build** | Emscripten 5.0.4, CMake 3.16+, Asyncify |
| **Engine Packages** | TypeScript (ESM), pnpm workspace, Vitest |
| **Frontend** | Vue 3 + TypeScript 5.9, Pinia, Vue Router 5, Vite 7, Tailwind CSS v4 |
| **Backend** | Python 3.12+ (developed on 3.14), FastAPI, SQLAlchemy 2.0 (async), Pydantic v2 |
| **Database** | PostgreSQL 16 (Docker) |
| **Migrations** | Alembic |
| **Auth** | JWT (access + refresh tokens) via PyJWT |
| **HTTP Client** | httpx (async) |
| **Testing** | Vitest (frontend), pytest + pytest-asyncio (backend) |
| **Linting** | oxlint + ESLint (frontend), Ruff (backend) |

### Hybrid Duel Architecture

- **Practice mode**: WASM engine runs in the browser (client-side). The Lua scripts for card effects are fetched from the backend and cached in IndexedDB.
- **PvP mode** (future): Server-authoritative engine process. Client sends responses, server runs the engine and broadcasts state.

---

## Repository Structure

### ygoengine (outer repo)

```
ygoengine/
├── core/                          # Git submodule: edo9300/ygopro-core (C++ engine)
├── wasm/
│   ├── CMakeLists.txt             # Emscripten WASM build config
│   ├── build/                     # CMake build directory (gitignored)
│   └── dist/
│       ├── ocgcore.js             # Emscripten glue (69KB)
│       └── ocgcore.wasm           # Compiled WASM binary (1.9MB)
├── packages/
│   ├── protocol/                  # @ygoengine/protocol — binary message parser/encoder (56 tests)
│   │   ├── src/
│   │   │   ├── constants.ts       # MSG_* message IDs, OcgLocation, OcgPhase, etc.
│   │   │   ├── types.ts           # TypeScript types for all OCG structures
│   │   │   ├── parser.ts          # parseMessage() — binary buffer → typed objects
│   │   │   └── encoder.ts         # encodeResponse() — typed objects → binary buffer
│   │   └── __tests__/
│   └── wasm-wrapper/              # @ygoengine/wasm — typed WASM wrapper (78 tests)
│       ├── src/
│       │   ├── OcgCore.ts         # Main wrapper class over Emscripten module
│       │   ├── types.ts           # OcgDuelOptions, OcgNewCardInfo, OcgCardData
│       │   └── index.ts
│       └── __tests__/
├── server/                        # Future: native server build for PvP
│   ├── CMakeLists.txt
│   └── build-native.sh
├── docs/
│   ├── protocol.md                # Binary protocol documentation
│   ├── script-hosting.md          # Lua script hosting design doc
│   ├── card-data-audit.md         # Missing fields analysis (setcodes, etc.)
│   └── ENGRAM_EXPORT.md           # Exported AI memory for portability
├── package.json                   # Workspace root
├── pnpm-workspace.yaml            # packages/* workspace
├── tsconfig.base.json             # Shared TS config
└── .gitmodules                    # core → edo9300/ygopro-core
```

### duelist-pg-app (inner repo, separate git)

```
duelist-pg-app/
├── frontend/
│   ├── src/
│   │   ├── views/                 # Route views
│   │   │   ├── HomeView.vue
│   │   │   ├── DeckbuilderView.vue
│   │   │   ├── DeckHubView.vue
│   │   │   ├── DuelView.vue       # Practice mode view (rewritten with real engine)
│   │   │   ├── CalculatorView.vue
│   │   │   ├── PublicDeckView.vue
│   │   │   ├── LoginView.vue
│   │   │   └── RegisterView.vue
│   │   ├── components/
│   │   │   ├── duel/              # 11 duel UI components
│   │   │   │   ├── GameBoard.vue           # 5×7 grid layout
│   │   │   │   ├── PlayerField.vue
│   │   │   │   ├── PlayerHand.vue
│   │   │   │   ├── CardZone.vue
│   │   │   │   ├── PhaseBar.vue
│   │   │   │   ├── LifePointDisplay.vue
│   │   │   │   ├── DuelLog.vue
│   │   │   │   ├── CardActionMenu.vue
│   │   │   │   ├── ChainOverlay.vue
│   │   │   │   ├── LoadingOverlay.vue      # NEW (practice-mode-wiring, uncommitted)
│   │   │   │   └── PracticeSetupPanel.vue  # NEW (practice-mode-wiring, uncommitted)
│   │   │   ├── cards/
│   │   │   ├── deck/
│   │   │   ├── deck-hub/
│   │   │   ├── calculator/
│   │   │   ├── layout/            # AppHeader, etc.
│   │   │   ├── testhand/
│   │   │   └── ui/
│   │   ├── engine/                # Duel engine integration layer
│   │   │   ├── adapters/
│   │   │   │   ├── DuelEngineAdapter.ts    # Interface
│   │   │   │   └── LocalEngine.ts          # WASM adapter (browser-side)
│   │   │   ├── data/
│   │   │   │   ├── CardDataCache.ts        # IndexedDB card data cache
│   │   │   │   └── DataReader.ts           # createDataReader() factory
│   │   │   ├── scripts/
│   │   │   │   ├── ScriptCache.ts          # IndexedDB Lua script cache + meta store
│   │   │   │   ├── ScriptLoader.ts         # Utility bundle, lazy fetch, version handshake
│   │   │   │   └── __tests__/              # 31 Vitest tests
│   │   │   └── animation/
│   │   ├── stores/                # Pinia stores (Composition API)
│   │   │   ├── duel.ts            # 849-line duel state store
│   │   │   ├── deck.ts
│   │   │   ├── cards.ts
│   │   │   ├── auth.ts
│   │   │   ├── banlist.ts
│   │   │   ├── deckHub.ts
│   │   │   ├── probability.ts
│   │   │   ├── testHand.ts
│   │   │   ├── theme.ts
│   │   │   └── counter.ts
│   │   ├── services/              # API client
│   │   ├── composables/
│   │   ├── types/
│   │   ├── utils/
│   │   │   ├── deckConversion.ts  # NEW: toEngineDeck() (uncommitted)
│   │   │   └── __tests__/         # NEW: 4 tests for deckConversion (uncommitted)
│   │   └── router/
│   ├── package.json
│   └── vite.config.ts
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI app, CORS, routers, StaticFiles mount
│   │   ├── core/
│   │   │   └── config.py          # pydantic-settings: DATABASE_URL, JWT, CORS, etc.
│   │   ├── routers/
│   │   │   ├── auth.py
│   │   │   ├── cards.py           # Card sync from YGOProDeck (MODIFIED, uncommitted)
│   │   │   ├── decks.py
│   │   │   ├── banlists.py
│   │   │   ├── scripts.py         # GET /api/scripts/version
│   │   │   └── health.py
│   │   ├── models/                # SQLAlchemy 2.0 ORM
│   │   │   ├── user.py
│   │   │   ├── card.py
│   │   │   ├── deck.py
│   │   │   ├── banlist.py
│   │   │   └── card_price.py
│   │   ├── schemas/               # Pydantic v2 request/response
│   │   ├── services/              # Business logic
│   │   ├── clients/
│   │   │   └── ygoprodeck.py      # httpx client (MODIFIED: trust_env=False, uncommitted)
│   │   ├── db/                    # Async session factory
│   │   └── tasks/                 # Background tasks (APScheduler)
│   ├── alembic/
│   │   └── versions/
│   │       ├── 286e7c9a77fc_initial_schema_users_cards_banlists_.py
│   │       └── 5a602e3ebf85_add_deck_metadata_for_community_hub.py
│   ├── static/
│   │   └── scripts/
│   │       ├── manifest.json      # Script version manifest
│   │       └── official/.gitkeep  # Lua scripts go here (synced by CI or manually)
│   ├── tests/
│   ├── alembic.ini
│   └── pyproject.toml
├── .github/
│   └── workflows/
│       └── sync-scripts.yml       # CI: sync CardScripts from ProjectIgnis
├── docker-compose.yml             # PostgreSQL 16
├── scripts-config.json            # Pinned CardScripts ref: "20250420"
└── PRD.md / RFC.md                # Product/technical design docs
```

---

## Setup Guide (New Machine)

### Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| **Node.js** | >=18 (`.nvmrc` says 18, frontend needs >=20.19 or >=22.12) | Use nvm: `nvm install 22` |
| **pnpm** | >=9 | `npm install -g pnpm` or `corepack enable` |
| **Python** | >=3.12 (developed on 3.14) | `pyenv install 3.14.0a6` or your preferred method |
| **Docker** | Latest | For PostgreSQL |
| **Emscripten (emsdk)** | 5.0.4+ | Only needed if rebuilding WASM from C++ source |
| **CMake** | >=3.16 | Only needed if rebuilding WASM |
| **Git** | Latest | Submodule support needed |

### Step 1: Clone repos

```bash
# Clone the engine repo (includes WASM, protocol, wrapper packages)
git clone --recurse-submodules https://github.com/asolis87/ygoengine.git
cd ygoengine

# The core/ submodule should be populated. If not:
git submodule update --init --recursive

# Clone the app repo INTO the ygoengine directory
# (it's a separate repo, NOT a submodule)
cd ygoengine
git clone https://github.com/asolis87/duelist-pg-app.git
```

> **Important**: `duelist-pg-app` is a separate git repo that lives inside `ygoengine/`. It is NOT a git submodule. They share the workspace because the frontend depends on `@ygoengine/protocol` and `@ygoengine/wasm` via `file:../../packages/*` references.

### Step 2: Install Node.js dependencies

```bash
# From ygoengine root
nvm use 22    # or whatever version you have >= 20.19
pnpm install  # Installs deps for root + packages/protocol + packages/wasm-wrapper

# Also install frontend deps
cd duelist-pg-app/frontend
pnpm install
```

### Step 3: Build TypeScript packages

```bash
# From ygoengine root
pnpm build    # Builds @ygoengine/protocol and @ygoengine/wasm
```

### Step 4: Build WASM (only if you need to recompile from C++ source)

The compiled WASM output (`wasm/dist/ocgcore.js` + `ocgcore.wasm`) is already committed to the repo. You only need this step if you modify the C++ engine or CMakeLists.txt.

```bash
# Install Emscripten SDK (one-time)
git clone https://github.com/emscripten-core/emsdk.git ~/tools/emsdk
cd ~/tools/emsdk
./emsdk install latest
./emsdk activate latest

# Source the environment (every terminal session)
source ~/tools/emsdk/emsdk_env.sh

# Build WASM
cd ygoengine/wasm
mkdir -p build && cd build
emcmake cmake ..
emmake make -j$(nproc)
# Output: wasm/dist/ocgcore.js + ocgcore.wasm
```

**Key gotchas**:
- Emscripten flags MUST use `-sKEY=VALUE` format (no space between `-s` and key)
- `onelua.c` is a Lua unity build — MUST be excluded when compiling individual `.c` files
- Also exclude `lua.c` (standalone interpreter) and `ltests.c` (test harness)
- Lua is compiled as C++ to avoid longjmp/exception UB
- Asyncify is enabled for async ScriptReader callback bridging (adds ~10-15% to binary size)

### Step 5: Database setup

```bash
# Start PostgreSQL via Docker
cd duelist-pg-app
docker compose up -d

# Wait for it to be healthy
docker compose ps  # Should show "healthy"

# Connection details (already configured in defaults):
#   Host: localhost:5432
#   User: duelist
#   Password: duelist
#   Database: duelist_db
```

### Step 6: Python backend setup

```bash
cd duelist-pg-app/backend

# Create virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -e ".[dev]"

# IMPORTANT: On Python 3.14, passlib + bcrypt>=5.0 is incompatible.
# Downgrade bcrypt:
pip install bcrypt==4.0.1

# Create .env file (optional — defaults work for local dev)
cp .env.example .env
# Or just use defaults: DATABASE_URL=postgresql+asyncpg://duelist:duelist@localhost:5432/duelist_db

# Run migrations
alembic upgrade head
```

### Step 7: Download Lua scripts

The Lua card scripts are NOT committed to the repo (they're ~28MB). You need to sync them manually or via CI.

**Option A: Manual download**

```bash
# Clone CardScripts with the pinned tag from scripts-config.json
git clone --depth 1 --branch 20250420 \
  https://github.com/ProjectIgnis/CardScripts.git /tmp/CardScripts

# Copy official card scripts
mkdir -p duelist-pg-app/backend/static/scripts/official
cp -r /tmp/CardScripts/official/. duelist-pg-app/backend/static/scripts/official/

# Copy root utility scripts (24 files like constant.lua, proc_*.lua, etc.)
cp /tmp/CardScripts/*.lua duelist-pg-app/backend/static/scripts/

# Create utility bundle for frontend preloading
cd duelist-pg-app/backend/static/scripts
tar -czf utility-bundle.tar.gz *.lua
cd -

# Update manifest.json
cat > duelist-pg-app/backend/static/scripts/manifest.json << 'EOF'
{
  "version": "20250420",
  "hash": "<sha256 of utility-bundle.tar.gz>",
  "script_count": 13298,
  "source": "ProjectIgnis/CardScripts"
}
EOF
```

**Option B: GitHub Actions CI**
- Push a change to `scripts-config.json` in duelist-pg-app, or trigger the `sync-scripts.yml` workflow manually.
- The workflow does sparse checkout + tar bundling automatically.

> **Note**: `scripts-config.json` pins the CardScripts version to tag `20250420`. To update, change the `cardscripts_ref` value.

### Step 8: Run the app

```bash
# Terminal 1: Backend
cd duelist-pg-app/backend
source .venv/bin/activate
uvicorn app.main:app --reload
# → http://localhost:8000
# → API docs: http://localhost:8000/docs

# Terminal 2: Frontend
cd duelist-pg-app/frontend
pnpm dev
# → http://localhost:5173
```

---

## Current State (as of March 25, 2026)

### Completed Phases

| Phase | Description | Status |
|-------|-------------|--------|
| **Phase 1** | Repo scaffold, WASM compilation, submodule setup | Done. Committed. |
| **Phase 2** | `@ygoengine/protocol` (56 tests) + `@ygoengine/wasm` (78 tests) | Done. 134 tests passing. Committed. |
| **Phase 3** | Duelist-pg-app integration: engine adapters, duel store, data pipelines, 9 game board components (20 new files, 3,486 lines) | Done. Committed. |
| **lua-script-hosting** (SDD change) | Full Lua script pipeline: IndexedDB caching, utility bundle preload, version handshake, FastAPI static files, CI workflow. 31 frontend + 3 backend tests. | Done. Committed (`657db4b`). Pushed. |
| **practice-mode-wiring** (SDD change) | DuelView rewrite (stubs → real engine), PracticeSetupPanel, LoadingOverlay, toEngineDeck(), AppHeader "Practice" link. | Done. **NOT YET COMMITTED.** |

### Uncommitted Changes

#### In `ygoengine` repo:
- `pnpm-lock.yaml` — modified
- `wasm/build/` — untracked (CMake build artifacts, gitignored)

#### In `duelist-pg-app` repo (practice-mode-wiring + bugfixes):

**Modified files:**
- `backend/app/clients/ygoprodeck.py` — Added `trust_env=False` to httpx client (fixes proxy-related `[Errno 61]`)
- `backend/app/routers/cards.py` — Removed unreachable duplicate `except Exception` block in `sync_banlist`
- `frontend/src/components/layout/AppHeader.vue` — Added "Practice" link (Swords icon, auth-gated)
- `frontend/src/views/DuelView.vue` — Rewritten from 240 lines of stubs to 305 lines with real `useDuelStore` + engine init flow

**New files:**
- `frontend/src/components/duel/LoadingOverlay.vue` — Spinner + fade transition component
- `frontend/src/components/duel/PracticeSetupPanel.vue` — 3 states: error, no-deck, deck-loaded
- `frontend/src/utils/deckConversion.ts` — `toEngineDeck()` utility
- `frontend/src/utils/__tests__/` — 4 unit tests for deckConversion (TDD)

### Known Issues

#### 1. Card Sync `[Errno 61]` Connection Refused
- **Where**: `POST /api/cards/sync` (backend → YGOProDeck API)
- **Symptom**: `httpx.ConnectError: [Errno 61] Connection refused`
- **Investigation**: `httpx` default `trust_env=True` picks up proxy environment variables. Applied `trust_env=False` fix but connection still fails. Needs further investigation — may be env-specific networking issue.
- **Workaround**: Card data may already be in the DB from a previous successful sync. If not, investigate local proxy settings or try from a different network.

#### 2. passlib/bcrypt Incompatibility on Python 3.14
- **Issue**: `passlib[bcrypt]` is incompatible with `bcrypt>=5.0` on Python 3.14
- **Workaround**: `pip install bcrypt==4.0.1`
- **Long-term**: Consider replacing passlib with a direct bcrypt or argon2 implementation

#### 3. Pre-existing TypeScript Error in `useDeckListPdf.ts`
- **Issue**: `BlobPart` typing error in the PDF export composable
- **Impact**: Blocks `vue-tsc --build` (type-check step of frontend build)
- **Workaround**: Use `pnpm build-only` instead of `pnpm build` to skip type-check, or fix the typing

#### 4. Setcodes Missing from YGOProDeck API
- **Issue**: The YGOProDeck API does not return `setcodes`, `alias`, or `category` fields
- **Impact**: The duel engine needs setcodes for archetype-related card effects to work correctly
- **Solution**: Import from `.cdb` (SQLite) files distributed with EDOPro. Not yet implemented.
- **Documented in**: `docs/card-data-audit.md`

#### 5. CI Workflow `sync-scripts.yml`
- **Known issue (fixed)**: `git sparse-checkout set` does NOT support glob patterns — only directory paths. The workflow was fixed to use `git ls-tree` + `git show` for root-level `.lua` files.
- **Note**: The workflow has been committed but not yet tested in GitHub Actions CI environment.

### Next Steps (in priority order)

1. **Commit practice-mode-wiring changes** — All files listed above in uncommitted changes
2. **Investigate card sync failure** — May be env-specific, try from different machine/network
3. **Manual duel validation** — Once card sync works and scripts are downloaded, test a real duel end-to-end
4. **Card data gaps** — Import setcodes/alias from `.cdb` files (see `docs/card-data-audit.md`)
5. **Phase 5+: PvP wiring** — WebSocket server, server-side engine, matchmaking

---

## Key Technical Decisions

| Decision | Reasoning |
|----------|-----------|
| **Two repos, not a monorepo** | The engine (`ygoengine`) is a reusable library with its own versioning. The app (`duelist-pg-app`) is a consumer. They share a workspace via `file:` references. |
| **Emscripten Asyncify** | The OCG engine calls a blocking `ScriptReader` callback to load Lua scripts. Asyncify lets us `await` fetch() inside that callback without threads. Adds ~10-15% binary size. |
| **IndexedDB for script caching** | 13,298 Lua scripts (~28MB) can't be bundled. They're fetched lazily and cached in IndexedDB with version-based invalidation. |
| **Utility bundle (tar.gz)** | The 24 root utility scripts (constant.lua, proc_*.lua, etc.) are needed for EVERY duel. Bundled as a single tar.gz for one HTTP request instead of 24. |
| **WASM in browser for practice** | Avoids server costs for single-player. Full engine runs client-side with no rule compromise. |
| **Server-authoritative for PvP** | Anti-cheat requirement. Client sends responses only; server runs the engine. |
| **Lua as C++** | Compiling Lua sources with `LANGUAGE CXX` avoids longjmp/exception undefined behavior in Emscripten. |
| **pnpm workspace** | Packages `@ygoengine/protocol` and `@ygoengine/wasm` are workspace packages linked via `workspace:*`. The frontend uses `file:../../packages/*` references. |
| **bigint for race/flags** | OCG card data uses uint64 for `race` and `flags`. JavaScript `number` silently truncates — must use `BigInt`. Note: `BigInt` can't be stored in IndexedDB directly, serialize as string. |

---

## Environment Variables

All environment variables are configured in `duelist-pg-app/backend/app/core/config.py` via `pydantic-settings`. They can be set in `backend/.env` or as system env vars.

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql+asyncpg://duelist:duelist@localhost:5432/duelist_db` | PostgreSQL connection string |
| `JWT_SECRET_KEY` | `dev-secret-key-change-in-production` | JWT access token signing key |
| `JWT_REFRESH_SECRET_KEY` | `dev-refresh-secret-change-in-production` | JWT refresh token signing key |
| `JWT_ALGORITHM` | `HS256` | JWT algorithm |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | `15` | Access token TTL |
| `JWT_REFRESH_TOKEN_EXPIRE_DAYS` | `7` | Refresh token TTL |
| `YGOPRODECK_BASE_URL` | `https://db.ygoprodeck.com/api/v7` | YGOProDeck API base URL |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated CORS origins |
| `ENVIRONMENT` | `development` | Environment name |
| `DEBUG` | `True` | Debug mode flag |

---

## Test Commands

### ygoengine (engine packages)

```bash
# Run all tests (protocol + wasm-wrapper)
pnpm test              # 134 tests across 2 packages

# Run specific package tests
pnpm --filter @ygoengine/protocol test    # 56 tests
pnpm --filter @ygoengine/wasm test        # 78 tests

# Watch mode
pnpm --filter @ygoengine/protocol test:watch
```

### duelist-pg-app frontend

```bash
cd duelist-pg-app/frontend

pnpm test              # Vitest run (31 engine tests + any others)
pnpm test:watch        # Vitest watch mode
pnpm lint              # oxlint then eslint
pnpm format            # Prettier
pnpm type-check        # vue-tsc --build (currently has BlobPart error)
pnpm build             # Type-check + Vite build (blocked by TS error)
pnpm build-only        # Vite build without type-check (works)
```

### duelist-pg-app backend

```bash
cd duelist-pg-app/backend
source .venv/bin/activate

pytest                         # Run all tests
pytest tests/test_health.py    # Single file
pytest -s                      # With stdout output
ruff check .                   # Lint
ruff check . --fix             # Lint + autofix
ruff format .                  # Format
```

---

## Engram Memory

This project uses **Engram** (persistent AI memory) to store architectural decisions, session summaries, SDD artifacts, and discoveries across sessions. If you're using OpenCode with engram configured:

### How to access project memory

```
# Get recent context
mem_context(project: "ygoengine")

# Search for specific topics
mem_search(query: "your search terms", project: "ygoengine")

# Get full content of an observation
mem_get_observation(id: <number>)
```

### Key Observations by ID

| ID | Type | Title |
|----|------|-------|
| 15 | architecture | SDD proposal for ygocore-wasm-engine |
| 17 | session_summary | SDD proposal session |
| 25 | session_summary | Task breakdown session |
| 28 | session_summary | Tasks update for two-repo architecture |
| 35 | session_summary | Protocol + WASM package implementation |
| 36 | architecture | Phase 2 TypeScript packages complete (134 tests) |
| 57 | discovery | YGOCore WASM compilation SUCCESS |
| 59 | session_summary | Full Phase 1-3 implementation |
| 120 | session_summary | lua-script-hosting verification |
| 133 | session_summary | lua-script-hosting full SDD pipeline |
| 147 | session_summary | practice-mode-wiring + lua-script-hosting final session |

---

## SDD Artifacts in Engram

Two SDD (Spec-Driven Development) changes were tracked:

### Change: `ygocore-wasm-engine`

| Artifact | Topic Key |
|----------|-----------|
| Proposal | `sdd/ygocore-wasm-engine/proposal` |
| Spec | `sdd/ygocore-wasm-engine/spec` |
| Design | `sdd/ygocore-wasm-engine/design` |
| Tasks | `sdd/ygocore-wasm-engine/tasks` |

### Change: `lua-script-hosting`

| Artifact | Topic Key |
|----------|-----------|
| Exploration | `sdd/lua-script-hosting/explore` |
| Proposal | `sdd/lua-script-hosting/proposal` |
| Spec | `sdd/lua-script-hosting/spec` |
| Design | `sdd/lua-script-hosting/design` |
| Tasks | `sdd/lua-script-hosting/tasks` |
| Verify Report | `sdd/lua-script-hosting/verify-report` |

### Change: `practice-mode-wiring`

| Artifact | Topic Key |
|----------|-----------|
| Proposal | `sdd/practice-mode-wiring/proposal` |
| Spec | `sdd/practice-mode-wiring/spec` |
| Design | `sdd/practice-mode-wiring/design` |
| Tasks | `sdd/practice-mode-wiring/tasks` |

To retrieve any artifact:
```
mem_search(query: "sdd/lua-script-hosting/spec", project: "ygoengine")
# Then: mem_get_observation(id: <returned_id>)
```

---

## Useful Commands

### Development

```bash
# Start everything for local dev
cd duelist-pg-app && docker compose up -d       # PostgreSQL
cd backend && source .venv/bin/activate && uvicorn app.main:app --reload  # API
cd frontend && pnpm dev                          # Frontend

# Rebuild engine packages after changes
cd ygoengine && pnpm build

# Run all tests everywhere
cd ygoengine && pnpm test                        # 134 engine tests
cd duelist-pg-app/frontend && pnpm test          # Frontend tests
cd duelist-pg-app/backend && pytest              # Backend tests
```

### Database

```bash
# Start/stop PostgreSQL
cd duelist-pg-app && docker compose up -d
cd duelist-pg-app && docker compose down

# Run migrations
cd duelist-pg-app/backend && alembic upgrade head

# Create new migration
cd duelist-pg-app/backend && alembic revision --autogenerate -m "description"

# Reset database (nuclear option)
cd duelist-pg-app && docker compose down -v      # Destroys volume!
docker compose up -d
cd backend && alembic upgrade head
```

### WASM Build

```bash
# Source Emscripten (every terminal session)
source ~/tools/emsdk/emsdk_env.sh    # Adjust path to your emsdk install

# Full rebuild
cd ygoengine/wasm
rm -rf build && mkdir build && cd build
emcmake cmake ..
emmake make -j$(nproc)
# Output lands in wasm/dist/
```

### Git

```bash
# ygoengine repo
cd ygoengine
git status                    # Engine repo status
git log --oneline -10         # Recent engine commits

# duelist-pg-app repo (SEPARATE git!)
cd duelist-pg-app
git status                    # App repo status
git log --oneline -10         # Recent app commits

# Update ygopro-core submodule
cd ygoengine
git submodule update --remote core
```

### Sync Card Scripts Manually

```bash
# Quick one-liner to download and install scripts
git clone --depth 1 --branch 20250420 \
  https://github.com/ProjectIgnis/CardScripts.git /tmp/CardScripts && \
  mkdir -p duelist-pg-app/backend/static/scripts/official && \
  cp -r /tmp/CardScripts/official/. duelist-pg-app/backend/static/scripts/official/ && \
  cp /tmp/CardScripts/*.lua duelist-pg-app/backend/static/scripts/ && \
  rm -rf /tmp/CardScripts && \
  echo "Done: $(find duelist-pg-app/backend/static/scripts/official -name '*.lua' | wc -l) scripts"
```

---

## Code Style Quick Reference

| Aspect | Frontend | Backend |
|--------|----------|---------|
| Language | TypeScript 5.9 | Python 3.12+ |
| Line length | 100 chars | 100 chars |
| Indent | 2 spaces | 4 spaces |
| Quotes | Single | Double |
| Semicolons | No | N/A |
| Imports | `@/` alias, type imports with `type` keyword | Absolute from `app.*` |
| Components | `<script setup lang="ts">` | N/A |
| State | Pinia (Composition API) | N/A |
| Lint | oxlint → eslint | ruff |
| Format | prettier | ruff format |
| Commits | Conventional Commits (`feat:`, `fix:`, `refactor:`, etc.) | Same |
