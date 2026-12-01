import type { Member } from './leaderboard.ts'

interface DailyResult {
  first?: number
  second?: number
  points: number
  total: number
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
  }
  return participants
}
