import { describe, it, expect } from 'vitest'
import {
  encodeCardSelection,
  encodeCancel,
  encodeYesNo,
  encodePosition,
  encodeChainSelection,
  encodeOption,
  encodePlace,
  encodeBattleCmd,
  encodeIdleCmd,
  encodeUnselectCard,
} from '../src/encoder.js'

// ---------------------------------------------------------------------------
// Helper: read a uint32 LE from a Uint8Array at offset
// ---------------------------------------------------------------------------
function readU32(arr: Uint8Array, offset = 0): number {
  return (
    arr[offset]! |
    (arr[offset + 1]! << 8) |
    (arr[offset + 2]! << 16) |
    (arr[offset + 3]! << 24)
  )
}

function readI32(arr: Uint8Array, offset = 0): number {
  const unsigned = readU32(arr, offset)
  return unsigned | 0 // convert to signed
}

// ---------------------------------------------------------------------------
// encodeCardSelection
// ---------------------------------------------------------------------------
describe('encodeCardSelection', () => {
  it('encodes empty selection (count=0)', () => {
    const result = encodeCardSelection([])
    // type=0 (4 bytes) + count=0 (4 bytes) = 8 bytes
    expect(result.byteLength).toBe(8)
    expect(readI32(result, 0)).toBe(0) // type
    expect(readI32(result, 4)).toBe(0) // count
  })

  it('encodes a single card selection', () => {
    const result = encodeCardSelection([2])
    expect(result.byteLength).toBe(12) // 4+4+4
    expect(readI32(result, 0)).toBe(0) // type=0
    expect(readU32(result, 4)).toBe(1) // count=1
    expect(readU32(result, 8)).toBe(2) // index=2
  })

  it('encodes multiple card selections', () => {
    const result = encodeCardSelection([0, 3, 5])
    expect(result.byteLength).toBe(20) // 4+4+3*4
    expect(readU32(result, 4)).toBe(3)  // count=3
    expect(readU32(result, 8)).toBe(0)
    expect(readU32(result, 12)).toBe(3)
    expect(readU32(result, 16)).toBe(5)
  })
})

// ---------------------------------------------------------------------------
// encodeCancel
// ---------------------------------------------------------------------------
describe('encodeCancel', () => {
  it('encodes -1 as cancel signal', () => {
    const result = encodeCancel()
    expect(result.byteLength).toBe(4)
    expect(readI32(result, 0)).toBe(-1)
  })
})

// ---------------------------------------------------------------------------
// encodeYesNo
// ---------------------------------------------------------------------------
describe('encodeYesNo', () => {
  it('encodes yes (1)', () => {
    const result = encodeYesNo(true)
    expect(result.byteLength).toBe(4)
    expect(readI32(result, 0)).toBe(1)
  })

  it('encodes no (0)', () => {
    const result = encodeYesNo(false)
    expect(readI32(result, 0)).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// encodePosition
// ---------------------------------------------------------------------------
describe('encodePosition', () => {
  it('encodes faceup attack position (0x01)', () => {
    const result = encodePosition(0x01)
    expect(readI32(result, 0)).toBe(0x01)
  })

  it('encodes facedown defense position (0x08)', () => {
    const result = encodePosition(0x08)
    expect(readI32(result, 0)).toBe(0x08)
  })
})

// ---------------------------------------------------------------------------
// encodeChainSelection
// ---------------------------------------------------------------------------
describe('encodeChainSelection', () => {
  it('encodes chain index 0', () => {
    const result = encodeChainSelection(0)
    expect(readI32(result, 0)).toBe(0)
  })

  it('encodes chain index 2', () => {
    const result = encodeChainSelection(2)
    expect(readI32(result, 0)).toBe(2)
  })

  it('encodes -1 for no activation', () => {
    const result = encodeChainSelection(-1)
    expect(readI32(result, 0)).toBe(-1)
  })
})

// ---------------------------------------------------------------------------
// encodeOption
// ---------------------------------------------------------------------------
describe('encodeOption', () => {
  it('encodes option index 0', () => {
    const result = encodeOption(0)
    expect(readI32(result, 0)).toBe(0)
  })

  it('encodes option index 2', () => {
    const result = encodeOption(2)
    expect(readI32(result, 0)).toBe(2)
  })
})

// ---------------------------------------------------------------------------
// encodePlace
// ---------------------------------------------------------------------------
describe('encodePlace', () => {
  it('encodes a single place selection', () => {
    // player=0, location=LOCATION_MZONE(0x04), sequence=2
    const result = encodePlace([{ player: 0, location: 0x04, sequence: 2 }])
    expect(result.byteLength).toBe(3)
    expect(result[0]).toBe(0)    // player
    expect(result[1]).toBe(0x04) // location
    expect(result[2]).toBe(2)    // sequence
  })

  it('encodes multiple place selections', () => {
    const result = encodePlace([
      { player: 0, location: 0x04, sequence: 0 },
      { player: 1, location: 0x08, sequence: 3 },
    ])
    expect(result.byteLength).toBe(6)
    expect(result[0]).toBe(0)
    expect(result[1]).toBe(0x04)
    expect(result[2]).toBe(0)
    expect(result[3]).toBe(1)
    expect(result[4]).toBe(0x08)
    expect(result[5]).toBe(3)
  })
})

// ---------------------------------------------------------------------------
// encodeBattleCmd
// ---------------------------------------------------------------------------
describe('encodeBattleCmd', () => {
  it('encodes activate (type=0, index=1)', () => {
    const result = encodeBattleCmd(0, 1)
    // bits 0-15 = 0, bits 16-31 = 1
    const val = readI32(result, 0)
    expect(val & 0xffff).toBe(0)
    expect((val >> 16) & 0xffff).toBe(1)
  })

  it('encodes attack (type=1, index=0)', () => {
    const result = encodeBattleCmd(1, 0)
    const val = readI32(result, 0)
    expect(val & 0xffff).toBe(1)
    expect((val >> 16) & 0xffff).toBe(0)
  })

  it('encodes to M2 (type=2, index=0)', () => {
    const result = encodeBattleCmd(2, 0)
    const val = readI32(result, 0)
    expect(val & 0xffff).toBe(2)
  })

  it('encodes to EP (type=3, index=0)', () => {
    const result = encodeBattleCmd(3, 0)
    const val = readI32(result, 0)
    expect(val & 0xffff).toBe(3)
  })
})

// ---------------------------------------------------------------------------
// encodeIdleCmd
// ---------------------------------------------------------------------------
describe('encodeIdleCmd', () => {
  it('encodes summon (type=0, index=2)', () => {
    const result = encodeIdleCmd(0, 2)
    const val = readI32(result, 0)
    expect(val & 0xffff).toBe(0)
    expect((val >> 16) & 0xffff).toBe(2)
  })

  it('encodes special summon (type=1, index=0)', () => {
    const result = encodeIdleCmd(1, 0)
    const val = readI32(result, 0)
    expect(val & 0xffff).toBe(1)
  })

  it('encodes to Battle Phase (type=6, index=0)', () => {
    const result = encodeIdleCmd(6, 0)
    const val = readI32(result, 0)
    expect(val & 0xffff).toBe(6)
  })

  it('encodes to End Phase (type=7, index=0)', () => {
    const result = encodeIdleCmd(7, 0)
    const val = readI32(result, 0)
    expect(val & 0xffff).toBe(7)
  })
})

// ---------------------------------------------------------------------------
// encodeUnselectCard
// ---------------------------------------------------------------------------
describe('encodeUnselectCard', () => {
  it('encodes a card selection (index >= 0)', () => {
    const result = encodeUnselectCard(3)
    expect(result.byteLength).toBe(8)
    expect(readI32(result, 0)).toBe(1) // type = 1 (make selection)
    expect(readI32(result, 4)).toBe(3) // card index
  })

  it('encodes cancel/finish (index < 0)', () => {
    const result = encodeUnselectCard(-1)
    expect(result.byteLength).toBe(4)
    expect(readI32(result, 0)).toBe(-1)
  })
})
