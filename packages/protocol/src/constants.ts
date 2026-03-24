/**
 * YGOCore binary message type constants.
 * Values match the MSG_* defines in ocgapi_constants.h
 * 
 * @see https://github.com/edo9300/ygopro-core
 */
export enum MessageType {
  // Phase messages
  MSG_NEW_TURN = 40,
  MSG_NEW_PHASE = 41,

  // Draw / shuffle
  MSG_DRAW = 90,
  MSG_SHUFFLE_HAND = 5,
  MSG_SHUFFLE_DECK = 6,

  // Card movement
  MSG_MOVE = 50,
  MSG_SWAP = 51,
  MSG_SUMMONING = 60,
  MSG_SPSUMMONING = 63,
  MSG_SET = 62,
  MSG_FLIPSUMMONING = 65,

  // Battle
  MSG_ATTACK = 110,
  MSG_DAMAGE = 91,
  MSG_RECOVER = 92,
  MSG_BATTLE = 113,

  // Selections (player input required)
  MSG_SELECT_CARD = 15,
  MSG_SELECT_CHAIN = 16,
  MSG_SELECT_TRIBUTE = 20,
  MSG_SELECT_POSITION = 19,
  MSG_SELECT_YESNO = 12,
  MSG_SELECT_OPTION = 14,
  MSG_SELECT_BATTLECMD = 10,
  MSG_SELECT_IDLECMD = 11,
  MSG_SELECT_PLACE = 18,
  MSG_SELECT_EFFECTYN = 13,
  MSG_SELECT_UNSELECT_CARD = 22,

  // Chain
  MSG_CHAINING = 70,
  MSG_CHAIN_SOLVING = 72,
  MSG_CHAIN_SOLVED = 73,
  MSG_CHAIN_END = 74,
  MSG_CHAIN_NEGATED = 75,

  // Info / Hints
  MSG_HINT = 2,
  MSG_CONFIRM_CARDS = 30,
  MSG_POS_CHANGE = 53,
  MSG_BECOME_TARGET = 83,
  MSG_PAY_LPCOST = 100,
  MSG_LPUPDATE = 93,

  // Game state
  MSG_WIN = 5,
  MSG_START = 4,
  MSG_UPDATE_DATA = 6,
  MSG_UPDATE_CARD = 7,
  MSG_FIELD_DISABLED = 56,

  // TODO: Add remaining MSG_* types as needed during implementation
}
