import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { describe, expect, it, vi } from 'vite-plus/test'

import { render, screen } from '@/test/render'
import { PortfolioLegend } from './PortfolioLegend'
import type { LegendSector } from './PortfolioLegend'

const industries: LegendSector[] = [
  {
    code: '60',
    name: 'Banking',
    title: 'Banking: $50B',
    share: '60%',
    color: '#14665e',
    companies: [
      { name: 'Bank of America', title: '', share: '70%', color: '#3a7f78' },
      { name: 'Citigroup', title: '', share: '30%', color: '#a3c5c1' },
    ],
  },
  {
    code: '63',
    name: 'Insurance carriers',
    title: 'Insurance carriers: $30B',
    share: '40%',
    color: '#164f47',
    companies: [{ name: 'Chubb', title: '', share: '100%', color: '#164f47' }],
  },
]

describe('PortfolioLegend', () => {
  it('selects an industry from the keyboard', async () => {
    const onSelect = vi.fn<(code: string) => void>()
    render(
      <PortfolioLegend
        sectors={industries}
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
        sectors={industries}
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

  it('opens the selected sector right below it', () => {
    render(
      <PortfolioLegend
        sectors={industries}
        selected="60"
        onSelect={vi.fn<(code: string) => void>()}
        onHover={vi.fn<(code: string | null) => void>()}
      />,
    )

    const banking = screen.getByRole('button', { name: /Banking/u })
    const insurance = screen.getByRole('button', { name: /Insurance/u })
    expect(banking).toHaveAttribute('aria-expanded', 'true')
    expect(insurance).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('Bank of America')).toBeVisible()
    expect(screen.queryByText('Chubb')).not.toBeInTheDocument()
  })

  it('keeps the open sector highlighted and locks the others', async () => {
    const onSelect = vi.fn<(code: string) => void>()
    const { user } = render(
      <PortfolioLegend
        sectors={industries}
        selected="60"
        onSelect={onSelect}
        onHover={vi.fn<(code: string | null) => void>()}
      />,
    )

    const insurance = screen.getByRole('button', { name: /Insurance/u })
    expect(screen.getByRole('button', { name: /Banking/u })).toHaveAttribute(
      'data-active',
      'true',
    )
    expect(insurance).toHaveAttribute('aria-disabled', 'true')

    await user.click(insurance)

    expect(onSelect).not.toHaveBeenCalled()
  })

  it('closes the open sector when it is pressed again', async () => {
    const onSelect = vi.fn<(code: string) => void>()
    const { user } = render(
      <PortfolioLegend
        sectors={industries}
        selected="60"
        onSelect={onSelect}
        onHover={vi.fn<(code: string | null) => void>()}
      />,
    )

    await user.click(screen.getByRole('button', { name: /Banking/u }))

    expect(onSelect).toHaveBeenCalledWith('60')
  })

  it('lets an agent find and open every industry', async () => {
    const agent = createAgent()
    const onSelect = vi.fn<(code: string) => void>()
    render(
      <PortfolioLegend
        sectors={industries}
        onSelect={onSelect}
        onHover={vi.fn<(code: string | null) => void>()}
      />,
    )

    const [legend] = agent.snapshot()
    expect(legend?.component).toBe('accordion')
    expect(legend?.items?.map((item) => item.value)).toEqual(['60', '63'])

    const result = await agent.act({
      steps: [{ ref: 'Insurance carriers 40%', action: 'open' }],
    })
    expect(result.error?.message).toBeUndefined()
    expect(result.ok).toBe(true)
    expect(onSelect).toHaveBeenCalledWith('63')
  })
})
