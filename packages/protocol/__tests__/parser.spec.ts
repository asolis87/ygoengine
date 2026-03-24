import { describe, it, expect } from 'vitest'
import { parseMessage, parseMessages } from '../src/parser.js'
import { MessageType } from '../src/constants.js'
import type { DrawMessage, DamageMessage, MoveMessage, AttackMessage, NewTurnMessage, NewPhaseMessage, WinMessage, SelectCardMessage, SelectChainMessage, ChainingMessage, RawMessage } from '../src/types.js'

// ---------------------------------------------------------------------------
// Binary fixture helpers
// ---------------------------------------------------------------------------

/**
 * Build a binary buffer with a message type byte followed by raw bytes.
 * We manually construct the exact binary format that YGOCore produces.
 */
function buildBuffer(bytes: number[]): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.length)
  const view = new DataView(buf)
  bytes.forEach((b, i) => view.setUint8(i, b))
  return buf
}

/** Write a uint32 little-endian into a byte array at offset */
function u32(n: number): number[] {
  return [
    n & 0xff,
    (n >> 8) & 0xff,
    (n >> 16) & 0xff,
    (n >> 24) & 0xff,
  ]
}

/** Write a uint16 little-endian into a byte array at offset */
function u16(n: number): number[] {
  return [n & 0xff, (n >> 8) & 0xff]
}

/** Write a loc_info: u8 ctrl, u8 loc, u32 seq, u32 pos */
function locInfo(ctrl: number, loc: number, seq: number, pos: number): number[] {
  return [ctrl, loc, ...u32(seq), ...u32(pos)]
}

// ---------------------------------------------------------------------------
// MSG_NEW_TURN (40)
// ---------------------------------------------------------------------------
describe('MSG_NEW_TURN', () => {
  it('parses turn player', () => {
    // [uint8 type=40][uint8 player=1]
    const buf = buildBuffer([40, 1])
    const msg = parseMessage(buf) as NewTurnMessage
    expect(msg.type).toBe(MessageType.MSG_NEW_TURN)
    expect(msg.player).toBe(1)
  })

  it('parses player 0', () => {
    const buf = buildBuffer([40, 0])
    const msg = parseMessage(buf) as NewTurnMessage
    expect(msg.player).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// MSG_NEW_PHASE (41)
// ---------------------------------------------------------------------------
describe('MSG_NEW_PHASE', () => {
  it('parses phase value', () => {
    // [uint8 type=41][uint16 phase=0x04 (MAIN1)] — little-endian
    const buf = buildBuffer([41, 0x04, 0x00])
    const msg = parseMessage(buf) as NewPhaseMessage
    expect(msg.type).toBe(MessageType.MSG_NEW_PHASE)
    expect(msg.phase).toBe(0x04) // PHASE_MAIN1
  })

  it('parses PHASE_BATTLE_STEP', () => {
    const buf = buildBuffer([41, ...u16(0x10)])
    const msg = parseMessage(buf) as NewPhaseMessage
    expect(msg.phase).toBe(0x10)
  })
})

// ---------------------------------------------------------------------------
// MSG_WIN (5)
// ---------------------------------------------------------------------------
describe('MSG_WIN', () => {
  it('parses winner and reason', () => {
    // [uint8 type=5][uint8 winner=0][uint8 reason=1]
    const buf = buildBuffer([5, 0, 1])
    const msg = parseMessage(buf) as WinMessage
    expect(msg.type).toBe(MessageType.MSG_WIN)
    expect(msg.winner).toBe(0)
    expect(msg.reason).toBe(1)
  })

  it('parses draw (PLAYER_NONE=2)', () => {
    const buf = buildBuffer([5, 2, 0])
    const msg = parseMessage(buf) as WinMessage
    expect(msg.winner).toBe(2)
  })
})

// ---------------------------------------------------------------------------
// MSG_DRAW (90)
// ---------------------------------------------------------------------------
describe('MSG_DRAW', () => {
  it('parses a draw of 2 cards', () => {
    // [uint8 type=90][uint8 player=0][uint32 count=2]
    // [uint32 code1=89631139][uint32 pos1=0x01]
    // [uint32 code2=46986414][uint32 pos2=0x01]
    const bytes = [
      90,               // type
      0,                // player
      ...u32(2),        // count = 2
      ...u32(89631139), // card 1 code (Dark Magician)
      ...u32(0x01),     // card 1 position (FACEUP_ATTACK)
      ...u32(46986414), // card 2 code
      ...u32(0x01),     // card 2 position
    ]
    const msg = parseMessage(buildBuffer(bytes)) as DrawMessage
    expect(msg.type).toBe(MessageType.MSG_DRAW)
    expect(msg.player).toBe(0)
    expect(msg.cards).toHaveLength(2)
    expect(msg.cards[0]!.code).toBe(89631139)
    expect(msg.cards[0]!.position).toBe(0x01)
    expect(msg.cards[1]!.code).toBe(46986414)
  })

  it('parses empty draw (count=0)', () => {
    const bytes = [90, 1, ...u32(0)]
    const msg = parseMessage(buildBuffer(bytes)) as DrawMessage
    expect(msg.player).toBe(1)
    expect(msg.cards).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// MSG_DAMAGE (91)
// ---------------------------------------------------------------------------
describe('MSG_DAMAGE', () => {
  it('parses player and amount', () => {
    // [uint8 type=91][uint8 player=1][uint32 amount=1000]
    const bytes = [91, 1, ...u32(1000)]
    const msg = parseMessage(buildBuffer(bytes)) as DamageMessage
    expect(msg.type).toBe(MessageType.MSG_DAMAGE)
    expect(msg.player).toBe(1)
    expect(msg.amount).toBe(1000)
  })
})

// ---------------------------------------------------------------------------
// MSG_RECOVER (92)
// ---------------------------------------------------------------------------
describe('MSG_RECOVER', () => {
  it('parses player and amount', () => {
    const bytes = [92, 0, ...u32(500)]
    const msg = parseMessage(buildBuffer(bytes))
    expect(msg.type).toBe(MessageType.MSG_RECOVER)
    if (msg.type === MessageType.MSG_RECOVER) {
      expect(msg.player).toBe(0)
      expect(msg.amount).toBe(500)
    }
  })
})

// ---------------------------------------------------------------------------
// MSG_MOVE (50)
// ---------------------------------------------------------------------------
describe('MSG_MOVE', () => {
  it('parses a card move', () => {
    // [uint8 type=50]
    // [uint32 code]
    // [loc_info from: ctrl=0, loc=0x01(DECK), seq=0, pos=0x08]
    // [loc_info to:   ctrl=0, loc=0x02(HAND), seq=0, pos=0x01]
    // [uint32 reason=0x01]
    const bytes = [
      50,
      ...u32(89631139),
      ...locInfo(0, 0x01, 0, 0x08), // from deck
      ...locInfo(0, 0x02, 0, 0x01), // to hand
      ...u32(0x01),                  // reason
    ]
    const msg = parseMessage(buildBuffer(bytes)) as MoveMessage
    expect(msg.type).toBe(MessageType.MSG_MOVE)
    expect(msg.code).toBe(89631139)
    expect(msg.from.location).toBe(0x01)  // LOCATION_DECK
    expect(msg.to.location).toBe(0x02)    // LOCATION_HAND
    expect(msg.reason).toBe(0x01)
  })
})

// ---------------------------------------------------------------------------
// MSG_ATTACK (110)
// ---------------------------------------------------------------------------
describe('MSG_ATTACK', () => {
  it('parses an attack with a target', () => {
    // [uint8 type=110]
    // [loc_info attacker: ctrl=0, loc=0x04(MZONE), seq=0, pos=0x01]
    // [loc_info target:   ctrl=1, loc=0x04(MZONE), seq=1, pos=0x01]
    const bytes = [
      110,
      ...locInfo(0, 0x04, 0, 0x01),
      ...locInfo(1, 0x04, 1, 0x01),
    ]
    const msg = parseMessage(buildBuffer(bytes)) as AttackMessage
    expect(msg.type).toBe(MessageType.MSG_ATTACK)
    expect(msg.attacker.controller).toBe(0)
    expect(msg.attacker.location).toBe(0x04)
    expect(msg.target).not.toBeNull()
    expect(msg.target!.controller).toBe(1)
    expect(msg.target!.sequence).toBe(1)
  })

  it('parses a direct attack (null target when all zeros)', () => {
    const bytes = [
      110,
      ...locInfo(0, 0x04, 0, 0x01), // attacker
      ...locInfo(0, 0, 0, 0),        // empty = direct attack
    ]
    const msg = parseMessage(buildBuffer(bytes)) as AttackMessage
    expect(msg.target).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// MSG_SELECT_CARD (15)
// ---------------------------------------------------------------------------
describe('MSG_SELECT_CARD', () => {
  it('parses a select card message', () => {
    // player=0, cancelable=0, min=1, max=1, count=2
    // card1: code=89631139, loc(0, HAND=0x02, 0, 0)
    // card2: code=46986414, loc(0, HAND=0x02, 1, 0)
    const bytes = [
      15,             // MSG_SELECT_CARD
      0,              // player
      0,              // cancelable = false
      ...u32(1),      // min
      ...u32(1),      // max
      ...u32(2),      // count
      ...u32(89631139), ...locInfo(0, 0x02, 0, 0), // card 1
      ...u32(46986414), ...locInfo(0, 0x02, 1, 0), // card 2
    ]
    const msg = parseMessage(buildBuffer(bytes)) as SelectCardMessage
    expect(msg.type).toBe(MessageType.MSG_SELECT_CARD)
    expect(msg.player).toBe(0)
    expect(msg.cancelable).toBe(false)
    expect(msg.min).toBe(1)
    expect(msg.max).toBe(1)
    expect(msg.options).toHaveLength(2)
    expect(msg.options[0]!.code).toBe(89631139)
    expect(msg.options[0]!.location.location).toBe(0x02) // LOCATION_HAND
    expect(msg.options[1]!.code).toBe(46986414)
  })

  it('parses cancelable select', () => {
    const bytes = [15, 1, 1, ...u32(0), ...u32(1), ...u32(0)]
    const msg = parseMessage(buildBuffer(bytes)) as SelectCardMessage
    expect(msg.cancelable).toBe(true)
    expect(msg.options).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// MSG_SELECT_CHAIN (16)
// ---------------------------------------------------------------------------
describe('MSG_SELECT_CHAIN', () => {
  it('parses a chain selection with one option', () => {
    // player=0, spe_count=0, forced=0
    // hint_timing_self=0, hint_timing_opp=0
    // count=1
    // chain: code=89631139, loc(0,HAND=0x02,0,0), desc=0x42 (as uint64), client_mode=0
    const descBytes = [0x42, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00] // uint64 little-endian
    const bytes = [
      16,
      0,           // player
      0,           // spe_count
      0,           // forced
      ...u32(0),   // hint_timing_self
      ...u32(0),   // hint_timing_opp
      ...u32(1),   // count
      // chain entry:
      ...u32(89631139),
      ...locInfo(0, 0x02, 0, 0),
      ...descBytes,
      0,           // client_mode
    ]
    const msg = parseMessage(buildBuffer(bytes)) as SelectChainMessage
    expect(msg.type).toBe(MessageType.MSG_SELECT_CHAIN)
    expect(msg.player).toBe(0)
    expect(msg.forced).toBe(false)
    expect(msg.chains).toHaveLength(1)
    expect(msg.chains[0]!.code).toBe(89631139)
    expect(msg.chains[0]!.description).toBe(0x42n)
  })
})

// ---------------------------------------------------------------------------
// MSG_CHAINING (70)
// ---------------------------------------------------------------------------
describe('MSG_CHAINING', () => {
  it('parses a chaining message', () => {
    const descBytes = [0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]
    const bytes = [
      70,               // MSG_CHAINING
      ...u32(89631139), // code
      ...locInfo(0, 0x02, 0, 0), // handler location
      0,                // triggering_controller
      0x02,             // triggering_location
      ...u32(0),        // triggering_sequence
      ...descBytes,     // description (uint64)
      ...u32(1),        // chain_count
    ]
    const msg = parseMessage(buildBuffer(bytes)) as ChainingMessage
    expect(msg.type).toBe(MessageType.MSG_CHAINING)
    expect(msg.code).toBe(89631139)
    expect(msg.chainCount).toBe(1)
    expect(msg.description).toBe(1n)
  })
})

// ---------------------------------------------------------------------------
// MSG_LPUPDATE (94)
// ---------------------------------------------------------------------------
describe('MSG_LPUPDATE', () => {
  it('parses LP update', () => {
    const bytes = [94, 0, ...u32(8000)]
    const msg = parseMessage(buildBuffer(bytes))
    expect(msg.type).toBe(MessageType.MSG_LPUPDATE)
    if (msg.type === MessageType.MSG_LPUPDATE) {
      expect(msg.player).toBe(0)
      expect(msg.lp).toBe(8000)
    }
  })
})

// ---------------------------------------------------------------------------
// MSG_CHAIN_END (74)
// ---------------------------------------------------------------------------
describe('MSG_CHAIN_END', () => {
  it('parses chain end (no payload)', () => {
    const buf = buildBuffer([74])
    const msg = parseMessage(buf)
    expect(msg.type).toBe(MessageType.MSG_CHAIN_END)
  })
})

// ---------------------------------------------------------------------------
// Unknown / unimplemented type → RawMessage
// ---------------------------------------------------------------------------
describe('Unknown message type', () => {
  it('returns RawMessage for unknown type', () => {
    // type=255 (not implemented), followed by 3 payload bytes
    const bytes = [255, 0xAA, 0xBB, 0xCC]
    const msg = parseMessage(buildBuffer(bytes)) as RawMessage
    expect(msg.type).toBe(255)
    expect('raw' in msg).toBe(true)
    expect(msg.raw).toBeInstanceOf(Uint8Array)
    expect(msg.raw).toHaveLength(3)
    expect(msg.raw[0]).toBe(0xAA)
  })

  it('returns empty raw for unknown type with no payload', () => {
    const bytes = [200]
    const msg = parseMessage(buildBuffer(bytes)) as RawMessage
    expect(msg.type).toBe(200)
    expect(msg.raw).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// parseMessages — multi-message buffer
// ---------------------------------------------------------------------------
describe('parseMessages', () => {
  /**
   * Build a multi-message buffer.
   * Each segment: [uint32 length][message bytes]
   * length = number of message bytes (including type byte)
   */
  function buildMultiMessage(segments: number[][]): ArrayBuffer {
    const total = segments.reduce((acc, seg) => acc + 4 + seg.length, 0)
    const buf  = new ArrayBuffer(total)
    const view = new DataView(buf)
    let offset = 0
    for (const seg of segments) {
      view.setUint32(offset, seg.length, true) // length prefix
      offset += 4
      seg.forEach((b) => {
        view.setUint8(offset++, b)
      })
    }
    return buf
  }

  it('parses two messages in sequence', () => {
    const newTurnBytes = [40, 0]       // MSG_NEW_TURN, player=0
    const damageBytes  = [91, 1, ...u32(2000)]  // MSG_DAMAGE, player=1, amount=2000

    const buf = buildMultiMessage([newTurnBytes, damageBytes])
    const msgs = parseMessages(buf)

    expect(msgs).toHaveLength(2)
    expect(msgs[0]!.type).toBe(MessageType.MSG_NEW_TURN)
    expect(msgs[1]!.type).toBe(MessageType.MSG_DAMAGE)

    const damage = msgs[1] as DamageMessage
    expect(damage.amount).toBe(2000)
  })

  it('handles empty buffer', () => {
    expect(parseMessages(new ArrayBuffer(0))).toEqual([])
  })

  it('stops at zero-length segment', () => {
    // Build buffer: one real message, then a zero-length segment
    const newTurnBytes = [40, 0]
    const totalBuf = new ArrayBuffer(4 + 2 + 4)
    const view = new DataView(totalBuf)
    view.setUint32(0, 2, true) // length = 2
    view.setUint8(4, 40)       // MSG_NEW_TURN
    view.setUint8(5, 0)        // player = 0
    view.setUint32(6, 0, true) // zero length (stop marker)

    void newTurnBytes // suppress unused warning
    const msgs = parseMessages(totalBuf)
    expect(msgs).toHaveLength(1)
    expect(msgs[0]!.type).toBe(MessageType.MSG_NEW_TURN)
  })

  it('parses three messages including a draw', () => {
    const newTurnBytes = [40, 0]
    const newPhaseBytes = [41, ...u16(0x04)] // MAIN1
    const drawBytes = [90, 0, ...u32(1), ...u32(89631139), ...u32(0x01)]

    const buf = buildMultiMessage([newTurnBytes, newPhaseBytes, drawBytes])
    const msgs = parseMessages(buf)

    expect(msgs).toHaveLength(3)
    expect(msgs[0]!.type).toBe(MessageType.MSG_NEW_TURN)
    expect(msgs[1]!.type).toBe(MessageType.MSG_NEW_PHASE)
    expect(msgs[2]!.type).toBe(MessageType.MSG_DRAW)

    const draw = msgs[2] as DrawMessage
    expect(draw.cards[0]!.code).toBe(89631139)
  })
})

// ---------------------------------------------------------------------------
// parseMessage with byteOffset
// ---------------------------------------------------------------------------
describe('parseMessage with byteOffset', () => {
  it('reads message starting at non-zero offset', () => {
    // Pad 4 bytes, then MSG_WIN(5), winner=0, reason=1
    const bytes = [0, 0, 0, 0, 5, 0, 1]
    const buf = buildBuffer(bytes)
    const msg = parseMessage(buf, 4) as WinMessage
    expect(msg.type).toBe(MessageType.MSG_WIN)
    expect(msg.winner).toBe(0)
    expect(msg.reason).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// MSG_SHUFFLE_DECK (32)
// ---------------------------------------------------------------------------
describe('MSG_SHUFFLE_DECK', () => {
  it('parses shuffle deck', () => {
    const buf = buildBuffer([32, 0])
    const msg = parseMessage(buf)
    expect(msg.type).toBe(MessageType.MSG_SHUFFLE_DECK)
    if (msg.type === MessageType.MSG_SHUFFLE_DECK) {
      expect(msg.player).toBe(0)
    }
  })
})

// ---------------------------------------------------------------------------
// MSG_SELECT_YESNO (13)
// ---------------------------------------------------------------------------
describe('MSG_SELECT_YESNO', () => {
  it('parses select yesno', () => {
    // player=0, description=0xDEADBEEF (uint64 LE)
    const desc = [0xEF, 0xBE, 0xAD, 0xDE, 0x00, 0x00, 0x00, 0x00]
    const bytes = [13, 0, ...desc]
    const msg = parseMessage(buildBuffer(bytes))
    expect(msg.type).toBe(MessageType.MSG_SELECT_YESNO)
    if (msg.type === MessageType.MSG_SELECT_YESNO) {
      expect(msg.description).toBe(0xDEADBEEFn)
    }
  })
})

// ---------------------------------------------------------------------------
// MSG_SELECT_OPTION (14)
// ---------------------------------------------------------------------------
describe('MSG_SELECT_OPTION', () => {
  it('parses select option with 3 options', () => {
    const bytes = [
      14,   // type
      0,    // player
      3,    // count
      // option 0: uint64 = 1
      1, 0, 0, 0, 0, 0, 0, 0,
      // option 1: uint64 = 2
      2, 0, 0, 0, 0, 0, 0, 0,
      // option 2: uint64 = 3
      3, 0, 0, 0, 0, 0, 0, 0,
    ]
    const msg = parseMessage(buildBuffer(bytes))
    expect(msg.type).toBe(MessageType.MSG_SELECT_OPTION)
    if (msg.type === MessageType.MSG_SELECT_OPTION) {
      expect(msg.options).toHaveLength(3)
      expect(msg.options[0]).toBe(1n)
      expect(msg.options[1]).toBe(2n)
      expect(msg.options[2]).toBe(3n)
    }
  })
})

// ---------------------------------------------------------------------------
// MSG_SELECT_POSITION (19)
// ---------------------------------------------------------------------------
describe('MSG_SELECT_POSITION', () => {
  it('parses select position', () => {
    // player=0, code=89631139, positions=0x05 (ATK | DEF face-up)
    const bytes = [19, 0, ...u32(89631139), 0x05]
    const msg = parseMessage(buildBuffer(bytes))
    expect(msg.type).toBe(MessageType.MSG_SELECT_POSITION)
    if (msg.type === MessageType.MSG_SELECT_POSITION) {
      expect(msg.code).toBe(89631139)
      expect(msg.positions).toBe(0x05)
    }
  })
})

// ---------------------------------------------------------------------------
// MSG_SELECT_PLACE (18)
// ---------------------------------------------------------------------------
describe('MSG_SELECT_PLACE', () => {
  it('parses select place', () => {
    // player=0, count=1, flag=0x7f (all mzone open)
    const bytes = [18, 0, 1, ...u32(0x7f)]
    const msg = parseMessage(buildBuffer(bytes))
    expect(msg.type).toBe(MessageType.MSG_SELECT_PLACE)
    if (msg.type === MessageType.MSG_SELECT_PLACE) {
      expect(msg.count).toBe(1)
      expect(msg.flag).toBe(0x7f)
    }
  })
})
