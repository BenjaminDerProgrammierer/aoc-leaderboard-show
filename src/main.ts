import './style.css'
import { calculateHistory, formatPart2Time } from './analytics.ts'
import type { Participant } from './analytics.ts'
import { clearHistoryChart, drawHistoryChart, seriesPerPage } from './history-chart.ts'
import type { Leaderboard, LeaderboardError } from './leaderboard.ts'

const refreshInterval = 15 * 60 * 1000
const rotationInterval = 8_000
const standingsPerPage = 16
const timersPerPage = 12
const daysPerTimerPage = 6

const board = document.querySelector<HTMLElement>('#board')!
const rows = document.querySelector<HTMLTableSectionElement>('#board-rows')!
const days = document.querySelector<HTMLTableSectionElement>('#board-days')!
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
const timer = document.querySelector<HTMLElement>('#timer')!
const timerDays = document.querySelector<HTMLTableSectionElement>('#timer-days')!
const timerRows = document.querySelector<HTMLTableSectionElement>('#timer-rows')!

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

function heading(row: HTMLTableRowElement, label: string, visuallyHidden = false) {
  const cell = document.createElement('th')
  cell.scope = 'col'
  const text = document.createElement('span')
  if (visuallyHidden) text.className = 'sr-only'
  text.textContent = label
  cell.append(text)
  row.append(cell)
  return cell
}

function renderLeaderboard(participants: Participant[], offset: number, dayCount: number, unlocked: number, event: number) {
  const headings = document.createElement('tr')
  heading(headings, 'Rank', true)
  heading(headings, 'Score', true)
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
  heading(headings, 'Participant', true)
  days.replaceChildren(headings)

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
    return row
  })
  rows.replaceChildren(...entries)
  board.setAttribute('aria-label', `${event} private leaderboard`)
  board.hidden = false
  starKey.hidden = false
}

function renderHistory(participants: Participant[], metric: 'total' | 'rank', maxScore: number) {
  historyPlot.hidden = false
  const label = metric === 'rank' ? 'Rank by puzzle day' : 'Cumulative local score by puzzle day'
  historyChart.setAttribute('aria-label', label)
  const descriptions = participants.map(participant => {
    const item = document.createElement('li')
    item.textContent = `${participant.name}: ${participant.days.map((day, index) => (
      `Day ${index + 1}, ${day[metric]}`
    )).join('; ')}`
    return item
  })
  historyAlternative.replaceChildren(...descriptions)
  drawHistoryChart(historyChart, participants, metric, maxScore)
}

function renderTimers(participants: Participant[], firstDay: number, endDay: number) {
  const headings = document.createElement('tr')
  heading(headings, 'Participant')
  for (let day = firstDay; day < endDay; day++) heading(headings, `Day ${day + 1}`)
  timerDays.replaceChildren(headings)

  const entries = participants.map(participant => {
    const row = document.createElement('tr')
    const name = document.createElement('th')
    name.scope = 'row'
    name.textContent = participant.name
    row.append(name)
    for (const result of participant.days.slice(firstDay, endDay)) {
      const cell = row.insertCell()
      cell.textContent = formatPart2Time(result)
      if (cell.textContent === '—') cell.setAttribute('aria-label', 'Both stars not earned')
    }
    return row
  })
  timerRows.replaceChildren(...entries)
  timer.hidden = false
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

function buildFrames(data: Leaderboard) {
  const members = Object.values(data.members).sort((left, right) => Number(right.local_score) - Number(left.local_score))
  if (!members.length) return []

  const dayCount = members.reduce((count, member) => Math.max(
    count, ...Object.keys(member.completion_day_level).map(Number),
  ), data.year < 2025 ? 25 : 12)
  const unlocked = Math.max(0, Math.min(dayCount,
    Math.floor((Date.now() - Date.UTC(data.year, 11, 1, 5)) / 86_400_000) + 1,
  ))
  // Advent of Code awards points based on the full leaderboard size.
  const participants = calculateHistory(members, data.year, unlocked)
    .filter(({ member }) => Number(member.local_score) > 0)
  if (!participants.length) return []
  const standings = makePages('Standings', participants, standingsPerPage, (page, offset) => (
    renderLeaderboard(page, offset, dayCount, unlocked, data.year)
  ))
  if (!unlocked) return standings

  const maxScore = Math.max(...participants.map(participant => participant.days.at(-1)!.total))
  const scores = makePages('Local score history', participants, seriesPerPage, page => renderHistory(page, 'total', maxScore))
  const ranks = makePages('Rank history', participants, seriesPerPage, page => renderHistory(page, 'rank', maxScore))
  const dayGroups = Array.from({ length: Math.ceil(unlocked / daysPerTimerPage) }, (_, index) => index).reverse()
  const timers = dayGroups.flatMap(group => {
    const first = group * daysPerTimerPage
    const end = Math.min(first + daysPerTimerPage, unlocked)
    const range = first + 1 === end ? `Day ${end}` : `Days ${first + 1}–${end}`
    return makePages(`Part 2 Timer · ${range}`, participants, timersPerPage, page => renderTimers(page, first, end))
  })

  const views = [standings, scores, ranks, timers]
  const longest = Math.max(...views.map(view => view.length))
  return Array.from({ length: longest }, (_, page) => views.flatMap(view => view[page] ?? [])).flat()
}

function showFrame() {
  clearHistoryChart()
  const frame = frames[frameIndex]
  display.hidden = !frame
  if (!frame) return

  for (const section of [board, starKey, historyPlot, timer]) section.hidden = true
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
    const response = await fetch(`/api/leaderboard${query}`)
    const data: Leaderboard | LeaderboardError = await response.json()
    if (data.year !== undefined) {
      yearLabel.textContent = String(data.year)
      eventTitle.hidden = false
      document.title = `Private Leaderboard - Advent of Code ${data.year}`
    }
    inviteCode.textContent = data.inviteCode || ''
    invite.hidden = !data.inviteCode
    if ('error' in data) throw new Error(data.error)

    const current = frames[frameIndex]
    frames = buildFrames(data)
    frameIndex = Math.max(0, frames.findIndex(frame => frame.title === current?.title && frame.page === current.page))
    status.textContent = frames.length ? data.warning || '' : 'No participants have scored yet.'
    status.hidden = !status.textContent
    showFrame()
    restartRotation()
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Could not load the leaderboard.'
    status.hidden = false
  }
}

void loadLeaderboard()
window.setInterval(loadLeaderboard, refreshInterval)
