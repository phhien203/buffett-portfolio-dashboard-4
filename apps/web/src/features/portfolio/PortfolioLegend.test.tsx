import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { describe, expect, it, vi } from 'vite-plus/test'

import { render, screen } from '@/test/render'
import { PortfolioLegend } from './PortfolioLegend'
import type { LegendEntry } from './PortfolioLegend'

const industries: LegendEntry[] = [
  {
    name: 'Banking',
    title: 'Banking: $50B',
    share: '60%',
    industry: { code: '60', color: '#14665e' },
  },
  {
    name: 'Insurance carriers',
    title: 'Insurance carriers: $30B',
    share: '40%',
    industry: { code: '63', color: '#164f47' },
  },
]

describe('PortfolioLegend', () => {
  it('selects an industry from the keyboard', async () => {
    const onSelect = vi.fn<(code: string) => void>()
    render(
      <PortfolioLegend
        entries={industries}
        onSelect={onSelect}
        onHover={vi.fn<(code: string | null) => void>()}
      />,
    )

    const banking = screen.getByRole('button', { name: /Banking/u })
    banking.focus()
    await userEvent.keyboard('{Enter}')

    expect(onSelect).toHaveBeenCalledWith('60')
    expect(banking).toHaveAttribute('type', 'button')
  })

  it('highlights the sector hovered in the chart', () => {
    render(
      <PortfolioLegend
        entries={industries}
        active="63"
        onSelect={vi.fn<(code: string) => void>()}
        onHover={vi.fn<(code: string | null) => void>()}
      />,
    )

    expect(
      screen.getByRole('button', { name: /Insurance carriers/u }),
    ).toHaveAttribute('data-active', 'true')
    expect(
      screen.getByRole('button', { name: /Banking/u }),
    ).not.toHaveAttribute('data-active')
  })

  it('lists companies as text, not buttons', () => {
    render(
      <PortfolioLegend
        entries={[
          { name: 'Apple', title: 'Apple', share: '45%', industry: undefined },
        ]}
        onSelect={vi.fn<(code: string) => void>()}
        onHover={vi.fn<(code: string | null) => void>()}
      />,
    )

    expect(screen.getByText('Apple')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('lets an agent find and press every industry', async () => {
    const agent = createAgent()
    const onSelect = vi.fn<(code: string) => void>()
    render(
      <PortfolioLegend
        entries={industries}
        onSelect={onSelect}
        onHover={vi.fn<(code: string | null) => void>()}
      />,
    )

    const labels = agent
      .snapshot()
      .filter((entry) => !entry.offPage)
      .map((entry) => entry.label)
    expect(labels).toHaveLength(2)
    for (const label of labels) expect(label).toBeTruthy()

    const result = await agent.act({
      steps: [{ ref: 'Insurance carriers', action: 'press' }],
    })
    expect(result.error?.message).toBeUndefined()
    expect(result.ok).toBe(true)
    expect(onSelect).toHaveBeenCalledWith('63')
  })
})
