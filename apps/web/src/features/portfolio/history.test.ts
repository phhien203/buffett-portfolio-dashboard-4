import { describe, expect, it } from 'vite-plus/test'

import { sectorColor } from './chartFormat'
import { buildHistory, quarterLabel } from './history'
import { historyLayout } from './historyLayout'
import type { Industry } from './industries'

const sector = (code: string, value: number): Industry => ({
  code,
  name: code,
  value,
  companies: [{ name: `${code} Co`, value }],
})

const history = buildHistory([
  {
    date: '2024-06-30',
    industries: [sector('technology', 60), sector('energy', 40)],
  },
  {
    date: '2024-03-31',
    industries: [sector('technology', 80), sector('media', 20)],
  },
  {
    date: '2024-09-30',
    industries: [sector('financials', 70), sector('technology', 30)],
  },
])

describe('buildHistory', () => {
  it('puts quarters oldest first with their sector totals', () => {
    expect(history.quarters.map((q) => q.date)).toEqual([
      '2024-03-31',
      '2024-06-30',
      '2024-09-30',
    ])
    expect(history.quarters[1]).toEqual({
      date: '2024-06-30',
      total: 100,
      values: { technology: 60, energy: 40 },
    })
  })

  it('stacks the latest largest sector at the bottom, then past ones by peak share', () => {
    expect(history.sectors.map((s) => s.code)).toEqual([
      'financials',
      'technology',
      'energy',
      'media',
    ])
  })
})

describe('historyLayout', () => {
  it('stacks shares to 100% in every quarter', () => {
    const { series } = historyLayout(history)
    const top = series.at(-1)

    expect(top?.map((point) => point[1])).toEqual([1, 1, 1])
  })

  it('finds the quarter and sector under a point', () => {
    const { x, y, hit } = historyLayout(history)

    // Bottom of the first quarter: technology (financials is 0 there).
    expect(hit(x(0), y(0.1))).toEqual({ index: 0, code: 'technology' })
    // Near the third quarter, inside financials.
    expect(hit(x(2) - 3, y(0.5))).toEqual({ index: 2, code: 'financials' })
    // Above the stack.
    expect(hit(x(1), y(1.005)).code).toBeNull()
  })
})

describe('labels and colors', () => {
  it('names quarters and keeps one color per sector', () => {
    expect(quarterLabel('2025-09-30')).toBe('Q3 2025')
    expect(sectorColor('technology')).toBe(sectorColor('technology'))
    expect(sectorColor('technology')).not.toBe(sectorColor('financials'))
    expect(sectorColor('—')).toBe('#7a7f87')
  })
})
