import { connection } from 'next/server'

import {
  calculateMovers,
  getSessionReturns,
  marketSchedule,
  refreshInterval,
  snapshots,
} from '@/features/portfolio/movers'
import { getMirrorHoldings, listReports } from '@/features/portfolio/reports'

const load = async (key: string, secret: string) => {
  const [report, previous] = await listReports()
  if (!report) throw new Error('No filing')
  const { rows } = await getMirrorHoldings(report)
  // The simulation still holds the previous allocation until the first
  // closing bell after a new filing.
  const priorRows =
    previous && Date.now() - Date.parse(report.filed) < 7 * 86400000
      ? (await getMirrorHoldings(previous)).rows
      : []
  const symbols = [
    ...new Set([
      'SPY',
      ...[...rows, ...priorRows].map((r) => r.ticker).filter(Boolean),
    ]),
  ]
  const alpaca = async (url: string): Promise<unknown> => {
    const res = await fetch(url, {
      headers: { 'APCA-API-KEY-ID': key, 'APCA-API-SECRET-KEY': secret },
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
      redirect: 'error',
    })
    if (!res.ok) throw new Error('Market data unavailable')
    return res.json()
  }
  const params = new URLSearchParams({
    symbols: symbols.join(','),
    feed: 'iex',
  })
  const [quotes, clock] = await Promise.all([
    alpaca(`https://data.alpaca.markets/v2/stocks/snapshots?${params}`),
    alpaca('https://paper-api.alpaca.markets/v2/clock'),
  ])
  const prices = snapshots.parse(quotes)
  return {
    ...calculateMovers(rows, prices),
    sessionReturns: getSessionReturns(prices),
    updated: new Date().toISOString(),
    report: report.date,
    ...marketSchedule(clock, Date.now()),
  }
}

// Share one refresh across concurrent dashboard viewers on this server.
let cached: { until: number; result: ReturnType<typeof load> } | undefined
export const GET = async () => {
  await connection()
  const key = process.env.APCA_API_KEY_ID
  const secret = process.env.APCA_API_SECRET_KEY
  if (!key && !secret) return new Response(null, { status: 204 })
  if (!key || !secret) return new Response(null, { status: 503 })
  try {
    if (!cached || cached.until <= Date.now()) {
      const entry = {
        until: Date.now() + refreshInterval,
        result: load(key, secret),
      }
      cached = entry
      entry.until = (await entry.result).until
    }
    const { until, ...data } = await cached.result
    // Send a duration so the browser doesn't need a synchronized system clock.
    const refreshAfterMs = Math.max(1000, until - Date.now())
    return Response.json(
      { ...data, refreshAfterMs },
      {
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  } catch {
    return new Response(null, { status: 503 })
  }
}
