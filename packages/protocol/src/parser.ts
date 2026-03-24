import { MessageType } from './constants.js'
import type {
  CardLocation,
  CardInfo,
  EngineMessage,
  RawMessage,
  NewTurnMessage,
  NewPhaseMessage,
  WinMessage,
  LpUpdateMessage,
  DrawMessage,
  ShuffleHandMessage,
  ShuffleDeckMessage,
  MoveMessage,
  AttackMessage,
  DamageMessage,
  RecoverMessage,
  PayLpCostMessage,
  ChainingMessage,
  ChainEndMessage,
  ChainNegatedMessage,
  SummoningMessage,
  SelectCardMessage,
  SelectTributeMessage,
  SelectChainMessage,
  SelectYesNoMessage,
  SelectEffectYnMessage,
  SelectOptionMessage,
  SelectPositionMessage,
  SelectPlaceMessage,
  SelectUnselectCardMessage,
  SelectBattleCmdMessage,
  SelectIdleCmdMessage,
} from './types.js'

// ---------------------------------------------------------------------------
// DataViewCursor — sequential binary reader
// ---------------------------------------------------------------------------

/**
 * Cursor wrapper around DataView for sequential binary reading.
 * All reads advance the internal offset automatically.
 * All multi-byte values use little-endian byte order (YGOCore standard).
 */
export class DataViewCursor {
  private view: DataView
  private _offset: number

  constructor(buffer: ArrayBuffer, byteOffset = 0) {
    this.view = new DataView(buffer)
    this._offset = byteOffset
  }

  readUint8(): number {
    const val = this.view.getUint8(this._offset)
    this._offset += 1
    return val
  }

  readUint16(): number {
    const val = this.view.getUint16(this._offset, true) // little-endian
    this._offset += 2
    return val
  }

  readUint32(): number {
    const val = this.view.getUint32(this._offset, true) // little-endian
    this._offset += 4
    return val
  }

  readInt32(): number {
    const val = this.view.getInt32(this._offset, true) // little-endian
    this._offset += 4
    return val
  }

  readUint64(): bigint {
    const lo = BigInt(this.view.getUint32(this._offset, true))
    const hi = BigInt(this.view.getUint32(this._offset + 4, true))
    this._offset += 8
    return (hi << 32n) | lo
  }

  /** Read the remaining bytes as a Uint8Array (no copy) */
  readRemaining(): Uint8Array {
    const result = new Uint8Array(this.view.buffer, this._offset)
    this._offset = this.view.byteLength
    return result
  }

  get position(): number {
    return this._offset
  }

  get remaining(): number {
    return this.view.byteLength - this._offset
  }
}

// ---------------------------------------------------------------------------
// Helper: read a loc_info struct (u8 ctrl, u8 loc, u32 seq, u32 pos)
// ---------------------------------------------------------------------------

function readLocInfo(cursor: DataViewCursor): CardLocation {
  return {
    controller: cursor.readUint8(),
    location:   cursor.readUint8(),
    sequence:   cursor.readUint32(),
    position:   cursor.readUint32(),
  }
}

/** Returns true if all fields of a loc_info are zero (used for direct attack target) */
function isEmptyLocInfo(loc: CardLocation): boolean {
  return loc.controller === 0
    && loc.location === 0
    && loc.sequence === 0
    && loc.position === 0
}

function readCardInfo(cursor: DataViewCursor): CardInfo {
  return {
    code:     cursor.readUint32(),
    location: readLocInfo(cursor),
  }
}

// ---------------------------------------------------------------------------
// Individual message parsers
// ---------------------------------------------------------------------------

function parseNewTurn(cursor: DataViewCursor): NewTurnMessage {
  return { type: MessageType.MSG_NEW_TURN, player: cursor.readUint8() }
}

function parseNewPhase(cursor: DataViewCursor): NewPhaseMessage {
  return { type: MessageType.MSG_NEW_PHASE, phase: cursor.readUint16() }
}

function parseWin(cursor: DataViewCursor): WinMessage {
  return {
    type:   MessageType.MSG_WIN,
    winner: cursor.readUint8(),
    reason: cursor.readUint8(),
  }
}

function parseLpUpdate(cursor: DataViewCursor): LpUpdateMessage {
  return {
    type:   MessageType.MSG_LPUPDATE,
    player: cursor.readUint8(),
    lp:     cursor.readUint32(),
  }
}

function parseDraw(cursor: DataViewCursor): DrawMessage {
  const player = cursor.readUint8()
  const count  = cursor.readUint32()
  const cards: DrawMessage['cards'] = []
  for (let i = 0; i < count; i++) {
    cards.push({ code: cursor.readUint32(), position: cursor.readUint32() })
  }
  return { type: MessageType.MSG_DRAW, player, cards }
}

function parseShuffleHand(cursor: DataViewCursor): ShuffleHandMessage {
  const player = cursor.readUint8()
  const count  = cursor.readUint32()
  const cards: number[] = []
  for (let i = 0; i < count; i++) {
    cards.push(cursor.readUint32())
  }
  return { type: MessageType.MSG_SHUFFLE_HAND, player, cards }
}

function parseShuffleDeck(cursor: DataViewCursor): ShuffleDeckMessage {
  return { type: MessageType.MSG_SHUFFLE_DECK, player: cursor.readUint8() }
}

function parseMove(cursor: DataViewCursor): MoveMessage {
  return {
    type:   MessageType.MSG_MOVE,
    code:   cursor.readUint32(),
    from:   readLocInfo(cursor),
    to:     readLocInfo(cursor),
    reason: cursor.readUint32(),
  }
}

function parseAttack(cursor: DataViewCursor): AttackMessage {
  const attacker = readLocInfo(cursor)
  const rawTarget = readLocInfo(cursor)
  return {
    type:     MessageType.MSG_ATTACK,
    attacker,
    target:   isEmptyLocInfo(rawTarget) ? null : rawTarget,
  }
}

function parseDamage(cursor: DataViewCursor): DamageMessage {
  return {
    type:   MessageType.MSG_DAMAGE,
    player: cursor.readUint8(),
    amount: cursor.readUint32(),
  }
}

function parseRecover(cursor: DataViewCursor): RecoverMessage {
  return {
    type:   MessageType.MSG_RECOVER,
    player: cursor.readUint8(),
    amount: cursor.readUint32(),
  }
}

function parsePayLpCost(cursor: DataViewCursor): PayLpCostMessage {
  return {
    type:   MessageType.MSG_PAY_LPCOST,
    player: cursor.readUint8(),
    amount: cursor.readUint32(),
  }
}

function parseChaining(cursor: DataViewCursor): ChainingMessage {
  return {
    type:                 MessageType.MSG_CHAINING,
    code:                 cursor.readUint32(),
    location:             readLocInfo(cursor),
    triggeringController: cursor.readUint8(),
    triggeringLocation:   cursor.readUint8(),
    triggeringSequence:   cursor.readUint32(),
    description:          cursor.readUint64(),
    chainCount:           cursor.readUint32(),
  }
}

function parseChainEnd(_cursor: DataViewCursor): ChainEndMessage {
  return { type: MessageType.MSG_CHAIN_END }
}

function parseChainNegated(cursor: DataViewCursor): ChainNegatedMessage {
  return { type: MessageType.MSG_CHAIN_NEGATED, chainIndex: cursor.readUint8() }
}

function parseSummoning(
  cursor: DataViewCursor,
  type: MessageType.MSG_SUMMONING | MessageType.MSG_SPSUMMONING | MessageType.MSG_FLIPSUMMONING,
): SummoningMessage {
  return {
    type,
    code:     cursor.readUint32(),
    location: readLocInfo(cursor),
  }
}

function parseSelectCard(cursor: DataViewCursor): SelectCardMessage {
  const player     = cursor.readUint8()
  const cancelable = cursor.readUint8() !== 0
  const min        = cursor.readUint32()
  const max        = cursor.readUint32()
  const count      = cursor.readUint32()
  const options: CardInfo[] = []
  for (let i = 0; i < count; i++) {
    options.push(readCardInfo(cursor))
  }
  return { type: MessageType.MSG_SELECT_CARD, player, cancelable, min, max, options }
}

function parseSelectTribute(cursor: DataViewCursor): SelectTributeMessage {
  const player     = cursor.readUint8()
  const cancelable = cursor.readUint8() !== 0
  const min        = cursor.readUint32()
  const max        = cursor.readUint32()
  const count      = cursor.readUint32()
  const options: SelectTributeMessage['options'] = []
  for (let i = 0; i < count; i++) {
    options.push({
      code:         cursor.readUint32(),
      controller:   cursor.readUint8(),
      location:     cursor.readUint8(),
      sequence:     cursor.readUint32(),
      releaseParam: cursor.readUint8(),
    })
  }
  return { type: MessageType.MSG_SELECT_TRIBUTE, player, cancelable, min, max, options }
}

function parseSelectChain(cursor: DataViewCursor): SelectChainMessage {
  const player          = cursor.readUint8()
  const speCount        = cursor.readUint8()
  const forced          = cursor.readUint8() !== 0
  const hintTimingSelf  = cursor.readUint32()
  const hintTimingOpp   = cursor.readUint32()
  const count           = cursor.readUint32()
  const chains: SelectChainMessage['chains'] = []
  for (let i = 0; i < count; i++) {
    chains.push({
      code:        cursor.readUint32(),
      location:    readLocInfo(cursor),
      description: cursor.readUint64(),
      clientMode:  cursor.readUint8(),
    })
  }
  return { type: MessageType.MSG_SELECT_CHAIN, player, speCount, forced, hintTimingSelf, hintTimingOpp, chains }
}

function parseSelectYesNo(cursor: DataViewCursor): SelectYesNoMessage {
  return {
    type:        MessageType.MSG_SELECT_YESNO,
    player:      cursor.readUint8(),
    description: cursor.readUint64(),
  }
}

function parseSelectEffectYn(cursor: DataViewCursor): SelectEffectYnMessage {
  return {
    type:        MessageType.MSG_SELECT_EFFECTYN,
    player:      cursor.readUint8(),
    code:        cursor.readUint32(),
    location:    readLocInfo(cursor),
    description: cursor.readUint64(),
  }
}

function parseSelectOption(cursor: DataViewCursor): SelectOptionMessage {
  const player = cursor.readUint8()
  const count  = cursor.readUint8()
  const options: bigint[] = []
  for (let i = 0; i < count; i++) {
    options.push(cursor.readUint64())
  }
  return { type: MessageType.MSG_SELECT_OPTION, player, options }
}

function parseSelectPosition(cursor: DataViewCursor): SelectPositionMessage {
  return {
    type:      MessageType.MSG_SELECT_POSITION,
    player:    cursor.readUint8(),
    code:      cursor.readUint32(),
    positions: cursor.readUint8(),
  }
}

function parseSelectPlace(cursor: DataViewCursor): SelectPlaceMessage {
  return {
    type:   MessageType.MSG_SELECT_PLACE,
    player: cursor.readUint8(),
    count:  cursor.readUint8(),
    flag:   cursor.readUint32(),
  }
}

function parseSelectUnselectCard(cursor: DataViewCursor): SelectUnselectCardMessage {
  const player      = cursor.readUint8()
  const finishable  = cursor.readUint8() !== 0
  const cancelable  = cursor.readUint8() !== 0
  const min         = cursor.readUint32()
  const max         = cursor.readUint32()

  const selectCount = cursor.readUint32()
  const selectCards: CardInfo[] = []
  for (let i = 0; i < selectCount; i++) {
    selectCards.push(readCardInfo(cursor))
  }

  const unselectCount = cursor.readUint32()
  const unselectCards: CardInfo[] = []
  for (let i = 0; i < unselectCount; i++) {
    unselectCards.push(readCardInfo(cursor))
  }

  return {
    type: MessageType.MSG_SELECT_UNSELECT_CARD,
    player, finishable, cancelable, min, max, selectCards, unselectCards,
  }
}

function parseSelectBattleCmd(cursor: DataViewCursor): SelectBattleCmdMessage {
  const player = cursor.readUint8()

  const activateCount = cursor.readUint32()
  const activatables: SelectBattleCmdMessage['activatables'] = []
  for (let i = 0; i < activateCount; i++) {
    activatables.push({
      code:        cursor.readUint32(),
      controller:  cursor.readUint8(),
      location:    cursor.readUint8(),
      sequence:    cursor.readUint32(),
      description: cursor.readUint64(),
      clientMode:  cursor.readUint8(),
    })
  }

  const attackCount = cursor.readUint32()
  const attackables: SelectBattleCmdMessage['attackables'] = []
  for (let i = 0; i < attackCount; i++) {
    attackables.push({
      code:               cursor.readUint32(),
      controller:         cursor.readUint8(),
      location:           cursor.readUint8(),
      sequence:           cursor.readUint8(),
      directAttackable:   cursor.readUint8() !== 0,
    })
  }

  const toM2 = cursor.readUint8() !== 0
  const toEP = cursor.readUint8() !== 0

  return { type: MessageType.MSG_SELECT_BATTLECMD, player, activatables, attackables, toM2, toEP }
}

function parseSelectIdleCmd(cursor: DataViewCursor): SelectIdleCmdMessage {
  const player = cursor.readUint8()

  const readIdleCards = (count: number): SelectIdleCmdMessage['summonables'] => {
    const items = []
    for (let i = 0; i < count; i++) {
      items.push({
        code:       cursor.readUint32(),
        controller: cursor.readUint8(),
        location:   cursor.readUint8(),
        sequence:   cursor.readUint32(),
      })
    }
    return items
  }

  const readIdleCardsU8Seq = (count: number): SelectIdleCmdMessage['repositionables'] => {
    const items = []
    for (let i = 0; i < count; i++) {
      items.push({
        code:       cursor.readUint32(),
        controller: cursor.readUint8(),
        location:   cursor.readUint8(),
        sequence:   cursor.readUint8(),
      })
    }
    return items
  }

  const summonables      = readIdleCards(cursor.readUint32())
  const spSummonables    = readIdleCards(cursor.readUint32())
  const repositionables  = readIdleCardsU8Seq(cursor.readUint32())
  const mSetables        = readIdleCards(cursor.readUint32())
  const sSetables        = readIdleCards(cursor.readUint32())

  const activateCount = cursor.readUint32()
  const activatables: SelectIdleCmdMessage['activatables'] = []
  for (let i = 0; i < activateCount; i++) {
    activatables.push({
      code:        cursor.readUint32(),
      controller:  cursor.readUint8(),
      location:    cursor.readUint8(),
      sequence:    cursor.readUint32(),
      description: cursor.readUint64(),
      clientMode:  cursor.readUint8(),
    })
  }

  const toBP       = cursor.readUint8() !== 0
  const toEP       = cursor.readUint8() !== 0
  const canShuffle = cursor.readUint8() !== 0

  return {
    type: MessageType.MSG_SELECT_IDLECMD,
    player, summonables, spSummonables, repositionables, mSetables, sSetables,
    activatables, toBP, toEP, canShuffle,
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Parse a single binary engine message into a typed TypeScript object.
 *
 * The buffer must start with the uint8 message type byte (no length prefix).
 * An optional byteOffset can be provided to start reading from a specific position.
 *
 * For unrecognised message types, returns a `RawMessage` with the type and
 * remaining raw bytes instead of throwing.
 *
 * @param buffer    - Raw binary buffer (starts with msg type byte)
 * @param byteOffset - Byte offset within the buffer to start parsing (default 0)
 */
export function parseMessage(buffer: ArrayBuffer, byteOffset = 0): EngineMessage {
  const cursor  = new DataViewCursor(buffer, byteOffset)
  const msgType = cursor.readUint8() as MessageType

  switch (msgType) {
    case MessageType.MSG_NEW_TURN:            return parseNewTurn(cursor)
    case MessageType.MSG_NEW_PHASE:           return parseNewPhase(cursor)
    case MessageType.MSG_WIN:                 return parseWin(cursor)
    case MessageType.MSG_LPUPDATE:            return parseLpUpdate(cursor)
    case MessageType.MSG_DRAW:                return parseDraw(cursor)
    case MessageType.MSG_SHUFFLE_HAND:        return parseShuffleHand(cursor)
    case MessageType.MSG_SHUFFLE_DECK:        return parseShuffleDeck(cursor)
    case MessageType.MSG_MOVE:                return parseMove(cursor)
    case MessageType.MSG_ATTACK:              return parseAttack(cursor)
    case MessageType.MSG_DAMAGE:              return parseDamage(cursor)
    case MessageType.MSG_RECOVER:             return parseRecover(cursor)
    case MessageType.MSG_PAY_LPCOST:          return parsePayLpCost(cursor)
    case MessageType.MSG_CHAINING:            return parseChaining(cursor)
    case MessageType.MSG_CHAIN_END:           return parseChainEnd(cursor)
    case MessageType.MSG_CHAIN_NEGATED:       return parseChainNegated(cursor)
    case MessageType.MSG_SUMMONING:           return parseSummoning(cursor, MessageType.MSG_SUMMONING)
    case MessageType.MSG_SPSUMMONING:         return parseSummoning(cursor, MessageType.MSG_SPSUMMONING)
    case MessageType.MSG_FLIPSUMMONING:       return parseSummoning(cursor, MessageType.MSG_FLIPSUMMONING)
    case MessageType.MSG_SELECT_CARD:         return parseSelectCard(cursor)
    case MessageType.MSG_SELECT_TRIBUTE:      return parseSelectTribute(cursor)
    case MessageType.MSG_SELECT_CHAIN:        return parseSelectChain(cursor)
    case MessageType.MSG_SELECT_YESNO:        return parseSelectYesNo(cursor)
    case MessageType.MSG_SELECT_EFFECTYN:     return parseSelectEffectYn(cursor)
    case MessageType.MSG_SELECT_OPTION:       return parseSelectOption(cursor)
    case MessageType.MSG_SELECT_POSITION:     return parseSelectPosition(cursor)
    case MessageType.MSG_SELECT_PLACE:        return parseSelectPlace(cursor)
    case MessageType.MSG_SELECT_UNSELECT_CARD: return parseSelectUnselectCard(cursor)
    case MessageType.MSG_SELECT_BATTLECMD:    return parseSelectBattleCmd(cursor)
    case MessageType.MSG_SELECT_IDLECMD:      return parseSelectIdleCmd(cursor)

    default: {
      // Return raw fallback for unimplemented/unknown types
      const raw: RawMessage = {
        type: msgType,
        raw:  cursor.readRemaining(),
      }
      return raw
    }
  }
}

/**
 * Parse a multi-message buffer as returned by OCG_DuelGetMessage.
 *
 * Buffer format (repeated until end):
 *   uint32  length   — byte count of the message payload (including the type byte)
 *   uint8   msgType  — message type
 *   bytes…           — message payload
 *
 * @param buffer - Full buffer from OCG_DuelGetMessage
 * @returns Array of parsed messages in order
 */
export function parseMessages(buffer: ArrayBuffer): EngineMessage[] {
  const results: EngineMessage[] = []
  const view    = new DataView(buffer)
  let   offset  = 0

  while (offset < buffer.byteLength) {
    if (offset + 4 > buffer.byteLength) break

    const length = view.getUint32(offset, true)
    offset += 4

    if (length === 0) break
    if (offset + length > buffer.byteLength) break

    // Slice just this message's bytes (including the type byte)
    const msgBuffer = buffer.slice(offset, offset + length)
    results.push(parseMessage(msgBuffer))
    offset += length
  }

  return results
}
