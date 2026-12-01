import express from 'express'
import { createLeaderboardApi } from '../server/leaderboard.ts'

const app = express()
app.disable('x-powered-by')
app.use('/api', createLeaderboardApi())

export default app
