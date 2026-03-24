/**
 * Encode player responses into binary format for OCG_DuelSetResponse.
 * 
 * YGOCore expects responses as raw bytes — the format depends on 
 * which MSG_SELECT_* message is being responded to.
 */

/**
 * Encode a card selection response (for MSG_SELECT_CARD, MSG_SELECT_TRIBUTE, etc.)
 * 
 * @param indices - Array of selected card indices (0-based)
 * @returns Binary response buffer
 */
export function encodeCardSelection(indices: number[]): Uint8Array {
  // TODO: Implement based on YGOCore response format
  // Format: uint32 count + uint32[] indices (little-endian)
  const buffer = new ArrayBuffer(4 + indices.length * 4)
  const view = new DataView(buffer)
  view.setUint32(0, indices.length, true)
  indices.forEach((idx, i) => {
    view.setUint32(4 + i * 4, idx, true)
  })
  return new Uint8Array(buffer)
}

/**
 * Encode a yes/no response (for MSG_SELECT_YESNO, MSG_SELECT_EFFECTYN)
 */
export function encodeYesNo(yes: boolean): Uint8Array {
  const buffer = new ArrayBuffer(4)
  const view = new DataView(buffer)
  view.setUint32(0, yes ? 1 : 0, true)
  return new Uint8Array(buffer)
}

/**
 * Encode a position selection (for MSG_SELECT_POSITION)
 */
export function encodePosition(position: number): Uint8Array {
  const buffer = new ArrayBuffer(4)
  const view = new DataView(buffer)
  view.setUint32(0, position, true)
  return new Uint8Array(buffer)
}

/**
 * Encode a chain selection response (for MSG_SELECT_CHAIN)
 * @param chainIndex - Index of the chain to activate, or -1 for no activation
 */
export function encodeChainSelection(chainIndex: number): Uint8Array {
  const buffer = new ArrayBuffer(4)
  const view = new DataView(buffer)
  view.setInt32(0, chainIndex, true)
  return new Uint8Array(buffer)
}

/**
 * Generic response encoder that dispatches based on the pending message type.
 */
export function encodeResponse(_msgType: number, _choice: number[]): Uint8Array {
  // TODO: Implement dispatch based on message type
  throw new Error('encodeResponse not yet implemented')
}
