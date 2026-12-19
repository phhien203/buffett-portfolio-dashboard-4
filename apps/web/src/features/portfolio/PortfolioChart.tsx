'use client'

import { pie } from 'd3-shape'
import * as React from 'react'

import {
  compact,
  money,
  palette,
  percent,
  sectorBand,
  companyBand,
} from './chartFormat'
import type { Company, Industry } from './industries'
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
    `${c.name}: ${money(c.value)} · ${percent(c.value / total)} of ${focus ? 'this industry' : 'the reported portfolio'}`
  return (
    <section className="chart-card">
      <div className="cap">PORTFOLIO BREAKDOWN</div>
      <h2>{focus?.name ?? 'Where is the money invested?'}</h2>
      <p>
        The outer ring shows industries. The inner ring shows companies. A wider
        slice means a larger investment.
      </p>
      <div className="chart-grid">
        <svg
          viewBox="-178 -178 356 356"
          aria-label="Portfolio value by industry and company"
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
            {focus ? 'Industry value' : 'Reported value'}
          </text>
        </svg>
        <div>
          <div className="cap">
            {focus
              ? 'COMPANIES · SHARE OF INDUSTRY'
              : 'INDUSTRIES · SHARE OF PORTFOLIO'}
          </div>
          {focus && (
            <button
              className="back"
              type="button"
              onClick={() => toggle(focus.code)}
            >
              ← All industries
            </button>
          )}
          <ul className="legend">
            {(focus?.companies ?? industries).map((c) => (
              <li key={c.name}>
                {'code' in c && typeof c.code === 'string' ? (
                  <button
                    type="button"
                    onClick={() => toggle(String(c.code))}
                    onMouseEnter={() => setHover(String(c.code))}
                    onMouseLeave={() => setHover(null)}
                    title={label(c)}
                  >
                    <i style={{ background: industryColor(c.code) }} />
                    {c.name}
                    <strong>{percent(c.value / total)}</strong>
                  </button>
                ) : (
                  <span title={label(c)}>
                    {c.name}
                    <strong>{percent(c.value / total)}</strong>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="note">
        {focus
          ? 'Click the outer ring again to return to all industries.'
          : 'Hover over a slice for its value. Select an industry to see its companies.'}
      </p>
    </section>
  )
}
