import { expect, it } from 'vite-plus/test'

import { returnsFor, simulate } from './performance'

const days = ['2025-12-30', '2025-12-31', '2026-01-02', '2026-01-05']
const series = (...prices: number[]) =>
  new Map(prices.map((price, i) => [days[i] ?? '', price]))
const prices = new Map([
  ['SPY', series(90, 100, 110, 120)],
  ['A', series(5, 10, 12, 24)],
  ['B', series(10, 20, 40, 44)],
])

it('waits until the close after filing and chains returns across rebalances', () => {
  const { points } = simulate(
    [
      { filed: '2025-12-29', rows: [{ ticker: 'A', value: 100 }] },
      { filed: '2025-12-31', rows: [{ ticker: 'B', value: 500 }] },
    ],
    prices,
  )
  expect(points[1]?.portfolio).toBe(2)
  expect(points[2]?.portfolio).toBeCloseTo(2.4)
  expect(points[3]?.portfolio).toBeCloseTo(2.64)
  const ytd = returnsFor(points, 'YTD')
  expect(ytd[0]).toEqual({ date: '2025-12-31', portfolio: 0, spy: 0 })
  expect(ytd.at(-1)?.portfolio).toBeCloseTo(0.32)
  expect(ytd.at(-1)?.spy).toBeCloseTo(0.2)
})

it('holds unpriced weights in cash and carries forward missing closes', () => {
  const partial = new Map(prices)
  partial.set('A', series(5, 10))
  const { points, maxCash } = simulate(
    [
      {
        filed: '2025-12-29',
        rows: [
          { ticker: 'A', value: 75 },
          { ticker: 'missing', value: 25 },
        ],
      },
    ],
    partial,
  )
  expect(maxCash).toBe(0.25)
  expect(points.at(-1)?.portfolio).toBe(1.75)
})

it('uses the last available close at a month-end cutoff', () => {
  const points = ['2024-02-29', '2024-03-01', '2024-03-31'].map((date) => ({
    date,
    spy: 1,
    portfolio: 1,
  }))
  expect(returnsFor(points, '1M')[0]?.date).toBe('2024-02-29')
})
