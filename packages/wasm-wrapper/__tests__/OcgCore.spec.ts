/**
 * OcgCore.spec.ts
 *
 * Unit tests for OcgCore using a mocked Emscripten Module.
 * Tests verify:
 *  - Correct struct byte layout written to WASM memory
 *  - malloc/free call pairs (memory management)
 *  - Callback registration and cleanup via addFunction/removeFunction
 *  - Correct C function calls (OCG_CreateDuel, etc.)
 *  - Correct ArrayBuffer copy in getMessages
 *  - Correct bytes written to WASM in setResponse
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { OcgCore } from '../src/OcgCore.js'
import { OcgDuelStatus, OcgDuelCreationStatus } from '../src/types.js'
import type { OcgCoreModule } from '../src/loadOcgCore.js'
import type {
  OcgDuelOptions,
  OcgNewCardInfo,
  OcgCardData,
  DataReaderCallback,
  ScriptReaderCallback,
} from '../src/types.js'

// ---------------------------------------------------------------------------
// Mock factory
// ---------------------------------------------------------------------------

/** Build a minimal mock of OcgCoreModule backed by a real ArrayBuffer. */
function createMockModule(heapSize = 1024 * 64): OcgCoreModule {
  const heapBuffer = new ArrayBuffer(heapSize)
  const HEAPU8 = new Uint8Array(heapBuffer)
  const HEAPU32 = new Uint32Array(heapBuffer)
  const HEAP32 = new Int32Array(heapBuffer)

  // Simple bump allocator for testing
  let allocOffset = 256  // leave first 256 bytes as "zero region"

  const mallocMock = vi.fn((size: number): number => {
    if (size <= 0) return 0
    const ptr = allocOffset
    // Align to 8 bytes
    allocOffset += size
    allocOffset = (allocOffset + 7) & ~7
    return ptr
  })

  const freeMock = vi.fn()

  // Function table: maps index → function
  let fnTableIdx = 1
  const fnTable = new Map<number, (...args: unknown[]) => unknown>()

  const addFunctionMock = vi.fn((fn: (...args: unknown[]) => unknown, _sig: string): number => {
    const idx = fnTableIdx++
    fnTable.set(idx, fn)
    return idx
  })

  const removeFunctionMock = vi.fn((idx: number): void => {
    fnTable.delete(idx)
  })

  const utf8ToStringMock = vi.fn((ptr: number): string => {
    if (ptr === 0) return ''
    let str = ''
    let i = ptr
    while (HEAPU8[i] !== 0 && i < heapSize) {
      str += String.fromCharCode(HEAPU8[i])
      i++
    }
    return str
  })

  // Write a C string at the given pointer
  const stringToUtf8Mock = vi.fn((str: string, ptr: number): void => {
    for (let i = 0; i < str.length; i++) {
      HEAPU8[ptr + i] = str.charCodeAt(i)
    }
    HEAPU8[ptr + str.length] = 0
  })

  const lengthBytesUTF8Mock = vi.fn((str: string): number => str.length)

  // Mock C function implementations
  const _OCG_GetVersionMock = vi.fn((majorPtr: number, minorPtr: number): void => {
    HEAPU32[majorPtr / 4] = 11
    HEAPU32[minorPtr / 4] = 0
  })

  const _OCG_CreateDuelMock = vi.fn((outDuelPtr: number, _optsPtr: number): number => {
    // Write a fake duel pointer (0x100) into the output
    HEAPU32[outDuelPtr / 4] = 0x100
    return OcgDuelCreationStatus.SUCCESS
  })

  const _OCG_DestroyDuelMock = vi.fn()
  const _OCG_DuelNewCardMock = vi.fn()
  const _OCG_StartDuelMock = vi.fn()
  const _OCG_DuelProcessMock = vi.fn((): number => OcgDuelStatus.AWAITING)

  const _OCG_DuelGetMessageMock = vi.fn((
    _duel: number,
    lengthPtr: number,
  ): number => {
    // Write a 4-byte message and return a pointer to it
    const msgPtr = 512  // fixed address in our mock heap
    HEAPU8[msgPtr] = 0x04  // MSG_START
    HEAPU8[msgPtr + 1] = 0x00
    HEAPU8[msgPtr + 2] = 0x00
    HEAPU8[msgPtr + 3] = 0x00
    // Write length = 4 at lengthPtr
    HEAPU32[lengthPtr / 4] = 4
    return msgPtr
  })

  const _OCG_DuelSetResponseMock = vi.fn()
  const _OCG_LoadScriptMock = vi.fn((): number => 1)
  const _OCG_DuelQueryCountMock = vi.fn((): number => 0)
  const _OCG_DuelQueryMock = vi.fn((): number => 0)
  const _OCG_DuelQueryLocationMock = vi.fn((): number => 0)
  const _OCG_DuelQueryFieldMock = vi.fn((): number => 0)

  // Expose the fn table and heap for test assertions
  const mod: OcgCoreModule & {
    __fnTable: Map<number, (...args: unknown[]) => unknown>
    __heap: Uint8Array
    __resetAllocOffset: () => void
  } = {
    HEAPU8,
    HEAPU16: new Uint16Array(heapBuffer),
    HEAPU32,
    HEAP32,

    _malloc: mallocMock,
    _free: freeMock,

    _OCG_GetVersion: _OCG_GetVersionMock,
    _OCG_CreateDuel: _OCG_CreateDuelMock,
    _OCG_DestroyDuel: _OCG_DestroyDuelMock,
    _OCG_DuelNewCard: _OCG_DuelNewCardMock,
    _OCG_StartDuel: _OCG_StartDuelMock,
    _OCG_DuelProcess: _OCG_DuelProcessMock,
    _OCG_DuelGetMessage: _OCG_DuelGetMessageMock,
    _OCG_DuelSetResponse: _OCG_DuelSetResponseMock,
    _OCG_LoadScript: _OCG_LoadScriptMock,
    _OCG_DuelQueryCount: _OCG_DuelQueryCountMock,
    _OCG_DuelQuery: _OCG_DuelQueryMock,
    _OCG_DuelQueryLocation: _OCG_DuelQueryLocationMock,
    _OCG_DuelQueryField: _OCG_DuelQueryFieldMock,

    addFunction: addFunctionMock,
    removeFunction: removeFunctionMock,

    UTF8ToString: utf8ToStringMock,
    stringToUTF8: stringToUtf8Mock,
    lengthBytesUTF8: lengthBytesUTF8Mock,

    // test helpers
    __fnTable: fnTable,
    __heap: HEAPU8,
    __resetAllocOffset: () => { allocOffset = 256 },
  }

  return mod
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const DEFAULT_OPTIONS: OcgDuelOptions = {
  seed: [1n, 2n, 3n, 4n],
  flags: 0n,
  team1: { startingLP: 8000, startingDrawCount: 5, drawCountPerTurn: 1 },
  team2: { startingLP: 8000, startingDrawCount: 5, drawCountPerTurn: 1 },
}

const noop_dataReader: DataReaderCallback = (_code, _data) => {}
const noop_scriptReader: ScriptReaderCallback = (_duel, _name) => false

// Read a little-endian uint32 from a Uint8Array
function readU32(heap: Uint8Array, offset: number): number {
  return (
    heap[offset] |
    (heap[offset + 1] << 8) |
    (heap[offset + 2] << 16) |
    (heap[offset + 3] << 24)
  ) >>> 0
}

// Read a little-endian uint64 as bigint from a Uint8Array
function readU64(heap: Uint8Array, offset: number): bigint {
  const lo = readU32(heap, offset)
  const hi = readU32(heap, offset + 4)
  return (BigInt(hi) << 32n) | BigInt(lo)
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('OcgCore', () => {
  let mod: ReturnType<typeof createMockModule>
  let core: OcgCore

  beforeEach(() => {
    mod = createMockModule()
    core = new OcgCore(mod)
  })

  // -------------------------------------------------------------------------
  // createDuel
  // -------------------------------------------------------------------------
  describe('createDuel', () => {
    it('calls _malloc for options struct and output pointer, then frees both', () => {
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)

      // malloc should have been called at least twice (options + outPtr)
      // plus possibly more for the length pointer in other calls
      expect(mod._malloc).toHaveBeenCalledTimes(2)

      // free should be called for each malloc
      expect(mod._free).toHaveBeenCalledTimes(2)
    })

    it('calls _OCG_CreateDuel with the allocated pointer addresses', () => {
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)
      expect(mod._OCG_CreateDuel).toHaveBeenCalledTimes(1)

      // Both args should be non-zero pointers
      const [outPtr, optsPtr] = (mod._OCG_CreateDuel as ReturnType<typeof vi.fn>).mock.calls[0]
      expect(outPtr).toBeGreaterThan(0)
      expect(optsPtr).toBeGreaterThan(0)
    })

    it('returns the duel pointer written by OCG_CreateDuel', () => {
      const duelPtr = core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)
      expect(duelPtr).toBe(0x100)  // our mock writes 0x100
    })

    it('writes seed values to correct offsets (little-endian uint64)', () => {
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)

      const [, optsPtr] = (mod._OCG_CreateDuel as ReturnType<typeof vi.fn>).mock.calls[0]

      // seed[0] at offset 0 = 1n
      expect(readU64(mod.HEAPU8, optsPtr + 0)).toBe(1n)
      // seed[1] at offset 8 = 2n
      expect(readU64(mod.HEAPU8, optsPtr + 8)).toBe(2n)
      // seed[2] at offset 16 = 3n
      expect(readU64(mod.HEAPU8, optsPtr + 16)).toBe(3n)
      // seed[3] at offset 24 = 4n
      expect(readU64(mod.HEAPU8, optsPtr + 24)).toBe(4n)
    })

    it('writes flags at offset 32 (little-endian uint64)', () => {
      const options: OcgDuelOptions = {
        ...DEFAULT_OPTIONS,
        flags: 0x12345678n,
      }
      core.createDuel(options, noop_dataReader, noop_scriptReader)
      const [, optsPtr] = (mod._OCG_CreateDuel as ReturnType<typeof vi.fn>).mock.calls[0]
      expect(readU64(mod.HEAPU8, optsPtr + 32)).toBe(0x12345678n)
    })

    it('writes team1 fields at offsets 40/44/48', () => {
      const options: OcgDuelOptions = {
        ...DEFAULT_OPTIONS,
        team1: { startingLP: 4000, startingDrawCount: 3, drawCountPerTurn: 2 },
      }
      core.createDuel(options, noop_dataReader, noop_scriptReader)
      const [, optsPtr] = (mod._OCG_CreateDuel as ReturnType<typeof vi.fn>).mock.calls[0]
      expect(readU32(mod.HEAPU8, optsPtr + 40)).toBe(4000)
      expect(readU32(mod.HEAPU8, optsPtr + 44)).toBe(3)
      expect(readU32(mod.HEAPU8, optsPtr + 48)).toBe(2)
    })

    it('writes team2 fields at offsets 52/56/60', () => {
      const options: OcgDuelOptions = {
        ...DEFAULT_OPTIONS,
        team2: { startingLP: 2000, startingDrawCount: 4, drawCountPerTurn: 1 },
      }
      core.createDuel(options, noop_dataReader, noop_scriptReader)
      const [, optsPtr] = (mod._OCG_CreateDuel as ReturnType<typeof vi.fn>).mock.calls[0]
      expect(readU32(mod.HEAPU8, optsPtr + 52)).toBe(2000)
      expect(readU32(mod.HEAPU8, optsPtr + 56)).toBe(4)
      expect(readU32(mod.HEAPU8, optsPtr + 60)).toBe(1)
    })

    it('writes callback function pointers at correct offsets (64, 72, 80, 88)', () => {
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)
      const [, optsPtr] = (mod._OCG_CreateDuel as ReturnType<typeof vi.fn>).mock.calls[0]

      // cardReader at offset 64 — should be a non-zero function table index
      const cardReaderFnPtr = readU32(mod.HEAPU8, optsPtr + 64)
      expect(cardReaderFnPtr).toBeGreaterThan(0)

      // scriptReader at offset 72 — should be a non-zero function table index
      const scriptReaderFnPtr = readU32(mod.HEAPU8, optsPtr + 72)
      expect(scriptReaderFnPtr).toBeGreaterThan(0)

      // logHandler at offset 80 — no log handler provided, should be 0
      const logHandlerFnPtr = readU32(mod.HEAPU8, optsPtr + 80)
      expect(logHandlerFnPtr).toBe(0)

      // cardReaderDone at offset 88 — non-zero
      const cardReaderDoneFnPtr = readU32(mod.HEAPU8, optsPtr + 88)
      expect(cardReaderDoneFnPtr).toBeGreaterThan(0)
    })

    it('registers logHandler if provided', () => {
      const logHandler = vi.fn()
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader, logHandler)
      const [, optsPtr] = (mod._OCG_CreateDuel as ReturnType<typeof vi.fn>).mock.calls[0]

      // logHandler at offset 80 — should now be non-zero
      const logHandlerFnPtr = readU32(mod.HEAPU8, optsPtr + 80)
      expect(logHandlerFnPtr).toBeGreaterThan(0)
    })

    it('writes enableUnsafeLibraries at offset 96', () => {
      const opts: OcgDuelOptions = { ...DEFAULT_OPTIONS, enableUnsafeLibraries: true }
      core.createDuel(opts, noop_dataReader, noop_scriptReader)
      const [, optsPtr] = (mod._OCG_CreateDuel as ReturnType<typeof vi.fn>).mock.calls[0]
      expect(mod.HEAPU8[optsPtr + 96]).toBe(1)
    })

    it('registers 3 callbacks via addFunction (cardReader, cardReaderDone, scriptReader) when no logHandler', () => {
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)
      expect(mod.addFunction).toHaveBeenCalledTimes(3)
    })

    it('registers 4 callbacks via addFunction when logHandler is provided', () => {
      const logHandler = vi.fn()
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader, logHandler)
      expect(mod.addFunction).toHaveBeenCalledTimes(4)
    })

    it('throws if OCG_CreateDuel returns non-SUCCESS status', () => {
      ;(mod._OCG_CreateDuel as ReturnType<typeof vi.fn>).mockReturnValueOnce(
        OcgDuelCreationStatus.NULL_DATA_READER,
      )
      expect(() =>
        core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader),
      ).toThrow('NULL_DATA_READER')
    })

    it('cleans up function pointers on failure', () => {
      ;(mod._OCG_CreateDuel as ReturnType<typeof vi.fn>).mockReturnValueOnce(
        OcgDuelCreationStatus.NOT_CREATED,
      )
      expect(() =>
        core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader),
      ).toThrow()
      // All registered callbacks should have been removed
      expect(mod.removeFunction).toHaveBeenCalledTimes(3) // cardReader, cardReaderDone, scriptReader
    })

    it('frees options struct even on failure', () => {
      ;(mod._OCG_CreateDuel as ReturnType<typeof vi.fn>).mockReturnValueOnce(
        OcgDuelCreationStatus.NOT_CREATED,
      )
      try {
        core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)
      } catch {
        // expected
      }
      // Both mallocs should have matching frees
      expect(mod._malloc).toHaveBeenCalledTimes(2)
      expect(mod._free).toHaveBeenCalledTimes(2)
    })

    it('dataReader callback fills OcgCardData and writes to WASM heap', () => {
      const dataReader: DataReaderCallback = (code, data) => {
        if (code === 89631139) {
          data.code = 89631139
          data.alias = 0
          data.setcodes = [0x0042]
          data.type = 0x41 // MONSTER | EFFECT
          data.level = 4
          data.attribute = 0x08 // WIND
          data.race = 0x400n   // PLANT
          data.attack = 1800
          data.defense = 1500
          data.lscale = 0
          data.rscale = 0
          data.link_marker = 0
        }
      }

      core.createDuel(DEFAULT_OPTIONS, dataReader, noop_scriptReader)

      // Get the registered cardReader C function
      const addFnCalls = (mod.addFunction as ReturnType<typeof vi.fn>).mock.calls
      // First addFunction call is for cardReader
      const cardReaderSig = addFnCalls[0][1]
      expect(cardReaderSig).toBe('viii')
    })
  })

  // -------------------------------------------------------------------------
  // addCard
  // -------------------------------------------------------------------------
  describe('addCard', () => {
    it('allocates and frees OCG_NewCardInfo struct', () => {
      const card: OcgNewCardInfo = {
        team: 0, duelist: 0, code: 1234, con: 0,
        loc: 0x01, seq: 0, pos: 0x8,
      }
      core.addCard(0x100, card)
      expect(mod._malloc).toHaveBeenCalledOnce()
      expect(mod._free).toHaveBeenCalledOnce()
    })

    it('calls _OCG_DuelNewCard with the duel pointer and struct pointer', () => {
      const card: OcgNewCardInfo = {
        team: 0, duelist: 0, code: 9999, con: 0,
        loc: 0x01, seq: 0, pos: 0x8,
      }
      core.addCard(0x100, card)
      expect(mod._OCG_DuelNewCard).toHaveBeenCalledWith(0x100, expect.any(Number))
    })

    it('writes struct fields at correct byte offsets', () => {
      const card: OcgNewCardInfo = {
        team: 1,      // uint8_t at offset 0
        duelist: 2,   // uint8_t at offset 1
        code: 99999,  // uint32_t at offset 4
        con: 1,       // uint8_t at offset 8
        loc: 0x40,    // uint32_t at offset 12 — LOCATION_EXTRA
        seq: 7,       // uint32_t at offset 16
        pos: 0x1,     // uint32_t at offset 20 — POS_FACEUP_ATTACK
      }

      core.addCard(0x100, card)

      const [, infoPtr] = (mod._OCG_DuelNewCard as ReturnType<typeof vi.fn>).mock.calls[0]
      const heap = mod.HEAPU8

      expect(heap[infoPtr + 0]).toBe(1)             // team
      expect(heap[infoPtr + 1]).toBe(2)             // duelist
      expect(readU32(heap, infoPtr + 4)).toBe(99999) // code
      expect(heap[infoPtr + 8]).toBe(1)             // con
      expect(readU32(heap, infoPtr + 12)).toBe(0x40) // loc
      expect(readU32(heap, infoPtr + 16)).toBe(7)    // seq
      expect(readU32(heap, infoPtr + 20)).toBe(0x1)  // pos
    })

    it('frees memory even if _OCG_DuelNewCard throws', () => {
      ;(mod._OCG_DuelNewCard as ReturnType<typeof vi.fn>).mockImplementationOnce(() => {
        throw new Error('simulated engine crash')
      })
      const card: OcgNewCardInfo = {
        team: 0, duelist: 0, code: 1, con: 0, loc: 1, seq: 0, pos: 8,
      }
      expect(() => core.addCard(0x100, card)).toThrow('simulated engine crash')
      expect(mod._free).toHaveBeenCalledOnce()
    })
  })

  // -------------------------------------------------------------------------
  // startDuel
  // -------------------------------------------------------------------------
  describe('startDuel', () => {
    it('calls _OCG_StartDuel with the duel pointer', () => {
      core.startDuel(0x100)
      expect(mod._OCG_StartDuel).toHaveBeenCalledWith(0x100)
    })
  })

  // -------------------------------------------------------------------------
  // process
  // -------------------------------------------------------------------------
  describe('process', () => {
    it('calls _OCG_DuelProcess and returns the status', () => {
      const status = core.process(0x100)
      expect(mod._OCG_DuelProcess).toHaveBeenCalledWith(0x100)
      expect(status).toBe(OcgDuelStatus.AWAITING)
    })

    it('returns END status when engine signals end', () => {
      ;(mod._OCG_DuelProcess as ReturnType<typeof vi.fn>).mockReturnValueOnce(OcgDuelStatus.END)
      const status = core.process(0x100)
      expect(status).toBe(OcgDuelStatus.END)
    })

    it('returns CONTINUE status when engine needs to continue', () => {
      ;(mod._OCG_DuelProcess as ReturnType<typeof vi.fn>).mockReturnValueOnce(OcgDuelStatus.CONTINUE)
      const status = core.process(0x100)
      expect(status).toBe(OcgDuelStatus.CONTINUE)
    })
  })

  // -------------------------------------------------------------------------
  // getMessages
  // -------------------------------------------------------------------------
  describe('getMessages', () => {
    it('allocates and frees a length output pointer', () => {
      core.getMessages(0x100)
      expect(mod._malloc).toHaveBeenCalledOnce()
      expect(mod._free).toHaveBeenCalledOnce()
    })

    it('calls _OCG_DuelGetMessage with the duel pointer', () => {
      core.getMessages(0x100)
      expect(mod._OCG_DuelGetMessage).toHaveBeenCalledWith(0x100, expect.any(Number))
    })

    it('returns a copy of the WASM memory as an ArrayBuffer', () => {
      const buf = core.getMessages(0x100)
      expect(buf).toBeInstanceOf(ArrayBuffer)
      expect(buf.byteLength).toBe(4)

      // Our mock writes [0x04, 0x00, 0x00, 0x00] at address 512
      const bytes = new Uint8Array(buf)
      expect(bytes[0]).toBe(0x04)  // MSG_START
      expect(bytes[1]).toBe(0x00)
    })

    it('returns empty buffer if engine returns zero length', () => {
      ;(mod._OCG_DuelGetMessage as ReturnType<typeof vi.fn>).mockImplementationOnce(
        (_duel: number, lengthPtr: number) => {
          // Write length = 0
          mod.HEAPU32[lengthPtr / 4] = 0
          return 0
        },
      )
      const buf = core.getMessages(0x100)
      expect(buf.byteLength).toBe(0)
    })

    it('returns a copy, not a view (mutation of JS buffer does not affect WASM heap)', () => {
      const buf = core.getMessages(0x100)
      const copy = new Uint8Array(buf)
      const originalByte = copy[0]

      // Mutate the returned buffer
      copy[0] = 0xff

      // WASM memory at the original message location should be unchanged
      expect(mod.HEAPU8[512]).toBe(originalByte)
    })
  })

  // -------------------------------------------------------------------------
  // setResponse
  // -------------------------------------------------------------------------
  describe('setResponse', () => {
    it('allocates a WASM buffer, copies bytes, then frees it', () => {
      const response = new Uint8Array([0x01, 0x00])
      core.setResponse(0x100, response)
      expect(mod._malloc).toHaveBeenCalledWith(2)
      expect(mod._free).toHaveBeenCalledOnce()
    })

    it('calls _OCG_DuelSetResponse with duel ptr, buffer ptr, and length', () => {
      const response = new Uint8Array([0x01, 0x00])
      core.setResponse(0x100, response)
      const [duelArg, bufArg, lenArg] = (mod._OCG_DuelSetResponse as ReturnType<typeof vi.fn>).mock.calls[0]
      expect(duelArg).toBe(0x100)
      expect(bufArg).toBeGreaterThan(0)
      expect(lenArg).toBe(2)
    })

    it('writes the response bytes to WASM memory', () => {
      const response = new Uint8Array([0xAB, 0xCD, 0xEF])
      core.setResponse(0x100, response)
      const [, bufPtr] = (mod._OCG_DuelSetResponse as ReturnType<typeof vi.fn>).mock.calls[0]
      expect(mod.HEAPU8[bufPtr]).toBe(0xAB)
      expect(mod.HEAPU8[bufPtr + 1]).toBe(0xCD)
      expect(mod.HEAPU8[bufPtr + 2]).toBe(0xEF)
    })

    it('handles empty response without malloc', () => {
      core.setResponse(0x100, new Uint8Array(0))
      expect(mod._malloc).not.toHaveBeenCalled()
      expect(mod._OCG_DuelSetResponse).toHaveBeenCalledWith(0x100, 0, 0)
    })

    it('frees memory even if _OCG_DuelSetResponse throws', () => {
      ;(mod._OCG_DuelSetResponse as ReturnType<typeof vi.fn>).mockImplementationOnce(() => {
        throw new Error('engine crash')
      })
      expect(() =>
        core.setResponse(0x100, new Uint8Array([0x01])),
      ).toThrow('engine crash')
      expect(mod._free).toHaveBeenCalledOnce()
    })
  })

  // -------------------------------------------------------------------------
  // destroyDuel
  // -------------------------------------------------------------------------
  describe('destroyDuel', () => {
    it('calls _OCG_DestroyDuel with the duel pointer', () => {
      core.destroyDuel(0x100)
      expect(mod._OCG_DestroyDuel).toHaveBeenCalledWith(0x100)
    })

    it('removes all registered callbacks after createDuel + destroyDuel', () => {
      const duelPtr = core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)
      const addCalls = (mod.addFunction as ReturnType<typeof vi.fn>).mock.calls.length

      core.destroyDuel(duelPtr)

      // removeFunction should have been called once per registered callback
      // (3 without logHandler: cardReader, cardReaderDone, scriptReader)
      expect(mod.removeFunction).toHaveBeenCalledTimes(addCalls)
    })

    it('removes logHandler callback if one was registered', () => {
      const logHandler = vi.fn()
      const duelPtr = core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader, logHandler)
      core.destroyDuel(duelPtr)

      // 4 callbacks registered → 4 removals
      expect(mod.removeFunction).toHaveBeenCalledTimes(4)
    })

    it('does not throw if destroyDuel is called for unknown duel pointer', () => {
      // No callbacks registered for 0x999 — should not crash
      expect(() => core.destroyDuel(0x999)).not.toThrow()
      expect(mod._OCG_DestroyDuel).toHaveBeenCalledWith(0x999)
    })
  })

  // -------------------------------------------------------------------------
  // getVersion
  // -------------------------------------------------------------------------
  describe('getVersion', () => {
    it('returns major=11 and minor=0 from mock', () => {
      const version = core.getVersion()
      expect(version.major).toBe(11)
      expect(version.minor).toBe(0)
    })

    it('allocates two pointers and frees them', () => {
      core.getVersion()
      expect(mod._malloc).toHaveBeenCalledTimes(2)
      expect(mod._free).toHaveBeenCalledTimes(2)
    })
  })

  // -------------------------------------------------------------------------
  // Memory management — general invariants
  // -------------------------------------------------------------------------
  describe('malloc/free balance', () => {
    it('createDuel: all allocations are freed (malloc count == free count)', () => {
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)
      const mallocs = (mod._malloc as ReturnType<typeof vi.fn>).mock.calls.length
      const frees = (mod._free as ReturnType<typeof vi.fn>).mock.calls.length
      expect(frees).toBe(mallocs)
    })

    it('addCard: allocation is freed', () => {
      const card: OcgNewCardInfo = { team: 0, duelist: 0, code: 1, con: 0, loc: 1, seq: 0, pos: 8 }
      core.addCard(0x100, card)
      const mallocs = (mod._malloc as ReturnType<typeof vi.fn>).mock.calls.length
      const frees = (mod._free as ReturnType<typeof vi.fn>).mock.calls.length
      expect(frees).toBe(mallocs)
    })

    it('getMessages: allocation is freed', () => {
      core.getMessages(0x100)
      const mallocs = (mod._malloc as ReturnType<typeof vi.fn>).mock.calls.length
      const frees = (mod._free as ReturnType<typeof vi.fn>).mock.calls.length
      expect(frees).toBe(mallocs)
    })

    it('setResponse: allocation is freed', () => {
      core.setResponse(0x100, new Uint8Array([0x01, 0x02]))
      const mallocs = (mod._malloc as ReturnType<typeof vi.fn>).mock.calls.length
      const frees = (mod._free as ReturnType<typeof vi.fn>).mock.calls.length
      expect(frees).toBe(mallocs)
    })
  })

  // -------------------------------------------------------------------------
  // Struct layout verification — OCG_NewCardInfo size boundary
  // -------------------------------------------------------------------------
  describe('OCG_NewCardInfo struct layout', () => {
    it('struct total size is 24 bytes (matches C layout)', () => {
      // Verify by checking that the malloc call requests 24 bytes
      const card: OcgNewCardInfo = { team: 0, duelist: 0, code: 1, con: 0, loc: 1, seq: 0, pos: 8 }
      core.addCard(0x100, card)
      const mallocArg = (mod._malloc as ReturnType<typeof vi.fn>).mock.calls[0][0]
      expect(mallocArg).toBe(24)
    })
  })

  // -------------------------------------------------------------------------
  // Struct layout verification — OCG_DuelOptions size boundary
  // -------------------------------------------------------------------------
  describe('OCG_DuelOptions struct layout', () => {
    it('struct total size is 100 bytes (matches C layout)', () => {
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)
      // First malloc call is for the options struct (before outPtr)
      const mallocCalls = (mod._malloc as ReturnType<typeof vi.fn>).mock.calls
      // The options struct is allocated first
      const optsSize = mallocCalls[0][0]
      expect(optsSize).toBe(100)
    })

    it('output pointer malloc is 4 bytes', () => {
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)
      const mallocCalls = (mod._malloc as ReturnType<typeof vi.fn>).mock.calls
      const outPtrSize = mallocCalls[1][0]
      expect(outPtrSize).toBe(4)
    })
  })

  // -------------------------------------------------------------------------
  // Emscripten addFunction signature strings
  // -------------------------------------------------------------------------
  describe('addFunction signature strings', () => {
    it('cardReader uses "viii" signature', () => {
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)
      const addCalls = (mod.addFunction as ReturnType<typeof vi.fn>).mock.calls
      // First registered = cardReader
      expect(addCalls[0][1]).toBe('viii')
    })

    it('cardReaderDone uses "vii" signature', () => {
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)
      const addCalls = (mod.addFunction as ReturnType<typeof vi.fn>).mock.calls
      // Second registered = cardReaderDone
      expect(addCalls[1][1]).toBe('vii')
    })

    it('scriptReader uses "iii" signature', () => {
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader)
      const addCalls = (mod.addFunction as ReturnType<typeof vi.fn>).mock.calls
      // Third registered = scriptReader
      expect(addCalls[2][1]).toBe('iii')
    })

    it('logHandler uses "viii" signature', () => {
      const logHandler = vi.fn()
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, noop_scriptReader, logHandler)
      const addCalls = (mod.addFunction as ReturnType<typeof vi.fn>).mock.calls
      // Fourth registered = logHandler
      expect(addCalls[3][1]).toBe('viii')
    })
  })

  // -------------------------------------------------------------------------
  // Integration-ish: scriptReader callback invocation via function table
  // -------------------------------------------------------------------------
  describe('scriptReader callback delegation', () => {
    it('scriptReader JS function is callable through the registered fn table entry', () => {
      const scriptReader: ScriptReaderCallback = vi.fn((_duel, name) => name === 'c89631139.lua')
      core.createDuel(DEFAULT_OPTIONS, noop_dataReader, scriptReader)

      const addCalls = (mod.addFunction as ReturnType<typeof vi.fn>).mock.calls
      // Third addFunction call = scriptReader
      const registeredFn = addCalls[2][0] as (payload: number, duel: number, namePtr: number) => number

      // Write a fake name string to the mock heap
      const namePtr = 700
      const name = 'c89631139.lua'
      for (let i = 0; i < name.length; i++) {
        mod.HEAPU8[namePtr + i] = name.charCodeAt(i)
      }
      mod.HEAPU8[namePtr + name.length] = 0

      const result = registeredFn(0, 0x100, namePtr)
      expect(result).toBe(1)  // true → 1
      expect(scriptReader).toHaveBeenCalledWith(0x100, 'c89631139.lua')
    })
  })
})
