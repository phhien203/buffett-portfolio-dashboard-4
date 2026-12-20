import 'server-only'
import { z } from 'zod'

import { simulate } from './performance'
import type { Prices } from './performance'
import { getMirrorHoldings, listReports } from './reports'

const page = z.object({
  bars: z.record(
    z.string(),
    z.array(z.object({ t: z.string(), c: z.number().positive() })),
  ),
  next_page_token: z.string().nullish(),
})

const load = async (key: string, secret: string, end: string) => {
  const start = new Date(end)
  start.setUTCFullYear(start.getUTCFullYear() - 5)
  const cutoff = start.toISOString().slice(0, 10)
  const reports = (await listReports()).toSorted((a, b) =>
    a.filed.localeCompare(b.filed),
  )
  const first = reports.findLastIndex((r) => r.filed < cutoff)
  if (first < 0) throw new Error('Missing initial filing')
  const selected = reports.slice(first)
  const prices: Prices = new Map()
  const allocations = []
  // Limit concurrent requests to the filing mirror and market data provider.
  for (let i = 0; i < selected.length; i += 4) {
    allocations.push(
      // oxlint-disable-next-line no-await-in-loop -- process four filings at a time
      ...(await Promise.all(
        selected.slice(i, i + 4).map(async (report) => ({
          filed: report.filed,
          rows: (await getMirrorHoldings(report)).rows,
        })),
      )),
    )
  }
  const symbols = new Set([
    'SPY',
    ...allocations.flatMap((a) => a.rows.map((r) => r.ticker).filter(Boolean)),
  ])
  const params = new URLSearchParams({
    symbols: [...symbols].join(','),
    timeframe: '1Day',
    adjustment: 'all',
    feed: 'sip',
    start: selected[0]?.filed ?? cutoff,
    end: `${end}T21:05:00Z`,
    limit: '10000',
  })
  const readPage = async (): Promise<void> => {
    const response = await fetch(
      `https://data.alpaca.markets/v2/stocks/bars?${params}`,
      {
        headers: { 'APCA-API-KEY-ID': key, 'APCA-API-SECRET-KEY': secret },
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(20000),
      },
    )
    if (!response.ok) throw new Error(`Historical bars: ${response.status}`)
    const result = page.parse(await response.json())
    for (const [ticker, bars] of Object.entries(result.bars)) {
      const series = prices.get(ticker) ?? new Map<string, number>()
      for (const bar of bars) series.set(bar.t.slice(0, 10), bar.c)
      prices.set(ticker, series)
    }
    if (result.next_page_token) {
      params.set('page_token', result.next_page_token)
      await readPage()
    }
  }
  await readPage()
  return simulate(allocations, prices)
}

let cache: { end: string; result: ReturnType<typeof load> } | undefined

export const performanceData = async () => {
  const key = process.env.APCA_API_KEY_ID
  const secret = process.env.APCA_API_SECRET_KEY
  if (!key || !secret) return null
  // Allow the US close and the Basic plan's SIP delay before including today.
  const end = new Date(Date.now() - 21.5 * 3600000).toISOString().slice(0, 10)
  if (!cache || cache.end !== end)
    cache = { end, result: load(key, secret, end) }
  const entry = cache
  try {
    return await entry.result
  } catch (error) {
    if (entry === cache) cache = undefined
    throw error
  }
}
