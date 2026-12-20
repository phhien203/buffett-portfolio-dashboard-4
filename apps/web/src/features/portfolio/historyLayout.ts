import { area, stack, stackOffsetExpand } from 'd3-shape'
import type { SeriesPoint } from 'd3-shape'

import type { History, HistoryQuarter } from './history'

export const historyLayout = (
  { sectors, quarters }: History,
  size = { width: 720, height: 390 },
) => {
  const frame = { ...size, left: 42, right: 17, top: 10, bottom: 25 }
  const plotWidth = frame.width - frame.left - frame.right
  const plotHeight = frame.height - frame.top - frame.bottom
  const y = (v: number) => frame.top + plotHeight * (1 - v)
  const n = quarters.length
  const series = stack<HistoryQuarter, string>()
    .keys(sectors.map((s) => s.code))
    .value((q, code) => q.values[code] ?? 0)
    .offset(stackOffsetExpand)(quarters)
  const ticks = plotHeight < 56 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]
  const step = n > 1 ? plotWidth / (n - 1) : plotWidth
  const x = (i: number) =>
    n > 1 ? frame.left + i * step : frame.left + plotWidth / 2
  const band = area<SeriesPoint<HistoryQuarter>>()
    .x((_, i) => x(i))
    .y0((d) => y(d[0]))
    .y1((d) => y(d[1]))
  const years = quarters.flatMap((q, i) =>
    q.date.slice(5, 7) === '03' || i === 0
      ? [{ i, year: Number(q.date.slice(0, 4)) }]
      : [],
  )
  const yearStep = Math.max(1, Math.ceil((years.length * 48) / plotWidth))

  /** The quarter and sector under a point in chart units. */
  const hit = (px: number, py: number) => {
    const index = Math.min(
      n - 1,
      Math.max(0, Math.round((px - frame.left) / step)),
    )
    const v = (frame.top + plotHeight - py) / plotHeight
    const layer = series.find((s) => {
      const [y0, y1] = s[index] ?? [0, 0]
      return v >= y0 && v < y1
    })
    return { index, code: layer?.key ?? null }
  }

  return {
    frame,
    plotHeight,
    series,
    ticks,
    step,
    x,
    y,
    band,
    years: years.filter(({ year }) => year % yearStep === 0),
    hit,
  }
}
