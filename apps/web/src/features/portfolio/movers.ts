import { z } from 'zod'

import { groupHoldings } from './industries'

export const refreshInterval = 60_000
const marketClock = z.object({
  is_open: z.boolean(),
  next_open: z.iso.datetime({ offset: true }),
  next_close: z.iso.datetime({ offset: true }),
})

export const marketSchedule = (clock: unknown, now: number) => {
  const { is_open: open, next_open, next_close } = marketClock.parse(clock)
  const until = open
    ? Math.min(now + refreshInterval, Date.parse(next_close))
    : Date.parse(next_open)
  return { open, until }
}

const bar = z.object({ c: z.number().positive(), t: z.iso.datetime() })
export const snapshots = z.record(
  z.string(),
  z
    .object({
      dailyBar: bar.nullish(),
      prevDailyBar: bar.nullish(),
    })
    .nullish(),
)

const sessionReturns = z.object({
  date: z.iso.date(),
  previous: z.iso.date(),
  changes: z.record(z.string(), z.number()),
})
export type SessionReturns = z.infer<typeof sessionReturns>

export const getSessionReturns = (
  prices: z.infer<typeof snapshots>,
): SessionReturns | undefined => {
  const date = prices.SPY?.dailyBar?.t.slice(0, 10)
  const previous = prices.SPY?.prevDailyBar?.t.slice(0, 10)
  if (!date || !previous || previous >= date) return undefined
  const changes: Record<string, number> = {}
  for (const [symbol, snapshot] of Object.entries(prices)) {
    const current = snapshot?.dailyBar
    const prior = snapshot?.prevDailyBar
    if (current?.t.slice(0, 10) === date && prior?.t.slice(0, 10) === previous)
      changes[symbol] = current.c / prior.c - 1
  }
  return { date, previous, changes }
}

export const marketResult = z.object({
  sessionReturns: sessionReturns.optional(),
  refreshAfterMs: z.number().positive(),
  open: z.boolean(),
  updated: z.string(),
  session: z.string(),
  report: z.string(),
  covered: z.number(),
  count: z.number(),
  change: z.number(),
  ratio: z.number(),
  movers: z.array(
    z.object({ name: z.string(), code: z.string(), value: z.number() }),
  ),
})
export type MarketResult = z.infer<typeof marketResult>

interface Position {
  ticker: string
  shares: number
  cusip: string
  name: string
}

export const calculateMovers = (
  rows: Position[],
  prices: z.infer<typeof snapshots>,
) => {
  const session = rows
    .map(({ ticker }) => prices[ticker]?.dailyBar?.t.slice(0, 10) ?? '')
    .toSorted()
    .at(-1)
  let base = 0
  let change = 0
  const contributions = rows.flatMap(({ ticker, shares, name, cusip }) => {
    const current = prices[ticker]?.dailyBar
    const prior = prices[ticker]?.prevDailyBar
    if (
      !current ||
      !prior ||
      current.t.slice(0, 10) !== session ||
      prior.t >= current.t ||
      shares <= 0
    )
      return []
    const value = shares * (current.c - prior.c)
    base += shares * prior.c
    change += value
    return [{ name, cusip, value }]
  })
  if (!session || !base) throw new Error('No matching daily prices')
  const movers = groupHoldings(contributions)
    .flatMap(({ code, companies }) =>
      companies.map((company) => ({ ...company, code })),
    )
    .toSorted((a, b) => Math.abs(b.value) - Math.abs(a.value))
    .slice(0, 8)
  return {
    change,
    ratio: change / base,
    movers,
    session,
    covered: contributions.length,
    count: rows.length,
  }
}
