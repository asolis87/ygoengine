import type {
  OcgDuelOptions,
  OcgNewCardInfo,
  DataReaderCallback,
  ScriptReaderCallback,
  LogHandlerCallback,
} from './types.js'
import { OcgDuelStatus } from './types.js'

/**
 * High-level TypeScript wrapper around the YGOCore WASM module.
 * 
 * Provides a typed async API over the raw Emscripten ccall/cwrap functions.
 * Manages WASM memory allocation for card data and response buffers.
 * 
 * Usage:
 * ```ts
 * const module = await loadOcgCore('/path/to/ocgcore.wasm')
 * const core = new OcgCore(module)
 * const duel = core.createDuel(options, dataReader, scriptReader)
 * core.addCard(duel, cardInfo)
 * core.startDuel(duel)
 * 
 * while (true) {
 *   const status = core.process(duel)
 *   if (status === OcgDuelStatus.END) break
 *   const messages = core.getMessages(duel)
 *   // ... handle messages, get player response ...
 *   core.setResponse(duel, responseBuffer)
 * }
 * 
 * core.destroyDuel(duel)
 * ```
 */
export class OcgCore {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private module: any // Emscripten Module

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(module: any) {
    this.module = module
  }

  /**
   * Create a new duel instance with the given options and callbacks.
   * @returns Duel pointer (number) for use in subsequent calls
   */
  createDuel(
    _options: OcgDuelOptions,
    _dataReader: DataReaderCallback,
    _scriptReader: ScriptReaderCallback,
    _logHandler?: LogHandlerCallback,
  ): number {
    // TODO: Implement
    // 1. Allocate OCG_DuelOptions struct in WASM memory
    // 2. Register JS callbacks via Module.addFunction()
    // 3. Call Module.ccall('OCG_CreateDuel', ...)
    // 4. Return duel pointer
    throw new Error('createDuel not yet implemented')
  }

  /**
   * Add a card to the duel (deck building phase).
   */
  addCard(_duelPtr: number, _card: OcgNewCardInfo): void {
    // TODO: Implement via Module.ccall('OCG_DuelNewCard', ...)
    throw new Error('addCard not yet implemented')
  }

  /**
   * Start the duel after all cards have been added.
   */
  startDuel(_duelPtr: number): void {
    // TODO: Implement via Module.ccall('OCG_StartDuel', ...)
    throw new Error('startDuel not yet implemented')
  }

  /**
   * Process the next engine step.
   * @returns Status indicating if engine is awaiting input or duel has ended
   */
  process(_duelPtr: number): OcgDuelStatus {
    // TODO: Implement via Module.ccall('OCG_DuelProcess', ...)
    throw new Error('process not yet implemented')
  }

  /**
   * Get pending messages from the engine.
   * @returns Raw binary buffer containing one or more messages
   */
  getMessages(_duelPtr: number): ArrayBuffer {
    // TODO: Implement
    // 1. Call Module.ccall('OCG_DuelGetMessage', ...) to get pointer + length
    // 2. Copy from WASM memory to JS ArrayBuffer
    // 3. Return the buffer
    throw new Error('getMessages not yet implemented')
  }

  /**
   * Send a player's response to the engine.
   */
  setResponse(_duelPtr: number, _response: Uint8Array): void {
    // TODO: Implement
    // 1. Allocate buffer in WASM memory
    // 2. Copy response bytes
    // 3. Call Module.ccall('OCG_DuelSetResponse', ...)
    // 4. Free WASM buffer
    throw new Error('setResponse not yet implemented')
  }

  /**
   * Destroy a duel instance and free all associated resources.
   */
  destroyDuel(_duelPtr: number): void {
    // TODO: Implement via Module.ccall('OCG_DestroyDuel', ...)
    throw new Error('destroyDuel not yet implemented')
  }
}
