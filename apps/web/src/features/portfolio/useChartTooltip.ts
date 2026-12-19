import * as React from 'react'

import type { Tip, TipItem } from './ChartTooltip'

/**
 * One tooltip shared by every slice. `tipProps(item)` gives a slice the
 * handlers that open it at the cursor, or at the slice on keyboard focus.
 */
export const useChartTooltip = () => {
  const [tip, setTip] = React.useState<Tip | null>(null)
  const close = () => setTip(null)
  const tipProps = (item: TipItem) => ({
    onPointerMove: (e: React.PointerEvent) =>
      setTip({ item, anchor: { x: e.clientX, y: e.clientY } }),
    onPointerLeave: close,
    onFocus: (e: React.FocusEvent) => setTip({ item, anchor: e.currentTarget }),
    onBlur: close,
  })
  return { tip, close, tipProps }
}
