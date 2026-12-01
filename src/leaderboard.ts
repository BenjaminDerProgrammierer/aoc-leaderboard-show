type Numeric = number | string

export interface Member {
  id: Numeric
  name: string | null
  local_score: Numeric
  global_score: Numeric
  stars: Numeric
  last_star_ts: Numeric
  completion_day_level: Record<string, Partial<Record<'1' | '2', { get_star_ts: Numeric }>>>
}

interface EventInfo {
  year: number
  latestYear: number
  inviteCode?: string
}

export interface Leaderboard extends EventInfo {
  members: Record<string, Member>
  fetchedAt: number
  warning?: string
}

export interface LeaderboardError extends Partial<EventInfo> {
  error: string
}
