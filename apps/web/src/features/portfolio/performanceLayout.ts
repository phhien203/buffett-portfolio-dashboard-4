import { bisectCenter, extent } from 'd3-array'
import { scaleLinear, scaleUtc } from 'd3-scale'
import { line } from 'd3-shape'

import type { Point } from './performance'

export const performanceLayout = (points: Point[]) => {
  const dates = points.map((point) => Date.parse(point.date))
  const [start, end] = extent(dates)
  const [low, high] = extent(points.flatMap((p) => [p.portfolio, p.spy]))
  if (start == null || start === end || low == null) return null

  const x = scaleUtc().domain([start, end]).range([0, 100])
  const y = scaleLinear()
    .domain(low === high ? [low - 0.01, high + 0.01] : [low, high])
    .nice(5)
    .range([100, 0])
  const path = (key: 'portfolio' | 'spy') =>
    line<Point>()
      .x((p) => x(Date.parse(p.date)))
      .y((p) => y(p[key]))(points)

  return {
    x,
    y,
    tradingDates: (count: number) => {
      const labels = new Set<number>()
      for (let i = 0; i <= count; i++) {
        const target = x.invert((100 * i) / count).getTime()
        const date = dates[bisectCenter(dates, target)]
        if (date != null) labels.add(date)
      }
      return [...labels].map((date) => new Date(date))
    },
    portfolio: path('portfolio'),
    spy: path('spy'),
    nearest: (position: number) =>
      bisectCenter(dates, x.invert(position).getTime()),
  }
}
