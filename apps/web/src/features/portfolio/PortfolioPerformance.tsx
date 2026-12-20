'use client'

import * as React from 'react'
import { z } from 'zod'

import { Card } from '@/common/components/ui/card'
import type { MarketResult } from './movers'
import { periods, returnsFor, withSession } from './performance'
import type { Period } from './performance'
import { PerformanceGuide } from './PerformanceGuide'
import { PerformancePlot } from './PerformancePlot'
import { PerformanceSkeleton } from './PortfolioSkeleton'

const history = z.object({
  points: z
    .array(
      z.object({
        date: z.iso.date(),
        portfolio: z.number().positive(),
        spy: z.number().positive(),
      }),
    )
    .min(2),
  maxCash: z.number(),
  weights: z.record(z.string(), z.number()).default({}),
})

interface PortfolioPerformanceProps {
  market: MarketResult | null
}

export const PortfolioPerformance = ({ market }: PortfolioPerformanceProps) => {
  const [period, setPeriod] = React.useState<Period>('1Y')
  const [attempt, retry] = React.useReducer((n: number) => n + 1, 0)
  const [data, setData] = React.useState<
    z.infer<typeof history> | 'error' | 'offline' | null
  >(null)
  // Refresh adjusted history when a preliminary session can be finalized.
  // A tab left open overnight must not keep yesterday's starting weights.
  const session = market?.sessionReturns?.date
  const close =
    data && typeof data === 'object' ? data.points.at(-1)?.date : undefined
  React.useEffect(() => {
    if (!session || !close || session <= close) return
    const ready = Date.parse(`${session}T21:30:00Z`)
    const refresh = () => {
      if (!document.hidden && Date.now() >= ready) retry()
    }
    const timer = setTimeout(refresh, Math.max(0, ready - Date.now()))
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [session, close])
  React.useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      try {
        const response = await fetch('/api/performance', {
          signal: controller.signal,
          cache: attempt ? 'reload' : 'default',
        })
        if (!response.ok) throw new Error('Price history unavailable')
        const result =
          response.status === 204
            ? 'offline'
            : history.parse(await response.json())
        if (!controller.signal.aborted) setData(result)
      } catch {
        if (!controller.signal.aborted) setData('error')
      }
    }
    void load()
    return () => controller.abort()
  }, [attempt])
  const series =
    data && typeof data === 'object'
      ? withSession(data.points, data.weights, market?.sessionReturns)
      : []
  const points = returnsFor(series, period)
  const isEstimate = data && typeof data === 'object' && series !== data.points
  return (
    <Card className="performance">
      <div className="performance-heading">
        <div className="flex items-center gap-1">
          <h2>How has the portfolio performed?</h2>
          <PerformanceGuide period={period} last={points.at(-1)} />
        </div>
        <fieldset className="flex" aria-label="Performance range">
          {periods.map((label) => (
            <button
              type="button"
              className="num"
              key={label}
              aria-pressed={period === label}
              onClick={() => setPeriod(label)}
            >
              {label}
            </button>
          ))}
        </fieldset>
        <select
          aria-label="Performance range"
          className="num"
          value={period}
          onChange={(event) => {
            const next = periods.find((label) => label === event.target.value)
            if (next) setPeriod(next)
          }}
        >
          {periods.map((label) => (
            <option key={label}>{label}</option>
          ))}
        </select>
      </div>
      {!data && <PerformanceSkeleton />}
      {data === 'offline' && <p>Connect Alpaca to compare returns with SPY.</p>}
      {data === 'error' && (
        <p>
          Price history unavailable.{' '}
          <button
            className="cursor-pointer underline"
            type="button"
            onClick={() => {
              setData(null)
              retry()
            }}
          >
            Retry
          </button>
        </p>
      )}
      {data && typeof data === 'object' && (
        <PerformancePlot
          key={period}
          points={points}
          maxCash={data.maxCash}
          estimateTime={isEstimate ? market?.updated : undefined}
        />
      )}
    </Card>
  )
}
