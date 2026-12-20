import { Info, X } from 'lucide-react'
import Link from 'next/link'
import * as React from 'react'

import {
  Card,
  CardHeader,
  CardDescription,
  CardTitle,
} from '@/common/components/ui/card'
import { groupHoldings } from './industries'
import { PortfolioChart } from './PortfolioChart'
import { PortfolioHistorySection } from './PortfolioHistorySection'
import { PortfolioMovers } from './PortfolioMovers'
import { PortfolioPerformance } from './PortfolioPerformance'
import { QuarterSelect } from './QuarterSelect'
import { getHoldings, listReports, reportUrl } from './reports'

interface PortfolioProps {
  searchParams: Promise<{ quarter?: string }>
}
export const Portfolio = async ({ searchParams }: PortfolioProps) => {
  const params = await searchParams
  const reports = await listReports()
  const report = params.quarter
    ? reports.find((r) => r.date === params.quarter)
    : reports[0]
  if (!report)
    return (
      <p>
        No report is available for that quarter.{' '}
        <Link href="/">View latest quarter</Link>
      </p>
    )
  const holdings = await getHoldings(report)
  const industries = groupHoldings(holdings.rows)
  const total = industries.reduce((n, g) => n + g.value, 0)
  return (
    <>
      <QuarterSelect current={report.date} dates={reports.map((r) => r.date)} />
      <div className="metrics">
        {[
          [
            'Reported investments',
            total.toLocaleString('en-US', {
              style: 'currency',
              currency: 'USD',
              notation: 'compact',
              maximumFractionDigits: 2,
            }),
          ],
          [
            'Companies reported',
            industries.reduce((n, g) => n + g.companies.length, 0),
          ],
          ['Quarter ended', report.date],
        ].map(([label, value]) => (
          <Card key={label}>
            <CardHeader>
              <CardDescription>{label}</CardDescription>
              <CardTitle className="num">{value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>
      <div className="dashboard">
        <PortfolioChart key={report.id} industries={industries} />
        <React.Suspense
          fallback={<output className="note">Loading every quarter…</output>}
        >
          <PortfolioHistorySection reports={reports} current={report.date} />
        </React.Suspense>
        <PortfolioPerformance />
        <PortfolioMovers />
      </div>
      <button
        type="button"
        className="info"
        popoverTarget="sources"
        aria-label="About the data"
      >
        <Info size={19} />
      </button>
      <footer id="sources" popover="auto">
        <button
          type="button"
          className="info float-right"
          popoverTarget="sources"
          aria-label="Close"
        >
          <X size={18} />
        </button>
        <h2>About the data</h2>
        <p>
          <strong>Estimated performance.</strong> The simulation uses reported
          13F weights from 13f.info at the first close after each filing date.
          It compares Alpaca’s adjusted daily closing prices with SPY, an ETF
          tracking the S&amp;P 500. Unpriced holdings start as cash; later gaps
          use the last price. The model excludes fees and taxes. It does not
          represent Berkshire’s actual returns. The range ends at the latest
          available close, independently of the selected quarter.
        </p>
        <p>
          Daily movers use the latest 13F share counts from 13f.info, regardless
          of the selected quarter. Estimates compare Alpaca IEX daily prices
          with the previous close. Prices refresh every minute while the market
          is open and this tab is visible. Totals include all priced positions.
          Unreported trades, splits and dividends can affect these estimates.
        </p>
        <p>
          <strong>How are sectors grouped?</strong> We sort companies into eight
          sectors of our own, based on their U.S. industry code (SIC). SIC
          groups alone would split the portfolio into 30+ slices, and GICS, the
          investor standard, is licensed data. Companies without a verified
          match stay in “Unclassified.”{' '}
          <a href="https://www.osha.gov/data/sic-manual">SIC groups</a> ·{' '}
          <a href="https://github.com/kovagent/sectorkit/blob/7d2da3b3652c43d7f5ab045c1ed41255955fed77/data/2026-06-19/sectors.json">
            Company codes
          </a>
        </p>
        <p>
          <strong>About these numbers.</strong> Values are from the original
          quarterly report, filed {report.filed}. They exclude later amendments
          and do not show today’s prices or everything Berkshire owns.{' '}
          <a href={reportUrl(report.id)}>View Berkshire’s report</a> ·{' '}
          <a href={holdings.source}>Data used for this chart</a>
        </p>
      </footer>
    </>
  )
}
