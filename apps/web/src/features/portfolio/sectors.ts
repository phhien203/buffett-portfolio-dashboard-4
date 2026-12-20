export const sectorNames = {
  financials: 'Financials',
  technology: 'Technology',
  staples: 'Consumer staples',
  discretionary: 'Consumer discretionary',
  energy: 'Energy and utilities',
  health: 'Health care',
  media: 'Communications and media',
  industrials: 'Industrials and materials',
} as const
export type SectorCode = keyof typeof sectorNames
