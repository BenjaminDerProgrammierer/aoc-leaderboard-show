import express from 'express'
import { fileURLToPath } from 'node:url'
import { createLeaderboardApi } from './leaderboard.ts'

const app = express()
app.disable('x-powered-by')
app.use('/api', createLeaderboardApi())
app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))))

const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 3000)
app.listen(port, host, (error) => {
  if (error) throw error
  console.log(`Leaderboard listening on http://${host}:${port}`)
})
