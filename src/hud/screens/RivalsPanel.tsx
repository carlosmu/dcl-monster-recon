import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import {
  FIGHT_TABLE_HINT,
  type Rival,
  RIVALS_PER_PAGE,
  attackRival,
  battleMessage,
  getRivalsPageCount,
  getShownRivals,
  isAttacking,
  rivalsLoaded,
  rivalsPage,
  rivalsRankFilter,
  setRivalsRankFilter,
  stepRivalsPage
} from '../../game/battle'
import { isAtFightTable } from '../../game/fightTables'
import { closeBattle } from '../../game/gameFlow'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import type { Difficulty } from '../../shared/combat'
import { ATTACK_WIN_STARS, RANKS, getRankName } from '../../shared/stars'
import { ATLAS_03_IMAGE, BACK_IMAGE, FALLBACK_PROFILE_PIC_IMAGE, SCORE_ICON_UVS, SELECTOR_PLAY_UVS, SWORDS_ICON_UVS } from '../atlas'
import { CODEX_LINE, CODEX_TEXT_SOFT } from '../codex/codexStyle'
import { GameText, TEXT_BROWN, TEXT_IVORY, TEXT_RED, textIvory } from '../GameText'
import { getFramePaddingPx, getPlayerClearancePx, getViewportHeightPx } from '../layout'
import { Window, renderTitlePlank } from '../Window'
import { WON_COLOR } from './BattleScreen'
import { renderIcon } from './CheckpointSelectScreen'
import { t, messageText, playerLabel, rankName } from '../../i18n'

function getSizes() {
  return isMobile()
    ? { width: 500, gap: 10, filter: 44, filterWidth: 280, filterFont: 21, row: 88, face: 68, nameFont: 23, rankFont: 19, star: 24, attackWidth: 104, attackHeight: 48, attackFont: 23, status: 22, statusFont: 17, pager: 46, pagerFont: 24, arrowFont: 42 }
    : { width: 580, gap: 12, filter: 50, filterWidth: 320, filterFont: 24, row: 108, face: 84, nameFont: 28, rankFont: 23, star: 30, attackWidth: 124, attackHeight: 52, attackFont: 27, status: 28, statusFont: 20, pager: 54, pagerFont: 28, arrowFont: 48 }
}
type Sizes = ReturnType<typeof getSizes>

const TITLE_WIDTH_FRACTION = 0.72 // of the panel's, so the plank clears the X
const TITLE_HEIGHT_PX = 66
const NAME_MAX_CHARS = 16
const FILTER_BACKGROUND = Color4.fromHexString('#F7E3B8')
const FILTER_PICKED_BACKGROUND = Color4.fromHexString('#EBC77F')
const ATTACK_COLOR = Color4.fromHexString('#8A6210')
const DIFFICULTY_COLORS: Record<Difficulty, Color4> = { easy: WON_COLOR, even: TEXT_BROWN, hard: Color4.fromHexString('#B04A00'), impossible: TEXT_RED }
const ATTACK_EDGE = Color4.fromHexString('#5E400A')
// The level selector's brown triangle, turned a quarter to point down.
const TRIANGLE_DOWN_UVS = [...SELECTOR_PLAY_UVS.slice(6), ...SELECTOR_PLAY_UVS.slice(0, 6)]

// Centred in the screen's height, but on mobile higher: it has to end above the native jump button, which
// starts 519px down the screen's 720.
const MOBILE_TOP_PX = 30
function getTopPx(height: number): number {
  return isMobile() ? MOBILE_TOP_PX : (getViewportHeightPx() - height) / 2
}

// The rank filter's list, open over the rivals.
let filterOpen = false

// The rival selector, opened from a fight table: a panel right of the screen's centre, just
// clear of the player. Three rivals at a time, the arrows page through the rest, and a drop-down
// filters them by rank. The practice rival comes first, marked "Practice" instead of a rank. One attack
// per rival a day (the server enforces it; here it just shows).
export function RivalsPanel() {
  const sizes = getSizes()
  const shown = getShownRivals().slice(rivalsPage * RIVALS_PER_PAGE, (rivalsPage + 1) * RIVALS_PER_PAGE)
  const rowsHeight = RIVALS_PER_PAGE * sizes.row
  const height = 2 * getFramePaddingPx() + sizes.gap + sizes.filter + rowsHeight + sizes.status + sizes.pager
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: getTopPx(height), left: '50%' }, margin: { left: getPlayerClearancePx() }, width: sizes.width, height }}>
      <Window onClose={close} closeInsetPx={-8} minHeight="100%">
        {renderTitlePlank(t('rivals.title'), SWORDS_ICON_UVS, sizes.width, { width: sizes.width * TITLE_WIDTH_FRACTION, height: TITLE_HEIGHT_PX })}
        <UiEntity key="content" uiTransform={{ width: '100%', flexShrink: 0, flexDirection: 'column', alignItems: 'center', margin: { top: sizes.gap } }}>
          <UiEntity key="filter-space" uiTransform={{ width: '100%', height: sizes.filter, flexShrink: 0 }} />
          <UiEntity key="rows" uiTransform={{ width: '100%', height: rowsHeight, flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
            {!rivalsLoaded && renderEmpty(t('rivals.loading'), sizes)}
            {rivalsLoaded && shown.length === 0 && renderEmpty(t('rivals.empty'), sizes)}
            {rivalsLoaded && shown.map((rival) => renderRival(rival, sizes))}
          </UiEntity>
          {renderStatus(sizes)}
          {renderPager(sizes)}
          {/* Last, so its open list draws over the rows. */}
          {renderFilter(sizes)}
        </UiEntity>
      </Window>
    </UiEntity>
  )
}

function close() {
  filterOpen = false
  closeBattle()
}

function renderEmpty(text: string, sizes: Sizes) {
  return <GameText text={text} color={TEXT_BROWN} fontSize={sizes.rankFont} uiTransform={{ margin: { top: sizes.row } }} />
}

// One rival: face, name over rank and stars and how hard they are for the player's best monsters (with
// what winning pays), and Attack. A line under each.
function renderRival(rival: Rival, sizes: Sizes) {
  const label = playerLabel(rival.playerName)
  const name = label.length > NAME_MAX_CHARS ? `${label.slice(0, NAME_MAX_CHARS - 1)}.` : label
  return (
    <UiEntity
      key={rival.address}
      uiTransform={{
        width: '100%',
        height: sizes.row,
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: { top: 0, left: 0, right: 0, bottom: 2 },
        borderColor: CODEX_LINE
      }}
    >
      <UiEntity
        key="face"
        uiTransform={{ width: sizes.face, height: sizes.face, flexShrink: 0 }}
        uiBackground={{
          textureMode: 'stretch',
          texture: { src: getLeaderboardFaceUrl(rival.address) ?? FALLBACK_PROFILE_PIC_IMAGE },
          uvs: [0, 0, 0, 1, 1, 1, 1, 0],
          color: Color4.White()
        }}
      />
      <UiEntity key="info" uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'column', alignItems: 'flex-start', margin: { left: 14 } }}>
        <GameText text={name} color={TEXT_BROWN} fontSize={sizes.nameFont} align="left" />
        <UiEntity uiTransform={{ height: sizes.star, flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
          <GameText text={rival.practice ? t('rivals.practice') : rankName(getRankName(rival.stars))} color={CODEX_TEXT_SOFT} fontSize={sizes.rankFont} align="left" />
          {!rival.practice && (
            <UiEntity key="stars" uiTransform={{ flexShrink: 0, flexDirection: 'row', alignItems: 'center', margin: { left: 8 } }}>
              {renderIcon(BACK_IMAGE, SCORE_ICON_UVS, sizes.star)}
              <GameText text={`${rival.stars}`} color={TEXT_BROWN} fontSize={sizes.rankFont} align="left" uiTransform={{ margin: { left: 4 } }} />
            </UiEntity>
          )}
        </UiEntity>
        {rival.difficulty !== '' && (
          <UiEntity key="difficulty" uiTransform={{ height: sizes.star, flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
            <GameText text={t(`difficulty.${rival.difficulty}`)} color={DIFFICULTY_COLORS[rival.difficulty]} fontSize={sizes.rankFont} align="left" />
            {!rival.practice && rival.difficulty !== 'impossible' && (
              <UiEntity key="pays" uiTransform={{ flexShrink: 0, flexDirection: 'row', alignItems: 'center', margin: { left: 8 } }}>
                <GameText text={`+${ATTACK_WIN_STARS[rival.difficulty]}`} color={DIFFICULTY_COLORS[rival.difficulty]} fontSize={sizes.rankFont} align="left" />
                {renderIcon(BACK_IMAGE, SCORE_ICON_UVS, sizes.star)}
              </UiEntity>
            )}
          </UiEntity>
        )}
      </UiEntity>
      {rival.attackedToday ? (
        <GameText text={t('rivals.attackedToday')} color={CODEX_TEXT_SOFT} fontSize={sizes.statusFont} uiTransform={{ width: sizes.attackWidth }} />
      ) : (
        renderAttack(rival, sizes)
      )}
    </UiEntity>
  )
}

function renderAttack(rival: Rival, sizes: Sizes) {
  const enabled = !isAttacking() && isAtFightTable()
  return (
    <UiEntity
      key="attack"
      uiTransform={{
        width: sizes.attackWidth,
        height: sizes.attackHeight,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 8,
        borderWidth: 2,
        borderColor: ATTACK_EDGE
      }}
      uiBackground={{ color: ATTACK_COLOR }}
      onMouseDown={
        enabled
          ? () => {
              filterOpen = false
              attackRival(rival.address)
            }
          : undefined
      }
    >
      <GameText text={t('rivals.attack')} color={enabled ? TEXT_IVORY : textIvory(0.4)} fontSize={sizes.attackFont} />
    </UiEntity>
  )
}

// A refused attack's reason, or why Attack is disabled away from a table. Its space always stays.
function renderStatus(sizes: Sizes) {
  const hint = isAtFightTable() ? '' : t(FIGHT_TABLE_HINT)
  return (
    <UiEntity key="status" uiTransform={{ width: '100%', height: sizes.status, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
      {battleMessage !== '' ? (
        <GameText text={messageText(battleMessage)} color={TEXT_RED} fontSize={sizes.statusFont} />
      ) : (
        hint !== '' && <GameText text={hint} color={TEXT_BROWN} fontSize={sizes.statusFont} />
      )}
    </UiEntity>
  )
}

// "<  1 / 3  >"; the arrows go round, and hide with a single page.
function renderPager(sizes: Sizes) {
  const count = getRivalsPageCount()
  return (
    <UiEntity key="pager" uiTransform={{ width: '100%', height: sizes.pager, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
      {count > 1 && renderPagerArrow('<', -1, sizes)}
      {rivalsLoaded && count > 0 && <GameText text={`${rivalsPage + 1} / ${count}`} color={TEXT_BROWN} fontSize={sizes.pagerFont} uiTransform={{ width: 110 }} />}
      {count > 1 && renderPagerArrow('>', 1, sizes)}
    </UiEntity>
  )
}

function renderPagerArrow(label: string, delta: number, sizes: Sizes) {
  return (
    <UiEntity
      key={label}
      uiTransform={{ width: 64, height: '100%', flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}
      onMouseDown={() => stepRivalsPage(delta)}
    >
      <GameText text={label} color={TEXT_BROWN} fontSize={sizes.arrowFont} />
    </UiEntity>
  )
}

// The rank filter: a box with the picked one that opens the list of all of them under it.
function renderFilter(sizes: Sizes) {
  const label = (index: number) => (index === -1 ? t('rivals.all') : rankName(RANKS[index].name))
  const options = [-1, ...RANKS.map((_, index) => index)]
  return (
    <UiEntity
      key="filter"
      uiTransform={{
        positionType: 'absolute',
        position: { top: 0, left: (sizes.width - 2 * getFramePaddingPx() - sizes.filterWidth) / 2 },
        width: sizes.filterWidth,
        flexDirection: 'column'
      }}
    >
      <UiEntity
        key="picked"
        uiTransform={{
          width: '100%',
          height: sizes.filter,
          flexShrink: 0,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: { left: 20, right: 14 },
          borderRadius: 8,
          borderWidth: 2,
          borderColor: TEXT_BROWN
        }}
        uiBackground={{ color: FILTER_BACKGROUND }}
        onMouseDown={() => {
          filterOpen = !filterOpen
        }}
      >
        <GameText text={label(rivalsRankFilter)} color={TEXT_BROWN} fontSize={sizes.filterFont} align="left" />
        {renderIcon(ATLAS_03_IMAGE, TRIANGLE_DOWN_UVS, sizes.filterFont * 1.3)}
      </UiEntity>
      {filterOpen && (
        <UiEntity
          key="list"
          uiTransform={{ width: '100%', flexShrink: 0, flexDirection: 'column', borderWidth: 2, borderColor: TEXT_BROWN }}
          uiBackground={{ color: FILTER_BACKGROUND }}
        >
          {options.map((index) => (
            <UiEntity
              key={index}
              uiTransform={{ width: '100%', height: sizes.filter, flexShrink: 0, flexDirection: 'row', alignItems: 'center', padding: { left: 18 } }}
              uiBackground={{ color: index === rivalsRankFilter ? FILTER_PICKED_BACKGROUND : FILTER_BACKGROUND }}
              onMouseDown={() => {
                setRivalsRankFilter(index)
                filterOpen = false
              }}
            >
              <GameText text={label(index)} color={TEXT_BROWN} fontSize={sizes.filterFont} align="left" />
            </UiEntity>
          ))}
        </UiEntity>
      )}
    </UiEntity>
  )
}
