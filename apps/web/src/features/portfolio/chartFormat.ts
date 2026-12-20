import { arc, pie } from 'd3-shape'

import type { Company, Industry } from './industries'
import { sectorNames } from './sectors'

export const companyArcs = (sector: {
  data: Industry
  startAngle: number
  endAngle: number
}) =>
  pie<Company>()
    .sortValues(null)
    .value((c) => c.value)
    .startAngle(sector.startAngle)
    .endAngle(sector.endAngle)(sector.data.companies)

export const sectorBand = arc<{ startAngle: number; endAngle: number }>()
  .innerRadius(128)
  .outerRadius(169)
export const companyBand = arc<{ startAngle: number; endAngle: number }>()
  .innerRadius(81)
  .outerRadius(128)

export const palette = [
  '#14665e',
  '#d78a42',
  '#4d7197',
  '#944f66',
  '#7e8849',
  '#826bb0',
  '#388b9e',
  '#b06143',
  '#7a7f87',
]
/** The palette color for the `index`th sector; gray when out of range. */
export const paletteColor = (index: number) =>
  palette[index % palette.length] ?? '#7a7f87'
const sectorOrder: string[] = Object.keys(sectorNames)
/**
 * A fixed color per sector, so a sector looks the same in every quarter and
 * every chart. Unclassified holdings are gray.
 */
export const sectorColor = (code: string) => {
  const index = sectorOrder.indexOf(code)
  return index === -1 ? '#7a7f87' : paletteColor(index)
}
/**
 * Tints a `#rrggbb` sector color toward white. `weight` runs from 0 (the
 * lightest tint) to 1 (the darkest), so heavier holdings read darker.
 */
export const shade = (hex: string, weight: number) => {
  const w = Math.min(1, Math.max(0, weight))
  // Square root spreads out the many small holdings next to one giant one.
  const strength = 0.28 + 0.62 * Math.sqrt(w)
  const channel = (at: number) =>
    Math.round(
      255 + (Number.parseInt(hex.slice(at, at + 2), 16) - 255) * strength,
    )
      .toString(16)
      .padStart(2, '0')
  return `#${channel(1)}${channel(3)}${channel(5)}`
}
/** One shade per company, weighted by its value against the sector's largest. */
export const companyShades = (
  color: string,
  companies: { value: number }[],
) => {
  const largest = Math.max(0, ...companies.map((c) => c.value))
  return companies.map((c) => shade(color, largest > 0 ? c.value / largest : 0))
}
export const money = (n: number) =>
  n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  })
export const compact = (n: number) =>
  n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
  })
/** Dollars as billions of dollars, like `$71.32B`. */
export const billions = (n: number) =>
  `${(n / 1e9).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}B`
export const percent = (n: number) =>
  n.toLocaleString('en-US', { style: 'percent', maximumFractionDigits: 2 })
