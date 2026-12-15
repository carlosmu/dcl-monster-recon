// The game's languages, shared so the server only keeps a pick that is one of them. Their texts are
// in src/i18n (client only).
export const LANGUAGE_IDS = ['en', 'es', 'pt', 'fr', 'de', 'it', 'nl', 'id', 'tr', 'vi', 'ru', 'zh', 'ja', 'ko'] as const

export type Language = (typeof LANGUAGE_IDS)[number]

export function isLanguage(value: string): value is Language {
  return (LANGUAGE_IDS as readonly string[]).includes(value)
}
