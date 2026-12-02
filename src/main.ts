import './style.css'
import { renderRankingSlide } from '../ranking/main.js'
import { calculateHistory } from './analytics.ts'
import type { Participant } from './analytics.ts'
import { clearHistoryChart, drawHistoryChart, historyLegendLimit } from './history-chart.ts'
import type { Leaderboard, LeaderboardError } from './leaderboard.ts'

const refreshInterval = 15 * 60 * 1000
const rotationInterval = 8_000
const standingsPerColumn = 16

const board = document.querySelector<HTMLElement>('#board')!
const status = document.querySelector<HTMLParagraphElement>('#status')!
const eventTitle = document.querySelector<HTMLElement>('#event-title')!
const yearLabel = document.querySelector<HTMLElement>('#event-year')!
const invite = document.querySelector<HTMLParagraphElement>('#invite')!
const inviteCode = document.querySelector<HTMLElement>('#invite-code')!
const display = document.querySelector<HTMLElement>('#display')!
const viewTitle = document.querySelector<HTMLElement>('#view-title')!
const viewPage = document.querySelector<HTMLElement>('#view-page')!
const starKey = document.querySelector<HTMLElement>('#star-key')!
const historyPlot = document.querySelector<HTMLElement>('#history-plot')!
const historyChart = document.querySelector<HTMLCanvasElement>('#history-chart')!
const historyAlternative = document.querySelector<HTMLUListElement>('#history-alternative')!
const rankingSlide = document.querySelector<HTMLElement>('#ranking-slide')!

const year = new URLSearchParams(location.search).get('year')
const query = year ? `?${new URLSearchParams({ year })}` : ''

interface Frame {
  title: string
  page: number
  pageCount: number
  show: () => void
}

let frames: Frame[] = []
let frameIndex = 0
let rotation: number | undefined
let leaderboard: ReturnType<typeof prepareLeaderboard> | undefined
let standingsColumns = 0

function heading(row: HTMLTableRowElement, label: string) {
  const cell = document.createElement('th')
  cell.scope = 'col'
  const text = document.createElement('span')
  text.className = 'sr-only'
  text.textContent = label
  cell.append(text)
  row.append(cell)
}

function renderStandingsColumn(participants: Participant[], offset: number, dayCount: number, unlocked: number) {
  const table = document.createElement('table')
  table.setAttribute('aria-label', `Ranks ${offset + 1}–${offset + participants.length}`)
  const headings = document.createElement('tr')
  heading(headings, 'Rank')
  heading(headings, 'Score')
  for (let day = 1; day <= dayCount; day++) {
    const cell = document.createElement('th')
    cell.scope = 'col'
    cell.className = day <= unlocked ? 'day unlocked-day' : 'day'
    const label = document.createElement('span')
    if (day > 9) label.append(String(Math.floor(day / 10)), document.createElement('br'))
    label.append(String(day % 10))
    label.title = `Day ${day}`
    label.setAttribute('aria-label', `Day ${day}`)
    cell.append(label)
    headings.append(cell)
  }
  heading(headings, 'Participant')
  table.createTHead().append(headings)

  const entries = participants.map(({ member, name }, index) => {
    const row = document.createElement('tr')
    row.insertCell().textContent = `${offset + index + 1})`
    const score = row.insertCell()
    score.className = 'score'
    score.textContent = String(member.local_score)

    for (let day = 1; day <= dayCount; day++) {
      const completed = member.completion_day_level[day]
      const stars = completed?.['2'] ? 2 : completed?.['1'] ? 1 : 0
      const cell = row.insertCell()
      cell.className = 'day'
      const star = document.createElement('span')
      star.textContent = '*'
      star.className = ['privboard-star-unlocked', 'privboard-star-firstonly', 'privboard-star-both'][stars]
      if (!stars && day > unlocked) star.className = 'privboard-star-locked'
      star.setAttribute('aria-hidden', 'true')
      const label = document.createElement('span')
      label.className = 'sr-only'
      label.textContent = day > unlocked && !stars ? 'Locked' : `${stars} of 2 stars`
      star.title = label.textContent
      cell.append(star, label)
    }

    const nameCell = row.insertCell()
    nameCell.className = member.name ? 'name' : 'name anonymous'
    nameCell.textContent = name
    nameCell.title = name
    return row
  })
  table.createTBody().append(...entries)
  return table
}

function renderLeaderboard(participants: Participant[], offset: number, dayCount: number, unlocked: number, event: number) {
  const tables = []
  for (let start = 0; start < participants.length; start += standingsPerColumn) {
    tables.push(renderStandingsColumn(
      participants.slice(start, start + standingsPerColumn), offset + start, dayCount, unlocked,
    ))
  }
  board.replaceChildren(...tables)
  board.setAttribute('aria-label', `${event} private leaderboard`)
  board.hidden = false
  starKey.hidden = false
}

function renderScoreHistory(participants: Participant[]) {
  historyPlot.hidden = false
  if (participants.length > historyLegendLimit) {
    viewPage.textContent = `${participants.length} participants plotted · top ${historyLegendLimit} in legend`
    viewPage.hidden = false
  }
  historyChart.setAttribute('aria-label', 'Cumulative local score by puzzle day')
  const descriptions = participants.map(participant => {
    const item = document.createElement('li')
    item.textContent = `${participant.name}: ${participant.days.map((day, index) => (
      `Day ${index + 1}, ${day.total}`
    )).join('; ')}`
    return item
  })
  historyAlternative.replaceChildren(...descriptions)
  drawHistoryChart(historyChart, participants)
}

function makePages<T>(title: string, items: T[], size: number, render: (items: T[], offset: number) => void) {
  const pageCount = Math.ceil(items.length / size)
  return Array.from({ length: pageCount }, (_, page): Frame => ({
    title,
    page: page + 1,
    pageCount,
    show: () => render(items.slice(page * size, (page + 1) * size), page * size),
  }))
}

function prepareLeaderboard(data: Leaderboard) {
  const members = Object.values(data.members).sort((left, right) => Number(right.local_score) - Number(left.local_score))
  const dayCount = members.reduce((count, member) => Math.max(
    count, ...Object.keys(member.completion_day_level).map(Number),
  ), data.year < 2025 ? 25 : 12)
  const unlocked = Math.max(0, Math.min(dayCount,
    Math.floor((Date.now() - Date.UTC(data.year, 11, 1, 5)) / 86_400_000) + 1,
  ))
  // Advent of Code awards points based on the full leaderboard size.
  const participants = calculateHistory(members, data.year, unlocked)
    .filter(({ member }) => Number(member.local_score) > 0)
  return { data, dayCount, unlocked, participants }
}

function countStandingsColumns(dayCount: number) {
  board.style.setProperty('--standings-days', `${dayCount}ch`)
  // Measure the same grid on load and while a history slide is active.
  const wasDisplayHidden = display.hidden
  const wasBoardHidden = board.hidden
  display.hidden = false
  board.hidden = false
  const columns = getComputedStyle(board).gridTemplateColumns.split(' ').length
  board.hidden = wasBoardHidden
  display.hidden = wasDisplayHidden
  return columns
}

function buildFrames({ data, dayCount, unlocked, participants }: ReturnType<typeof prepareLeaderboard>, columns: number) {
  if (!participants.length) return []
  const standings = makePages('Standings', participants, standingsPerColumn * columns, (page, offset) => (
    renderLeaderboard(page, offset, dayCount, unlocked, data.year)
  ))
  if (!unlocked) return standings

  return [
    standings[0],
    { title: 'Local score history', page: 1, pageCount: 1, show: () => renderScoreHistory(participants) },
    { title: 'Rank history', page: 1, pageCount: 1, show: () => {
      rankingSlide.hidden = false
      renderRankingSlide(rankingSlide, data)
    } },
    ...standings.slice(1),
  ]
}

function showFrame() {
  clearHistoryChart(historyChart)
  const frame = frames[frameIndex]
  display.hidden = !frame
  if (!frame) return

  for (const section of [board, starKey, historyPlot, rankingSlide]) section.hidden = true
  viewTitle.textContent = frame.title
  viewPage.textContent = frame.pageCount > 1 ? `Page ${frame.page} / ${frame.pageCount}` : ''
  viewPage.hidden = !viewPage.textContent
  frame.show()
}

function advance() {
  if (frames.length < 2) return
  frameIndex = (frameIndex + 1) % frames.length
  showFrame()
}

function restartRotation() {
  window.clearInterval(rotation)
  if (frames.length > 1) {
    rotation = window.setInterval(() => {
      if (!document.hidden) advance()
    }, rotationInterval)
  }
}

function updateFrames(force = false) {
  if (!leaderboard) return
  const columns = countStandingsColumns(leaderboard.dayCount)
  if (!force && columns === standingsColumns) return
  standingsColumns = columns

  const current = frames[frameIndex]
  frames = buildFrames(leaderboard, columns)
  frameIndex = Math.max(0, frames.findIndex(frame => frame.title === current?.title && frame.page === current.page))
  if (force) {
    status.textContent = frames.length ? leaderboard.data.warning || '' : 'No participants have scored yet.'
    status.hidden = !status.textContent
  }
  showFrame()
  restartRotation()
}

window.addEventListener('resize', () => updateFrames())
void document.fonts.ready.then(() => updateFrames())

if (import.meta.env.DEV) {
  window.addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    advance()
    restartRotation()
  })
}

async function loadLeaderboard() {
  try {
    const response = await fetch(`/api/leaderboard${query}`, { signal: AbortSignal.timeout(20_000) })
    const data: Leaderboard | LeaderboardError = await response.json()
    if (data.year !== undefined) {
      yearLabel.textContent = String(data.year)
      eventTitle.hidden = false
      document.title = `Private Leaderboard - Advent of Code ${data.year}`
    }
    inviteCode.textContent = data.inviteCode || ''
    invite.hidden = !data.inviteCode
    if ('error' in data) throw new Error(data.error)

    leaderboard = prepareLeaderboard(data)
    updateFrames(true)
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Could not load the leaderboard.'
    status.hidden = false
  } finally {
    window.setTimeout(loadLeaderboard, refreshInterval)
  }
}

void loadLeaderboard()
