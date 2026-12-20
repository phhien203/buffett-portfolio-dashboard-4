import * as React from 'react'

import type { Point } from './performance'

const signed = (n: number) =>
  n.toLocaleString('en-US', {
    signDisplay: 'exceptZero',
    maximumFractionDigits: 2,
  })
const formatDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
  year: '2-digit',
})

interface PerformancePlotProps {
  points: Point[]
  maxCash: number
}

export const PerformancePlot = ({ points, maxCash }: PerformancePlotProps) => {
  const [cursor, setCursor] = React.useState<number | null>(null)
  const last = points.length - 1
  const index = cursor ?? last
  const active = points[index]
  if (!active || last < 1) return <p>Too few sessions for this range.</p>
  const values = points.flatMap((p) => [p.portfolio, p.spy])
  const low = Math.min(...values)
  const high = Math.max(...values)
  const step =
    [0.001, 0.0025, 0.005, 0.01, 0.025, 0.05, 0.1, 0.2, 0.25, 0.5, 1].find(
      (n) => n * 5 >= high - low,
    ) ?? 2
  const bottom = Math.floor(low / step) * step
  const top = Math.max(bottom + step, Math.ceil(high / step) * step)
  const ticks = Array.from(
    { length: Math.round((top - bottom) / step) + 1 },
    (_, i) => bottom + step * i,
  )
  const x = (i: number) => (i / last) * 100
  const y = (v: number) => ((top - v) / (top - bottom)) * 100
  const line = (key: 'portfolio' | 'spy') =>
    points.map((p, i) => `${x(i).toFixed(3)},${y(p[key]).toFixed(3)}`).join(' ')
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
          {active.date}
        </time>
      </div>
      <div className="performance-plot">
        {ticks.map((t) => (
          <span
            key={t}
            className={
              Math.abs(t) < 1e-8 ? 'num gridline zero' : 'num gridline'
            }
            style={{ top: `${y(t)}%` }}
          >
            {Number((t * 100).toFixed(2))}%
          </span>
        ))}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          fill="none"
        >
          <polyline
            points={line('spy')}
            stroke="#516a97"
            strokeDasharray="5 3"
          />
          <polyline points={line('portfolio')} stroke="#14665e" />
        </svg>
        {cursor !== null && (
          <div className="performance-cursor" style={{ left: `${x(index)}%` }}>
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
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            setCursor(
              Math.max(
                0,
                Math.min(
                  last,
                  Math.round(((e.clientX - rect.left) / rect.width) * last),
                ),
              ),
            )
          }}
          onPointerLeave={() => setCursor(null)}
          onBlur={() => setCursor(null)}
        />
        <div className="num performance-dates">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const point = points[Math.round(f * last)]
            return (
              point && (
                <span key={f}>{formatDate.format(new Date(point.date))}</span>
              )
            )
          })}
        </div>
      </div>
    </>
  )
}
