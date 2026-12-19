import { describe, expect, it } from 'vite-plus/test'

import { billions, companyShades, shade } from './chartFormat'

const lightness = (hex: string) =>
  [1, 3, 5].reduce((n, at) => n + Number.parseInt(hex.slice(at, at + 2), 16), 0)

describe('companyShades', () => {
  it('gives heavier companies in a sector darker shades', () => {
    const [big, mid, small] = companyShades('#14665e', [
      { value: 100 },
      { value: 25 },
      { value: 1 },
    ])

    expect(lightness(big ?? '')).toBeLessThan(lightness(mid ?? ''))
    expect(lightness(mid ?? '')).toBeLessThan(lightness(small ?? ''))
  })

  it('keeps every shade lighter than the sector color itself', () => {
    expect(lightness(shade('#14665e', 1))).toBeGreaterThan(lightness('#14665e'))
    expect(shade('#14665e', 0)).not.toBe('#ffffff')
  })
})

describe('billions', () => {
  it('shows dollars in billions with two decimals', () => {
    expect(billions(71_324_000_000)).toBe('$71.32B')
    expect(billions(1_234_567_890_000)).toBe('$1,234.57B')
    expect(billions(45_000_000)).toBe('$0.05B')
  })
})
