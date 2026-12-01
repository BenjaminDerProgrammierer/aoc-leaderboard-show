import type { Member } from './leaderboard.ts'

export interface DailyResult {
  first?: number
  second?: number
  points: number
  total: number
  rank: number
}

export interface Participant {
  member: Member
  name: string
  days: DailyResult[]
}

export function completionTime(member: Member, day: number, part: '1' | '2') {
  const timestamp = Number(member.completion_day_level[day]?.[part]?.get_star_ts)
  return Number.isFinite(timestamp) && timestamp > 0 ? timestamp : undefined
}

// Adapted from Advent of Code Charts and AoC Ranking. See public/licenses/.
export function calculateHistory(members: Member[], year: number, dayCount: number) {
  const participants: Participant[] = members.map(member => ({
    member,
    name: member.name || `(anonymous user #${member.id})`,
    days: [],
  }))

  for (let day = 1; day <= dayCount; day++) {
    const results = participants.map(participant => ({
      participant,
      result: {
        first: completionTime(participant.member, day, '1'),
        second: completionTime(participant.member, day, '2'),
        points: 0,
        total: 0,
        rank: 0,
      },
    }))
    const unscored = (year === 2018 && day === 6) || (year === 2020 && day === 1)

    for (const part of ['first', 'second'] as const) {
      const finishers = results.filter(({ result }) => result[part] !== undefined)
        .sort((left, right) => (left.result[part] ?? Infinity) - (right.result[part] ?? Infinity) ||
          Number(right.participant.member.id) - Number(left.participant.member.id))
      if (unscored) continue
      for (const [index, { result }] of finishers.entries()) result.points += participants.length - index
    }

    for (const { participant, result } of results) {
      result.total = (participant.days.at(-1)?.total ?? 0) + result.points
      participant.days.push(result)
    }

    results.sort((left, right) => right.result.total - left.result.total ||
      (left.result.second ?? Infinity) - (right.result.second ?? Infinity) ||
      Number(left.participant.member.id) - Number(right.participant.member.id))
    for (const [index, { result }] of results.entries()) result.rank = index + 1
  }
  return participants
}

// Adapted from Marcela Errazquin's AoC Part 2 Timer. See public/licenses/.
export function formatPart2Time(result: DailyResult) {
  if (result.first === undefined || result.second === undefined || result.second < result.first) return '—'
  const seconds = result.second - result.first
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor(seconds / 3600) % 24
  const minutes = Math.floor(seconds / 60) % 60
  const clock = [hours, minutes, seconds % 60].map(value => String(value).padStart(2, '0')).join(':')
  return days ? `${days}d ${clock}` : clock
}
