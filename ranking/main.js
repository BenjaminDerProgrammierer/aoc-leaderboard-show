import { calculateRanking } from './calculate.js'
import { visualize } from './visualize.js'
import rankingStyles from './ranking.css?raw'

let renderedData
let renderedWidth

export function renderRankingSlide(host, data) {
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' })
    let chart = shadow.querySelector('#chart')
    if (!chart) {
        const style = document.createElement('style')
        style.textContent = rankingStyles
        chart = document.createElement('div')
        chart.id = 'chart'
        chart.tabIndex = 0
        chart.setAttribute('role', 'region')
        chart.setAttribute('aria-label', 'Rank history chart')
        chart.style.maxHeight = 'min(57svh, 30rem)'
        chart.style.overflow = 'auto'
        chart.style.scrollbarGutter = 'stable'
        shadow.append(style, chart)
    }

    const width = chart.clientWidth
    if (renderedData === data && width === renderedWidth) return

    const scored = new Set(Object.values(data.members)
        .filter(member => Number(member.local_score) > 0)
        .map(member => String(member.id)))

    // Calculate points using the full roster before applying the videowall's display filter.
    const { ranking } = calculateRanking({ event: data.year, members: data.members })
    const visible = ranking.filter(entry => scored.has(String(entry.id)))

    // The original renderer uses a contiguous rank axis for the displayed roster.
    for (const metric of ['ranks', 'total_ranks']) {
        for (let day = 0; day < visible[0][metric].length; day++) {
            const ordered = visible.slice().sort((left, right) => left[metric][day] - right[metric][day])
            for (const [index, entry] of ordered.entries()) entry[metric][day] = index + 1
        }
    }

    visualize({ ranking: visible }, chart)
    renderedData = data
    renderedWidth = width
}
