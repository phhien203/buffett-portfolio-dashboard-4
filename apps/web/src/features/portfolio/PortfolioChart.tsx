'use client'

import * as React from 'react'

import {
  Card,
  CardContent,
  CardHeader,
  CardFooter,
  CardDescription,
} from '@/common/components/ui/card'
import {
  compact,
  companyArcs,
  companyShades,
  money,
  percent,
  sectorColor,
  sectorBand,
  companyBand,
} from './chartFormat'
import type { Company, Industry } from './industries'
import { PortfolioLegend } from './PortfolioLegend'
import type { PortfolioHover } from './PortfolioLegend'
import { useSectorZoom } from './useSectorZoom'

interface ChartHeaderProps {
  /** Name of the zoomed sector, if any. */
  title?: string | undefined
}
export const ChartHeader = ({ title }: ChartHeaderProps) => (
  <CardHeader>
    <div className="cap">PORTFOLIO BREAKDOWN</div>
    <h2>{title ?? 'Where is the money invested?'}</h2>
    <CardDescription>
      The outer ring shows sectors. The inner ring shows companies. A wider
      slice means a larger investment.
    </CardDescription>
  </CardHeader>
)

interface PortfolioChartProps {
  industries: Industry[]
}
export const PortfolioChart = ({ industries }: PortfolioChartProps) => {
  const { selected, sectors, zoom } = useSectorZoom(industries)
  const [hover, setHover] = React.useState<PortfolioHover | null>(null)
  const focus = industries.find((g) => g.code === selected)
  const total = (focus ? [focus] : industries).reduce((n, g) => n + g.value, 0)
  const portfolioTotal = industries.reduce((n, g) => n + g.value, 0)
  const shades = new Map(
    industries.map((g) => [
      g.code,
      companyShades(sectorColor(g.code), g.companies),
    ]),
  )
  const toggle = (code: string) => {
    zoom(code)
    setHover(null)
  }
  const label = (c: Company, of = total) =>
    `${c.name}: ${money(c.value)} · ${percent(c.value / of)} of ${of === portfolioTotal ? 'the reported portfolio' : 'this sector'}`
  return (
    <Card>
      <ChartHeader title={focus?.name} />
      <CardContent className="chart-grid">
        <svg
          // Leave 2 units beyond the 169 radius for the focus stroke.
          viewBox="-171 -171 342 342"
          aria-label="Portfolio value by sector and company"
        >
          {sectors.map((sector) => {
            if (sector.endAngle <= sector.startAngle) return null
            const g = sector.data,
              color = sectorColor(g.code)
            const isClosing = selected !== null && selected !== g.code
            const active = hover?.code === g.code ? hover.company : undefined
            return (
              <g
                key={g.code}
                aria-hidden={isClosing}
                pointerEvents={isClosing ? 'none' : undefined}
                opacity={hover && hover.code !== g.code ? 0.27 : 1}
                onMouseLeave={() => setHover(null)}
              >
                <path
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- this button follows the SVG arc geometry.
                  role="button"
                  aria-label={label(g)}
                  tabIndex={isClosing ? -1 : 0}
                  onClick={() => toggle(g.code)}
                  onMouseEnter={() => setHover({ code: g.code })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggle(g.code)
                    }
                  }}
                  d={sectorBand(sector) ?? ''}
                  fill={color}
                />
                {companyArcs(sector).map((c, index) => (
                  <path
                    key={c.data.name}
                    d={companyBand(c) ?? ''}
                    fill={shades.get(g.code)?.[index] ?? color}
                    opacity={active && active !== c.data.name ? 0.27 : 1}
                    onMouseEnter={() =>
                      setHover({ code: g.code, company: c.data.name })
                    }
                  />
                ))}
              </g>
            )
          })}
          <text textAnchor="middle" y="-3" className="center-value num">
            {compact(total)}
          </text>
          <text textAnchor="middle" y="18" className="center-note">
            {focus ? 'Sector value' : 'Reported value'}
          </text>
        </svg>
        <div>
          <div className="cap">SECTORS · VALUE · PORTFOLIO SHARE</div>
          <PortfolioLegend
            sectors={industries.map((g) => ({
              code: g.code,
              name: g.name,
              title: label(g, portfolioTotal),
              value: g.value,
              share: percent(portfolioTotal > 0 ? g.value / portfolioTotal : 0),
              color: sectorColor(g.code),
              companies: g.companies.map((c, index) => ({
                name: c.name,
                title: label(c, g.value),
                value: c.value,
                share: percent(g.value > 0 ? c.value / g.value : 0),
                color: shades.get(g.code)?.[index] ?? sectorColor(g.code),
              })),
            }))}
            selected={selected}
            active={hover}
            onSelect={toggle}
            onHover={setHover}
          />
        </div>
      </CardContent>
      {focus && (
        <CardFooter>
          <p className="note">
            Select the sector again to return to all sectors.
          </p>
        </CardFooter>
      )}
    </Card>
  )
}
