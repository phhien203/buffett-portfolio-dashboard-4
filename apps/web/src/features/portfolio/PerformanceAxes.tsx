import { axisBottom, axisLeft } from 'd3-axis'
import type { ScaleLinear, ScaleTime } from 'd3-scale'
import { select } from 'd3-selection'
import * as React from 'react'

import { percent } from './chartFormat'

const dateLabel = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
  year: '2-digit',
})

interface PerformanceAxesProps {
  x: ScaleTime<number, number>
  y: ScaleLinear<number, number>
  tradingDates: (count: number) => Date[]
}

export const PerformanceAxes = ({
  x,
  y,
  tradingDates,
}: PerformanceAxesProps) => {
  const ref = React.useRef<SVGSVGElement>(null)
  React.useEffect(() => {
    const svg = ref.current
    if (!svg) return
    const axes = select(svg)
    const bottom = axes.append('g')
    const left = axes.append('g')
    const draw = () => {
      const { width, height } = svg.getBoundingClientRect()
      const time = x.copy().range([0, width])
      const returns = y.copy().range([height, 0])
      const count = Math.max(1, Math.min(4, Math.floor(width / 105)))
      const dates = tradingDates(count)
      bottom.attr('transform', `translate(0,${height})`).call(
        axisBottom(time)
          .tickValues(dates)
          .tickFormat((d) => dateLabel.format(+d))
          .tickSize(0)
          .tickPadding(6)
          .offset(0),
      )
      bottom.selectAll('text').attr('text-anchor', (_, i) => {
        if (i === 0) return 'start'
        return i === dates.length - 1 ? 'end' : 'middle'
      })
      const ticks = returns.ticks(
        Math.max(2, Math.min(5, Math.floor(height / 24))),
      )
      left.call(
        axisLeft(returns)
          .tickValues(ticks)
          .tickFormat((d) => percent(+d))
          .tickSize(-width)
          .tickPadding(8)
          .offset(0),
      )
    }
    const observer = new ResizeObserver(draw)
    observer.observe(svg)
    return () => {
      observer.disconnect()
      bottom.remove()
      left.remove()
    }
  }, [x, y, tradingDates])
  return <svg ref={ref} className="performance-axes num" aria-hidden="true" />
}
