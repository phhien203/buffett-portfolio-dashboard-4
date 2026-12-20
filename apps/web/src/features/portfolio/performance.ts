import type { SessionReturns } from './movers'

export interface Point {
  date: string
  portfolio: number
  spy: number
}

export interface Allocation {
  filed: string
  rows: { ticker: string; value: number }[]
}

export type Prices = Map<string, Map<string, number>>

// Each new filing replaces the weights after the first subsequent close.
// Unpriced allocations stay in cash; missing daily prices carry forward.
export const simulate = (reports: Allocation[], prices: Prices) => {
  const benchmark = prices.get('SPY')
  if (!benchmark?.size) throw new Error('Missing SPY history')
  const points: Point[] = []
  let positions: { ticker: string; units: number; price: number }[] = []
  let cash = 1
  let index = 0
  let maxCash = 0
  for (const [date, spy] of [...benchmark].toSorted(([a], [b]) =>
    a.localeCompare(b),
  )) {
    let portfolio = cash
    for (const position of positions) {
      position.price = prices.get(position.ticker)?.get(date) ?? position.price
      portfolio += position.units * position.price
    }
    const report = reports[index]
    if (report && report.filed < date) {
      const total = report.rows.reduce((sum, row) => sum + row.value, 0)
      cash = 0
      positions = report.rows.flatMap(({ ticker, value }) => {
        const price = prices.get(ticker)?.get(date)
        const amount = (portfolio * value) / total
        if (!price) {
          cash += amount
          return []
        }
        return [{ ticker, units: amount / price, price }]
      })
      if (!positions.length || !total)
        throw new Error('Missing allocation prices')
      maxCash = Math.max(maxCash, cash / portfolio)
      index++
    }
    if (index) points.push({ date, portfolio, spy })
  }
  if (points.length < 2) throw new Error('Insufficient history')
  const weights: Record<string, number> = {}
  const total = points.at(-1)?.portfolio ?? 1
  for (const { ticker, price, units } of positions)
    weights[ticker] = (weights[ticker] ?? 0) + (price * units) / total
  return { points, maxCash, weights }
}

// Apply IEX returns to the last adjusted close, never to a prior estimate.
export const withSession = (
  points: Point[],
  weights: Record<string, number>,
  session?: SessionReturns,
) => {
  const last = points.at(-1)
  if (
    !last ||
    !session ||
    session.previous !== last.date ||
    session.date <= last.date ||
    session.changes.SPY == null
  )
    return points
  let change = 0
  let priced = false
  for (const [symbol, weight] of Object.entries(weights)) {
    const move = session.changes[symbol]
    if (move == null) continue
    change += weight * move
    priced = true
  }
  if (!priced) return points
  return [
    ...points,
    {
      date: session.date,
      portfolio: last.portfolio * (1 + change),
      spy: last.spy * (1 + session.changes.SPY),
    },
  ]
}

export const periods = ['1M', '3M', '6M', 'YTD', '1Y', '3Y', '5Y'] as const
export type Period = (typeof periods)[number]

export const returnsFor = (points: Point[], period: Period) => {
  const last = points.at(-1)
  if (!last) return []
  const start = new Date(last.date)
  if (period === 'YTD') start.setUTCMonth(0, 0)
  else {
    const months = Number.parseInt(period, 10) * (period.endsWith('Y') ? 12 : 1)
    const day = start.getUTCDate()
    start.setUTCMonth(start.getUTCMonth() - months + 1, 0)
    start.setUTCDate(Math.min(day, start.getUTCDate()))
  }
  const cutoff = start.toISOString().slice(0, 10)
  const first = Math.max(
    0,
    points.findLastIndex((p) => p.date <= cutoff),
  )
  const base = points[first]
  if (!base) return []
  return points.slice(first).map((p) => ({
    date: p.date,
    portfolio: p.portfolio / base.portfolio - 1,
    spy: p.spy / base.spy - 1,
  }))
}
