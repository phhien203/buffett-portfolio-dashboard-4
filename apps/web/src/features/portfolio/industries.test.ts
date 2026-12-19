import { describe, expect, it } from 'vite-plus/test'

import { groupHoldings, sectorOf } from './industries'
import issuers from './issuerCodes.json'

describe('sectorOf', () => {
  it('assigns every known issuer to a sector', () => {
    const missing = Object.values(issuers).filter((i) => !sectorOf(i.sic))
    expect(missing).toEqual([])
  })

  it.each([
    ['3571', 'technology'], // Apple
    ['2080', 'staples'], // Coca-Cola
    ['2911', 'energy'], // Chevron
    ['6199', 'financials'], // American Express
    ['7389', 'financials'], // Visa
    ['6324', 'health'], // UnitedHealth
    ['5961', 'discretionary'], // Amazon
    ['5331', 'staples'], // Costco
    ['4813', 'media'], // Verizon
    ['4210', 'industrials'], // UPS
  ])('maps SIC %s to %s', (sic, sector) => {
    expect(sectorOf(sic)).toBe(sector)
  })
})

describe('groupHoldings', () => {
  it('keeps holdings without a verified issuer as unclassified', () => {
    const [group] = groupHoldings([
      { name: 'Unknown Co', cusip: '000000000', value: 10 },
    ])
    expect(group).toMatchObject({ code: '—', name: 'Unclassified', value: 10 })
  })
})
