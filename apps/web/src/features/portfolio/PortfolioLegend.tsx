'use client'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/common/components/ui/accordion'

interface LegendItem {
  name: string
  title: string
  value: number
  share: string
}
export interface LegendCompany extends LegendItem {
  color: string
}
export interface LegendSector extends LegendItem {
  code: string
  color: string | undefined
  companies: LegendCompany[]
}
export interface PortfolioHover {
  code: string
  company?: string
}
interface PortfolioLegendProps {
  sectors: LegendSector[]
  /** Code of the open sector; its companies show and the others fade. */
  selected?: string | null
  active?: PortfolioHover | null
  /** Called with the sector to open, or the open sector to close it. */
  onSelect: (code: string) => void
  onHover: (target: PortfolioHover | null) => void
}

const marketValue = (value: number) => {
  if (value > 0 && value < 10_000) return '<$0.01M'
  const billions = value >= 1e9
  const amount = value / (billions ? 1e9 : 1e6)
  return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}${billions ? 'B' : 'M'}`
}

interface LegendRowProps {
  item: LegendCompany | LegendSector
}

const LegendRow = ({ item }: LegendRowProps) => (
  <>
    <i style={{ background: item.color }} />
    <span className="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-baseline gap-x-2 gap-y-1">
      <span className="wrap-anywhere">{item.name}</span>{' '}
      <span className="num flex flex-wrap items-baseline justify-end gap-x-2">
        <strong>{marketValue(item.value)}</strong>{' '}
        <span className="text-muted-foreground min-w-[7ch] text-right text-xs font-medium">
          {item.share}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="col-span-2 h-1 rounded-full bg-[#eeece5]"
      >
        <span
          data-testid={`share-bar-${item.name}`}
          className="block h-full rounded-full"
          style={{ background: item.color, width: item.share }}
        />
      </span>
    </span>
  </>
)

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
        >
          <AccordionTrigger
            data-active={
              sector.code === active?.code ||
              sector.code === selected ||
              undefined
            }
            onMouseEnter={
              locked ? undefined : () => onHover({ code: sector.code })
            }
            onMouseLeave={() => onHover(null)}
            className="data-active:bg-muted items-center gap-2 px-2 py-2 font-semibold hover:no-underline aria-disabled:opacity-100"
            title={sector.title}
          >
            <LegendRow item={sector} />
          </AccordionTrigger>
          <AccordionContent>
            <ul
              aria-label={`Companies in ${sector.name}, market value and share of sector`}
            >
              {sector.companies.map((company) => (
                <li
                  key={company.name}
                  title={company.title}
                  data-active={
                    (active?.code === sector.code &&
                      active.company === company.name) ||
                    undefined
                  }
                  onPointerEnter={() =>
                    onHover({ code: sector.code, company: company.name })
                  }
                  onPointerLeave={() => onHover(null)}
                  className="data-active:bg-muted flex items-center gap-2 rounded-md py-2 pr-8 pl-6"
                >
                  <LegendRow item={company} />
                </li>
              ))}
            </ul>
          </AccordionContent>
        </AccordionItem>
      )
    })}
  </Accordion>
)
