import { CategoryScale, Chart, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip } from 'chart.js'
import type { Participant } from './analytics.ts'

// Chart.js line views adapted from Advent of Code Charts and AoC Ranking.
Chart.register(CategoryScale, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip)

const colors = ['#9f9', '#ff6', '#99c', '#72d8ee', '#ff9f91', '#efa6ef']
export const seriesPerPage = colors.length
let chart: Chart<'line'> | undefined

export function clearHistoryChart() {
  chart?.destroy()
  chart = undefined
}

export function drawHistoryChart(
  canvas: HTMLCanvasElement,
  participants: Participant[],
  metric: 'total' | 'rank',
  maxScore: number,
) {
  const ranking = metric === 'rank'
  const labels = participants[0].days.map((_, day) => String(day + 1))
  const font = { family: 'Source Code Pro, monospace', size: 15 }
  chart = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: participants.map((participant, index) => ({
        label: participant.name,
        data: participant.days.map(day => day[metric]),
        borderColor: colors[index],
        backgroundColor: colors[index],
        borderWidth: 3,
        pointRadius: 4,
      })),
    },
    options: {
      animation: false,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'bottom', labels: { color: '#ccc', font, usePointStyle: true } },
      },
      scales: {
        x: {
          title: { display: true, text: 'Puzzle day', color: '#ccc', font },
          ticks: { color: '#ccc', font, maxRotation: 0 },
          grid: { color: '#333340' },
        },
        y: {
          reverse: ranking,
          min: ranking ? 1 : 0,
          max: ranking ? Math.max(2, ...participants.flatMap(participant => participant.days.map(day => day.rank))) : undefined,
          suggestedMax: ranking ? undefined : Math.max(1, maxScore),
          title: { display: true, text: ranking ? 'Rank' : 'Local score', color: '#ccc', font },
          ticks: { color: '#ccc', font, precision: 0 },
          grid: { color: '#333340' },
        },
      },
    },
  })
}
