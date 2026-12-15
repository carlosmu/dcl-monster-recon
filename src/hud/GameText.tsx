import ReactEcs, { Label, UiEntity, type UiTransformProps } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { GAME_TEXT_CHAR_WIDTH_EM, GAME_TEXT_LINE_HEIGHT_EM, WIDE_CHAR } from './layout'
import { getLanguage } from '../i18n'
import type { Language } from '../shared/languages'

// The game's text: a Label in Germania One (a .ttf shipped with the scene, SDK 7.31+ fontSrc).
// Replaces the old sprite-sheet BitmapText (one UiEntity per glyph). Where the custom font can't be
// used, the explorer falls back to `font`:
// - the mobile app always (it doesn't support custom fonts),
// - the desktop (Unity) explorer in a plain local preview, and on a fresh deploy until the font's
//   asset bundle is built. To see the font in preview: `npm run start -- --asset-bundles`, or
//   Creator Hub > Play Options > Desktop Client > Compress Assets.
export const GAME_FONT_SRC = 'assets/fonts/GermaniaOne-Regular.ttf'
const GAME_FONT_FALLBACK = 'serif'
// The languages Germania One can't write whole (it's Latin only, with no ğ ş nor Vietnamese accents): all
// their text is in the fallback, or words would come out half in each font.
const FALLBACK_FONT_LANGUAGES: Language[] = ['tr', 'vi', 'ru', 'zh', 'ja', 'ko']

// Text colours. Unlike the bitmap text (whose tint mobile ignored), a Label's colour - alpha
// included - applies everywhere.
export const TEXT_IVORY = Color4.fromHexString('#F6EBD2') // the game's light text (was plain white)
export function textIvory(alpha: number): Color4 {
  return Color4.create(TEXT_IVORY.r, TEXT_IVORY.g, TEXT_IVORY.b, alpha)
}
export const TEXT_BROWN = Color4.fromHexString('#2c180b') // the parchment screens' text
export const TEXT_RED = Color4.fromHexString('#be1e1e') // error messages
const TEXT_SHADOW = Color4.create(0.08, 0.04, 0.02, 0.85)

interface GameTextProps {
  text: string // '\n' starts a new line
  fontSize: number
  color?: Color4 // default ivory
  // Merged over the estimated box (width/height below), so a caller's own width/height win.
  uiTransform?: UiTransformProps
  align?: 'left' | 'center' | 'right' // default centre
  // Wrap at this width (px), if the text is longer than it, instead of growing the box.
  maxWidth?: number
  language?: Language // the text's, when it isn't the game's (the language selector)
}

// A Label needs an explicit box: on the Unity explorer an unsized Label takes no layout space, and
// the old BitmapText sized itself to its glyphs. So the box is estimated from the text - line count
// x line height, longest line x an average character width - and the text is centred in it, so a
// slightly-off estimate doesn't show.
export function GameText(props: GameTextProps) {
  const { text, fontSize, maxWidth } = props
  const { width, height } = measureGameText(text, fontSize, maxWidth)
  // Only a text estimated wider than maxWidth wraps: a short one can come out a bit wider than its
  // estimated box (wide letters), and wrapping there cut names in two ("Ryu / mi").
  const wraps = maxWidth !== undefined && measureGameText(text, fontSize).width > maxWidth
  const textAlign = props.align === 'left' ? 'middle-left' : props.align === 'right' ? 'middle-right' : 'middle-center'
  return (
    <Label
      value={text}
      fontSize={fontSize}
      color={props.color ?? TEXT_IVORY}
      font={GAME_FONT_FALLBACK}
      fontSrc={FALLBACK_FONT_LANGUAGES.includes(props.language ?? getLanguage()) ? undefined : GAME_FONT_SRC}
      textAlign={textAlign}
      textWrap={wraps ? 'wrap' : 'nowrap'}
      uiTransform={{ width, height, flexShrink: 0, ...props.uiTransform }}
    />
  )
}

// GameText with a dark drop shadow, for text straight over the world (no panel behind it).
export function ShadowText(props: { text: string; fontSize: number; color?: Color4 }) {
  const offset = Math.max(1, Math.round(props.fontSize * 0.08))
  return (
    <UiEntity uiTransform={{ ...measureGameText(props.text, props.fontSize), flexShrink: 0 }}>
      <GameText text={props.text} fontSize={props.fontSize} color={TEXT_SHADOW} uiTransform={{ positionType: 'absolute', position: { top: offset, left: offset } }} />
      <GameText text={props.text} fontSize={props.fontSize} color={props.color} uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 } }} />
    </UiEntity>
  )
}

// The text cut with three dots to fit one line of widthPx (the font has no … glyph).
export function fitGameText(text: string, fontSize: number, widthPx: number): string {
  if (measureLineWidth(text, fontSize) <= widthPx) return text
  let end = text.length
  while (end > 0 && measureLineWidth(`${text.slice(0, end)}...`, fontSize) > widthPx) end--
  return `${text.slice(0, end).trimEnd()}...`
}

// One line's width from Germania One's own letter widths, for texts that go side by side or must fit:
// closer than measureGameText's average per character.
export function measureLineWidth(text: string, fontSize: number): number {
  let em = 0
  for (const char of text) em += WIDE_CHAR.test(char) ? 1 : /[\u0400-\u04ff]/.test(char) ? 0.55 : /[ iIlí.,'j]/.test(char) ? 0.26 : /[tfrL-]/.test(char) ? 0.37 : /[mMwW#]/.test(char) ? 0.72 : 0.47
  return em * fontSize
}

// A line's length in average characters.
function countChars(line: string): number {
  let count = 0
  for (const char of line) count += WIDE_CHAR.test(char) ? 2 : /[\u0400-\u04ff]/.test(char) ? 1.1 : 1
  return count
}

// The box GameText gives this text (see above), for callers that need a fixed box across texts.
export function measureGameText(text: string, fontSize: number, maxWidth?: number): { width: number; height: number } {
  const charWidth = fontSize * GAME_TEXT_CHAR_WIDTH_EM
  const lines = text.split('\n')
  const naturalWidth = Math.max(...lines.map(countChars)) * charWidth
  const width = maxWidth !== undefined ? Math.min(naturalWidth, maxWidth) : naturalWidth
  const lineCount = lines.reduce((count, line) => count + Math.max(1, Math.ceil((countChars(line) * charWidth) / Math.max(1, width))), 0)
  return { width, height: lineCount * fontSize * GAME_TEXT_LINE_HEIGHT_EM }
}
