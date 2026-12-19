'use client'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/common/components/ui/accordion'

export interface LegendCompany {
  name: string
  title: string
  share: string
  color: string
}
export interface LegendSector {
  code: string
  name: string
  title: string
  share: string
  color: string | undefined
  companies: LegendCompany[]
}
interface PortfolioLegendProps {
  sectors: LegendSector[]
  /** Code of the open sector; its companies show and the others fade. */
  selected?: string | null
  /** Code of the sector hovered in the chart, highlighted in the list. */
  active?: string | null
  /** Called with the sector to open, or the open sector to close it. */
  onSelect: (code: string) => void
  onHover: (code: string | null) => void
}

export const PortfolioLegend = ({
  sectors,
  selected = null,
  active = null,
  onSelect,
  onHover,
}: PortfolioLegendProps) => (
  <Accordion
    className="legend"
    value={selected === null ? [] : [selected]}
    onValueChange={(value) => {
      // Opening a sector passes it; closing the open one passes it back.
      const next = value[0] ?? null
      const code = next ?? selected
      if (next !== selected && code !== null) onSelect(code)
    }}
  >
    {sectors.map((sector) => {
      // While a sector is open the others are locked; only the open one
      // can be pressed, to close it and return to all sectors.
      const locked = selected !== null && selected !== sector.code
      return (
        <AccordionItem
          key={sector.code}
          value={sector.code}
          disabled={locked}
          data-dimmed={locked || undefined}
          className="transition-opacity not-last:border-b-0 data-dimmed:opacity-40"
          onMouseEnter={locked ? undefined : () => onHover(sector.code)}
          onMouseLeave={locked ? undefined : () => onHover(null)}
        >
          <AccordionTrigger
            data-active={
              sector.code === active || sector.code === selected || undefined
            }
            className="data-active:bg-muted items-center gap-2 px-2 hover:no-underline aria-disabled:opacity-100"
            title={sector.title}
          >
            <i style={{ background: sector.color }} />
            <span className="flex flex-1 gap-2">
              {sector.name} <strong className="num">{sector.share}</strong>
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <ul aria-label={`Companies in ${sector.name}, share of sector`}>
              {sector.companies.map((company) => (
                <li
                  key={company.name}
                  title={company.title}
                  className="flex items-center gap-2 py-1 pr-8 pl-6"
                >
                  <i style={{ background: company.color }} />
                  {company.name}{' '}
                  <strong className="num">{company.share}</strong>
                </li>
              ))}
            </ul>
          </AccordionContent>
        </AccordionItem>
      )
    })}
  </Accordion>
)
