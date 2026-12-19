import { Button } from '@/common/components/ui/button'

export interface LegendEntry {
  name: string
  title: string
  share: string
  industry: { code: string; color: string | undefined } | undefined
}
interface PortfolioLegendProps {
  entries: LegendEntry[]
  /** Code of the sector hovered in the chart, highlighted in the list. */
  active?: string | null
  onSelect: (code: string) => void
  onHover: (code: string | null) => void
}

export const PortfolioLegend = ({
  entries,
  active = null,
  onSelect,
  onHover,
}: PortfolioLegendProps) => (
  <ul className="legend">
    {entries.map(({ name, title, share, industry }) => (
      <li key={name}>
        {industry ? (
          <Button
            variant="ghost"
            data-active={industry.code === active || undefined}
            className="data-active:bg-muted data-active:text-foreground h-auto w-full justify-start text-left whitespace-normal"
            onClick={() => onSelect(industry.code)}
            onMouseEnter={() => onHover(industry.code)}
            onMouseLeave={() => onHover(null)}
            title={title}
          >
            <i style={{ background: industry.color }} />
            {name} <strong>{share}</strong>
          </Button>
        ) : (
          <span title={title}>
            {name} <strong>{share}</strong>
          </span>
        )}
      </li>
    ))}
  </ul>
)
