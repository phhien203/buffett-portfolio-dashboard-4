import Link from 'next/link'

import { groupHoldings } from './industries'
import { PortfolioChart } from './PortfolioChart'
import { getHoldings, listReports, reportUrl } from './reports'

const quarter = (date: string) =>
  `Q${Math.ceil(Number(date.slice(5, 7)) / 3)} ${date.slice(0, 4)}`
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
      <form className="controls" action="/">
        <label htmlFor="quarter">Reporting quarter</label>
        <select id="quarter" name="quarter" defaultValue={report.date}>
          {reports.map((r) => (
            <option key={r.id} value={r.date}>
              {quarter(r.date)}
            </option>
          ))}
        </select>
        <button type="submit">View report</button>
      </form>
      <div className="metrics">
        <div>
          <small>Reported investments</small>
          <b>
            {total.toLocaleString('en-US', {
              style: 'currency',
              currency: 'USD',
              notation: 'compact',
              maximumFractionDigits: 2,
            })}
          </b>
        </div>
        <div>
          <small>Companies reported</small>
          <b>{industries.reduce((n, g) => n + g.companies.length, 0)}</b>
        </div>
        <div>
          <small>Quarter ended</small>
          <b>{report.date}</b>
        </div>
      </div>
      <PortfolioChart key={report.id} industries={industries} />
      <footer>
        <p>
          <strong>How are industries grouped?</strong> We use the first two
          digits of each company’s U.S. industry code (SIC), based on its main
          business. We use the same classification across quarters. Companies
          without a verified match stay in “Unclassified.”{' '}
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
