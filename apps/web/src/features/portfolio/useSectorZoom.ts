import { pie } from 'd3-shape'
import * as React from 'react'

import type { Industry } from './industries'

const duration = 480
interface SectorAngles {
  data: Industry
  startAngle: number
  endAngle: number
}
const layout = (
  industries: Industry[],
  selected: string | null,
): SectorAngles[] =>
  pie<Industry>()
    .sortValues(null)
    .value((industry) =>
      selected === null || selected === industry.code ? industry.value : 0,
    )(industries)

export const useSectorZoom = (industries: Industry[]) => {
  const [selected, setSelected] = React.useState<string | null>(null)
  const [sectors, setSectors] = React.useState(() => layout(industries, null))
  const frame = React.useRef(0)
  React.useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const zoom = (code: string) => {
    cancelAnimationFrame(frame.current)
    const next = selected === code ? null : code
    const target = layout(industries, next)
    setSelected(next)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setSectors(target)
      return
    }

    // Start from the visible angles so a second click can reverse mid-animation.
    const start = performance.now()
    const update = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration))
      if (t === 1) {
        setSectors(target)
        return
      }
      const eased = t * t * (3 - 2 * t)
      setSectors(
        target.map((end, index) => {
          const from = sectors[index] ?? end
          return {
            data: end.data,
            startAngle:
              from.startAngle + (end.startAngle - from.startAngle) * eased,
            endAngle: from.endAngle + (end.endAngle - from.endAngle) * eased,
          }
        }),
      )
      frame.current = requestAnimationFrame(update)
    }
    frame.current = requestAnimationFrame(update)
  }
  return { selected, sectors, zoom }
}
