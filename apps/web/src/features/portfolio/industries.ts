import issuers from './issuerCodes.json'

const names: Record<string, string> = {
  '13': 'Oil and gas extraction',
  '15': 'Building construction',
  '20': 'Food and drinks',
  '24': 'Lumber and wood',
  '27': 'Printing and publishing',
  '28': 'Chemicals and medicines',
  '29': 'Oil refining',
  '33': 'Primary metals',
  '35': 'Machinery and computers',
  '36': 'Electrical equipment',
  '37': 'Transportation equipment',
  '42': 'Trucking and warehousing',
  '45': 'Air transportation',
  '48': 'Communications',
  '49': 'Utilities',
  '50': 'Durable goods wholesalers',
  '51': 'Nondurable goods wholesalers',
  '52': 'Building supply stores',
  '53': 'General merchandise stores',
  '54': 'Food stores',
  '57': 'Furniture and home stores',
  '58': 'Restaurants',
  '59': 'Other retail stores',
  '60': 'Banking',
  '61': 'Lending and credit',
  '62': 'Securities and investments',
  '63': 'Insurance carriers',
  '64': 'Insurance brokers',
  '67': 'Holding and investment offices',
  '73': 'Business services',
  '79': 'Recreation and entertainment',
  '80': 'Health services',
  '82': 'Education',
}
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
    const code = issuer?.sic.slice(0, 2) ?? '—'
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
