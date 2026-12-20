'use client'

import * as React from 'react'

import { Card } from '@/common/components/ui/card'
import { sectorColor } from './chartFormat'
import { marketResult } from './movers'
import type { MarketResult } from './movers'

const example = {
  change: -1.45e9,
  ratio: -0.0048,
  movers: [
    { name: 'Apple', code: 'technology', value: -1.11e9 },
    { name: 'American Express', code: 'financials', value: 248e6 },
    { name: 'Coca-Cola', code: 'staples', value: -167e6 },
    { name: 'Alphabet', code: 'media', value: -144e6 },
    { name: 'Moody’s', code: 'financials', value: -84e6 },
    { name: 'DaVita', code: 'health', value: -81e6 },
    { name: 'Delta Air Lines', code: 'industrials', value: -66e6 },
    { name: 'Chubb', code: 'financials', value: 61e6 },
  ],
}

const dollars = (value: number) =>
  value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    signDisplay: 'exceptZero',
    maximumFractionDigits: Math.abs(value) >= 1e9 ? 2 : 0,
  })
const time = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hour: 'numeric',
  minute: '2-digit',
})

const useMarket = () => {
  const [data, setData] = React.useState<
    MarketResult | 'demo' | 'error' | null
  >(null)
  React.useEffect(() => {
    const controller = new AbortController()
    const refresh = async () => {
      try {
        const res = await fetch('/api/movers', {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (!res.ok) throw new Error('Market data unavailable')
        setData(
          res.status === 204 ? 'demo' : marketResult.parse(await res.json()),
        )
      } catch {
        if (!controller.signal.aborted) setData('error')
      }
    }
    void refresh()
    const timer = setInterval(() => {
      void refresh()
    }, 60_000)
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [])
  return data
}

export const PortfolioMovers = () => {
  const data = useMarket()
  const title = <h2>Who moved the portfolio today?</h2>
  if (!data || data === 'error')
    return (
      <Card className="movers">
        {title}
        <output>
          {data
            ? 'Market data unavailable. Retrying in one minute.'
            : 'Loading market data…'}
        </output>
      </Card>
    )
  const { change, ratio, movers } = data === 'demo' ? example : data
  const max = Math.max(...movers.map((m) => Math.abs(m.value)), 1)
  return (
    <Card className="movers">
      <div className="flex items-center justify-between gap-1">
        {title}
        <strong className="num whitespace-nowrap" data-loss={change < 0}>
          {dollars(change)} (
          {ratio.toLocaleString('en-US', {
            style: 'percent',
            signDisplay: 'exceptZero',
            maximumFractionDigits: 2,
          })}
          )
        </strong>
      </div>
      <div className="market-status">
        {data === 'demo' ? (
          <b>Sample data · Alpaca not connected</b>
        ) : (
          <span
            title={`Estimated using ${data.report} holdings. Prices checked at ${data.updated}`}
          >
            IEX · Market {data.open ? 'open' : 'closed'} · {data.session} ·
            Checked {time.format(new Date(data.updated))} ET · {data.covered}/
            {data.count} priced
          </span>
        )}
      </div>
      <div className="movement-key">
        <span>Est. vs. previous close</span>
        <div>
          <b data-loss="true">◀ lost</b>　<b data-loss="false">gained ▶</b>
        </div>
      </div>
      <ol aria-label="Largest estimated daily contributions">
        {movers.map(({ name, code, value }) => (
          <li key={`${code}:${name}`} title={`${name}: ${dollars(value)}`}>
            <div className="flex min-w-0 items-center gap-1.5">
              <i
                className="size-2 shrink-0 rounded-xs"
                style={{ background: sectorColor(code) }}
              />
              <span className="truncate font-semibold">{name}</span>
            </div>
            <div className="movement-track">
              <div
                data-loss={value < 0}
                className="movement-bar"
                style={{ width: `${(Math.abs(value) / max) * 50}%` }}
              >
                <span className="num">{dollars(value)}</span>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  )
}
