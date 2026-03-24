import type { MessageType } from './constants.js'

/**
 * Card location info as decoded from the binary protocol.
 * Maps to the C++ `loc_info` struct:
 *   uint8_t  controler
 *   uint8_t  location
 *   uint32_t sequence
 *   uint32_t position
 */
export interface CardLocation {
  controller: number
  location: number
  sequence: number
  position: number
}

/** Card reference with code + location */
export interface CardInfo {
  code: number
  location: CardLocation
}

// ---------------------------------------------------------------------------
// Raw fallback for unimplemented message types
// ---------------------------------------------------------------------------

export interface RawMessage {
  type: number
  raw: Uint8Array
}

// ---------------------------------------------------------------------------
// Game state messages
// ---------------------------------------------------------------------------

/** MSG_NEW_TURN (40): [uint8 turn_player] */
export interface NewTurnMessage {
  type: MessageType.MSG_NEW_TURN
  player: number
}

/** MSG_NEW_PHASE (41): [uint16 phase] */
export interface NewPhaseMessage {
  type: MessageType.MSG_NEW_PHASE
  phase: number
}

/** MSG_WIN (5): [uint8 winner, uint8 reason] */
export interface WinMessage {
  type: MessageType.MSG_WIN
  winner: number
  reason: number
}

/** MSG_LPUPDATE (94): [uint8 player, uint32 lp] */
export interface LpUpdateMessage {
  type: MessageType.MSG_LPUPDATE
  player: number
  lp: number
}

// ---------------------------------------------------------------------------
// Card draw / shuffle
// ---------------------------------------------------------------------------

/**
 * MSG_DRAW (90):
 *   uint8  player
 *   uint32 count
 *   for each: uint32 code, uint32 position
 */
export interface DrawMessage {
  type: MessageType.MSG_DRAW
  player: number
  cards: Array<{ code: number; position: number }>
}

/** MSG_SHUFFLE_HAND (33): [uint8 player, uint32 count, uint32[] codes] */
export interface ShuffleHandMessage {
  type: MessageType.MSG_SHUFFLE_HAND
  player: number
  cards: number[]
}

/** MSG_SHUFFLE_DECK (32): [uint8 player] */
export interface ShuffleDeckMessage {
  type: MessageType.MSG_SHUFFLE_DECK
  player: number
}

// ---------------------------------------------------------------------------
// Card movement
// ---------------------------------------------------------------------------

/**
 * MSG_MOVE (50):
 *   uint32  code
 *   loc_info from (controller u8, location u8, sequence u32, position u32)
 *   loc_info to
 *   uint32  reason
 */
export interface MoveMessage {
  type: MessageType.MSG_MOVE
  code: number
  from: CardLocation
  to: CardLocation
  reason: number
}

/**
 * MSG_ATTACK (110):
 *   loc_info attacker
 *   loc_info target  (all zeros = direct attack)
 */
export interface AttackMessage {
  type: MessageType.MSG_ATTACK
  attacker: CardLocation
  target: CardLocation | null
}

// ---------------------------------------------------------------------------
// Damage / LP
// ---------------------------------------------------------------------------

/** MSG_DAMAGE (91): [uint8 player, uint32 amount] */
export interface DamageMessage {
  type: MessageType.MSG_DAMAGE
  player: number
  amount: number
}

/** MSG_RECOVER (92): [uint8 player, uint32 amount] */
export interface RecoverMessage {
  type: MessageType.MSG_RECOVER
  player: number
  amount: number
}

/** MSG_PAY_LPCOST (100): [uint8 player, uint32 amount] */
export interface PayLpCostMessage {
  type: MessageType.MSG_PAY_LPCOST
  player: number
  amount: number
}

// ---------------------------------------------------------------------------
// Chain
// ---------------------------------------------------------------------------

/**
 * MSG_CHAINING (70):
 *   uint32  code
 *   loc_info handler location
 *   uint8   triggering_controller
 *   uint8   triggering_location
 *   uint32  triggering_sequence
 *   uint64  description
 *   uint32  chain_count
 */
export interface ChainingMessage {
  type: MessageType.MSG_CHAINING
  code: number
  location: CardLocation
  triggeringController: number
  triggeringLocation: number
  triggeringSequence: number
  description: bigint
  chainCount: number
}

/** MSG_CHAIN_END (74): no payload */
export interface ChainEndMessage {
  type: MessageType.MSG_CHAIN_END
}

/** MSG_CHAIN_NEGATED (75): [uint8 chainIndex] */
export interface ChainNegatedMessage {
  type: MessageType.MSG_CHAIN_NEGATED
  chainIndex: number
}

// ---------------------------------------------------------------------------
// Summon
// ---------------------------------------------------------------------------

/**
 * MSG_SUMMONING (60) / MSG_SPSUMMONING (62) / MSG_FLIPSUMMONING (64):
 *   uint32 code
 *   loc_info location
 */
export interface SummoningMessage {
  type:
    | MessageType.MSG_SUMMONING
    | MessageType.MSG_SPSUMMONING
    | MessageType.MSG_FLIPSUMMONING
  code: number
  location: CardLocation
}

// ---------------------------------------------------------------------------
// Player input / select messages
// ---------------------------------------------------------------------------

/**
 * MSG_SELECT_CARD (15):
 *   uint8   player
 *   uint8   cancelable
 *   uint32  min
 *   uint32  max
 *   uint32  count
 *   for each: uint32 code, loc_info location
 */
export interface SelectCardMessage {
  type: MessageType.MSG_SELECT_CARD
  player: number
  cancelable: boolean
  min: number
  max: number
  options: CardInfo[]
}

/**
 * MSG_SELECT_TRIBUTE (20):
 *   uint8   player
 *   uint8   cancelable
 *   uint32  min
 *   uint32  max
 *   uint32  count
 *   for each: uint32 code, uint8 controller, uint8 location, uint32 sequence, uint8 release_param
 */
export interface SelectTributeOption {
  code: number
  controller: number
  location: number
  sequence: number
  releaseParam: number
}

export interface SelectTributeMessage {
  type: MessageType.MSG_SELECT_TRIBUTE
  player: number
  cancelable: boolean
  min: number
  max: number
  options: SelectTributeOption[]
}

/**
 * MSG_SELECT_CHAIN (16):
 *   uint8   player
 *   uint8   spe_count
 *   uint8   forced
 *   uint32  hint_timing_self
 *   uint32  hint_timing_opp
 *   uint32  count
 *   for each: uint32 code, loc_info location, uint64 description, uint8 client_mode
 */
export interface ChainOption {
  code: number
  location: CardLocation
  description: bigint
  clientMode: number
}

export interface SelectChainMessage {
  type: MessageType.MSG_SELECT_CHAIN
  player: number
  speCount: number
  forced: boolean
  hintTimingSelf: number
  hintTimingOpp: number
  chains: ChainOption[]
}

/**
 * MSG_SELECT_YESNO (13): [uint8 player, uint64 description]
 */
export interface SelectYesNoMessage {
  type: MessageType.MSG_SELECT_YESNO
  player: number
  description: bigint
}

/**
 * MSG_SELECT_EFFECTYN (12):
 *   uint8   player
 *   uint32  code
 *   loc_info location
 *   uint64  description
 */
export interface SelectEffectYnMessage {
  type: MessageType.MSG_SELECT_EFFECTYN
  player: number
  code: number
  location: CardLocation
  description: bigint
}

/**
 * MSG_SELECT_OPTION (14):
 *   uint8    player
 *   uint8    count
 *   uint64[] options
 */
export interface SelectOptionMessage {
  type: MessageType.MSG_SELECT_OPTION
  player: number
  options: bigint[]
}

/**
 * MSG_SELECT_POSITION (19):
 *   uint8  player
 *   uint32 code
 *   uint8  positions (bitmask)
 */
export interface SelectPositionMessage {
  type: MessageType.MSG_SELECT_POSITION
  player: number
  code: number
  positions: number
}

/**
 * MSG_SELECT_PLACE (18):
 *   uint8  player
 *   uint8  count
 *   uint32 flag
 */
export interface SelectPlaceMessage {
  type: MessageType.MSG_SELECT_PLACE
  player: number
  count: number
  flag: number
}

/**
 * MSG_SELECT_UNSELECT_CARD (26):
 *   uint8   player
 *   uint8   finishable
 *   uint8   cancelable
 *   uint32  min
 *   uint32  max
 *   uint32  select_count
 *   for each select: uint32 code, loc_info location
 *   uint32  unselect_count
 *   for each unselect: uint32 code, loc_info location
 */
export interface SelectUnselectCardMessage {
  type: MessageType.MSG_SELECT_UNSELECT_CARD
  player: number
  finishable: boolean
  cancelable: boolean
  min: number
  max: number
  selectCards: CardInfo[]
  unselectCards: CardInfo[]
}

/**
 * MSG_SELECT_BATTLECMD (10):
 *   uint8  player
 *   uint32 activate_count
 *   for each: uint32 code, uint8 ctrl, uint8 loc, uint32 seq, uint64 desc, uint8 client_mode
 *   uint32 attack_count
 *   for each: uint32 code, uint8 ctrl, uint8 loc, uint8 seq, uint8 direct_attackable
 *   uint8  to_m2
 *   uint8  to_ep
 */
export interface BattleActivateOption {
  code: number
  controller: number
  location: number
  sequence: number
  description: bigint
  clientMode: number
}

export interface BattleAttackOption {
  code: number
  controller: number
  location: number
  sequence: number
  directAttackable: boolean
}

export interface SelectBattleCmdMessage {
  type: MessageType.MSG_SELECT_BATTLECMD
  player: number
  activatables: BattleActivateOption[]
  attackables: BattleAttackOption[]
  toM2: boolean
  toEP: boolean
}

/**
 * MSG_SELECT_IDLECMD (11):
 *   uint8  player
 *   uint32 summon_count   (code u32, ctrl u8, loc u8, seq u32)
 *   uint32 spsummon_count (code u32, ctrl u8, loc u8, seq u32)
 *   uint32 repos_count    (code u32, ctrl u8, loc u8, seq u8)
 *   uint32 mset_count     (code u32, ctrl u8, loc u8, seq u32)
 *   uint32 sset_count     (code u32, ctrl u8, loc u8, seq u32)
 *   uint32 activate_count (code u32, ctrl u8, loc u8, seq u32, desc u64, mode u8)
 *   uint8  to_bp
 *   uint8  to_ep
 *   uint8  can_shuffle
 */
export interface IdleCardOption {
  code: number
  controller: number
  location: number
  sequence: number
}

export interface IdleActivateOption {
  code: number
  controller: number
  location: number
  sequence: number
  description: bigint
  clientMode: number
}

export interface SelectIdleCmdMessage {
  type: MessageType.MSG_SELECT_IDLECMD
  player: number
  summonables: IdleCardOption[]
  spSummonables: IdleCardOption[]
  repositionables: IdleCardOption[]
  mSetables: IdleCardOption[]
  sSetables: IdleCardOption[]
  activatables: IdleActivateOption[]
  toBP: boolean
  toEP: boolean
  canShuffle: boolean
}

// ---------------------------------------------------------------------------
// Discriminated union of all parsed engine messages
// ---------------------------------------------------------------------------

export type EngineMessage =
  | NewTurnMessage
  | NewPhaseMessage
  | WinMessage
  | LpUpdateMessage
  | DrawMessage
  | ShuffleHandMessage
  | ShuffleDeckMessage
  | MoveMessage
  | AttackMessage
  | DamageMessage
  | RecoverMessage
  | PayLpCostMessage
  | ChainingMessage
  | ChainEndMessage
  | ChainNegatedMessage
  | SummoningMessage
  | SelectCardMessage
  | SelectTributeMessage
  | SelectChainMessage
  | SelectYesNoMessage
  | SelectEffectYnMessage
  | SelectOptionMessage
  | SelectPositionMessage
  | SelectPlaceMessage
  | SelectUnselectCardMessage
  | SelectBattleCmdMessage
  | SelectIdleCmdMessage
  | RawMessage

/** Type guard: check if a message is a RawMessage */
export function isRawMessage(msg: EngineMessage): msg is RawMessage {
  return 'raw' in msg
}
