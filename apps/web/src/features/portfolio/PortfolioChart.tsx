'use client'

import { pie } from 'd3-shape'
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
  companyShades,
  money,
  paletteColor,
  percent,
  sectorBand,
  companyBand,
} from './chartFormat'
import { ChartTooltip } from './ChartTooltip'
import type { Company, Industry } from './industries'
import { PortfolioLegend } from './PortfolioLegend'
import { useChartTooltip } from './useChartTooltip'
import { useSectorZoom } from './useSectorZoom'

interface PortfolioChartProps {
  industries: Industry[]
}
export const PortfolioChart = ({ industries }: PortfolioChartProps) => {
  const { selected, sectors, zoom } = useSectorZoom(industries)
  const [hover, setHover] = React.useState<string | null>(null)
  const { tip, close, tipProps } = useChartTooltip()
  const focus = industries.find((g) => g.code === selected)
  const total = (focus ? [focus] : industries).reduce((n, g) => n + g.value, 0)
  const portfolioTotal = industries.reduce((n, g) => n + g.value, 0)
  const industryColor = (code: string) =>
    paletteColor(industries.findIndex((g) => g.code === code))
  const shades = new Map(
    industries.map((g) => [
      g.code,
      companyShades(industryColor(g.code), g.companies),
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
      <CardHeader>
        <div className="cap">PORTFOLIO BREAKDOWN</div>
        <h2>{focus?.name ?? 'Where is the money invested?'}</h2>
        <CardDescription>
          The outer ring shows sectors. The inner ring shows companies. A wider
          slice means a larger investment.
        </CardDescription>
      </CardHeader>
      <CardContent className="chart-grid">
        <svg
          // Outer radius is 169; keep 2 units for the focus stroke so the
          // ring's top lines up with the legend heading.
          viewBox="-171 -171 342 342"
          aria-label="Portfolio value by sector and company"
        >
          {sectors.map((sector) => {
            if (sector.endAngle <= sector.startAngle) return null
            const g = sector.data,
              color = industryColor(g.code)
            const isClosing = selected !== null && selected !== g.code
            const companies = pie<Company>()
              .sortValues(null)
              .value((c) => c.value)
              .startAngle(sector.startAngle)
              .endAngle(sector.endAngle)(g.companies)
            return (
              <g
                key={g.code}
                aria-hidden={isClosing}
                pointerEvents={isClosing ? 'none' : undefined}
                opacity={hover && hover !== g.code ? 0.27 : 1}
                onMouseEnter={() => setHover(g.code)}
                onMouseLeave={() => setHover(null)}
              >
                <path
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- this button follows the SVG arc geometry.
                  role="button"
                  aria-label={label(g)}
                  tabIndex={isClosing ? -1 : 0}
                  onClick={() => toggle(g.code)}
                  {...tipProps(g)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggle(g.code)
                    }
                  }}
                  d={sectorBand(sector) ?? ''}
                  fill={color}
                />
                {companies.map((c, index) => (
                  <path
                    key={c.data.name}
                    d={companyBand(c) ?? ''}
                    fill={shades.get(g.code)?.[index] ?? color}
                    {...tipProps(c.data)}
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
          <div className="cap">SECTORS · SHARE OF PORTFOLIO</div>
          <PortfolioLegend
            sectors={industries.map((g) => ({
              code: g.code,
              name: g.name,
              title: label(g, portfolioTotal),
              share: percent(g.value / portfolioTotal),
              color: industryColor(g.code),
              companies: g.companies.map((c, index) => ({
                name: c.name,
                title: label(c, g.value),
                share: percent(c.value / g.value),
                color: shades.get(g.code)?.[index] ?? industryColor(g.code),
              })),
            }))}
            selected={selected}
            active={hover}
            onSelect={toggle}
            onHover={setHover}
          />
        </div>
        <ChartTooltip tip={tip} onClose={close} />
      </CardContent>
      {focus && (
        <CardFooter>
          <p className="note">
            Select the sector again, in the chart or the list, to return to all
            sectors.
          </p>
        </CardFooter>
      )}
    </Card>
  )
}
