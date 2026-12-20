'use client'

import { Tooltip, TooltipContent } from '@/common/components/ui/tooltip'
import { percent, sectorColor } from './chartFormat'
import { quarterLabel } from './history'
import type { HistoryQuarter, HistorySector } from './history'

export type TipAnchor = { x: number; y: number } | Element

export interface HistoryTip {
  quarter: HistoryQuarter
  /** The sector under the pointer; the other rows fade. */
  highlight: string | null
  anchor: TipAnchor
}
interface HistoryTooltipProps {
  tip: HistoryTip | null
  /** Stack order, bottom first; listed top first like the chart. */
  sectors: HistorySector[]
  onClose: () => void
}

export const HistoryTooltip = ({
  tip,
  sectors,
  onClose,
}: HistoryTooltipProps) => (
  <Tooltip
    open={tip !== null}
    onOpenChange={(open) => {
      if (!open) onClose()
    }}
  >
    <TooltipContent
      anchor={tip?.anchor ?? null}
      sideOffset={12}
      className="pointer-events-none flex-col items-stretch gap-0.5"
    >
      {tip && (
        <>
          <span className="num font-semibold">
            {quarterLabel(tip.quarter.date)}
          </span>
          {sectors.toReversed().map((s) => {
            const value = tip.quarter.values[s.code] ?? 0
            if (value <= 0) return null
            return (
              <span
                key={s.code}
                className="flex items-center gap-1.5 data-dimmed:opacity-60"
                data-dimmed={
                  tip.highlight && tip.highlight !== s.code ? true : undefined
                }
              >
                <i
                  className="size-2 rounded-full"
                  style={{ background: sectorColor(s.code) }}
                />
                {s.name}
                <span className="num ml-auto pl-3">
                  {percent(value / tip.quarter.total)}
                </span>
              </span>
            )
          })}
        </>
      )}
    </TooltipContent>
  </Tooltip>
)
