/**
 * Types matching the YGOCore C API structs from ocgapi_types.h and
 * constants from ocgapi_constants.h.
 *
 * Field names and types map 1-to-1 with the C definitions.
 */

// ---------------------------------------------------------------------------
// Enums matching C enums in ocgapi_types.h
// ---------------------------------------------------------------------------

/**
 * Return values from OCG_DuelProcess — matches OCG_DuelStatus enum.
 */
export enum OcgDuelStatus {
  END = 0,      // OCG_DUEL_STATUS_END
  AWAITING = 1, // OCG_DUEL_STATUS_AWAITING
  CONTINUE = 2, // OCG_DUEL_STATUS_CONTINUE
}

/**
 * Return values from OCG_CreateDuel — matches OCG_DuelCreationStatus enum.
 */
export enum OcgDuelCreationStatus {
  SUCCESS = 0,                    // OCG_DUEL_CREATION_SUCCESS
  NO_OUTPUT = 1,                  // OCG_DUEL_CREATION_NO_OUTPUT
  NOT_CREATED = 2,                // OCG_DUEL_CREATION_NOT_CREATED
  NULL_DATA_READER = 3,           // OCG_DUEL_CREATION_NULL_DATA_READER
  NULL_SCRIPT_READER = 4,         // OCG_DUEL_CREATION_NULL_SCRIPT_READER
  INCOMPATIBLE_LUA_API = 5,       // OCG_DUEL_CREATION_INCOMPATIBLE_LUA_API
  NULL_RNG_SEED = 6,              // OCG_DUEL_CREATION_NULL_RNG_SEED
}

/**
 * Log message types — matches OCG_LogTypes enum.
 */
export enum OcgLogType {
  ERROR = 0,       // OCG_LOG_TYPE_ERROR
  FROM_SCRIPT = 1, // OCG_LOG_TYPE_FROM_SCRIPT
  FOR_DEBUG = 2,   // OCG_LOG_TYPE_FOR_DEBUG
  UNDEFINED = 3,   // OCG_LOG_TYPE_UNDEFINED
}

// ---------------------------------------------------------------------------
// Structs matching C structs in ocgapi_types.h
// ---------------------------------------------------------------------------

/**
 * Card data returned via the DataReader callback.
 * Matches OCG_CardData struct EXACTLY (field names mirror C struct fields).
 *
 * Note: `race` is uint64_t in C — represented as bigint here.
 */
export interface OcgCardData {
  code: number        // uint32_t
  alias: number       // uint32_t
  setcodes: number[]  // uint16_t* (null-terminated array of set codes)
  type: number        // uint32_t — card type bitmask (TYPE_MONSTER | TYPE_EFFECT, etc.)
  level: number       // uint32_t — also used for rank/link-rating
  attribute: number   // uint32_t — ATTRIBUTE_* bitmask
  race: bigint        // uint64_t — monster race bitmask (RACE_WARRIOR, etc.)
  attack: number      // int32_t
  defense: number     // int32_t
  lscale: number      // uint32_t — pendulum left scale
  rscale: number      // uint32_t — pendulum right scale
  link_marker: number // uint32_t — LINK_MARKER_* bitmask
}

/**
 * Per-player duel configuration — matches OCG_Player struct.
 */
export interface OcgPlayer {
  startingLP: number        // uint32_t
  startingDrawCount: number // uint32_t
  drawCountPerTurn: number  // uint32_t
}

/**
 * Full duel creation options — matches OCG_DuelOptions struct.
 *
 * Callbacks (cardReader, scriptReader, logHandler, cardReaderDone) and their
 * payload pointers are managed internally by OcgCore and should not be set here;
 * pass them as separate arguments to OcgCore.createDuel().
 *
 * Note: seed is 4x uint64_t = represented as a 4-element bigint tuple.
 * Note: flags is uint64_t — use bigint for values > 2^32.
 */
export interface OcgDuelOptions {
  seed: [bigint, bigint, bigint, bigint] // uint64_t[4]
  flags: bigint                          // uint64_t — DUEL_* flag bitmask
  team1: OcgPlayer
  team2: OcgPlayer
  enableUnsafeLibraries?: boolean        // uint8_t, default false
}

/**
 * New card info for OCG_DuelNewCard — matches OCG_NewCardInfo struct.
 * Field names mirror the C struct fields exactly.
 */
export interface OcgNewCardInfo {
  team: number  // uint8_t — 0 or 1
  duelist: number // uint8_t — index of original owner
  code: number  // uint32_t — card passcode
  con: number   // uint8_t — controller (0 or 1)
  loc: number   // uint32_t — LOCATION_* constant
  seq: number   // uint32_t — card sequence in location
  pos: number   // uint32_t — POS_* constant
}

/**
 * Query info for OCG_DuelQuery / OCG_DuelQueryLocation — matches OCG_QueryInfo struct.
 */
export interface OcgQueryInfo {
  flags: number       // uint32_t — QUERY_* bitmask
  con: number         // uint8_t — controller
  loc: number         // uint32_t — LOCATION_*
  seq: number         // uint32_t
  overlay_seq: number // uint32_t
}

// ---------------------------------------------------------------------------
// Callback types matching C function pointer typedefs
// ---------------------------------------------------------------------------

/**
 * Called by the engine when it needs card stats for a passcode.
 * Must fill the data object; return value is ignored.
 * Matches: typedef void (*OCG_DataReader)(void* payload, uint32_t code, OCG_CardData* data)
 */
export type DataReaderCallback = (code: number, data: OcgCardData) => void

/**
 * Called when the engine is done with a card data pointer.
 * Matches: typedef void (*OCG_DataReaderDone)(void* payload, OCG_CardData* data)
 */
export type DataReaderDoneCallback = () => void

/**
 * Called by the engine when it needs to load a Lua script by name.
 * Return true (1) if the script was loaded successfully via OCG_LoadScript,
 * false (0) if not found.
 * Matches: typedef int (*OCG_ScriptReader)(void* payload, OCG_Duel duel, const char* name)
 */
export type ScriptReaderCallback = (duelPtr: number, name: string) => boolean

/**
 * Called for engine log messages.
 * Matches: typedef void (*OCG_LogHandler)(void* payload, const char* string, int type)
 */
export type LogHandlerCallback = (message: string, type: OcgLogType) => void

// ---------------------------------------------------------------------------
// Location constants (LOCATION_* from ocgapi_constants.h)
// ---------------------------------------------------------------------------

export const LOCATION_DECK = 0x01
export const LOCATION_HAND = 0x02
export const LOCATION_MZONE = 0x04
export const LOCATION_SZONE = 0x08
export const LOCATION_GRAVE = 0x10
export const LOCATION_REMOVED = 0x20
export const LOCATION_EXTRA = 0x40
export const LOCATION_OVERLAY = 0x80
export const LOCATION_ONFIELD = LOCATION_MZONE | LOCATION_SZONE

// ---------------------------------------------------------------------------
// Position constants (POS_* from ocgapi_constants.h)
// ---------------------------------------------------------------------------

export const POS_FACEUP_ATTACK = 0x1
export const POS_FACEDOWN_ATTACK = 0x2
export const POS_FACEUP_DEFENSE = 0x4
export const POS_FACEDOWN_DEFENSE = 0x8
export const POS_FACEUP = POS_FACEUP_ATTACK | POS_FACEUP_DEFENSE
export const POS_FACEDOWN = POS_FACEDOWN_ATTACK | POS_FACEDOWN_DEFENSE
export const POS_ATTACK = POS_FACEUP_ATTACK | POS_FACEDOWN_ATTACK
export const POS_DEFENSE = POS_FACEUP_DEFENSE | POS_FACEDOWN_DEFENSE

// ---------------------------------------------------------------------------
// Card type flags (TYPE_* from ocgapi_constants.h)
// ---------------------------------------------------------------------------

export const TYPE_MONSTER = 0x1
export const TYPE_SPELL = 0x2
export const TYPE_TRAP = 0x4
export const TYPE_NORMAL = 0x10
export const TYPE_EFFECT = 0x20
export const TYPE_FUSION = 0x40
export const TYPE_RITUAL = 0x80
export const TYPE_TRAPMONSTER = 0x100
export const TYPE_SPIRIT = 0x200
export const TYPE_UNION = 0x400
export const TYPE_GEMINI = 0x800
export const TYPE_TUNER = 0x1000
export const TYPE_SYNCHRO = 0x2000
export const TYPE_TOKEN = 0x4000
export const TYPE_MAXIMUM = 0x8000
export const TYPE_QUICKPLAY = 0x10000
export const TYPE_CONTINUOUS = 0x20000
export const TYPE_EQUIP = 0x40000
export const TYPE_FIELD = 0x80000
export const TYPE_COUNTER = 0x100000
export const TYPE_FLIP = 0x200000
export const TYPE_TOON = 0x400000
export const TYPE_XYZ = 0x800000
export const TYPE_PENDULUM = 0x1000000
export const TYPE_SPSUMMON = 0x2000000
export const TYPE_LINK = 0x4000000

// ---------------------------------------------------------------------------
// Attribute constants (ATTRIBUTE_* from ocgapi_constants.h)
// ---------------------------------------------------------------------------

export const ATTRIBUTE_EARTH = 0x01
export const ATTRIBUTE_WATER = 0x02
export const ATTRIBUTE_FIRE = 0x04
export const ATTRIBUTE_WIND = 0x08
export const ATTRIBUTE_LIGHT = 0x10
export const ATTRIBUTE_DARK = 0x20
export const ATTRIBUTE_DIVINE = 0x40
export const ATTRIBUTE_ALL =
  ATTRIBUTE_DARK |
  ATTRIBUTE_DIVINE |
  ATTRIBUTE_EARTH |
  ATTRIBUTE_FIRE |
  ATTRIBUTE_LIGHT |
  ATTRIBUTE_WATER |
  ATTRIBUTE_WIND

// ---------------------------------------------------------------------------
// Race constants (RACE_* from ocgapi_constants.h) — bigint because uint64_t
// ---------------------------------------------------------------------------

export const RACE_WARRIOR = 0x1n
export const RACE_SPELLCASTER = 0x2n
export const RACE_FAIRY = 0x4n
export const RACE_FIEND = 0x8n
export const RACE_ZOMBIE = 0x10n
export const RACE_MACHINE = 0x20n
export const RACE_AQUA = 0x40n
export const RACE_PYRO = 0x80n
export const RACE_ROCK = 0x100n
export const RACE_WINGEDBEAST = 0x200n
export const RACE_PLANT = 0x400n
export const RACE_INSECT = 0x800n
export const RACE_THUNDER = 0x1000n
export const RACE_DRAGON = 0x2000n
export const RACE_BEAST = 0x4000n
export const RACE_BEASTWARRIOR = 0x8000n
export const RACE_DINOSAUR = 0x10000n
export const RACE_FISH = 0x20000n
export const RACE_SEASERPENT = 0x40000n
export const RACE_REPTILE = 0x80000n
export const RACE_PSYCHIC = 0x100000n
export const RACE_DIVINE = 0x200000n
export const RACE_CREATORGOD = 0x400000n
export const RACE_WYRM = 0x800000n
export const RACE_CYBERSE = 0x1000000n
export const RACE_ILLUSION = 0x2000000n
export const RACE_CYBORG = 0x4000000n
export const RACE_MAGICALKNIGHT = 0x8000000n
export const RACE_HIGHDRAGON = 0x10000000n
export const RACE_OMEGAPSYCHIC = 0x20000000n
export const RACE_CELESTIALWARRIOR = 0x40000000n
export const RACE_GALAXY = 0x80000000n
export const RACE_YOKAI = 0x4000000000000000n
export const RACE_MAX = RACE_GALAXY
export const RACE_ALL = (((RACE_MAX) << 1n) - 1n) | RACE_YOKAI

// ---------------------------------------------------------------------------
// Link marker constants (LINK_MARKER_* from ocgapi_constants.h)
// NOTE: These are defined as octal in C — converted to decimal here.
// ---------------------------------------------------------------------------

export const LINK_MARKER_BOTTOM_LEFT = 0o0001   // 1
export const LINK_MARKER_BOTTOM = 0o0002         // 2
export const LINK_MARKER_BOTTOM_RIGHT = 0o0004   // 4
export const LINK_MARKER_LEFT = 0o0010           // 8
export const LINK_MARKER_RIGHT = 0o0040          // 32
export const LINK_MARKER_TOP_LEFT = 0o0100       // 64
export const LINK_MARKER_TOP = 0o0200            // 128
export const LINK_MARKER_TOP_RIGHT = 0o0400      // 256

// ---------------------------------------------------------------------------
// Duel option flags (DUEL_* from ocgapi_constants.h) — bigint because uint64_t
// ---------------------------------------------------------------------------

export const DUEL_TEST_MODE = 0x01n
export const DUEL_ATTACK_FIRST_TURN = 0x02n
export const DUEL_USE_TRAPS_IN_NEW_CHAIN = 0x04n
export const DUEL_6_STEP_BATLLE_STEP = 0x08n
export const DUEL_PSEUDO_SHUFFLE = 0x10n
export const DUEL_TRIGGER_WHEN_PRIVATE_KNOWLEDGE = 0x20n
export const DUEL_SIMPLE_AI = 0x40n
export const DUEL_RELAY = 0x80n
export const DUEL_OCG_OBSOLETE_IGNITION = 0x100n
export const DUEL_1ST_TURN_DRAW = 0x200n
export const DUEL_1_FACEUP_FIELD = 0x400n
export const DUEL_PZONE = 0x800n
export const DUEL_SEPARATE_PZONE = 0x1000n
export const DUEL_EMZONE = 0x2000n
export const DUEL_FSX_MMZONE = 0x4000n
export const DUEL_TRAP_MONSTERS_NOT_USE_ZONE = 0x8000n
export const DUEL_RETURN_TO_DECK_TRIGGERS = 0x10000n
export const DUEL_TRIGGER_ONLY_IN_LOCATION = 0x20000n
export const DUEL_SPSUMMON_ONCE_OLD_NEGATE = 0x40000n
export const DUEL_CANNOT_SUMMON_OATH_OLD = 0x80000n
export const DUEL_NO_STANDBY_PHASE = 0x100000n
export const DUEL_NO_MAIN_PHASE_2 = 0x200000n
export const DUEL_3_COLUMNS_FIELD = 0x400000n
export const DUEL_DRAW_UNTIL_5 = 0x800000n
export const DUEL_NO_HAND_LIMIT = 0x1000000n
export const DUEL_UNLIMITED_SUMMONS = 0x2000000n
export const DUEL_INVERTED_QUICK_PRIORITY = 0x4000000n
export const DUEL_EQUIP_NOT_SENT_IF_MISSING_TARGET = 0x8000000n
export const DUEL_0_ATK_DESTROYED = 0x10000000n
export const DUEL_STORE_ATTACK_REPLAYS = 0x20000000n
export const DUEL_SINGLE_CHAIN_IN_DAMAGE_SUBSTEP = 0x40000000n
export const DUEL_CAN_REPOS_IF_NON_SUMPLAYER = 0x80000000n
export const DUEL_TCG_SEGOC_NONPUBLIC = 0x100000000n
export const DUEL_TCG_SEGOC_FIRSTTRIGGER = 0x200000000n
export const DUEL_TCG_FAST_EFFECT_IGNITION = 0x400000000n
export const DUEL_EXTRA_DECK_RITUAL = 0x800000000n
export const DUEL_NORMAL_SUMMON_FACEUP_DEF = 0x1000000000n

// Composite duel mode flags
export const DUEL_MODE_SPEED =
  DUEL_3_COLUMNS_FIELD |
  DUEL_NO_MAIN_PHASE_2 |
  DUEL_TRAP_MONSTERS_NOT_USE_ZONE |
  DUEL_TRIGGER_ONLY_IN_LOCATION

export const DUEL_MODE_RUSH =
  DUEL_3_COLUMNS_FIELD |
  DUEL_NO_MAIN_PHASE_2 |
  DUEL_NO_STANDBY_PHASE |
  DUEL_1ST_TURN_DRAW |
  DUEL_INVERTED_QUICK_PRIORITY |
  DUEL_DRAW_UNTIL_5 |
  DUEL_NO_HAND_LIMIT |
  DUEL_UNLIMITED_SUMMONS |
  DUEL_TRAP_MONSTERS_NOT_USE_ZONE |
  DUEL_TRIGGER_ONLY_IN_LOCATION |
  DUEL_EXTRA_DECK_RITUAL

export const DUEL_MODE_MR1 =
  DUEL_OCG_OBSOLETE_IGNITION |
  DUEL_1ST_TURN_DRAW |
  DUEL_1_FACEUP_FIELD |
  DUEL_SPSUMMON_ONCE_OLD_NEGATE |
  DUEL_RETURN_TO_DECK_TRIGGERS |
  DUEL_CANNOT_SUMMON_OATH_OLD

export const DUEL_MODE_GOAT =
  DUEL_MODE_MR1 |
  DUEL_TCG_FAST_EFFECT_IGNITION |
  DUEL_USE_TRAPS_IN_NEW_CHAIN |
  DUEL_6_STEP_BATLLE_STEP |
  DUEL_TRIGGER_WHEN_PRIVATE_KNOWLEDGE |
  DUEL_EQUIP_NOT_SENT_IF_MISSING_TARGET |
  DUEL_0_ATK_DESTROYED |
  DUEL_STORE_ATTACK_REPLAYS |
  DUEL_SINGLE_CHAIN_IN_DAMAGE_SUBSTEP |
  DUEL_CAN_REPOS_IF_NON_SUMPLAYER |
  DUEL_TCG_SEGOC_NONPUBLIC |
  DUEL_TCG_SEGOC_FIRSTTRIGGER

export const DUEL_MODE_MR2 =
  DUEL_1ST_TURN_DRAW |
  DUEL_1_FACEUP_FIELD |
  DUEL_SPSUMMON_ONCE_OLD_NEGATE |
  DUEL_RETURN_TO_DECK_TRIGGERS |
  DUEL_CANNOT_SUMMON_OATH_OLD

export const DUEL_MODE_MR3 =
  DUEL_PZONE |
  DUEL_SEPARATE_PZONE |
  DUEL_SPSUMMON_ONCE_OLD_NEGATE |
  DUEL_RETURN_TO_DECK_TRIGGERS |
  DUEL_CANNOT_SUMMON_OATH_OLD

export const DUEL_MODE_MR4 =
  DUEL_PZONE |
  DUEL_EMZONE |
  DUEL_SPSUMMON_ONCE_OLD_NEGATE |
  DUEL_RETURN_TO_DECK_TRIGGERS |
  DUEL_CANNOT_SUMMON_OATH_OLD

export const DUEL_MODE_MR5 =
  DUEL_PZONE |
  DUEL_EMZONE |
  DUEL_FSX_MMZONE |
  DUEL_TRAP_MONSTERS_NOT_USE_ZONE |
  DUEL_TRIGGER_ONLY_IN_LOCATION

// ---------------------------------------------------------------------------
// Phase constants (PHASE_* from ocgapi_constants.h)
// ---------------------------------------------------------------------------

export const PHASE_DRAW = 0x01
export const PHASE_STANDBY = 0x02
export const PHASE_MAIN1 = 0x04
export const PHASE_BATTLE_START = 0x08
export const PHASE_BATTLE_STEP = 0x10
export const PHASE_DAMAGE = 0x20
export const PHASE_DAMAGE_CAL = 0x40
export const PHASE_BATTLE = 0x80
export const PHASE_MAIN2 = 0x100
export const PHASE_END = 0x200

// ---------------------------------------------------------------------------
// Message type constants (MSG_* from ocgapi_constants.h)
// ---------------------------------------------------------------------------

export const MSG_RETRY = 1
export const MSG_HINT = 2
export const MSG_WAITING = 3
export const MSG_START = 4
export const MSG_WIN = 5
export const MSG_UPDATE_DATA = 6
export const MSG_UPDATE_CARD = 7
export const MSG_REQUEST_DECK = 8
export const MSG_SELECT_BATTLECMD = 10
export const MSG_SELECT_IDLECMD = 11
export const MSG_SELECT_EFFECTYN = 12
export const MSG_SELECT_YESNO = 13
export const MSG_SELECT_OPTION = 14
export const MSG_SELECT_CARD = 15
export const MSG_SELECT_CHAIN = 16
export const MSG_SELECT_PLACE = 18
export const MSG_SELECT_POSITION = 19
export const MSG_SELECT_TRIBUTE = 20
export const MSG_SORT_CHAIN = 21
export const MSG_SELECT_COUNTER = 22
export const MSG_SELECT_SUM = 23
export const MSG_SELECT_DISFIELD = 24
export const MSG_SORT_CARD = 25
export const MSG_SELECT_UNSELECT_CARD = 26
export const MSG_CONFIRM_DECKTOP = 30
export const MSG_CONFIRM_CARDS = 31
export const MSG_SHUFFLE_DECK = 32
export const MSG_SHUFFLE_HAND = 33
export const MSG_REFRESH_DECK = 34
export const MSG_SWAP_GRAVE_DECK = 35
export const MSG_SHUFFLE_SET_CARD = 36
export const MSG_REVERSE_DECK = 37
export const MSG_DECK_TOP = 38
export const MSG_SHUFFLE_EXTRA = 39
export const MSG_NEW_TURN = 40
export const MSG_NEW_PHASE = 41
export const MSG_CONFIRM_EXTRATOP = 42
export const MSG_MOVE = 50
export const MSG_POS_CHANGE = 53
export const MSG_SET = 54
export const MSG_SWAP = 55
export const MSG_FIELD_DISABLED = 56
export const MSG_SUMMONING = 60
export const MSG_SUMMONED = 61
export const MSG_SPSUMMONING = 62
export const MSG_SPSUMMONED = 63
export const MSG_FLIPSUMMONING = 64
export const MSG_FLIPSUMMONED = 65
export const MSG_CHAINING = 70
export const MSG_CHAINED = 71
export const MSG_CHAIN_SOLVING = 72
export const MSG_CHAIN_SOLVED = 73
export const MSG_CHAIN_END = 74
export const MSG_CHAIN_NEGATED = 75
export const MSG_CHAIN_DISABLED = 76
export const MSG_CARD_SELECTED = 80
export const MSG_RANDOM_SELECTED = 81
export const MSG_BECOME_TARGET = 83
export const MSG_DRAW = 90
export const MSG_DAMAGE = 91
export const MSG_RECOVER = 92
export const MSG_EQUIP = 93
export const MSG_LPUPDATE = 94
export const MSG_UNEQUIP = 95
export const MSG_CARD_TARGET = 96
export const MSG_CANCEL_TARGET = 97
export const MSG_PAY_LPCOST = 100
export const MSG_ADD_COUNTER = 101
export const MSG_REMOVE_COUNTER = 102
export const MSG_ATTACK = 110
export const MSG_BATTLE = 111
export const MSG_ATTACK_DISABLED = 112
export const MSG_DAMAGE_STEP_START = 113
export const MSG_DAMAGE_STEP_END = 114
export const MSG_MISSED_EFFECT = 120
export const MSG_BE_CHAIN_TARGET = 121
export const MSG_CREATE_RELATION = 122
export const MSG_RELEASE_RELATION = 123
export const MSG_TOSS_COIN = 130
export const MSG_TOSS_DICE = 131
export const MSG_ROCK_PAPER_SCISSORS = 132
export const MSG_HAND_RES = 133
export const MSG_ANNOUNCE_RACE = 140
export const MSG_ANNOUNCE_ATTRIB = 141
export const MSG_ANNOUNCE_CARD = 142
export const MSG_ANNOUNCE_NUMBER = 143
export const MSG_CARD_HINT = 160
export const MSG_TAG_SWAP = 161
export const MSG_RELOAD_FIELD = 162
export const MSG_AI_NAME = 163
export const MSG_SHOW_HINT = 164
export const MSG_PLAYER_HINT = 165
export const MSG_MATCH_KILL = 170
export const MSG_CUSTOM_MSG = 180
export const MSG_REMOVE_CARDS = 190

// ---------------------------------------------------------------------------
// Query flags (QUERY_* from ocgapi_constants.h)
// ---------------------------------------------------------------------------

export const QUERY_CODE = 0x1
export const QUERY_POSITION = 0x2
export const QUERY_ALIAS = 0x4
export const QUERY_TYPE = 0x8
export const QUERY_LEVEL = 0x10
export const QUERY_RANK = 0x20
export const QUERY_ATTRIBUTE = 0x40
export const QUERY_RACE = 0x80
export const QUERY_ATTACK = 0x100
export const QUERY_DEFENSE = 0x200
export const QUERY_BASE_ATTACK = 0x400
export const QUERY_BASE_DEFENSE = 0x800
export const QUERY_REASON = 0x1000
export const QUERY_REASON_CARD = 0x2000
export const QUERY_EQUIP_CARD = 0x4000
export const QUERY_TARGET_CARD = 0x8000
export const QUERY_OVERLAY_CARD = 0x10000
export const QUERY_COUNTERS = 0x20000
export const QUERY_OWNER = 0x40000
export const QUERY_STATUS = 0x80000
export const QUERY_IS_PUBLIC = 0x100000
export const QUERY_LSCALE = 0x200000
export const QUERY_RSCALE = 0x400000
export const QUERY_LINK = 0x800000
export const QUERY_IS_HIDDEN = 0x1000000
export const QUERY_COVER = 0x2000000
export const QUERY_END = 0x80000000

// ---------------------------------------------------------------------------
// Player constants
// ---------------------------------------------------------------------------

export const PLAYER_NONE = 2
export const PLAYER_ALL = 3
