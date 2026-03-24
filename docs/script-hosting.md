# Lua Script Hosting Strategy

## Problem
YGOCore requires Lua card scripts (~12,000+ files, ~30MB uncompressed).
The `OCG_ScriptReader` callback is called whenever the engine needs a
card's script during a duel.

## Options

### Option A: Bundle all scripts in WASM .data file
- **Pro**: Zero network requests during duel
- **Con**: ~30MB initial download, even though only ~50 scripts needed per duel
- **Verdict**: ❌ Too large for web

### Option B: Lazy-load from CDN with IndexedDB cache
- **Pro**: Only fetch scripts needed for current duel (~50 per game)
- **Pro**: IndexedDB cache means subsequent duels load instantly
- **Con**: Emscripten Asyncify overhead (~10-15% binary size)
- **Con**: First duel with new cards has small fetch delay
- **Verdict**: ✅ Recommended

### Option C: Pre-load script pack per deck
- **Pro**: Single request per deck (fetch all scripts for deck cards)
- **Con**: Still needs Asyncify for on-demand loading (opponent's cards)
- **Verdict**: 🟡 Possible optimization on top of Option B

## Recommended Architecture (Option B)

```
Browser
  └── ScriptLoader
       ├── Check IndexedDB cache → hit? return content
       └── Miss? fetch from CDN → store in IndexedDB → return content
           ↕
       CDN/Static: /scripts/cXXXXXXXX.lua
```

## Script Source
- **Source**: ProjectIgnis/CardScripts repository (AGPL-3.0)
- **Hosting**: Static files on CDN or same-origin `/static/scripts/`
- **Updates**: Periodic sync from upstream, versioned by commit hash

## Status
🟡 STRATEGY DECIDED — implementation deferred to Phase 4 task P4-T2
