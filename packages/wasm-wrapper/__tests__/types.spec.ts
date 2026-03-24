/**
 * types.spec.ts
 *
 * Verifies that all exported constants and enum values match the values
 * defined in ocgapi_constants.h and ocgapi_types.h.
 */
import { describe, it, expect } from 'vitest'
import {
  // Enums
  OcgDuelStatus,
  OcgDuelCreationStatus,
  OcgLogType,

  // Location constants
  LOCATION_DECK,
  LOCATION_HAND,
  LOCATION_MZONE,
  LOCATION_SZONE,
  LOCATION_GRAVE,
  LOCATION_REMOVED,
  LOCATION_EXTRA,
  LOCATION_OVERLAY,
  LOCATION_ONFIELD,

  // Position constants
  POS_FACEUP_ATTACK,
  POS_FACEDOWN_ATTACK,
  POS_FACEUP_DEFENSE,
  POS_FACEDOWN_DEFENSE,
  POS_FACEUP,
  POS_FACEDOWN,
  POS_ATTACK,
  POS_DEFENSE,

  // Type flags (a representative sample)
  TYPE_MONSTER,
  TYPE_SPELL,
  TYPE_TRAP,
  TYPE_EFFECT,
  TYPE_FUSION,
  TYPE_SYNCHRO,
  TYPE_XYZ,
  TYPE_PENDULUM,
  TYPE_LINK,

  // Attribute constants
  ATTRIBUTE_EARTH,
  ATTRIBUTE_WATER,
  ATTRIBUTE_FIRE,
  ATTRIBUTE_WIND,
  ATTRIBUTE_LIGHT,
  ATTRIBUTE_DARK,
  ATTRIBUTE_DIVINE,
  ATTRIBUTE_ALL,

  // Race constants (bigint)
  RACE_WARRIOR,
  RACE_DRAGON,
  RACE_YOKAI,
  RACE_ALL,

  // Link marker constants
  LINK_MARKER_BOTTOM_LEFT,
  LINK_MARKER_BOTTOM,
  LINK_MARKER_BOTTOM_RIGHT,
  LINK_MARKER_LEFT,
  LINK_MARKER_RIGHT,
  LINK_MARKER_TOP_LEFT,
  LINK_MARKER_TOP,
  LINK_MARKER_TOP_RIGHT,

  // Duel mode flags
  DUEL_TEST_MODE,
  DUEL_1ST_TURN_DRAW,
  DUEL_EMZONE,
  DUEL_MODE_MR5,
  DUEL_MODE_GOAT,

  // Phase constants
  PHASE_DRAW,
  PHASE_MAIN1,
  PHASE_END,

  // Message constants
  MSG_START,
  MSG_WIN,
  MSG_MOVE,
  MSG_DRAW,
  MSG_DAMAGE,

  // Query constants
  QUERY_CODE,
  QUERY_END,

  // Player constants
  PLAYER_NONE,
  PLAYER_ALL,
} from '../src/types.js'

// ---------------------------------------------------------------------------
// OcgDuelStatus
// ---------------------------------------------------------------------------
describe('OcgDuelStatus', () => {
  it('has correct ordinal values matching C enum OCG_DuelStatus', () => {
    // C: OCG_DUEL_STATUS_END=0, AWAITING=1, CONTINUE=2
    expect(OcgDuelStatus.END).toBe(0)
    expect(OcgDuelStatus.AWAITING).toBe(1)
    expect(OcgDuelStatus.CONTINUE).toBe(2)
  })
})

// ---------------------------------------------------------------------------
// OcgDuelCreationStatus
// ---------------------------------------------------------------------------
describe('OcgDuelCreationStatus', () => {
  it('has correct ordinal values matching C enum OCG_DuelCreationStatus', () => {
    expect(OcgDuelCreationStatus.SUCCESS).toBe(0)
    expect(OcgDuelCreationStatus.NO_OUTPUT).toBe(1)
    expect(OcgDuelCreationStatus.NOT_CREATED).toBe(2)
    expect(OcgDuelCreationStatus.NULL_DATA_READER).toBe(3)
    expect(OcgDuelCreationStatus.NULL_SCRIPT_READER).toBe(4)
    expect(OcgDuelCreationStatus.INCOMPATIBLE_LUA_API).toBe(5)
    expect(OcgDuelCreationStatus.NULL_RNG_SEED).toBe(6)
  })
})

// ---------------------------------------------------------------------------
// OcgLogType
// ---------------------------------------------------------------------------
describe('OcgLogType', () => {
  it('has correct ordinal values matching C enum OCG_LogTypes', () => {
    expect(OcgLogType.ERROR).toBe(0)
    expect(OcgLogType.FROM_SCRIPT).toBe(1)
    expect(OcgLogType.FOR_DEBUG).toBe(2)
    expect(OcgLogType.UNDEFINED).toBe(3)
  })
})

// ---------------------------------------------------------------------------
// Location constants
// ---------------------------------------------------------------------------
describe('Location constants', () => {
  it('matches ocgapi_constants.h values', () => {
    expect(LOCATION_DECK).toBe(0x01)
    expect(LOCATION_HAND).toBe(0x02)
    expect(LOCATION_MZONE).toBe(0x04)
    expect(LOCATION_SZONE).toBe(0x08)
    expect(LOCATION_GRAVE).toBe(0x10)
    expect(LOCATION_REMOVED).toBe(0x20)
    expect(LOCATION_EXTRA).toBe(0x40)
    expect(LOCATION_OVERLAY).toBe(0x80)
  })

  it('LOCATION_ONFIELD is MZONE | SZONE', () => {
    expect(LOCATION_ONFIELD).toBe(LOCATION_MZONE | LOCATION_SZONE)
    expect(LOCATION_ONFIELD).toBe(0x0c)
  })
})

// ---------------------------------------------------------------------------
// Position constants
// ---------------------------------------------------------------------------
describe('Position constants', () => {
  it('matches ocgapi_constants.h values', () => {
    expect(POS_FACEUP_ATTACK).toBe(0x1)
    expect(POS_FACEDOWN_ATTACK).toBe(0x2)
    expect(POS_FACEUP_DEFENSE).toBe(0x4)
    expect(POS_FACEDOWN_DEFENSE).toBe(0x8)
  })

  it('composite positions are correct bitwise combinations', () => {
    expect(POS_FACEUP).toBe(POS_FACEUP_ATTACK | POS_FACEUP_DEFENSE)      // 0x5
    expect(POS_FACEDOWN).toBe(POS_FACEDOWN_ATTACK | POS_FACEDOWN_DEFENSE) // 0xa
    expect(POS_ATTACK).toBe(POS_FACEUP_ATTACK | POS_FACEDOWN_ATTACK)      // 0x3
    expect(POS_DEFENSE).toBe(POS_FACEUP_DEFENSE | POS_FACEDOWN_DEFENSE)   // 0xc
  })
})

// ---------------------------------------------------------------------------
// Type flags
// ---------------------------------------------------------------------------
describe('Card type flags', () => {
  it('matches expected values from ocgapi_constants.h', () => {
    expect(TYPE_MONSTER).toBe(0x1)
    expect(TYPE_SPELL).toBe(0x2)
    expect(TYPE_TRAP).toBe(0x4)
    expect(TYPE_EFFECT).toBe(0x20)
    expect(TYPE_FUSION).toBe(0x40)
    expect(TYPE_SYNCHRO).toBe(0x2000)
    expect(TYPE_XYZ).toBe(0x800000)
    expect(TYPE_PENDULUM).toBe(0x1000000)
    expect(TYPE_LINK).toBe(0x4000000)
  })
})

// ---------------------------------------------------------------------------
// Attribute constants
// ---------------------------------------------------------------------------
describe('Attribute constants', () => {
  it('matches expected values', () => {
    expect(ATTRIBUTE_EARTH).toBe(0x01)
    expect(ATTRIBUTE_WATER).toBe(0x02)
    expect(ATTRIBUTE_FIRE).toBe(0x04)
    expect(ATTRIBUTE_WIND).toBe(0x08)
    expect(ATTRIBUTE_LIGHT).toBe(0x10)
    expect(ATTRIBUTE_DARK).toBe(0x20)
    expect(ATTRIBUTE_DIVINE).toBe(0x40)
  })

  it('ATTRIBUTE_ALL is the combination of all attributes', () => {
    const expected =
      ATTRIBUTE_DARK | ATTRIBUTE_DIVINE | ATTRIBUTE_EARTH |
      ATTRIBUTE_FIRE | ATTRIBUTE_LIGHT | ATTRIBUTE_WATER | ATTRIBUTE_WIND
    expect(ATTRIBUTE_ALL).toBe(expected)
    expect(ATTRIBUTE_ALL).toBe(0x7f)
  })
})

// ---------------------------------------------------------------------------
// Race constants (bigint)
// ---------------------------------------------------------------------------
describe('Race constants', () => {
  it('RACE_WARRIOR is 1n (bigint)', () => {
    expect(RACE_WARRIOR).toBe(1n)
    expect(typeof RACE_WARRIOR).toBe('bigint')
  })

  it('RACE_DRAGON is 0x2000n', () => {
    expect(RACE_DRAGON).toBe(0x2000n)
  })

  it('RACE_YOKAI matches the 64-bit constant', () => {
    expect(RACE_YOKAI).toBe(0x4000000000000000n)
  })

  it('RACE_ALL covers all races including YOKAI', () => {
    // RACE_ALL = (((RACE_MAX) << 1) - 1) | RACE_YOKAI
    // RACE_MAX = RACE_GALAXY = 0x80000000n
    // (0x80000000n << 1) - 1 = 0xffffffffn
    const expectedWithoutYokai = 0xffffffffn
    expect(RACE_ALL).toBe(expectedWithoutYokai | RACE_YOKAI)
    // RACE_YOKAI bit should be set
    expect(RACE_ALL & RACE_YOKAI).toBe(RACE_YOKAI)
    // All 32-bit races should be set
    expect(RACE_ALL & 0xffffffffn).toBe(0xffffffffn)
  })
})

// ---------------------------------------------------------------------------
// Link marker constants
// ---------------------------------------------------------------------------
describe('Link marker constants', () => {
  it('matches octal values from ocgapi_constants.h', () => {
    // The C header defines these as octal literals (0001, 0002, etc.)
    expect(LINK_MARKER_BOTTOM_LEFT).toBe(0o0001)   // 1
    expect(LINK_MARKER_BOTTOM).toBe(0o0002)          // 2
    expect(LINK_MARKER_BOTTOM_RIGHT).toBe(0o0004)    // 4
    expect(LINK_MARKER_LEFT).toBe(0o0010)            // 8
    expect(LINK_MARKER_RIGHT).toBe(0o0040)           // 32
    expect(LINK_MARKER_TOP_LEFT).toBe(0o0100)        // 64
    expect(LINK_MARKER_TOP).toBe(0o0200)             // 128
    expect(LINK_MARKER_TOP_RIGHT).toBe(0o0400)       // 256
  })

  it('decimal values are correct', () => {
    expect(LINK_MARKER_BOTTOM_LEFT).toBe(1)
    expect(LINK_MARKER_BOTTOM).toBe(2)
    expect(LINK_MARKER_BOTTOM_RIGHT).toBe(4)
    expect(LINK_MARKER_LEFT).toBe(8)
    expect(LINK_MARKER_RIGHT).toBe(32)
    expect(LINK_MARKER_TOP_LEFT).toBe(64)
    expect(LINK_MARKER_TOP).toBe(128)
    expect(LINK_MARKER_TOP_RIGHT).toBe(256)
  })
})

// ---------------------------------------------------------------------------
// Duel mode flags
// ---------------------------------------------------------------------------
describe('Duel mode flags', () => {
  it('DUEL_TEST_MODE is 0x01n (bigint)', () => {
    expect(DUEL_TEST_MODE).toBe(0x01n)
    expect(typeof DUEL_TEST_MODE).toBe('bigint')
  })

  it('DUEL_1ST_TURN_DRAW is 0x200n', () => {
    expect(DUEL_1ST_TURN_DRAW).toBe(0x200n)
  })

  it('DUEL_EMZONE is 0x2000n', () => {
    expect(DUEL_EMZONE).toBe(0x2000n)
  })

  it('DUEL_MODE_MR5 includes PZONE, EMZONE, FSX_MMZONE', () => {
    expect(DUEL_MODE_MR5 & 0x800n).toBe(0x800n)    // DUEL_PZONE
    expect(DUEL_MODE_MR5 & 0x2000n).toBe(0x2000n)  // DUEL_EMZONE
    expect(DUEL_MODE_MR5 & 0x4000n).toBe(0x4000n)  // DUEL_FSX_MMZONE
  })

  it('DUEL_MODE_GOAT includes DUEL_MODE_MR1', () => {
    // GOAT is a superset of MR1
    const mr1Mask = 0x100n | 0x200n | 0x400n | 0x40000n | 0x10000n | 0x80000n
    expect(DUEL_MODE_GOAT & mr1Mask).toBe(mr1Mask)
  })
})

// ---------------------------------------------------------------------------
// Phase constants
// ---------------------------------------------------------------------------
describe('Phase constants', () => {
  it('matches ocgapi_constants.h values', () => {
    expect(PHASE_DRAW).toBe(0x01)
    expect(PHASE_MAIN1).toBe(0x04)
    expect(PHASE_END).toBe(0x200)
  })
})

// ---------------------------------------------------------------------------
// Message constants
// ---------------------------------------------------------------------------
describe('Message constants', () => {
  it('matches values from ocgapi_constants.h', () => {
    expect(MSG_START).toBe(4)
    expect(MSG_WIN).toBe(5)
    expect(MSG_MOVE).toBe(50)
    expect(MSG_DRAW).toBe(90)
    expect(MSG_DAMAGE).toBe(91)
  })
})

// ---------------------------------------------------------------------------
// Query constants
// ---------------------------------------------------------------------------
describe('Query constants', () => {
  it('QUERY_CODE is 0x1', () => {
    expect(QUERY_CODE).toBe(0x1)
  })
  it('QUERY_END is 0x80000000', () => {
    expect(QUERY_END).toBe(0x80000000)
  })
})

// ---------------------------------------------------------------------------
// Player constants
// ---------------------------------------------------------------------------
describe('Player constants', () => {
  it('PLAYER_NONE is 2 and PLAYER_ALL is 3', () => {
    expect(PLAYER_NONE).toBe(2)
    expect(PLAYER_ALL).toBe(3)
  })
})
