import { defineConfig, loadEnv } from 'vite'
import { createLeaderboardApi } from './server/leaderboard.ts'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'AOC_')

  return {
    build: {
      license: { fileName: 'licenses/bundled.md' },
    },
    plugins: [{
      name: 'leaderboard-api',
      configureServer(server) {
        server.middlewares.use('/api', createLeaderboardApi({ env }))
      },
      configurePreviewServer(server) {
        server.middlewares.use('/api', createLeaderboardApi({ env }))
      },
    }],
  }
})
