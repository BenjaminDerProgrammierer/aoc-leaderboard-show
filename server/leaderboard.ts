import express from 'express'
import type { Leaderboard } from '../src/leaderboard.ts'

const refreshInterval = 15 * 60 * 1000
const defaultUserAgent = 'HTL Leonding Videowall (https://github.com/BenjaminDerProgrammierer/aoc-leaderboard-show)'

interface CacheEntry {
  data?: Pick<Leaderboard, 'members' | 'fetchedAt'>
  error?: string
  pending?: Promise<void>
  retryAt: number
}

export function createLeaderboardApi({
  env = process.env,
  fetchUpstream = globalThis.fetch,
  now = Date.now,
} = {}) {
  const api = express()
  api.disable('x-powered-by')
  const cache = new Map<number, CacheEntry>()
  const inviteCode = env.AOC_INVITE_CODE?.trim() || undefined
  const boardId = env.AOC_LEADERBOARD_ID?.trim()
  const session = env.AOC_SESSION?.trim()

  api.get('/leaderboard', async (req, res) => {
    res.set('Cache-Control', 'private, no-store')

    const eventDate = new Date(now() - 5 * 60 * 60 * 1000)
    const latestYear = eventDate.getUTCFullYear() - Number(eventDate.getUTCMonth() !== 11)
    const defaultYear = Number(env.AOC_YEAR || latestYear)
    const requestedYear = req.query.year
    const year = requestedYear === undefined ? defaultYear : Number(requestedYear)
    if ((requestedYear !== undefined && (typeof requestedYear !== 'string' || !/^\d{4}$/.test(requestedYear))) ||
      !Number.isInteger(year) || year < 2015 || year > latestYear) {
      return res.status(400).json({ error: 'Choose an available Advent of Code event year.', year: latestYear, latestYear, inviteCode })
    }

    const event = { year, latestYear, inviteCode }
    if (!boardId || !/^\d+$/.test(boardId) || !session || !/^[\x21-\x7e]+$/.test(session) || /[;,]/.test(session)) {
      return res.status(503).json({
        ...event,
        error: 'Configure AOC_LEADERBOARD_ID and AOC_SESSION on the server to display the leaderboard.',
      })
    }

    let entry = cache.get(year)
    if (!entry || (!entry.pending && now() >= entry.retryAt)) {
      const current: CacheEntry = { data: entry?.data, retryAt: now() + refreshInterval }
      current.pending = (async () => {
        try {
          const response = await fetchUpstream(`https://adventofcode.com/${year}/leaderboard/private/view/${boardId}.json`, {
            headers: {
              Accept: 'application/json',
              Cookie: `session=${session}`,
              'User-Agent': env.AOC_USER_AGENT || defaultUserAgent,
            },
            redirect: 'manual',
            signal: AbortSignal.timeout(10_000),
          })

          if (response.status === 401 || response.status === 403 || response.status === 404 ||
              (response.status >= 300 && response.status < 400)) {
            current.error = 'Advent of Code denied access. Check the session, leaderboard ID, and event year.'
            return
          }
          if (!response.ok) throw new Error('Unsuccessful leaderboard response')

          const data = await response.json()
          if (Number(data?.event) !== year || !data.members ||
              typeof data.members !== 'object' || Array.isArray(data.members)) {
            throw new Error('Unexpected leaderboard payload')
          }

          current.data = { members: data.members, fetchedAt: now() }
        } catch {
          current.error = 'Advent of Code could not provide leaderboard data. The server will retry automatically.'
        }
      })().finally(() => { delete current.pending })
      entry = current
      cache.set(year, entry)
    }

    await entry.pending
    if (!entry.data) return res.status(502).json({ ...event, error: entry.error })

    res.json({
      ...event,
      ...entry.data,
      warning: entry.error,
    })
  })

  return api
}
