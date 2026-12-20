'use client'

import * as React from 'react'

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from '@/common/components/ui/card'
import { sectorColor } from './chartFormat'
import { quarterLabel } from './history'
import type { History } from './history'
import { HistoryAxes } from './HistoryAxes'
import { historyLayout } from './historyLayout'
import { HistoryTooltip } from './HistoryTooltip'
import type { TipAnchor } from './HistoryTooltip'
import { QuarterLinks } from './QuarterLinks'

export const HistoryHeader = () => (
  <CardHeader>
    <div className="cap">QUARTER BY QUARTER</div>
    <h2>How has the portfolio changed?</h2>
    <CardDescription>
      Each band shows a sector’s share of the portfolio. Select a quarter to
      view its breakdown.
    </CardDescription>
  </CardHeader>
)

interface Tip {
  index: number
  code: string | null
  anchor: TipAnchor
}
interface PortfolioHistoryProps {
  history: History
  /** Date of the quarter shown in the breakdown. */
  current: string
  /** Quarters that could not be loaded. */
  missing: number
}

export const PortfolioHistory = ({
  history,
  current,
  missing,
}: PortfolioHistoryProps) => {
  const [tip, setTip] = React.useState<Tip | null>(null)
  const { sectors, quarters } = history
  const svg = React.useRef<SVGSVGElement>(null)
  const [size, setSize] = React.useState<{ width: number; height: number }>()
  React.useEffect(() => {
    if (!svg.current) return
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const { width, height } = entry.contentRect
      if (width > 60 && height > 36) setSize({ width, height })
    })
    observer.observe(svg.current)
    return () => observer.disconnect()
  }, [])
  const layout = historyLayout(history, size)
  const { frame, plotHeight, series, x, band, hit } = layout
  const currentIndex = quarters.findIndex((q) => q.date === current)
  const hover = tip?.code ?? null
  const tipQuarter = tip ? quarters[tip.index] : undefined
  const vertical = (i: number) => ({
    x1: x(i),
    x2: x(i),
    y1: frame.top,
    y2: frame.top + plotHeight,
  })

  return (
    <Card>
      <HistoryHeader />
      <CardContent className="history">
        <svg
          ref={svg}
          viewBox={`0 0 ${frame.width} ${frame.height}`}
          aria-label={`Share of portfolio by sector, ${quarterLabel(quarters[0]?.date ?? '')} to ${quarterLabel(quarters.at(-1)?.date ?? '')}`}
          onPointerMove={(e) => {
            const matrix = e.currentTarget.getScreenCTM()?.inverse()
            if (!matrix) return
            const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix)
            setTip({ ...hit(p.x, p.y), anchor: { x: e.clientX, y: e.clientY } })
          }}
          onPointerLeave={() => setTip(null)}
        >
          <HistoryAxes layout={layout} />
          {series.map((s) => (
            <path
              key={s.key}
              className="band"
              d={band(s) ?? ''}
              fill={sectorColor(s.key)}
              opacity={hover && hover !== s.key ? 0.27 : 1}
            />
          ))}
          {currentIndex !== -1 && (
            <line className="current" {...vertical(currentIndex)} />
          )}
          {tip && <line className="cursor" {...vertical(tip.index)} />}
          <QuarterLinks
            quarters={quarters}
            layout={layout}
            current={currentIndex}
            onFocusQuarter={(index, anchor) =>
              setTip(anchor ? { index, code: null, anchor } : null)
            }
          />
        </svg>
        <ul className="history-legend" aria-label="Sectors">
          {sectors.toReversed().map((s) => (
            <li key={s.code} data-active={hover === s.code || undefined}>
              <i style={{ background: sectorColor(s.code) }} />
              {s.name}
            </li>
          ))}
        </ul>
        <HistoryTooltip
          tip={
            tipQuarter && tip
              ? { quarter: tipQuarter, highlight: hover, anchor: tip.anchor }
              : null
          }
          sectors={sectors}
          onClose={() => setTip(null)}
        />
      </CardContent>
      {missing > 0 && (
        <CardFooter>
          <p className="note">
            {missing} {missing === 1 ? 'quarter' : 'quarters'} could not be
            loaded and {missing === 1 ? 'is' : 'are'} left out of this chart.
          </p>
        </CardFooter>
      )}
    </Card>
  )
}
