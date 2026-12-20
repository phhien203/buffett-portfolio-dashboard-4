import { percent } from './chartFormat'
import { frame } from './historyLayout'
import type { historyLayout } from './historyLayout'

interface HistoryAxesProps {
  layout: ReturnType<typeof historyLayout>
}

export const HistoryAxes = ({
  layout: { ticks, years, x, y },
}: HistoryAxesProps) => (
  <>
    {ticks.map((t) => (
      <g key={t} className="tick">
        <line
          x1={frame.left}
          x2={frame.width - frame.right}
          y1={y(t)}
          y2={y(t)}
        />
        <text x={frame.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
          {percent(t)}
        </text>
      </g>
    ))}
    {years.map(({ i, year }) => (
      <text
        key={year}
        className="tick"
        x={x(i)}
        y={frame.height - 8}
        textAnchor="middle"
      >
        {year}
      </text>
    ))}
  </>
)
