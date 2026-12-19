'use client'

import { pie } from 'd3-shape'
import * as React from 'react'

import { Button } from '@/common/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardFooter,
  CardDescription,
} from '@/common/components/ui/card'
import {
  compact,
  money,
  palette,
  percent,
  sectorBand,
  companyBand,
} from './chartFormat'
import type { Company, Industry } from './industries'
import { PortfolioLegend } from './PortfolioLegend'
import { useSectorZoom } from './useSectorZoom'

interface PortfolioChartProps {
  industries: Industry[]
}
export const PortfolioChart = ({ industries }: PortfolioChartProps) => {
  const { selected, sectors, zoom } = useSectorZoom(industries)
  const [hover, setHover] = React.useState<string | null>(null)
  const focus = industries.find((g) => g.code === selected)
  const shown = focus ? [focus] : industries
  const total = shown.reduce((n, g) => n + g.value, 0)
  const industryColor = (code: string) =>
    palette[industries.findIndex((g) => g.code === code) % palette.length]
  const toggle = (code: string) => {
    zoom(code)
    setHover(null)
  }
  const label = (c: Company) =>
    `${c.name}: ${money(c.value)} · ${percent(c.value / total)} of ${focus ? 'this sector' : 'the reported portfolio'}`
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
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggle(g.code)
                    }
                  }}
                  d={sectorBand(sector) ?? ''}
                  fill={color}
                >
                  <title>{label(g)}</title>
                </path>
                {companies.map((c) => (
                  <path
                    key={c.data.name}
                    d={companyBand(c) ?? ''}
                    fill={color}
                    fillOpacity={0.65}
                  >
                    <title>{label(c.data)}</title>
                  </path>
                ))}
              </g>
            )
          })}
          <text textAnchor="middle" y="-3" className="center-value">
            {compact(total)}
          </text>
          <text textAnchor="middle" y="18" className="center-note">
            {focus ? 'Sector value' : 'Reported value'}
          </text>
        </svg>
        <div>
          <div className="cap">
            {focus
              ? 'COMPANIES · SHARE OF SECTOR'
              : 'SECTORS · SHARE OF PORTFOLIO'}
          </div>
          {focus && (
            <Button variant="outline" onClick={() => toggle(focus.code)}>
              ← All sectors
            </Button>
          )}
          <PortfolioLegend
            entries={(focus?.companies ?? industries).map((c) => ({
              name: c.name,
              title: label(c),
              share: percent(c.value / total),
              industry:
                'code' in c && typeof c.code === 'string'
                  ? { code: c.code, color: industryColor(c.code) }
                  : undefined,
            }))}
            active={hover}
            onSelect={toggle}
            onHover={setHover}
          />
        </div>
      </CardContent>
      <CardFooter>
        <p className="note">
          {focus
            ? 'Click the outer ring again to return to all sectors.'
            : 'Hover over a slice for its value. Select a sector to see its companies.'}
        </p>
      </CardFooter>
    </Card>
  )
}
