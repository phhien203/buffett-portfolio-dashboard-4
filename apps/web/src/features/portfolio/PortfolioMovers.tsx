'use client'

import { Card } from '@/common/components/ui/card'
import { sectorColor } from './chartFormat'
import { refreshInterval } from './movers'
import { MoversSkeleton } from './PortfolioSkeleton'
import type { useMarket } from './useMarket'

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
  timeZone: 'UTC',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
})

interface PortfolioMoversProps {
  data: ReturnType<typeof useMarket>
}

export const PortfolioMovers = ({ data }: PortfolioMoversProps) => {
  const title = <h2>Who moved the portfolio today?</h2>
  if (!data)
    return (
      <Card className="movers">
        {title}
        <MoversSkeleton />
      </Card>
    )
  if (data === 'error')
    return (
      <Card className="movers">
        {title}
        <output>Market data unavailable. Retrying in one minute.</output>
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
          <>
            <output
              className="refresh-badge"
              data-live={data.open}
              title={
                data.open
                  ? `Prices refresh every ${refreshInterval / 1000} seconds`
                  : 'Updates resume when the market opens'
              }
            >
              {data.open ? `Live · ${refreshInterval / 1000}s` : 'Paused'}
            </output>
            <span
              title={`Estimated using ${data.report} holdings. Prices checked at ${data.updated}`}
            >
              IEX · Market {data.open ? 'open' : 'closed'} · {data.session} ·
              Checked {time.format(new Date(data.updated))} UTC · {data.covered}
              /{data.count} priced
            </span>
          </>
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
