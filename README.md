# Advent of Code Leaderboard - Show

Advent of Code Leaderboard for the HTL Leonding Videowall

## Run locally

Requires Node.js 22.18 or newer and pnpm.

1. Copy `.env.example` to `.env.local`.
2. Set `AOC_LEADERBOARD_ID` to the number in your private leaderboard URL and `AOC_SESSION` to the value of the `session` cookie from an Advent of Code account that can view the board. Keep the cookie in `.env.local` or the server environment.
3. Set `AOC_INVITE_CODE` to the code you want displayed in the HTL Leonding invitation. Until set, the invitation appears without a code.
4. Run `pnpm install` and `pnpm dev`, then open the URL Vite prints.

`AOC_YEAR` optionally sets the initial event. The default is the latest Advent of Code event, based on midnight EST on December 1.

## Videowall

Run `pnpm build` and `pnpm start`, then open `http://127.0.0.1:3000` in fullscreen on the 1920×1080 display. The Express server serves the frontend and `GET /api/leaderboard` on the same origin. Set `HOST` and `PORT` in the server environment if the display runs on a separate machine. Anyone who can reach the app can view the configured leaderboard and invite code.

The videowall refreshes leaderboard data automatically every 15 minutes. Every slide uses the same response. Express caches each event for 15 minutes and shows the previous results when Advent of Code is temporarily unavailable.

Visual reference: [Advent of Code](https://adventofcode.com/). Source Code Pro is bundled under the [SIL Open Font License](public/SourceCodePro-LICENSE.txt).

## Vercel deployment

Vercel builds the Vite frontend and serves the Express handler at `/api/leaderboard`. Configure `AOC_LEADERBOARD_ID`, `AOC_SESSION`, and `AOC_INVITE_CODE` in the Vercel Production environment. Pushes to `main` trigger production deployments through Vercel's GitHub integration.

## Embedded visualizations

The videowall rotates through standings, local score history, and rank history. Standings fill up to 16 ranks per column, with as many columns as fit on each slide. Remaining ranks continue on later slides. Each history view plots all participants with a positive local score. Scores and ranks are reconstructed by puzzle day using the full private leaderboard roster.

The rank history slide uses the original AoC Ranking chart and styles. Select the text above the chart to switch between cumulative and per-day ranks.

## Credits

- Jeroen Heijmans, [Advent of Code Charts](https://github.com/jeroenheijmans/advent-of-code-charts) — scoring and score charts. [MIT license](public/licenses/advent-of-code-charts.txt).
- Adé Mochtar, [AoC Ranking](https://github.com/amochtar/aoc-ranking) — original rank history chart and styles from release 1.5.2. [Firefox add-on](https://addons.mozilla.org/en-US/firefox/addon/aoc-ranking/). [MIT license](public/licenses/aoc-ranking.txt).
