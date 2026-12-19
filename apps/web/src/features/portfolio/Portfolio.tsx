import Link from 'next/link'

import { Button } from '@/common/components/ui/button'
import {
  Card,
  CardHeader,
  CardDescription,
  CardTitle,
} from '@/common/components/ui/card'
import {
  NativeSelect,
  NativeSelectOption,
} from '@/common/components/ui/NativeSelect'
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
        <NativeSelect id="quarter" name="quarter" defaultValue={report.date}>
          {reports.map((r) => (
            <NativeSelectOption key={r.id} value={r.date}>
              {quarter(r.date)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button type="submit">View report</Button>
      </form>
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
      <PortfolioChart key={report.id} industries={industries} />
      <footer>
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
