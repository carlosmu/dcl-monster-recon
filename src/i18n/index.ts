import { getPlayerLanguage } from '@dcl/sdk/platform'
import { type MonsterType, TRAINING_RIVAL } from '../shared/combat'
import { type Language, isLanguage } from '../shared/languages'
import { room } from '../shared/messages'
import { type StringKey, type Strings, en } from './en'
import { es } from './es'
import { pt } from './pt'
import { de } from './de'
import { fr } from './fr'
import { id } from './id'
import { it } from './it'
import { ja } from './ja'
import { ko } from './ko'
import { nl } from './nl'
import { ru } from './ru'
import { tr } from './tr'
import { vi } from './vi'
import { zh } from './zh'

// Translations for the game's text, the way Claim Bite does them. Client only: the server sends data
// and text keys, never wording.
// The language is the one the player picked in the HUD's selector (kept by the server, so the next
// visit opens in it) or, until they pick one, the Decentraland client's. getPlayerLanguage() is read
// live: it says 'en' until the explorer answers, then switches by itself. The UI is redrawn every
// frame, so call t() while drawing, never in a module constant.

// The languages in the selector, in order, each named in itself.
export const LANGUAGES: { id: Language; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español' },
  { id: 'pt', name: 'Português' },
  { id: 'fr', name: 'Français' },
  { id: 'de', name: 'Deutsch' },
  { id: 'it', name: 'Italiano' },
  { id: 'nl', name: 'Nederlands' },
  { id: 'id', name: 'Indonesia' },
  { id: 'tr', name: 'Türkçe' },
  { id: 'vi', name: 'Tiếng Việt' },
  { id: 'ru', name: 'Русский' },
  { id: 'zh', name: '中文' },
  { id: 'ja', name: '日本語' },
  { id: 'ko', name: '한국어' }
]

const STRINGS: Record<Language, Strings> = { en, es, pt, fr, de, it, nl, id, tr, vi, ru, zh, ja, ko }

// What the player picked, or null to follow the client's language.
let picked: Language | null = null

export function getLanguage(): Language {
  if (picked !== null) return picked
  const primary = getPlayerLanguage().toLowerCase().split('-')[0] // 'pt-BR' -> 'pt'
  return isLanguage(primary) ? primary : 'en'
}

export function pickLanguage(language: Language) {
  picked = language
  room.send('setLanguage', { language })
}

export function setupLanguage() {
  room.onMessage('languageUpdate', (data) => {
    // Not over a pick made this visit before it arrived.
    if (picked === null && isLanguage(data.language)) picked = data.language
  })
  room.send('requestLanguage', {})
}

// The text for `key` in the current language, with its {placeholders} filled from `vars`.
export function t(key: StringKey, vars: Record<string, string | number> = {}): string {
  let text = STRINGS[getLanguage()][key]
  for (const name in vars) text = text.split(`{${name}}`).join(String(vars[name]))
  return text
}

// A text whose key is built from an id in the game's data, or `fallback` when there's no such text.
function textOr(key: string, fallback: string): string {
  return key in en ? t(key as StringKey) : fallback
}

// An error's text: the server (and the client's own checks) set its key.
export function messageText(key: string): string {
  return textOr(key, key)
}

// slot: the monster's global slot (checkpoint N's monster is slot N - 1).
export function monsterName(slot: number): string {
  return textOr(`monster.${slot + 1}`, t('common.monster'))
}

export function typeName(type: MonsterType): string {
  return t(`type.${type}`)
}

// name: the rank's in shared/stars.ts RANKS.
export function rankName(name: string): string {
  return textOr(`rank.${name}`, name)
}

export function collectionName(collection: { id: string; name: string }): string {
  return textOr(`collection.${collection.id}`, collection.name)
}

export function challengeTitle(challenge: { id: string; title: string }): string {
  return textOr(`challenge.${challenge.id}`, challenge.title)
}

// A player's name as it is; only the practice rival's is translated.
export function playerLabel(name: string): string {
  return name === TRAINING_RIVAL.playerName ? t('rival.training') : name
}

// "12 stars", "1 star"; with a sign, "+3 stars".
export function starsText(stars: number, sign: string = ''): string {
  return t(Math.abs(stars) === 1 ? 'stars.one' : 'stars.many', { count: `${sign}${stars}` })
}
