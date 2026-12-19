import { arc } from 'd3-shape'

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
export const percent = (n: number) =>
  n.toLocaleString('en-US', { style: 'percent', maximumFractionDigits: 2 })
