import type { OcgCoreModule } from './loadOcgCore.js'
import type {
  OcgDuelOptions,
  OcgNewCardInfo,
  OcgCardData,
  DataReaderCallback,
  DataReaderDoneCallback,
  ScriptReaderCallback,
  LogHandlerCallback,
} from './types.js'
import { OcgDuelCreationStatus, OcgDuelStatus } from './types.js'

// ---------------------------------------------------------------------------
// Struct byte-layout constants (WASM32 — all pointers are 4 bytes / uint32)
//
// These offsets must match the C compiler's layout for each struct.
// In WASM32 (Emscripten), pointer size is 4 bytes and the ABI follows
// standard System V alignment rules:
//   - uint8_t  → 1 byte, align 1
//   - uint16_t → 2 bytes, align 2
//   - uint32_t → 4 bytes, align 4
//   - uint64_t → 8 bytes, align 8
//   - pointer  → 4 bytes, align 4 (WASM32)
// ---------------------------------------------------------------------------

/**
 * OCG_DuelOptions layout (WASM32):
 *
 *  [  0] uint64_t seed[0]            8 bytes
 *  [  8] uint64_t seed[1]            8 bytes
 *  [ 16] uint64_t seed[2]            8 bytes
 *  [ 24] uint64_t seed[3]            8 bytes
 *  [ 32] uint64_t flags              8 bytes
 *  [ 40] uint32_t team1.startingLP   4 bytes
 *  [ 44] uint32_t team1.startingDrawCount  4 bytes
 *  [ 48] uint32_t team1.drawCountPerTurn   4 bytes
 *  [ 52] uint32_t team2.startingLP   4 bytes
 *  [ 56] uint32_t team2.startingDrawCount  4 bytes
 *  [ 60] uint32_t team2.drawCountPerTurn   4 bytes
 *  [ 64] ptr      cardReader         4 bytes
 *  [ 68] ptr      payload1           4 bytes
 *  [ 72] ptr      scriptReader       4 bytes
 *  [ 76] ptr      payload2           4 bytes
 *  [ 80] ptr      logHandler         4 bytes
 *  [ 84] ptr      payload3           4 bytes
 *  [ 88] ptr      cardReaderDone     4 bytes
 *  [ 92] ptr      payload4           4 bytes
 *  [ 96] uint8_t  enableUnsafeLibraries  1 byte
 *  [ 97] (3 bytes padding to align struct size to 4)
 *  [100] total size
 */
const DUEL_OPTIONS_SIZE = 100
const DUEL_OPTIONS_SEED0 = 0
const DUEL_OPTIONS_FLAGS = 32
const DUEL_OPTIONS_TEAM1_LP = 40
const DUEL_OPTIONS_TEAM1_DRAW = 44
const DUEL_OPTIONS_TEAM1_DRAW_PER_TURN = 48
const DUEL_OPTIONS_TEAM2_LP = 52
const DUEL_OPTIONS_TEAM2_DRAW = 56
const DUEL_OPTIONS_TEAM2_DRAW_PER_TURN = 60
const DUEL_OPTIONS_CARD_READER = 64
const DUEL_OPTIONS_PAYLOAD1 = 68
const DUEL_OPTIONS_SCRIPT_READER = 72
const DUEL_OPTIONS_PAYLOAD2 = 76
const DUEL_OPTIONS_LOG_HANDLER = 80
const DUEL_OPTIONS_PAYLOAD3 = 84
const DUEL_OPTIONS_CARD_READER_DONE = 88
const DUEL_OPTIONS_PAYLOAD4 = 92
const DUEL_OPTIONS_UNSAFE_LIBS = 96

/**
 * OCG_NewCardInfo layout (WASM32):
 *
 *  [ 0] uint8_t  team      1 byte
 *  [ 1] uint8_t  duelist   1 byte
 *  [ 2] (2 bytes padding)
 *  [ 4] uint32_t code      4 bytes
 *  [ 8] uint8_t  con       1 byte
 *  [ 9] (3 bytes padding)
 *  [12] uint32_t loc       4 bytes
 *  [16] uint32_t seq       4 bytes
 *  [20] uint32_t pos       4 bytes
 *  [24] total size
 */
const NEW_CARD_SIZE = 24
const NEW_CARD_TEAM = 0
const NEW_CARD_DUELIST = 1
const NEW_CARD_CODE = 4
const NEW_CARD_CON = 8
const NEW_CARD_LOC = 12
const NEW_CARD_SEQ = 16
const NEW_CARD_POS = 20

/** Size of a WASM32 pointer or uint32_t output parameter. */
const PTR_SIZE = 4

// ---------------------------------------------------------------------------
// Helper: write a uint64 (bigint) as two consecutive uint32 words (little-endian)
// ---------------------------------------------------------------------------
function writeUint64LE(heap8: Uint8Array, byteOffset: number, value: bigint): void {
  const lo = Number(value & 0xffffffffn) >>> 0
  const hi = Number((value >> 32n) & 0xffffffffn) >>> 0
  // Write as 4-byte little-endian words
  heap8[byteOffset] = lo & 0xff
  heap8[byteOffset + 1] = (lo >>> 8) & 0xff
  heap8[byteOffset + 2] = (lo >>> 16) & 0xff
  heap8[byteOffset + 3] = (lo >>> 24) & 0xff
  heap8[byteOffset + 4] = hi & 0xff
  heap8[byteOffset + 5] = (hi >>> 8) & 0xff
  heap8[byteOffset + 6] = (hi >>> 16) & 0xff
  heap8[byteOffset + 7] = (hi >>> 24) & 0xff
}

// ---------------------------------------------------------------------------
// Helper: write a uint32 at a byte offset into HEAPU8
// ---------------------------------------------------------------------------
function writeUint32LE(heap8: Uint8Array, byteOffset: number, value: number): void {
  const v = value >>> 0
  heap8[byteOffset] = v & 0xff
  heap8[byteOffset + 1] = (v >>> 8) & 0xff
  heap8[byteOffset + 2] = (v >>> 16) & 0xff
  heap8[byteOffset + 3] = (v >>> 24) & 0xff
}

// ---------------------------------------------------------------------------
// Helper: read a uint32 from HEAPU8 at a byte offset (little-endian)
// ---------------------------------------------------------------------------
function readUint32LE(heap8: Uint8Array, byteOffset: number): number {
  return (
    (heap8[byteOffset] |
      (heap8[byteOffset + 1] << 8) |
      (heap8[byteOffset + 2] << 16) |
      (heap8[byteOffset + 3] << 24)) >>>
    0
  )
}

// ---------------------------------------------------------------------------
// OcgCore class
// ---------------------------------------------------------------------------

/**
 * Tracks registered Emscripten function-table entries for a single duel so
 * they can be cleaned up on destroyDuel().
 */
interface DuelCallbacks {
  cardReader: number
  cardReaderDone: number
  scriptReader: number
  logHandler: number | null
}

/**
 * High-level TypeScript wrapper around the YGOCore WASM module.
 *
 * Manages:
 * - WASM memory allocation/deallocation for C structs
 * - JS → C callback registration via `addFunction` / `removeFunction`
 * - Marshalling of all arguments and return values
 *
 * Usage:
 * ```ts
 * const module = await loadOcgCore('/path/to/ocgcore.wasm')
 * const core = new OcgCore(module)
 *
 * const duel = core.createDuel(options, dataReader, scriptReader, logHandler)
 * core.addCard(duel, cardInfo)
 * core.startDuel(duel)
 *
 * while (true) {
 *   const status = core.process(duel)
 *   if (status === OcgDuelStatus.END) break
 *   if (status === OcgDuelStatus.AWAITING) {
 *     const messages = core.getMessages(duel)
 *     // ... decode messages, collect player response ...
 *     core.setResponse(duel, responseBuffer)
 *   }
 * }
 *
 * core.destroyDuel(duel)
 * ```
 */
export class OcgCore {
  private readonly module: OcgCoreModule

  /** Map from duel pointer → registered Emscripten callback indices. */
  private readonly duelCallbacks = new Map<number, DuelCallbacks>()

  constructor(module: OcgCoreModule) {
    this.module = module
  }

  // -------------------------------------------------------------------------
  // createDuel
  // -------------------------------------------------------------------------

  /**
   * Create a new duel with the given options and JS callbacks.
   *
   * Allocates an `OCG_DuelOptions` struct in WASM heap, registers the JS
   * callbacks via `addFunction`, writes all fields, calls `OCG_CreateDuel`,
   * then frees the struct memory.
   *
   * @throws {Error} if duel creation fails (non-SUCCESS status code)
   * @returns Duel pointer (opaque integer handle for subsequent calls)
   */
  createDuel(
    options: OcgDuelOptions,
    dataReader: DataReaderCallback,
    scriptReader: ScriptReaderCallback,
    logHandler?: LogHandlerCallback,
    cardReaderDone?: DataReaderDoneCallback,
  ): number {
    const mod = this.module

    // ------------------------------------------------------------------
    // 1. Register JS callbacks as C function pointers via addFunction.
    //
    // Emscripten signature strings for OCG callback typedefs:
    //
    //   OCG_DataReader:     void(void* payload, uint32_t code, OCG_CardData* data)
    //     → 'viii'  (void return, 3 int/ptr args)
    //
    //   OCG_DataReaderDone: void(void* payload, OCG_CardData* data)
    //     → 'vii'   (void return, 2 int/ptr args)
    //
    //   OCG_ScriptReader:   int(void* payload, OCG_Duel duel, const char* name)
    //     → 'iii'   (int return, 3 int/ptr args)
    //
    //   OCG_LogHandler:     void(void* payload, const char* string, int type)
    //     → 'viii'  (void return, 3 int/ptr args)
    //
    // Note: payload pointers are always passed as 0 (null) since we use JS
    // closures to capture the user callback.
    // ------------------------------------------------------------------

    const cardReaderPtr = mod.addFunction(
      (_payload: number, code: number, dataPtr: number) => {
        // Build an OcgCardData object and pass it back to the JS callback.
        // The callback FILLS the data object; we then write it back to WASM.
        const cardData: OcgCardData = {
          code: 0,
          alias: 0,
          setcodes: [],
          type: 0,
          level: 0,
          attribute: 0,
          race: 0n,
          attack: 0,
          defense: 0,
          lscale: 0,
          rscale: 0,
          link_marker: 0,
        }
        dataReader(code, cardData)
        this._writeCardData(dataPtr, cardData)
      },
      'viii',
    )

    const cardReaderDonePtr = mod.addFunction(
      (_payload: number, _dataPtr: number) => {
        cardReaderDone?.()
      },
      'vii',
    )

    const scriptReaderPtr = mod.addFunction(
      (_payload: number, duelPtr: number, namePtr: number) => {
        const name = mod.UTF8ToString(namePtr)
        return scriptReader(duelPtr, name) ? 1 : 0
      },
      'iii',
    )

    const logHandlerPtr =
      logHandler != null
        ? mod.addFunction(
            (_payload: number, msgPtr: number, type: number) => {
              const message = mod.UTF8ToString(msgPtr)
              logHandler(message, type)
            },
            'viii',
          )
        : null

    // ------------------------------------------------------------------
    // 2. Allocate OCG_DuelOptions struct + 4-byte output pointer.
    // ------------------------------------------------------------------

    const optsPtr = mod._malloc(DUEL_OPTIONS_SIZE)
    if (optsPtr === 0) {
      this._cleanupFunctionPtrs(cardReaderPtr, cardReaderDonePtr, scriptReaderPtr, logHandlerPtr)
      throw new Error('Failed to allocate OCG_DuelOptions struct')
    }

    // Allocate output pointer for OCG_CreateDuel (OCG_Duel* out)
    const outPtr = mod._malloc(PTR_SIZE)
    if (outPtr === 0) {
      mod._free(optsPtr)
      this._cleanupFunctionPtrs(cardReaderPtr, cardReaderDonePtr, scriptReaderPtr, logHandlerPtr)
      throw new Error('Failed to allocate output pointer')
    }

    try {
      // ------------------------------------------------------------------
      // 3. Zero the struct, then write all fields.
      // ------------------------------------------------------------------
      const heap = mod.HEAPU8

      // Zero the entire struct first to handle padding bytes.
      heap.fill(0, optsPtr, optsPtr + DUEL_OPTIONS_SIZE)

      // seed[4] — 4 × uint64_t
      for (let i = 0; i < 4; i++) {
        writeUint64LE(heap, optsPtr + DUEL_OPTIONS_SEED0 + i * 8, options.seed[i])
      }

      // flags — uint64_t
      writeUint64LE(heap, optsPtr + DUEL_OPTIONS_FLAGS, options.flags)

      // team1
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_TEAM1_LP, options.team1.startingLP)
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_TEAM1_DRAW, options.team1.startingDrawCount)
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_TEAM1_DRAW_PER_TURN, options.team1.drawCountPerTurn)

      // team2
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_TEAM2_LP, options.team2.startingLP)
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_TEAM2_DRAW, options.team2.startingDrawCount)
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_TEAM2_DRAW_PER_TURN, options.team2.drawCountPerTurn)

      // Callback pointers (payload pointers stay 0)
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_CARD_READER, cardReaderPtr)
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_PAYLOAD1, 0)
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_SCRIPT_READER, scriptReaderPtr)
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_PAYLOAD2, 0)
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_LOG_HANDLER, logHandlerPtr ?? 0)
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_PAYLOAD3, 0)
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_CARD_READER_DONE, cardReaderDonePtr)
      writeUint32LE(heap, optsPtr + DUEL_OPTIONS_PAYLOAD4, 0)

      // enableUnsafeLibraries — uint8_t
      heap[optsPtr + DUEL_OPTIONS_UNSAFE_LIBS] = options.enableUnsafeLibraries ? 1 : 0

      // ------------------------------------------------------------------
      // 4. Call OCG_CreateDuel(OCG_Duel* out, const OCG_DuelOptions* opts)
      // ------------------------------------------------------------------
      const status: OcgDuelCreationStatus = mod._OCG_CreateDuel(outPtr, optsPtr)

      if (status !== OcgDuelCreationStatus.SUCCESS) {
        this._cleanupFunctionPtrs(cardReaderPtr, cardReaderDonePtr, scriptReaderPtr, logHandlerPtr)
        throw new Error(`OCG_CreateDuel failed with status ${status} (${OcgDuelCreationStatus[status]})`)
      }

      // ------------------------------------------------------------------
      // 5. Read the duel pointer from the output location.
      // ------------------------------------------------------------------
      const duelPtr = readUint32LE(mod.HEAPU8, outPtr)

      // ------------------------------------------------------------------
      // 6. Store callbacks for cleanup on destroyDuel().
      // ------------------------------------------------------------------
      this.duelCallbacks.set(duelPtr, {
        cardReader: cardReaderPtr,
        cardReaderDone: cardReaderDonePtr,
        scriptReader: scriptReaderPtr,
        logHandler: logHandlerPtr,
      })

      return duelPtr
    } finally {
      // Always free the temporary structs regardless of success/failure.
      mod._free(optsPtr)
      mod._free(outPtr)
    }
  }

  // -------------------------------------------------------------------------
  // addCard
  // -------------------------------------------------------------------------

  /**
   * Add a card to the duel (deck-building phase, before startDuel).
   *
   * Allocates an `OCG_NewCardInfo` struct, writes the fields, calls
   * `OCG_DuelNewCard`, then frees the struct.
   */
  addCard(duelPtr: number, card: OcgNewCardInfo): void {
    const mod = this.module

    const infoPtr = mod._malloc(NEW_CARD_SIZE)
    if (infoPtr === 0) {
      throw new Error('Failed to allocate OCG_NewCardInfo struct')
    }

    try {
      const heap = mod.HEAPU8

      // Zero the struct (handles the padding bytes)
      heap.fill(0, infoPtr, infoPtr + NEW_CARD_SIZE)

      heap[infoPtr + NEW_CARD_TEAM] = card.team & 0xff
      heap[infoPtr + NEW_CARD_DUELIST] = card.duelist & 0xff
      writeUint32LE(heap, infoPtr + NEW_CARD_CODE, card.code)
      heap[infoPtr + NEW_CARD_CON] = card.con & 0xff
      writeUint32LE(heap, infoPtr + NEW_CARD_LOC, card.loc)
      writeUint32LE(heap, infoPtr + NEW_CARD_SEQ, card.seq)
      writeUint32LE(heap, infoPtr + NEW_CARD_POS, card.pos)

      mod._OCG_DuelNewCard(duelPtr, infoPtr)
    } finally {
      mod._free(infoPtr)
    }
  }

  // -------------------------------------------------------------------------
  // startDuel
  // -------------------------------------------------------------------------

  /** Start the duel after all cards have been added. */
  startDuel(duelPtr: number): void {
    this.module._OCG_StartDuel(duelPtr)
  }

  // -------------------------------------------------------------------------
  // process
  // -------------------------------------------------------------------------

  /**
   * Advance the engine by one step.
   * @returns `OcgDuelStatus` indicating whether the duel ended, needs
   *          a player response, or should be called again immediately.
   */
  process(duelPtr: number): OcgDuelStatus {
    const result = this.module._OCG_DuelProcess(duelPtr)
    return result as OcgDuelStatus
  }

  // -------------------------------------------------------------------------
  // getMessages
  // -------------------------------------------------------------------------

  /**
   * Retrieve pending message data from the engine.
   *
   * Calls `OCG_DuelGetMessage(duel, &len)`, which returns a pointer into
   * WASM memory and writes the byte length into `len`.  We then copy the
   * bytes into a new JS `ArrayBuffer` (owned by the caller).
   *
   * The returned buffer is a snapshot — subsequent engine calls may invalidate
   * the WASM-side pointer, so we always copy.
   */
  getMessages(duelPtr: number): ArrayBuffer {
    const mod = this.module

    // Allocate a 4-byte slot to receive the length output
    const lenPtr = mod._malloc(PTR_SIZE)
    if (lenPtr === 0) {
      throw new Error('Failed to allocate length output pointer')
    }

    try {
      // Zero the length slot
      mod.HEAPU8.fill(0, lenPtr, lenPtr + PTR_SIZE)

      const msgPtr = mod._OCG_DuelGetMessage(duelPtr, lenPtr)
      const length = readUint32LE(mod.HEAPU8, lenPtr)

      if (length === 0 || msgPtr === 0) {
        return new ArrayBuffer(0)
      }

      // Copy from WASM linear memory into a fresh JS ArrayBuffer
      const result = new ArrayBuffer(length)
      const dest = new Uint8Array(result)
      dest.set(mod.HEAPU8.subarray(msgPtr, msgPtr + length))
      return result
    } finally {
      mod._free(lenPtr)
    }
  }

  // -------------------------------------------------------------------------
  // setResponse
  // -------------------------------------------------------------------------

  /**
   * Submit a player's response buffer to the engine.
   *
   * Copies the JS `Uint8Array` into WASM heap, calls
   * `OCG_DuelSetResponse(duel, buf, len)`, then frees the WASM buffer.
   */
  setResponse(duelPtr: number, response: Uint8Array): void {
    const mod = this.module

    if (response.length === 0) {
      mod._OCG_DuelSetResponse(duelPtr, 0, 0)
      return
    }

    const bufPtr = mod._malloc(response.length)
    if (bufPtr === 0) {
      throw new Error(`Failed to allocate response buffer (${response.length} bytes)`)
    }

    try {
      // Copy JS bytes into WASM memory
      mod.HEAPU8.set(response, bufPtr)
      mod._OCG_DuelSetResponse(duelPtr, bufPtr, response.length)
    } finally {
      mod._free(bufPtr)
    }
  }

  // -------------------------------------------------------------------------
  // destroyDuel
  // -------------------------------------------------------------------------

  /**
   * Destroy the duel and release all associated resources.
   *
   * Calls `OCG_DestroyDuel`, then removes all registered Emscripten function
   * table entries for this duel's callbacks.
   */
  destroyDuel(duelPtr: number): void {
    this.module._OCG_DestroyDuel(duelPtr)

    const cbs = this.duelCallbacks.get(duelPtr)
    if (cbs) {
      this.module.removeFunction(cbs.cardReader)
      this.module.removeFunction(cbs.cardReaderDone)
      this.module.removeFunction(cbs.scriptReader)
      if (cbs.logHandler !== null) {
        this.module.removeFunction(cbs.logHandler)
      }
      this.duelCallbacks.delete(duelPtr)
    }
  }

  // -------------------------------------------------------------------------
  // getVersion
  // -------------------------------------------------------------------------

  /** Query the engine version. */
  getVersion(): { major: number; minor: number } {
    const mod = this.module
    const majorPtr = mod._malloc(PTR_SIZE)
    const minorPtr = mod._malloc(PTR_SIZE)
    if (majorPtr === 0 || minorPtr === 0) {
      if (majorPtr) mod._free(majorPtr)
      if (minorPtr) mod._free(minorPtr)
      throw new Error('Failed to allocate version output pointers')
    }
    try {
      mod.HEAPU8.fill(0, majorPtr, majorPtr + PTR_SIZE)
      mod.HEAPU8.fill(0, minorPtr, minorPtr + PTR_SIZE)
      mod._OCG_GetVersion(majorPtr, minorPtr)
      return {
        major: readUint32LE(mod.HEAPU8, majorPtr),
        minor: readUint32LE(mod.HEAPU8, minorPtr),
      }
    } finally {
      mod._free(majorPtr)
      mod._free(minorPtr)
    }
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  /**
   * Write an OcgCardData JS object into the WASM memory at `dataPtr`.
   *
   * OCG_CardData layout (WASM32):
   *  [ 0] uint32_t code        4 bytes
   *  [ 4] uint32_t alias       4 bytes
   *  [ 8] uint16_t* setcodes   4 bytes (pointer) — we point to a null-terminated
   *                            array we allocate separately, but per the
   *                            Emscripten calling convention the engine reads
   *                            through this pointer during the callback so we
   *                            allocate inline and the engine copies what it needs.
   *  [12] uint32_t type        4 bytes
   *  [16] uint32_t level       4 bytes
   *  [20] uint32_t attribute   4 bytes
   *  [24] uint64_t race        8 bytes
   *  [32] int32_t  attack      4 bytes
   *  [36] int32_t  defense     4 bytes
   *  [40] uint32_t lscale      4 bytes
   *  [44] uint32_t rscale      4 bytes
   *  [48] uint32_t link_marker 4 bytes
   *  [52] total size (+ possibly 4 padding after link_marker to 8-byte align due to uint64)
   *
   * Actual total: 52 bytes (the struct's largest alignment requirement is 8
   * for uint64_t, so total rounds up to 56 bytes).
   */
  private _writeCardData(dataPtr: number, card: OcgCardData): void {
    const mod = this.module
    const heap = mod.HEAPU8

    // Allocate a null-terminated uint16 array for setcodes.
    // The engine reads this pointer during the DataReader callback.
    // We allocate (count + 1) × 2 bytes and write it to the struct's setcodes field.
    const setcodeCount = card.setcodes.length
    const setcodesBufSize = (setcodeCount + 1) * 2  // +1 for null terminator
    const setcodesPtr = mod._malloc(setcodesBufSize)

    if (setcodesPtr !== 0) {
      // Write setcodes as uint16 little-endian
      for (let i = 0; i < setcodeCount; i++) {
        const sc = card.setcodes[i] & 0xffff
        heap[setcodesPtr + i * 2] = sc & 0xff
        heap[setcodesPtr + i * 2 + 1] = (sc >> 8) & 0xff
      }
      // Null terminator
      heap[setcodesPtr + setcodeCount * 2] = 0
      heap[setcodesPtr + setcodeCount * 2 + 1] = 0
    }

    // Write struct fields
    writeUint32LE(heap, dataPtr + 0, card.code)
    writeUint32LE(heap, dataPtr + 4, card.alias)
    writeUint32LE(heap, dataPtr + 8, setcodesPtr)   // pointer (4 bytes in WASM32)
    writeUint32LE(heap, dataPtr + 12, card.type)
    writeUint32LE(heap, dataPtr + 16, card.level)
    writeUint32LE(heap, dataPtr + 20, card.attribute)
    // race: uint64_t at offset 24
    writeUint64LE(heap, dataPtr + 24, card.race)
    // attack/defense: int32_t — write via Int32Array view equivalent
    writeUint32LE(heap, dataPtr + 32, card.attack >>> 0)
    writeUint32LE(heap, dataPtr + 36, card.defense >>> 0)
    writeUint32LE(heap, dataPtr + 40, card.lscale)
    writeUint32LE(heap, dataPtr + 44, card.rscale)
    writeUint32LE(heap, dataPtr + 48, card.link_marker)

    // NOTE: We deliberately do NOT free setcodesPtr here because the engine
    // reads through the pointer during this callback invocation.
    // The engine must copy data it needs before the callback returns.
    // In a production build you could track these allocations per-duel and
    // free them in destroyDuel, but for the wrapper contract the engine
    // only reads setcodes during the DataReader call, so leaking here is
    // safe for the duration of the duel. In a long-running server you should
    // free them via a DataReaderDone callback.
    //
    // TODO: track and free in DataReaderDone callback.
  }

  /** Remove all Emscripten function-table entries. */
  private _cleanupFunctionPtrs(
    cardReaderPtr: number,
    cardReaderDonePtr: number,
    scriptReaderPtr: number,
    logHandlerPtr: number | null,
  ): void {
    const mod = this.module
    mod.removeFunction(cardReaderPtr)
    mod.removeFunction(cardReaderDonePtr)
    mod.removeFunction(scriptReaderPtr)
    if (logHandlerPtr !== null) {
      mod.removeFunction(logHandlerPtr)
    }
  }
}
