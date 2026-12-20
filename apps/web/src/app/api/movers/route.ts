import { connection } from 'next/server'
import { z } from 'zod'

import { calculateMovers, snapshots } from '@/features/portfolio/movers'
import { getMirrorHoldings, listReports } from '@/features/portfolio/reports'

const load = async (key: string, secret: string) => {
  const [report] = await listReports()
  if (!report) throw new Error('No filing')
  const { rows } = await getMirrorHoldings(report)
  const symbols = [...new Set(rows.map((r) => r.ticker).filter(Boolean))]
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
  return {
    ...calculateMovers(rows, snapshots.parse(quotes)),
    updated: new Date().toISOString(),
    report: report.date,
    open: z.object({ is_open: z.boolean() }).parse(clock).is_open,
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
      cached = { until: Date.now() + 60_000, result: load(key, secret) }
    }
    return Response.json(await cached.result, {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch {
    return new Response(null, { status: 503 })
  }
}
