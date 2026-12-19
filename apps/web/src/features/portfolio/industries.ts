import issuers from './issuerCodes.json'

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

// Inclusive four-digit SIC ranges. The first matching rule wins, so the
// narrow exceptions come before the broad SIC divisions.
const rules: [from: number, to: number, sector: SectorCode][] = [
  // Exceptions inside broader ranges
  [1300, 1399, 'energy'], // oil and gas extraction
  [2830, 2836, 'health'], // drugs and biological products
  [2840, 2844, 'staples'], // soap, cleaners and cosmetics
  [2900, 2999, 'energy'], // petroleum refining
  [3530, 3533, 'energy'], // oil and gas field machinery
  [3570, 3579, 'technology'], // computers and office equipment
  [3660, 3679, 'technology'], // communications equipment and semiconductors
  [3710, 3716, 'discretionary'], // motor vehicles
  [3840, 3851, 'health'], // medical instruments and supplies
  [4600, 4699, 'energy'], // pipelines
  [5122, 5122, 'health'], // drug wholesalers
  [5140, 5149, 'staples'], // grocery wholesalers
  [5331, 5331, 'staples'], // variety stores and warehouse clubs
  [5400, 5499, 'staples'], // food stores
  [5912, 5912, 'staples'], // drug stores
  [6324, 6324, 'health'], // health insurance
  [7320, 7320, 'financials'], // credit reporting and ratings
  [7370, 7379, 'technology'], // software and computer services
  [7389, 7389, 'financials'], // business services n.e.c. (card networks)
  [8200, 8299, 'discretionary'], // education
  // SIC divisions and major groups
  [100, 999, 'staples'], // agriculture, forestry and fishing
  [1000, 1499, 'industrials'], // mining
  [1500, 1799, 'discretionary'], // construction and homebuilding
  [2000, 2199, 'staples'], // food, beverages and tobacco
  [2700, 2799, 'media'], // printing and publishing
  [2000, 3999, 'industrials'], // other manufacturing
  [4000, 4799, 'industrials'], // transportation
  [4800, 4899, 'media'], // communications
  [4900, 4999, 'energy'], // utilities
  [5000, 5089, 'industrials'], // durable goods wholesalers
  [5090, 5099, 'discretionary'], // leisure and consumer goods wholesalers
  [5100, 5199, 'industrials'], // nondurable goods wholesalers
  [5200, 5999, 'discretionary'], // retail
  [6000, 6799, 'financials'], // finance, insurance and real estate
  [7000, 7299, 'discretionary'], // hotels and personal services
  [7300, 7399, 'industrials'], // business services
  [7500, 7699, 'discretionary'], // auto and repair services
  [7800, 7999, 'media'], // film, recreation and entertainment
  [8000, 8099, 'health'], // health services
  [8100, 8999, 'industrials'], // professional services
]

export const sectorOf = (sic: string): SectorCode | undefined => {
  const n = Number(sic)
  return rules.find(([from, to]) => n >= from && n <= to)?.[2]
}

const names: Partial<Record<string, string>> = sectorNames
const codes: Record<string, { name: string; sic: string; cik: number }> =
  issuers
export interface Company {
  name: string
  value: number
}
export interface Industry extends Company {
  code: string
  companies: Company[]
}

export const groupHoldings = (
  rows: { name: string; cusip: string; value: number }[],
): Industry[] => {
  const grouped = new Map<string, Map<string, Company>>()
  for (const row of rows) {
    const issuer = codes[row.cusip]
    const code = (issuer && sectorOf(issuer.sic)) ?? '—'
    const key = issuer ? String(issuer.cik) : row.name
    const companies = grouped.get(code) ?? new Map<string, Company>()
    const company = companies.get(key) ?? {
      name: issuer?.name ?? row.name,
      value: 0,
    }
    company.value += row.value
    companies.set(key, company)
    grouped.set(code, companies)
  }
  return Array.from(grouped, ([code, map]) => {
    const companies = [...map.values()].toSorted((a, b) => b.value - a.value)
    return {
      code,
      name: names[code] ?? 'Unclassified',
      companies,
      value: companies.reduce((n, c) => n + c.value, 0),
    }
  }).toSorted((a, b) => b.value - a.value)
}
