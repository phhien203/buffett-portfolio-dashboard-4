import { buildHistory } from './history'
import { groupHoldings } from './industries'
import { PortfolioHistory } from './PortfolioHistory'
import { getAllHoldings } from './reports'
import type { Report } from './reports'

interface PortfolioHistorySectionProps {
  reports: Report[]
  current: string
}
export const PortfolioHistorySection = async ({
  reports,
  current,
}: PortfolioHistorySectionProps) => {
  const loaded = await getAllHoldings(reports)
  if (loaded.length < 2)
    return <p>At least two quarters are needed to show portfolio changes.</p>
  const history = buildHistory(
    loaded.map(({ report, rows }) => ({
      date: report.date,
      industries: groupHoldings(rows),
    })),
  )
  return (
    <PortfolioHistory
      history={history}
      current={current}
      missing={reports.length - loaded.length}
    />
  )
}
