import type { MessageType } from './constants.js'

/** Card location info as decoded from binary protocol */
export interface CardLocation {
  controller: number
  location: number
  sequence: number
  position: number
}

/** Card reference in a message */
export interface CardInfo {
  code: number
  location: CardLocation
}

// --- Individual message types ---

export interface DrawMessage {
  type: MessageType.MSG_DRAW
  player: number
  cards: CardInfo[]
}

export interface SelectCardMessage {
  type: MessageType.MSG_SELECT_CARD
  player: number
  cancelable: boolean
  min: number
  max: number
  options: CardInfo[]
}

export interface SelectChainMessage {
  type: MessageType.MSG_SELECT_CHAIN
  player: number
  chains: CardInfo[]
  forced: boolean
}

export interface DamageMessage {
  type: MessageType.MSG_DAMAGE
  player: number
  amount: number
}

export interface MoveMessage {
  type: MessageType.MSG_MOVE
  code: number
  from: CardLocation
  to: CardLocation
}

export interface AttackMessage {
  type: MessageType.MSG_ATTACK
  attacker: CardLocation
  target: CardLocation | null
}

export interface PhaseMessage {
  type: MessageType.MSG_NEW_PHASE
  phase: number
}

export interface ChainMessage {
  type: MessageType.MSG_CHAINING
  code: number
  location: CardLocation
  chainIndex: number
}

/** Discriminated union of all engine messages */
export type EngineMessage =
  | DrawMessage
  | SelectCardMessage
  | SelectChainMessage
  | DamageMessage
  | MoveMessage
  | AttackMessage
  | PhaseMessage
  | ChainMessage
  // TODO: Expand as more message types are implemented
