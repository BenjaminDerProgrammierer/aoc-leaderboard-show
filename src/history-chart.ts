import { CategoryScale, Chart, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip } from 'chart.js'
import type { Participant } from './analytics.ts'

// Chart.js line view adapted from Advent of Code Charts.
Chart.register(CategoryScale, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip)

const colors = ['#9f9', '#ff6', '#99c', '#72d8ee', '#ff9f91', '#efa6ef']
export const historyLegendLimit = 12

export function clearHistoryChart(canvas: HTMLCanvasElement) {
  Chart.getChart(canvas)?.destroy()
}

export function drawHistoryChart(
  canvas: HTMLCanvasElement,
  participants: Participant[],
) {
  const labels = participants[0].days.map((_, day) => String(day + 1))
  const maxScore = Math.max(...participants.map(participant => participant.days.at(-1)!.total))
  const textSize = Number.parseFloat(getComputedStyle(canvas).fontSize) || 16
  const font = {
    family: 'Source Code Pro, monospace',
    size: Math.max(12, Math.round(textSize * .75)),
  }
  const crowded = participants.length > historyLegendLimit
  new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: participants.map((participant, index) => {
        const color = colors[index] ?? `hsl(${(index * 137.508) % 360} 70% 70%)`
        return {
          label: participant.name,
          data: participant.days.map(day => day.total),
          borderColor: color,
          backgroundColor: color,
          borderWidth: crowded && index >= historyLegendLimit ? 1 : 3,
          pointRadius: crowded ? 2 : 4,
        }
      }),
    },
    options: {
      animation: false,
      maintainAspectRatio: false,
      interaction: { mode: 'nearest', intersect: false },
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#ccc', font, usePointStyle: true,
            generateLabels(currentChart) {
              const labelLimit = currentChart.width < 500 ? 16 : 22
              return Chart.defaults.plugins.legend.labels.generateLabels(currentChart).slice(0, historyLegendLimit)
                .map(item => {
                  const letters = Array.from(item.text)
                  return letters.length > labelLimit ? { ...item, text: `${letters.slice(0, labelLimit - 1).join('')}…` } : item
                })
            },
          },
        },
      },
      scales: {
        x: {
          title: { display: true, text: 'Puzzle day', color: '#ccc', font },
          ticks: { color: '#ccc', font, maxRotation: 0 },
          grid: { color: '#333340' },
        },
        y: {
          min: 0,
          suggestedMax: Math.max(1, maxScore),
          title: { display: true, text: 'Local score', color: '#ccc', font },
          ticks: { color: '#ccc', font, precision: 0 },
          grid: { color: '#333340' },
        },
      },
    },
  })
}
