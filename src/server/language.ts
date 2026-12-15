import { Storage } from '@dcl/sdk/server'
import { isLanguage } from '../shared/languages'
import { room } from '../shared/messages'

// The language each player picked, so their next visit opens in it.
const LANGUAGE_KEY = 'language'

export function setupLanguage(trackPlayer: (address: string) => void) {
  room.onMessage('requestLanguage', async (_data, context) => {
    if (!context) return
    trackPlayer(context.from)
    const language = (await Storage.player.get<string>(context.from, LANGUAGE_KEY)) ?? ''
    room.send('languageUpdate', { language }, { to: [context.from] })
  })
  room.onMessage('setLanguage', async (data, context) => {
    if (!context || !isLanguage(data.language)) return
    await Storage.player.set(context.from, LANGUAGE_KEY, data.language)
  })
}
