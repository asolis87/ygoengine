/**
 * Encode player responses into binary format for OCG_DuelSetResponse.
 *
 * YGOCore expects responses as raw bytes — the format depends on which
 * MSG_SELECT_* message is being responded to.
 *
 * Response formats are derived from the parse_response_* functions in
 * core/playerop.cpp and how each `returns` buffer is consumed.
 */

// ---------------------------------------------------------------------------
// Core response types
// ---------------------------------------------------------------------------

/**
 * Encode a card selection response (MSG_SELECT_CARD, MSG_SELECT_TRIBUTE, etc.)
 *
 * YGOCore supports 4 selection encoding modes (type in bits 0-31):
 *   type=0: uint32 count + uint32[] indices
 *   type=1: uint32 count + uint16[] indices
 *   type=2: uint32 count + uint8[] indices
 *   type=3: bitmask (one bit per card in the original list, packed into bytes)
 *   type=-1 (0xFFFFFFFF): cancel / no selection
 *
 * This encoder uses type=0 (the simplest, most portable format).
 *
 * @param indices - Array of 0-based indices into the select_cards list
 */
export function encodeCardSelection(indices: number[]): Uint8Array {
  // Format: [uint32 type=0][uint32 count][uint32 idx0][uint32 idx1]...
  const buf  = new ArrayBuffer(4 + 4 + indices.length * 4)
  const view = new DataView(buf)
  view.setUint32(0, 0, true)                // type = 0 (u32 indices)
  view.setUint32(4, indices.length, true)   // count
  indices.forEach((idx, i) => {
    view.setUint32(8 + i * 4, idx, true)
  })
  return new Uint8Array(buf)
}

/**
 * Encode a "cancel" response for cancelable selection messages.
 * YGOCore interprets returns[0] == -1 as cancel.
 */
export function encodeCancel(): Uint8Array {
  const buf  = new ArrayBuffer(4)
  const view = new DataView(buf)
  view.setInt32(0, -1, true)
  return new Uint8Array(buf)
}

/**
 * Encode a yes/no response (MSG_SELECT_YESNO, MSG_SELECT_EFFECTYN).
 * YGOCore reads returns[0] as int32; 1 = yes, 0 = no.
 */
export function encodeYesNo(yes: boolean): Uint8Array {
  const buf  = new ArrayBuffer(4)
  const view = new DataView(buf)
  view.setInt32(0, yes ? 1 : 0, true)
  return new Uint8Array(buf)
}

/**
 * Encode a position selection (MSG_SELECT_POSITION).
 * YGOCore reads returns[0] as int32 (the POS_* bitmask value).
 */
export function encodePosition(position: number): Uint8Array {
  const buf  = new ArrayBuffer(4)
  const view = new DataView(buf)
  view.setInt32(0, position, true)
  return new Uint8Array(buf)
}

/**
 * Encode a chain selection response (MSG_SELECT_CHAIN).
 * YGOCore reads returns[0] as int32:
 *   >= 0: index of the chain effect to activate
 *   -1  : decline to chain (only valid if not forced)
 *
 * @param chainIndex - Index of the chain to activate, or -1 for no activation
 */
export function encodeChainSelection(chainIndex: number): Uint8Array {
  const buf  = new ArrayBuffer(4)
  const view = new DataView(buf)
  view.setInt32(0, chainIndex, true)
  return new Uint8Array(buf)
}

/**
 * Encode an option selection (MSG_SELECT_OPTION).
 * YGOCore reads returns[0] as int32 (0-based index into options list).
 *
 * @param optionIndex - 0-based index of the chosen option
 */
export function encodeOption(optionIndex: number): Uint8Array {
  const buf  = new ArrayBuffer(4)
  const view = new DataView(buf)
  view.setInt32(0, optionIndex, true)
  return new Uint8Array(buf)
}

/**
 * Encode a place selection response (MSG_SELECT_PLACE / MSG_SELECT_DISFIELD).
 *
 * For a single placement (count=1), YGOCore reads three bytes sequentially:
 *   uint8 select_player
 *   uint8 location (LOCATION_MZONE=0x04 or LOCATION_SZONE=0x08)
 *   uint8 sequence (0-based zone index)
 *
 * For multiple placements (count>1), the pattern repeats `count` times.
 *
 * @param selections - Array of placement choices (player, location, sequence)
 */
export interface PlaceSelection {
  player:   number
  location: number
  sequence: number
}

export function encodePlace(selections: PlaceSelection[]): Uint8Array {
  const buf  = new ArrayBuffer(selections.length * 3)
  const view = new DataView(buf)
  selections.forEach((sel, i) => {
    view.setUint8(i * 3,     sel.player)
    view.setUint8(i * 3 + 1, sel.location)
    view.setUint8(i * 3 + 2, sel.sequence)
  })
  return new Uint8Array(buf)
}

/**
 * Encode a battle command response (MSG_SELECT_BATTLECMD).
 *
 * YGOCore reads returns[0] as a single int32 where:
 *   bits 0-15  = action type:
 *     0 = activate effect (index into activatables)
 *     1 = attack (index into attackables)
 *     2 = go to Main Phase 2
 *     3 = go to End Phase
 *   bits 16-31 = index into the relevant list (for types 0 and 1)
 *
 * @param actionType  - 0=activate, 1=attack, 2=toM2, 3=toEP
 * @param actionIndex - Index into the relevant list (0 for toM2/toEP)
 */
export function encodeBattleCmd(actionType: number, actionIndex: number): Uint8Array {
  const val  = (actionType & 0xffff) | ((actionIndex & 0xffff) << 16)
  const buf  = new ArrayBuffer(4)
  const view = new DataView(buf)
  view.setInt32(0, val, true)
  return new Uint8Array(buf)
}

/**
 * Encode an idle command response (MSG_SELECT_IDLECMD).
 *
 * YGOCore reads returns[0] as a single int32 where:
 *   bits 0-15  = action type:
 *     0 = summon (index into summonables)
 *     1 = sp-summon (index into spSummonables)
 *     2 = reposition (index into repositionables)
 *     3 = m-set (index into mSetables)
 *     4 = s-set (index into sSetables)
 *     5 = activate (index into activatables)
 *     6 = to Battle Phase
 *     7 = to End Phase
 *     8 = shuffle hand
 *   bits 16-31 = index into the relevant list (0 for types 6-8)
 *
 * @param actionType  - 0-8 as described above
 * @param actionIndex - Index into the relevant list
 */
export function encodeIdleCmd(actionType: number, actionIndex: number): Uint8Array {
  const val  = (actionType & 0xffff) | ((actionIndex & 0xffff) << 16)
  const buf  = new ArrayBuffer(4)
  const view = new DataView(buf)
  view.setInt32(0, val, true)
  return new Uint8Array(buf)
}

/**
 * Encode an unselect-card response (MSG_SELECT_UNSELECT_CARD).
 *
 * YGOCore reads:
 *   returns[0] as int32: 1 = make a selection, -1 = cancel/finish
 *   returns[1] as int32: index of the card (in the combined select+unselect list)
 *
 * @param index - Card index in the combined list, or -1 to cancel/finish
 */
export function encodeUnselectCard(index: number): Uint8Array {
  if (index < 0) {
    // cancel / finish
    const buf  = new ArrayBuffer(4)
    const view = new DataView(buf)
    view.setInt32(0, -1, true)
    return new Uint8Array(buf)
  }
  const buf  = new ArrayBuffer(8)
  const view = new DataView(buf)
  view.setInt32(0, 1, true)     // type = 1 (make selection)
  view.setInt32(4, index, true) // card index
  return new Uint8Array(buf)
}
