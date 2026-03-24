/**
 * Duel creation options matching OCG_DuelOptions from ocgapi_types.h
 */
export interface OcgDuelOptions {
  seed: [bigint, bigint, bigint, bigint]
  flags: number
  team1: TeamOptions
  team2: TeamOptions
}

export interface TeamOptions {
  startingLP: number
  startingDrawCount: number
  drawCountPerTurn: number
}

/**
 * Card info for adding to a duel, matching OCG_NewCardInfo
 */
export interface OcgNewCardInfo {
  team: number
  duelist: number
  code: number       // card passcode
  controller: number
  location: number   // LOCATION_DECK, LOCATION_EXTRA, etc.
  sequence: number
  position: number   // POS_FACEDOWN_DEFENSE for deck cards
}

/**
 * Card data returned by the DataReader callback, matching OCG_CardData
 */
export interface OcgCardData {
  code: number
  alias: number
  type: number       // Card type bitmask
  level: number
  attribute: number
  race: number       // Actually "type" in YGO terms (Warrior, Spellcaster, etc.)
  attack: number
  defense: number
  lscale: number     // Pendulum scale left
  rscale: number     // Pendulum scale right
  linkMarker: number
  setcodes: number[] // Archetype setcodes
  category: number   // Effect category bitmask
}

/**
 * Engine duel processing status
 */
export enum OcgDuelStatus {
  AWAITING = 1,
  END = 2,
}

/**
 * Callback type for card data lookup.
 * Called by the engine when it needs card stats.
 */
export type DataReaderCallback = (code: number) => OcgCardData | null

/**
 * Callback type for Lua script loading.
 * Called by the engine when it needs a card script.
 * Returns the script content as a string, or null if not found.
 */
export type ScriptReaderCallback = (name: string) => string | null

/**
 * Callback type for engine log messages.
 */
export type LogHandlerCallback = (message: string, type: number) => void
