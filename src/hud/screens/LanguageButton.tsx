import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import {
  CTA_COLOR,
  HUD_MUSIC_BUTTON_BAR_GAP_PX,
  HUD_MUSIC_BUTTON_GAP_PX,
  HUD_MUSIC_BUTTON_SIZE_PX,
  HUD_MUSIC_ICON_SIZE_PX,
  HUD_PANEL_BACKGROUND,
  HUD_PANEL_BORDER_COLOR,
  HUD_PANEL_BORDER_PX,
  HUD_PLATE_HEIGHT_PX
} from '../layout'
import { FLAGS_IMAGE, getUvsForQuadrant } from '../atlas'
import { GameText, TEXT_BROWN } from '../GameText'
import { LANGUAGES, getLanguage, pickLanguage } from '../../i18n'

const LIST_WIDTH_PX = 210
const LIST_PADDING_PX = 6
const ROW_HEIGHT_PX = 58
const ROW_FLAG_SIZE_PX = 40
const ROW_FONT_SIZE_PX = 26

// From the bar's outer edge to the button's right one (place: as in Header.tsx's SoundButton).
function getOffsetPx(place: number): number {
  return HUD_MUSIC_BUTTON_BAR_GAP_PX + place * (HUD_MUSIC_BUTTON_SIZE_PX + HUD_MUSIC_BUTTON_GAP_PX)
}

let listOpen = false

// The language: a circle like the sound toggles', beside them, with the current language's flag. It
// opens and closes LanguageList.
export function LanguageButton(props: { key?: string; place: number }) {
  const language = getLanguage()
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { right: '100%', top: (HUD_PLATE_HEIGHT_PX - HUD_MUSIC_BUTTON_SIZE_PX) / 2 },
        margin: { right: HUD_PANEL_BORDER_PX + getOffsetPx(props.place) },
        width: HUD_MUSIC_BUTTON_SIZE_PX,
        height: HUD_MUSIC_BUTTON_SIZE_PX,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: HUD_PANEL_BORDER_PX,
        borderColor: HUD_PANEL_BORDER_COLOR,
        borderRadius: HUD_MUSIC_BUTTON_SIZE_PX / 2
      }}
      uiBackground={{ color: HUD_PANEL_BACKGROUND }}
      onMouseDown={() => {
        listOpen = !listOpen
      }}
    >
      {renderFlag(LANGUAGES.findIndex((entry) => entry.id === language), HUD_MUSIC_ICON_SIZE_PX)}
    </UiEntity>
  )
}

// The languages to pick from, under the button and from its left edge rightwards; picking one closes it.
// Apart from the button so it can draw over the windows (MemoryMatchUi.tsx), so it's placed from the
// screen's middle, where the bar is centred.
export function LanguageList(props: { place: number; barWidthPx: number }) {
  if (!listOpen) return null
  const language = getLanguage()
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: (HUD_PLATE_HEIGHT_PX + HUD_MUSIC_BUTTON_SIZE_PX) / 2 + 8, left: '50%' },
        margin: { left: -(props.barWidthPx / 2 + getOffsetPx(props.place) + HUD_MUSIC_BUTTON_SIZE_PX) },
        width: LIST_WIDTH_PX,
        flexDirection: 'column',
        padding: LIST_PADDING_PX,
        borderWidth: HUD_PANEL_BORDER_PX,
        borderColor: HUD_PANEL_BORDER_COLOR,
        borderRadius: 16
      }}
      uiBackground={{ color: HUD_PANEL_BACKGROUND }}
    >
      {LANGUAGES.map(({ id, name }, index) => (
        <UiEntity
          key={id}
          uiTransform={{ width: '100%', height: ROW_HEIGHT_PX, flexShrink: 0, flexDirection: 'row', alignItems: 'center', padding: { left: 10 }, borderRadius: 10 }}
          uiBackground={{ color: id === language ? CTA_COLOR : HUD_PANEL_BACKGROUND }}
          onMouseDown={() => {
            pickLanguage(id)
            listOpen = false
          }}
        >
          {renderFlag(index, ROW_FLAG_SIZE_PX)}
          <GameText text={name} color={id === language ? TEXT_BROWN : undefined} fontSize={ROW_FONT_SIZE_PX} align="left" uiTransform={{ margin: { left: 12 } }} />
        </UiEntity>
      ))}
    </UiEntity>
  )
}

function renderFlag(index: number, sizePx: number) {
  return (
    <UiEntity
      key="flag"
      uiTransform={{ width: sizePx, height: sizePx, flexShrink: 0 }}
      uiBackground={{ textureMode: 'stretch', texture: { src: FLAGS_IMAGE }, uvs: getUvsForQuadrant(index, 2) }}
    />
  )
}
