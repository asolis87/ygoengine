import { MessageType } from './constants.js'
import type { EngineMessage } from './types.js'

/**
 * Cursor wrapper around DataView for sequential binary reading.
 * All reads advance the internal offset automatically.
 */
export class DataViewCursor {
  private view: DataView
  private offset: number

  constructor(buffer: ArrayBuffer, byteOffset = 0) {
    this.view = new DataView(buffer)
    this.offset = byteOffset
  }

  readUint8(): number {
    const val = this.view.getUint8(this.offset)
    this.offset += 1
    return val
  }

  readUint16(): number {
    const val = this.view.getUint16(this.offset, true) // little-endian
    this.offset += 2
    return val
  }

  readUint32(): number {
    const val = this.view.getUint32(this.offset, true) // little-endian
    this.offset += 4
    return val
  }

  readInt32(): number {
    const val = this.view.getInt32(this.offset, true) // little-endian
    this.offset += 4
    return val
  }

  get position(): number {
    return this.offset
  }

  get remaining(): number {
    return this.view.byteLength - this.offset
  }
}

/**
 * Parse a single binary engine message into a typed TypeScript object.
 * 
 * @param buffer - Raw binary buffer from OCG_DuelGetMessage
 * @returns Parsed engine message with discriminated type field
 * @throws Error if message type is unknown or buffer is malformed
 */
export function parseMessage(buffer: ArrayBuffer): EngineMessage {
  const cursor = new DataViewCursor(buffer)
  const msgType = cursor.readUint8() as MessageType

  switch (msgType) {
    // TODO: Implement each message parser
    // case MessageType.MSG_DRAW:
    //   return parseDrawMessage(cursor)
    default:
      throw new Error(`Unknown or unimplemented message type: ${msgType}`)
  }
}
