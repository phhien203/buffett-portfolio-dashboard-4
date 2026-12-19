'use client'

import { Tooltip, TooltipContent } from '@/common/components/ui/tooltip'
import { billions } from './chartFormat'

/** A sector or company slice: what the tooltip names and values. */
export interface TipItem {
  name: string
  value: number
}
/** Where the tooltip points: the cursor, or the focused slice. */
export type TipAnchor = { x: number; y: number } | Element
export interface Tip {
  item: TipItem
  anchor: TipAnchor
}

interface ChartTooltipProps {
  tip: Tip | null
  onClose: () => void
}

export const ChartTooltip = ({ tip, onClose }: ChartTooltipProps) => (
  <Tooltip
    open={tip !== null}
    onOpenChange={(open) => {
      if (!open) onClose()
    }}
  >
    <TooltipContent
      anchor={tip?.anchor ?? null}
      sideOffset={10}
      className="pointer-events-none flex-col items-start gap-0.5"
    >
      <span className="font-semibold">{tip?.item.name}</span>
      <span className="flex gap-3">
        Market value
        <span className="num">{tip ? billions(tip.item.value) : ''}</span>
      </span>
    </TooltipContent>
  </Tooltip>
)
