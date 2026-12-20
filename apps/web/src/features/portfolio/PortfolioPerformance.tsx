'use client'

import * as React from 'react'
import { z } from 'zod'

import { Card } from '@/common/components/ui/card'
import { periods, returnsFor } from './performance'
import type { Period } from './performance'
import { PerformancePlot } from './PerformancePlot'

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
})

export const PortfolioPerformance = () => {
  const [period, setPeriod] = React.useState<Period>('1Y')
  const [attempt, retry] = React.useReducer((n: number) => n + 1, 0)
  const [data, setData] = React.useState<
    z.infer<typeof history> | 'error' | 'offline' | null
  >(null)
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
  return (
    <Card className="performance">
      <div className="performance-heading">
        <h2>How has the portfolio performed?</h2>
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
      {!data && <output>Loading adjusted closing prices…</output>}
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
          points={returnsFor(data.points, period)}
          maxCash={data.maxCash}
        />
      )}
    </Card>
  )
}
