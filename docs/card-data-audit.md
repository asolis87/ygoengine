# Card Data Audit

## Purpose
Document which fields the YGOCore `OCG_DataReader` callback requires
and whether our existing PostgreSQL `cards` table in `duelist-pg-app`
provides them.

## OCG_CardData Fields Required

| Field | Type | Description | In cards table? | Source |
|-------|------|-------------|-----------------|--------|
| code | uint32 | Card passcode | ✅ `id` column | Direct |
| alias | uint32 | Alternate code | ❓ Unknown | Needs audit |
| type | uint32 | Card type bitmask | ❓ Partial | `card_metadata` JSONB |
| level | uint32 | Level/Rank/Link rating | ❓ Partial | `card_metadata` JSONB |
| attribute | uint32 | Attribute bitmask | ❓ Partial | Stored as string |
| race | uint32 | Monster type bitmask | ❓ Partial | Stored as string |
| attack | int32 | ATK value | ❓ Partial | `card_metadata` JSONB |
| defense | int32 | DEF value | ❓ Partial | `card_metadata` JSONB |
| lscale | uint32 | Pendulum scale L | ❓ Unknown | Needs audit |
| rscale | uint32 | Pendulum scale R | ❓ Unknown | Needs audit |
| link_marker | uint32 | Link arrow bitmask | ❓ Unknown | Needs audit |
| setcodes | uint16[] | Archetype setcodes | ❌ Missing | Not in YGOProDeck API |
| category | uint32 | Effect category bitmask | ❌ Missing | Not in YGOProDeck API |

## Key Findings

### Missing Critical Fields
- `setcodes` — required for archetype-specific card effects
- `category` — required for effect category checks

### Options
1. **Import from .cdb files** — EDOPro distributes SQLite databases with all engine fields
2. **Extend YGOProDeck sync** — check if API provides these fields
3. **Maintain separate engine DB** — dedicated card data for the engine

## Status
🔴 AUDIT IN PROGRESS — needs investigation before Phase 4 implementation

## TODO
- [ ] Download EDOPro .cdb and compare schema with our cards table
- [ ] Check YGOProDeck API v7 for setcode/category fields
- [ ] Decide: extend existing table or separate engine card DB
