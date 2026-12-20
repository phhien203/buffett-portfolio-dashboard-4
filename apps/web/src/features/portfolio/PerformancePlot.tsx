import * as React from 'react'

import type { Point } from './performance'
import { PerformanceAxes } from './PerformanceAxes'
import { performanceLayout } from './performanceLayout'

const signed = (n: number) =>
  n.toLocaleString('en-US', {
    signDisplay: 'exceptZero',
    maximumFractionDigits: 2,
  })

interface PerformancePlotProps {
  points: Point[]
  maxCash: number
  estimateTime: string | undefined
}

export const PerformancePlot = ({
  points,
  maxCash,
  estimateTime,
}: PerformancePlotProps) => {
  const [cursor, setCursor] = React.useState<number | null>(null)
  const last = points.length - 1
  const index = cursor ?? last
  const active = points[index]
  const layout = performanceLayout(points)
  if (!active || !layout) return <p>Too few sessions for this range.</p>
  const { x, y, nearest } = layout
  const handlePointer = (event: React.PointerEvent<HTMLInputElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    setCursor(nearest(((event.clientX - rect.left) / rect.width) * 100))
  }
  const a = signed(active.portfolio * 100)
  const b = signed(active.spy * 100)
  const gap = signed((active.portfolio - active.spy) * 100)
  return (
    <>
      <div
        className="performance-summary"
        title={`Maximum unpriced allocation at rebalance: ${(maxCash * 100).toFixed(2)}%`}
      >
        <span>
          Est. portfolio <b className="num">{a}%</b>
        </span>
        <span>
          SPY <b className="num">{b}%</b>
        </span>
        <span className="num">{gap} pp</span>
        <time className="num" dateTime={active.date}>
          {estimateTime && index === last && (
            <span
              title={`IEX estimate checked at ${estimateTime.slice(11, 16)} UTC`}
            >
              IEX ·{' '}
            </span>
          )}
          {active.date}
        </time>
      </div>
      <div className="performance-plot">
        <PerformanceAxes x={x} y={y} tradingDates={layout.tradingDates} />
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          fill="none"
        >
          <path d={layout.spy ?? ''} stroke="var(--spy-line)" />
          <path d={layout.portfolio ?? ''} stroke="var(--portfolio-line)" />
        </svg>
        {cursor !== null && (
          <div
            className="performance-cursor"
            style={{ left: `${x(Date.parse(active.date))}%` }}
          >
            <i style={{ top: `${y(active.portfolio)}%` }} />
            <i style={{ top: `${y(active.spy)}%` }} />
          </div>
        )}
        <input
          type="range"
          min={0}
          max={last}
          value={index}
          aria-label="Inspect daily performance"
          aria-valuetext={`${active.date}, portfolio ${a}%, SPY ${b}%, difference ${gap} percentage points`}
          onChange={(e) => setCursor(e.currentTarget.valueAsNumber)}
          onPointerMove={handlePointer}
          onPointerDown={(e) => {
            e.preventDefault()
            e.currentTarget.focus()
            handlePointer(e)
          }}
          onPointerLeave={() => setCursor(null)}
          onBlur={() => setCursor(null)}
        />
      </div>
    </>
  )
}
