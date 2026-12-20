import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/common/components/ui/card'
import { Skeleton } from '@/common/components/ui/skeleton'
import { ChartHeader } from './PortfolioChart'
import { HistoryHeader } from './PortfolioHistory'

// Placeholders mirror the loaded layout so the dashboard does not jump when
// data arrives. Each one carries a visually hidden status for screen readers.

const metricLabels = [
  'Reported investments',
  'Companies reported',
  'Quarter ended',
]

/** Fixed bar sizes (share of half the track, negative = loss) for movers. */
const moverBars = [-0.9, 0.35, -0.3, -0.25, 0.2, -0.15, -0.12, 0.1]

export const ChartSkeleton = () => (
  <Card>
    <ChartHeader />
    <CardContent className="chart-grid">
      <svg viewBox="-171 -171 342 342" aria-hidden="true">
        <g className="fill-none stroke-current text-[#415950]/12 motion-safe:animate-pulse">
          <circle r="150" strokeWidth="38" />
          <circle r="104" strokeWidth="50" opacity="0.7" />
        </g>
      </svg>
      <div className="gap-2">
        <Skeleton className="h-3 w-3/4" />
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-2">
            <Skeleton className="size-3 shrink-0" />
            <Skeleton className="h-3.5 flex-1" />
            <Skeleton className="h-3.5 w-1/5" />
          </div>
        ))}
      </div>
    </CardContent>
  </Card>
)

export const HistorySkeleton = () => (
  <Card>
    <HistoryHeader />
    <CardContent className="history">
      <output className="sr-only">Loading every quarter…</output>
      <Skeleton className="size-full rounded-lg" />
      <div className="history-legend">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-4 w-20" />
        ))}
      </div>
    </CardContent>
  </Card>
)

export const PerformanceSkeleton = () => (
  <>
    <output className="sr-only">Loading adjusted closing prices…</output>
    <div className="performance-summary gap-3">
      <Skeleton className="h-4 w-1/4" />
      <Skeleton className="h-4 w-1/5" />
      <Skeleton className="ml-auto h-4 w-1/6" />
    </div>
    <Skeleton className="performance-plot rounded-lg" />
  </>
)

export const MoversSkeleton = () => (
  <>
    <output className="sr-only">Loading market data…</output>
    <div className="market-status">
      <Skeleton className="h-5 w-20 rounded-full" />
      <Skeleton className="h-3.5 flex-1" />
    </div>
    <ol aria-hidden="true">
      {moverBars.map((size) => (
        <li key={size}>
          <div className="flex min-w-0 items-center gap-1.5">
            <Skeleton className="size-2 shrink-0 rounded-xs" />
            <Skeleton className="h-[0.9em] w-3/4" />
          </div>
          <div className="movement-track">
            <Skeleton
              className="absolute h-[57%] max-h-5"
              style={{
                [size < 0 ? 'right' : 'left']: '50%',
                width: `${Math.abs(size) * 50}%`,
              }}
            />
          </div>
        </li>
      ))}
    </ol>
  </>
)

/** Stands in for the whole dashboard while Berkshire’s report loads. */
export const PortfolioSkeleton = () => (
  <>
    <output className="sr-only">Loading Berkshire’s report…</output>
    <div className="controls">
      <Skeleton className="h-8 w-36 rounded-lg" />
    </div>
    <div className="metrics">
      {metricLabels.map((label) => (
        <Card key={label}>
          <CardHeader>
            <CardDescription>{label}</CardDescription>
            <Skeleton className="mx-auto my-1 h-[1.1em] w-2/3 text-[clamp(0.9rem,1.25vw,1.35rem)]" />
          </CardHeader>
        </Card>
      ))}
    </div>
    <div className="dashboard">
      <ChartSkeleton />
      <HistorySkeleton />
      <Card className="performance">
        <div className="performance-heading">
          <h2>How has the portfolio performed?</h2>
        </div>
        <PerformanceSkeleton />
      </Card>
      <Card className="movers">
        <h2>Who moved the portfolio today?</h2>
        <MoversSkeleton />
      </Card>
    </div>
  </>
)
