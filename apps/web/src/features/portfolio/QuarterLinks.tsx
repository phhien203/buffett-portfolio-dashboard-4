'use client'

import { useRouter } from 'next/navigation'

import { quarterLabel } from './history'
import type { HistoryQuarter } from './history'
import { frame, plotHeight } from './historyLayout'
import type { historyLayout } from './historyLayout'

interface QuarterLinksProps {
  quarters: HistoryQuarter[]
  layout: ReturnType<typeof historyLayout>
  /** Index of the quarter shown in the breakdown, or -1. */
  current: number
  /** Called with the focused quarter's link, or `null` on blur. */
  onFocusQuarter: (index: number, anchor: Element | null) => void
}

// One full-height link per quarter: the click target for the pointer and a
// tab stop for the keyboard.
export const QuarterLinks = ({
  quarters,
  layout: { x, step },
  current,
  onFocusQuarter,
}: QuarterLinksProps) => {
  const router = useRouter()
  return quarters.map((q, i) => (
    <a
      key={q.date}
      href={`/?quarter=${q.date}`}
      aria-label={`${quarterLabel(q.date)}: View this quarter.`}
      aria-current={i === current ? 'true' : undefined}
      onClick={(e) => {
        e.preventDefault()
        router.push(`/?quarter=${q.date}`, { scroll: false })
      }}
      onFocus={(e) => onFocusQuarter(i, e.currentTarget)}
      onBlur={() => onFocusQuarter(i, null)}
    >
      <rect
        x={x(i) - step / 2}
        y={frame.top}
        width={step}
        height={plotHeight}
      />
    </a>
  ))
}
